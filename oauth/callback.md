---
layout: oauth
permalink: /oauth/callback.html
---

<script type="module">
  import { completeOAuth, RETURN_URL_KEY } from "{{ '/lib/modules/obm-oauth.js' | relative_url }}";
  import { t, applyLocale } from "{{ '/lib/modules/locales/locales.js' | relative_url }}";

  applyLocale();

  const terminal = document.querySelector("#terminal");
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));

  const line = (status, message, className = "ok") =>
    `<span class="${className}">[${status}]</span> ${escapeHtml(message)}`;

  function notifyParent(payload) {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({
        type: "obm-oauth-result",
        ...payload
      }, window.location.origin);
    }
  }

  function showError(error) {
    terminal.textContent = [
      "[ OK ] " + t("oauth.cli_init"),
      "[ OK ] " + t("oauth.cli_pkce"),
      "[ OK ] " + t("oauth.cli_prepared"),
      "[ OK ] " + t("oauth.cli_received"),
      "[ERR ] " + t("error") + " : " + error.message
    ].join("\\n");
    terminal.classList.add("error");
    notifyParent({ success: false, error: error.message });
    const footer = document.querySelector("#footer");
    const returnUrl = sessionStorage.getItem(RETURN_URL_KEY);
    if (returnUrl) {
      const link = document.createElement("a");
      let destination = "/";
      try {
        const url = new URL(returnUrl, window.location.origin);
        if (url.origin === window.location.origin) destination = url.href;
      } catch {
        // Keep the safe same-origin homepage as the fallback.
      }
      link.href = destination;
      link.textContent = t("oauth.cli_return_to_obm");
      link.addEventListener("click", () => {
        sessionStorage.removeItem(RETURN_URL_KEY);
      }, { once: true });
      footer.replaceChildren(link);
    } else {
      footer.textContent = t("oauth.cli_close_manually");
    }
  }

  terminal.innerHTML = [
    line(" OK ", t("oauth.cli_init")),
    line(" OK ", t("oauth.cli_pkce")),
    line(" OK ", t("oauth.cli_prepared")),
    line(" OK ", t("oauth.cli_received")),
    line("....", t("oauth.cli_exchange"), "wait"),
    line("    ", t("oauth.cli_session")),
    line("    ", t("oauth.cli_verify"))
  ].join("\\n");

  try {
    const user = await completeOAuth();
    terminal.innerHTML = [
      line(" OK ", t("oauth.cli_init")),
      line(" OK ", t("oauth.cli_pkce")),
      line(" OK ", t("oauth.cli_prepared")),
      line(" OK ", t("oauth.cli_received")),
      line(" OK ", t("oauth.cli_exchange")),
      line(" OK ", t("oauth.cli_session")),
      line(" OK ", t("oauth.cli_verify")),
      "",
      line(" OK ", t("oauth.cli_success")),
      escapeHtml(t("oauth.cli_welcome") + " " + user.github_login)
    ].join("\\n");

    notifyParent({
      success: true,
      sessionId: user.session_id,
      user: {
        github_login: user.github_login,
        github_id: user.github_id || null,
        avatar_url: user.avatar_url || user.github_avatar_url || null
      }
    });

    const returnUrl = sessionStorage.getItem(RETURN_URL_KEY);
    if (!window.opener && returnUrl) {
      sessionStorage.removeItem(RETURN_URL_KEY);
      let destination = "/";
      try {
        const url = new URL(returnUrl, window.location.origin);
        if (url.origin === window.location.origin) destination = url.href;
      } catch {
        // Keep the safe same-origin homepage as the fallback.
      }
      document.querySelector("#footer").textContent = t("oauth.cli_returning");
      window.setTimeout(() => window.location.replace(destination), 1200);
    } else {
      document.querySelector("#footer").textContent = t("oauth.cli_closing");
      window.setTimeout(() => window.close(), 1800);
    }
  } catch (error) {
    showError(error);
  }
</script>
