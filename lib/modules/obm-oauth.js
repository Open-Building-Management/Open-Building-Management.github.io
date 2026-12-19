/*
**************************
OBM OAuth
**************************
*/

import { t } from "./locales/locales.js";

const WORKER_URL =
  "https://obm-oauth.alexandrep-cuer.workers.dev";

const GITHUB_CLIENT_ID = "Iv23lipGmiqOtX5ijsmb";

const CALLBACK_URL = new URL(
  window.OBM_CONFIG.callbackUrl,
  window.location.origin
).href;

export const CLI_URL = new URL(
  window.OBM_CONFIG.cliUrl,
  window.location.origin
).href;

const SESSION_KEY = "obm_session_id";
const PROFILE_KEY = "obm_github_profile";
const STATE_KEY = "obm_oauth_state";
const VERIFIER_KEY = "obm_oauth_code_verifier";
export const RETURN_URL_KEY = "obm_oauth_return_url";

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

export async function prepareOAuthLogin() {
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
    state,
    code_challenge: challenge,
    code_challenge_method: "S256"
  });

  return `${AUTH_URL}?${params}`;
}


export async function login() {
  window.location.href = await prepareOAuthLogin();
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

  // 2. Stockage de l’identifiant de session et réinitialisation du profil cache
  sessionStorage.removeItem(PROFILE_KEY);
  sessionStorage.setItem(SESSION_KEY, sessionId);

  // 3. Vérification de la session
  const userResult = await getSession();
  if (!userResult) {
    throw new Error(t("oauth.session_verification_failure"));
  }
  if (!userResult.ok || !userResult.github_login) {
    throw new Error(t("oauth.unexpected_worker_return"));
  }

  return { ...userResult, session_id: sessionId };
}


// --------------------------
// Session
// --------------------------

export async function getSession() {
  const sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) return null;

  // Restore the account UI immediately after a page refresh.
  const cachedProfile = sessionStorage.getItem(PROFILE_KEY);
  if (cachedProfile) {
    try {
      return { ok: true, ...JSON.parse(cachedProfile) };
    } catch {
      sessionStorage.removeItem(PROFILE_KEY);
    }
  }

  // Compatibility path for sessions created before profile caching.
  try {
    const user = await post("whoami", { session_id: sessionId });
    if (!user?.ok || !user.github_login) {
      throw new Error(t("oauth.unexpected_worker_return"));
    }

    sessionStorage.setItem(PROFILE_KEY, JSON.stringify({
      github_login: user.github_login,
      avatar_url: user.avatar_url || user.github_avatar_url || null
    }));

    return user;
  } catch (error) {
    if (error.status === 401) {
      clearSession();
      return null;
    }
    throw error;
  }
}

export function getSessionId() {
  return sessionStorage.getItem(SESSION_KEY);
}

/**
 * Store the opaque session identifier and the non-sensitive GitHub profile.
 */
export function storeSession(sessionId, user) {
  if (!sessionId || !user?.github_login) {
    throw new Error(t("oauth.unexpected_worker_return"));
  }

  sessionStorage.setItem(SESSION_KEY, sessionId);
  sessionStorage.setItem(PROFILE_KEY, JSON.stringify({
    github_login: user.github_login,
    avatar_url: user.avatar_url || user.github_avatar_url || null
  }));
  window.dispatchEvent(new CustomEvent("obm-auth-changed"));
}

/**
 * Clear the local session and its non-sensitive cached profile.
 * Call this when a protected Worker request reports an expired session.
 */
export function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(PROFILE_KEY);
  window.dispatchEvent(new CustomEvent("obm-auth-changed"));
}


// --------------------------
// Logout
// --------------------------

export async function logout() {
  const sessionId = sessionStorage.getItem(SESSION_KEY);
  try {
    if (sessionId) {
      await post("logout", { session_id: sessionId });
    }
  } finally {
    clearSession();
  }
}
