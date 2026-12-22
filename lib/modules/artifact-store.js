const DB_NAME = "obm-artifacts";
const DB_VERSION = 1;
const STORE_NAME = "artifacts";

let databasePromise;

function openDatabase() {
  if (!("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB is not available in this browser."));
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Unable to open IndexedDB."));
      request.onblocked = () => reject(new Error("The artifact database is blocked by another tab."));
    });
  }

  return databasePromise;
}

async function runTransaction(mode, operation) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let result;

    try {
      result = operation(store);
    } catch (error) {
      reject(error);
      return;
    }

    transaction.oncomplete = () => resolve(result?.result);
    transaction.onerror = () => reject(transaction.error || new Error("IndexedDB transaction failed."));
    transaction.onabort = () => reject(transaction.error || new Error("IndexedDB transaction was aborted."));
  });
}

export function saveArtifact(artifact) {
  if (!artifact?.id || typeof artifact.content !== "string") {
    throw new TypeError("An artifact requires an id and string content.");
  }
  return runTransaction("readwrite", store => store.put(artifact));
}

export async function getArtifacts() {
  const artifacts = await runTransaction("readonly", store => store.getAll());
  return artifacts.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
}

export function getArtifact(id) {
  return runTransaction("readonly", store => store.get(id));
}

export function deleteArtifact(id) {
  return runTransaction("readwrite", store => store.delete(id));
}
