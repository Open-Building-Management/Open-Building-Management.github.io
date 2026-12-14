/*
**************************
OBM OAuth
**************************
*/

import { t } from "./locales/locales.js";

const WORKER_URL =
  "https://obm-workflow-launcher.alexandrep-cuer.workers.dev";
const GITHUB_CLIENT_ID = "Iv23lipGmiqOtX5ijsmb";
const CALLBACK_URL = `${window.location.origin}/oauth/callback.html`;

const SESSION_KEY = "obm_session_id";
const STATE_KEY = "obm_oauth_state";
const VERIFIER_KEY = "obm_oauth_code_verifier";
const AUTH_URL = "https://github.com/login/oauth/authorize";

function base64UrlEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function sha256(value) {
  return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
}

function randomString(length = 32) {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(length)));
}

export async function post(endpoint, data) {
  const response = await fetch(`${WORKER_URL}/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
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

function reportStep(onStep, step) {
  onStep?.(step);
}

/*
 * Prepare the PKCE challenge in the OBM window, so the verifier remains
 * in the same sessionStorage context as the dialog that completes OAuth.
 */
export async function prepareLogin({ onStep } = {}) {
  const state = randomString();
  const verifier = randomString(32);
  const challenge = base64UrlEncode(await sha256(verifier));

  sessionStorage.setItem(STATE_KEY, state);
  sessionStorage.setItem(VERIFIER_KEY, verifier);
  reportStep(onStep, "pkce");

  const params = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID,
    redirect_uri: CALLBACK_URL,
    scope: "workflow",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256"
  });

  reportStep(onStep, "waiting");
  return `${AUTH_URL}?${params}`;
}

/* Standalone redirect flow, retained for oauth/test-oauth.html. */
export async function login({ onStep } = {}) {
  window.location.href = await prepareLogin({ onStep });
}

export async function completeOAuth({
  code,
  state,
  error: oauthError,
  errorDescription,
  storeSession = true,
  onStep
} = {}) {
  // Standalone test-page fallback; the modal flow passes callback data from its popup.
  if (code === undefined && state === undefined) {
    const params = new URLSearchParams(window.location.search);
    code = params.get("code");
    state = params.get("state");
    oauthError = params.get("error");
    errorDescription = params.get("error_description");
  }

  const expectedState = sessionStorage.getItem(STATE_KEY);
  const codeVerifier = sessionStorage.getItem(VERIFIER_KEY);

  if (!expectedState || !state || state !== expectedState) {
    throw new Error(t("oauth.state_verification_failure"));
  }

  // The authorization response has been matched to this browser session.
  sessionStorage.removeItem(STATE_KEY);
  sessionStorage.removeItem(VERIFIER_KEY);

  if (oauthError) {
    throw new Error(
      `${t("oauth.github_oauth_failure")} : ${errorDescription || oauthError}`
    );
  }
  if (!code) throw new Error(t("oauth.oauth_code_missing"));
  if (!codeVerifier) throw new Error(t("oauth.pkce_datas_missing"));

  reportStep(onStep, "exchange");
  const exchangeResult = await post("exchange", {
    code,
    code_verifier: codeVerifier,
    redirect_uri: CALLBACK_URL
  });

  const sessionId = exchangeResult.session_id;
  if (!sessionId) throw new Error(t("oauth.no_session_id"));

  reportStep(onStep, "session");
  if (storeSession) setSessionId(sessionId);

  reportStep(onStep, "verification");
  const userResult = await getSession(sessionId);

  if (!userResult) throw new Error(t("oauth.session_verification_failure"));
  if (!userResult.ok || !userResult.github_login) {
    throw new Error(t("oauth.unexpected_worker_return"));
  }

  return { user: userResult, sessionId };
}

export function setSessionId(sessionId) {
  if (!sessionId) throw new Error(t("oauth.no_session_id"));
  sessionStorage.setItem(SESSION_KEY, sessionId);
}

export async function getSession(sessionId = sessionStorage.getItem(SESSION_KEY)) {
  if (!sessionId) return null;
  try {
    return await post("whoami", { session_id: sessionId });
  } catch (error) {
    if (error.status === 401) {
      if (sessionId === sessionStorage.getItem(SESSION_KEY)) {
        sessionStorage.removeItem(SESSION_KEY);
      }
      return null;
    }
    throw error;
  }
}

export async function logout() {
  const sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) return;
  try {
    await post("logout", { session_id: sessionId });
  } finally {
    sessionStorage.removeItem(SESSION_KEY);
  }
}
