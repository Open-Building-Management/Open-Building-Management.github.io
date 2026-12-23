import { deleteArtifact, getArtifact, getArtifacts, saveArtifact } from "../artifact-store.js";
import { t } from "../locales/locales.js";
import { RUNNER_URL, DEFAULT_REPOSITORY } from "../obm-config.js";

const LAST_SELECTED_KEY = "obm-last-artifact";
const API_HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28"
};
const GITHUB_API = "https://api.github.com";

function findEndOfCentralDirectory(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimum = Math.max(0, bytes.byteLength - 65557);

  for (let offset = bytes.byteLength - 22; offset >= minimum; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) return offset;
  }

  throw new Error("The downloaded file is not a valid ZIP archive.");
}

async function extractZipEntry(bytes, entry) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = entry.localHeaderOffset;

  if (view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error("Invalid ZIP local file header.");
  }

  const fileNameLength = view.getUint16(offset + 26, true);
  const extraLength = view.getUint16(offset + 28, true);
  const dataOffset = offset + 30 + fileNameLength + extraLength;
  const compressed = bytes.slice(dataOffset, dataOffset + entry.compressedSize);

  if (entry.compressionMethod === 0) return compressed;
  if (entry.compressionMethod !== 8) {
    throw new Error(`Unsupported ZIP compression method: ${entry.compressionMethod}.`);
  }
  if (typeof DecompressionStream === "undefined") {
    throw new Error("This browser does not support ZIP deflate decompression.");
  }

  const stream = new Blob([compressed])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw"));

  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function extractIdfFromZip(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocdOffset = findEndOfCentralDirectory(bytes);
  const entryCount = view.getUint16(eocdOffset + 10, true);
  const centralDirectoryOffset = view.getUint32(eocdOffset + 16, true);
  const decoder = new TextDecoder();
  const entries = [];
  let offset = centralDirectoryOffset;

  for (let index = 0; index < entryCount; index++) {
    if (view.getUint32(offset, true) !== 0x02014b50) {
      throw new Error("Invalid ZIP central directory.");
    }

    const compressionMethod = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const fileNameLength = view.getUint16(offset + 28, true);
    const extraLength = view.getUint16(offset + 30, true);
    const commentLength = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const fileName = decoder.decode(bytes.slice(offset + 46, offset + 46 + fileNameLength));

    if (!fileName.endsWith("/") && fileName.toLowerCase().endsWith(".idf")) {
      entries.push({
        fileName,
        compressionMethod,
        compressedSize,
        localHeaderOffset
      });
    }

    offset += 46 + fileNameLength + extraLength + commentLength;
  }

  if (!entries.length) throw new Error("No .idf file was found in the artifact archive.");

  entries.sort((a, b) => a.fileName.length - b.fileName.length);
  const entry = entries[0];
  const content = await extractZipEntry(bytes, entry);

  return {
    fileName: entry.fileName,
    content: decoder.decode(content)
  };
}

