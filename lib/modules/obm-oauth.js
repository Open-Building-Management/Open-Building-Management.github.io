/*
**************************
OBM OAuth
**************************
*/

import { t } from "./locales/locales.js";

const WORKER_URL =
  "https://obm-workflow-launcher.alexandrep-cuer.workers.dev";

const GITHUB_CLIENT_ID = "Iv23lipGmiqOtX5ijsmb";

const CALLBACK_URL =
  `${window.location.origin}/oauth/callback.html`;

const SESSION_KEY = "obm_session_id";
const STATE_KEY = "obm_oauth_state";
const VERIFIER_KEY = "obm_oauth_code_verifier";

const AUTH_URL = "https://github.com/login/oauth/authorize";


// --------------------------
// Utilities
// --------------------------


function base64UrlEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}


async function sha256(value) {
  const data = new TextEncoder().encode(value);
  return crypto.subtle.digest("SHA-256", data);
}


function randomString(length = 32) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return base64UrlEncode(bytes);
}


export async function post(endpoint, data) {
  const response = await fetch(`${WORKER_URL}/${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(data)
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || t("oauth.oauth_request_failed"));
    error.status = response.status;
    throw error;
  }
  return result;
}


// --------------------------
// Login
// --------------------------

export async function login() {

  const state = randomString();
  const verifier = randomString(32);

  const challenge = base64UrlEncode(
    await sha256(verifier)
  );

  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.setItem(VERIFIER_KEY, verifier);

  const params = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID,
    redirect_uri: CALLBACK_URL,
    scope: "workflow",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256"
  });

  window.location.href = `${AUTH_URL}?${params}`;
}


// --------------------------
// OAuth callback
// --------------------------

export async function completeOAuth() {
  const params = new URLSearchParams(
    window.location.search
  );

  const code = params.get("code");
  const returnedState = params.get("state");
  const oauthError = params.get("error");

  // Nettoyer l'URL pour ne pas conserver le code
  history.replaceState({}, "", window.location.pathname);

  const expectedState =
    sessionStorage.getItem(STATE_KEY);

  const codeVerifier =
    sessionStorage.getItem(VERIFIER_KEY);

  if (!expectedState || returnedState !== expectedState) {
    throw new Error(t("oauth.state_verification_failure"));
  }

  if (oauthError) {
    throw new Error(
      `${t("oauth.github_oauth_failure")} : ${oauthError}`
    );
  }

  if (!code) {
    throw new Error(t("oauth.oauth_code_missing"));
  }

  if (!codeVerifier) {
    throw new Error(t("oauth.pkce_datas_missing"));
  }

  // 1. Échange du code OAuth
  const exchangeResult = await post("exchange", {
    code,
    code_verifier: codeVerifier,
    redirect_uri: CALLBACK_URL
  });

  const sessionId = exchangeResult.session_id;

  if (!sessionId) {
    throw new Error(t("oauth.no_session_id"));
  }
  // Ces données ne sont plus nécessaires
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);

  // 2. Stockage de l'identifiant de session uniquement
  sessionStorage.setItem(SESSION_KEY, sessionId);

  // 3. Vérification de la session
  const userResult = await getSession();
  if (!userResult) {
    throw new Error(t("oauth.session_verification_failure"));
  }
  if (!userResult.ok || !userResult.github_login) {
    throw new Error(t("oauth.unexpected_worker_return"));
  }

  return userResult;
}


// --------------------------
// Session
// --------------------------

export async function getSession() {
  const sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) return null;

  try {
    return await post("whoami", { session_id: sessionId });
  } catch (error) {
    if (error.status === 401) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    throw error;
  }
}


// --------------------------
// Logout
// --------------------------

export async function logout() {
  const sessionId = sessionStorage.getItem(SESSION_KEY);
  if (sessionId) {
    try {
      await post("logout", {
        session_id: sessionId
      });
    } finally {
      sessionStorage.removeItem(SESSION_KEY);
    }
  }
}
