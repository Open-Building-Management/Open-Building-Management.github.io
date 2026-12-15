---
layout: oauth
permalink: /oauth/cli.html
---

<script type="module">
  import { prepareOAuthLogin, RETURN_URL_KEY } from "{{ '/lib/modules/obm-oauth.js' | relative_url }}";
  import { t, applyLocale } from "{{ '/lib/modules/locales/locales.js' | relative_url }}";

  applyLocale();

  const terminal = document.querySelector("#terminal");
  const line = (status, message, className = "ok") =>
    `<span class="${className}">[${status}]</span> ${message}`;

  function showError(error) {
    terminal.textContent += "\\n[ERR ] " + t("error") + " : " + error.message;
    terminal.classList.add("error");
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({
        type: "obm-oauth-result",
        success: false,
        error: error.message
      }, window.location.origin);
    }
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
      document.querySelector("#footer").replaceChildren(link);
    }
  }

  terminal.innerHTML = line("....", t("oauth.cli_init"), "wait");

  try {
    const authorizationUrl = await prepareOAuthLogin();
    terminal.innerHTML = [
      line(" OK ", t("oauth.cli_init")),
      line(" OK ", t("oauth.cli_pkce")),
      line(" OK ", t("oauth.cli_prepared")),
      line("....", t("oauth.cli_waiting"), "wait")
    ].join("\\n");
    window.location.replace(authorizationUrl);
  } catch (error) {
    showError(error);
  }
</script>