class ObmArtifactViewer extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.repository = this.getAttribute("repository") || DEFAULT_REPOSITORY;
    this.artifacts = [];
    this.selectedId = null;
    this.viewer = null;
    this.onLocaleChanged = () => this.render();
    this.onSelectionChanged = () => this.loadSelectedArtifact().catch(error => this.handleError(error));
    this.onDelete = () => this.deleteSelectedArtifact().catch(error => this.handleError(error));
    this.render();
  }

  connectedCallback() {
    document.addEventListener("obm-locale-changed", this.onLocaleChanged);
    this.viewer = this.querySelector("idf-viewer");

    if (!this.viewer) {
      this.setStatus(t("artifact.viewer_missing"), true);
      console.error("<obm-artifact-viewer> requires an <idf-viewer> child.");
      return;
    }

    this.root.querySelector("#artifact-select")
      .addEventListener("change", this.onSelectionChanged);
    this.root.querySelector("#artifact-delete")
      .addEventListener("click", this.onDelete);

    this.refreshArtifacts().catch(error => this.handleError(error));
  }

  disconnectedCallback() {
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
    this.root.querySelector("#artifact-select")
      ?.removeEventListener("change", this.onSelectionChanged);
    this.root.querySelector("#artifact-delete")
      ?.removeEventListener("click", this.onDelete);
  }

  render() {
    const selected = this.selectedId || "";
    this.root.innerHTML = `
      <style>
        :host { display: block; min-width: 0; }
        .toolbar {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 10px;
          padding: 10px 12px;
          border: 1px solid #d5d5d5;
          border-radius: 4px;
          background: #f7f7f7;
          color: #222;
          font: 14px/1.4 Arial, sans-serif;
        }
        label { font-weight: 600; }
        select {
          flex: 1 1 220px;
          min-width: 0;
          max-width: 100%;
          padding: 6px 8px;
          border: 1px solid #aaa;
          border-radius: 4px;
          background: #fff;
          color: inherit;
          font: inherit;
        }
        button {
          padding: 6px 9px;
          border: 1px solid #999;
          border-radius: 4px;
          background: #fff;
          color: inherit;
          font: inherit;
          cursor: pointer;
        }
        button:disabled { opacity: .5; cursor: not-allowed; }
        .status {
          flex: 1 0 100%;
          min-height: 1.2em;
          margin: 0;
          color: #555;
          font-size: 12px;
        }
        .status.error { color: #b42318; }
        slot { display: block; min-width: 0; }
      </style>
      <section class="toolbar" aria-label="${t("artifact.panel")}">
        <label for="artifact-select">${t("artifact.model")}</label>
        <select id="artifact-select" aria-label="${t("artifact.select")}">
          <option value="">${t("artifact.empty")}</option>
        </select>
        <button id="artifact-delete" type="button" disabled>${t("artifact.delete")}</button>
        <p class="status" role="status" aria-live="polite"></p>
      </section>
      <slot></slot>
    `;

    const select = this.root.querySelector("#artifact-select");
    select.addEventListener("change", this.onSelectionChanged);
    this.root.querySelector("#artifact-delete")
      .addEventListener("click", this.onDelete);

    this.populateSelect(selected);
  }

  populateSelect(preferredId = this.selectedId) {
    const select = this.root.querySelector("#artifact-select");
    if (!select) return;

    select.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = this.artifacts.length
      ? t("artifact.choose")
      : t("artifact.empty");
    select.append(placeholder);

    for (const artifact of this.artifacts) {
      const option = document.createElement("option");
      option.value = artifact.id;
      const date = artifact.createdAt
        ? new Date(artifact.createdAt).toLocaleString()
        : t("artifact.unknown_date");
      option.textContent = `${artifact.name} — ${date}`;
      select.append(option);
    }

    const available = this.artifacts.some(item => item.id === preferredId);
    this.selectedId = available ? preferredId : null;
    select.value = this.selectedId || "";
    this.root.querySelector("#artifact-delete").disabled = !this.selectedId;
  }

  async refreshArtifacts() {
    this.artifacts = await getArtifacts();
    let preferredId = this.selectedId;

    if (!preferredId) {
      try {
        preferredId = localStorage.getItem(LAST_SELECTED_KEY);
      } catch {
        // The artifact list remains usable when localStorage is unavailable.
      }
    }

    this.populateSelect(preferredId);

    if (this.selectedId) {
      await this.loadArtifact(this.selectedId);
    }
    return this.artifacts;
  }

  async loadSelectedArtifact() {
    const id = this.root.querySelector("#artifact-select").value;
    if (!id) {
      this.selectedId = null;
      this.root.querySelector("#artifact-delete").disabled = true;
      return;
    }
    await this.loadArtifact(id);
  }

  async loadArtifact(id) {
    const artifact = await getArtifact(id);
    if (!artifact) throw new Error(t("artifact.not_found"));

    this.selectedId = id;
    this.root.querySelector("#artifact-select").value = id;
    this.root.querySelector("#artifact-delete").disabled = false;
    await this.viewer.loadIDF(artifact.content);

    try {
      localStorage.setItem(LAST_SELECTED_KEY, id);
    } catch {
      // IndexedDB remains the source of truth.
    }

    this.setStatus(`${artifact.fileName || artifact.name} · ${new Date(artifact.createdAt).toLocaleString()}`);
    this.dispatchEvent(new CustomEvent("artifact-loaded", {
      detail: { artifact },
      bubbles: true,
      composed: true
    }));
    return artifact;
  }

  async loadGitHubArtifact(artifactId) {
    try {
      const id = String(artifactId || "").trim();
      if (!/^\d+$/.test(id)) {
        throw new TypeError("A numeric GitHub artifact ID is required.");
      }

      this.repository = this.getAttribute("repository") || DEFAULT_REPOSITORY;
      const [owner, repository] = this.repository.split("/");
      if (!owner || !repository) {
        throw new Error("The repository attribute must use owner/repository format.");
      }

      this.setStatus(t("artifact.downloading"));
      const metadataUrl = `${GITHUB_API}/repos/${owner}/${repository}/actions/artifacts/${id}`;
      console.log("Artifact metadata URL:", metadataUrl);
      const metadataResponse = await fetch(metadataUrl, { headers: API_HEADERS });

      if (!metadataResponse.ok) {
        throw new Error(`GitHub API: ${metadataResponse.status} ${metadataResponse.statusText}`);
      }

      const metadata = await metadataResponse.json();
      if (metadata.expired) throw new Error(t("artifact.expired"));

      const sessionId = sessionStorage.getItem("obm_session_id");

      if (!sessionId) {
        throw new Error("GitHub authentication required.");
      }

      const response = await fetch(`${RUNNER_URL}/artifacts/${id}/download`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OBM-Session": sessionId
        },
        body: JSON.stringify({ session_id: sessionId })
      });

      if (!response.ok) {
        throw new Error(`Artifact URL request: ${response.status}`);
      }

      const { download_url } = await response.json();

      const zipResponse = await fetch(download_url);

      if (!zipResponse.ok) {
        throw new Error(`Artifact download: ${zipResponse.status}`);
      }

      const zipBuffer = await zipResponse.arrayBuffer();

      const { fileName, content } = await extractIdfFromZip(zipBuffer);
      const artifact = {
        id: `${this.repository}:${metadata.id}`,
        githubArtifactId: metadata.id,
        repository: this.repository,
        name: metadata.name,
        createdAt: metadata.created_at,
        fileName,
        sizeInBytes: metadata.size_in_bytes,
        content,
        source: "github-actions"
      };

      await saveArtifact(artifact);
      this.artifacts = await getArtifacts();
      this.populateSelect(artifact.id);
      await this.loadArtifact(artifact.id);
      return artifact;
    } catch (error) {
      this.handleError(error);
      throw error;
    }
  }

  async deleteSelectedArtifact() {
    if (!this.selectedId) return;
    const id = this.selectedId;
    await deleteArtifact(id);
    this.artifacts = await getArtifacts();
    this.selectedId = null;
    this.populateSelect(null);

    if (this.viewer?.clear) this.viewer.clear();
    try {
      localStorage.removeItem(LAST_SELECTED_KEY);
    } catch {
      // Ignore unavailable localStorage.
    }

    this.setStatus(t("artifact.deleted"));
    this.dispatchEvent(new CustomEvent("artifact-deleted", {
      detail: { id },
      bubbles: true,
      composed: true
    }));
  }

  setStatus(message, isError = false) {
    const status = this.root.querySelector(".status");
    if (!status) return;
    status.textContent = message || "";
    status.classList.toggle("error", isError);
  }

  handleError(error) {
    console.error("OBM artifact viewer:", error);
    this.setStatus(error.message || String(error), true);
    this.dispatchEvent(new CustomEvent("artifact-error", {
      detail: { error },
      bubbles: true,
      composed: true
    }));
  }
}

if (!customElements.get("obm-artifact-viewer")) {
  customElements.define("obm-artifact-viewer", ObmArtifactViewer);
}

export default ObmArtifactViewer;
