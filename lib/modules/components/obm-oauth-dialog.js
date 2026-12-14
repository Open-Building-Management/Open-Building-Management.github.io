import { completeOAuth, prepareLogin } from "../obm-oauth.js";
import { getLocale, t } from "../locales/locales.js";

const STEPS = ["initialization", "pkce", "waiting", "exchange", "session", "verification"];

class ObmOauthDialog extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.popup = null;
    this.activeStep = "initialization";
    this.completedSteps = new Set(["initialization"]);
    this.errorMessage = "";
    this.status = "waiting";
    this.onMessage = this.onMessage.bind(this);
    this.onLocaleChanged = () => this.render();
    this.render();
    document.addEventListener("obm-locale-changed", this.onLocaleChanged);
  }

  disconnectedCallback() {
    window.removeEventListener("message", this.onMessage);
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
    this.popup?.close();
  }

  render() {
    const locale = getLocale();
    const isOpen = this.root.querySelector("dialog")?.open;
    const steps = STEPS.map(step => {
      const done = this.completedSteps.has(step);
      const current = this.activeStep === step && !done && !this.errorMessage;
      const marker = done ? "[ OK ]" : current ? "[....]" : "[    ]";
      return `<li class="${done ? "done" : current ? "current" : ""}"><span>${marker}</span> ${t(`oauth.steps.${step}`, locale)}</li>`;
    }).join("");

    this.root.innerHTML = `
      <style>
        :host { font-family: Arial, sans-serif; }
        dialog {
          width: min(560px, calc(100vw - 36px)); box-sizing: border-box;
          padding: 22px 24px; border: 1px solid #444; border-radius: 8px;
          color: #ddd; background: #101214; box-shadow: 0 18px 60px #0008;
          font: 14px/1.5 ui-monospace, SFMono-Regular, Consolas, monospace;
        }
        dialog::backdrop { background: #0009; }
        header { display:flex; align-items:center; justify-content:space-between; gap:16px; }
        h2 { margin:0; color:#fff; font: bold 16px Arial,sans-serif; }
        .close { border:0; color:#aaa; background:transparent; font-size:22px; cursor:pointer; }
        ol { list-style:none; padding:0; margin:22px 0 18px; }
        li { display:flex; gap:10px; white-space:pre-wrap; margin:5px 0; color:#777; }
        li span { flex:0 0 54px; }
        li.done { color:#7ee787; }
        li.current { color:#e6edf3; }
        .message { margin:0; color:#9da7b3; white-space:pre-wrap; }
        .error { color:#ff7b72; }
      </style>
      <dialog aria-labelledby="oauth-title">
        <header><h2 id="oauth-title">${t("oauth.title", locale)}</h2>
          <button class="close" type="button" aria-label="${t("oauth.close", locale)}">×</button>
        </header>
        <ol aria-live="polite">${steps}</ol>
        <p class="message ${this.errorMessage ? "error" : ""}"></p>
      </dialog>`;

    const dialog = this.root.querySelector("dialog");
    this.root.querySelector(".close").addEventListener("click", () => this.close());
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      this.close();
    });
    this.root.querySelector(".message").textContent =
      this.errorMessage || t(this.status === "success" ? "oauth.success" : "oauth.waiting_for_authorization", locale);
    if (isOpen) dialog.showModal();
  }

  async open() {
    this.activeStep = "initialization";
    this.completedSteps = new Set(["initialization"]);
    this.errorMessage = "";
    this.status = "waiting";
    this.render();
    this.root.querySelector("dialog").showModal();

    /*
     * Open synchronously from the user gesture to avoid popup blockers.
     * The popup is then sent directly to GitHub: OBM's test and callback
     * pages are never displayed as intermediate screens.
     */
    const language = getLocale();
    const width = 620;
    const height = 720;
    const left = Math.max(0, window.screenX + (window.outerWidth - width) / 2);
    const top = Math.max(0, window.screenY + (window.outerHeight - height) / 2);
    this.popup = window.open("about:blank", "obm-github-oauth",
      `popup=yes,width=${width},height=${height},left=${left},top=${top}`);

    if (!this.popup) {
      this.fail(t("oauth.popup_blocked", language));
      return;
    }

    window.addEventListener("message", this.onMessage);
    this.popup.document.title = "OBM — GitHub authorization";
    this.popup.document.body.textContent = "Redirecting to GitHub…";

    try {
      const authorizationUrl = await prepareLogin({
        onStep: step => this.markStep(step)
      });
      if (!this.popup || this.popup.closed) {
        this.fail(t("oauth.popup_closed", language));
        return;
      }
      this.popup.location.href = authorizationUrl;
      this.popup.focus();
    } catch (error) {
      this.fail(error.message || t("oauth.unknown_error", language));
    }
  }

  async onMessage(event) {
    if (event.origin !== window.location.origin || event.source !== this.popup) return;
    const data = event.data;
    if (!data || data.channel !== "obm-oauth" || data.type !== "authorization-response") return;

    try {
      const { user, sessionId } = await completeOAuth({
        code: data.code,
        state: data.state,
        error: data.error,
        errorDescription: data.errorDescription,
        onStep: step => this.markStep(step)
      });

      this.completedSteps = new Set(STEPS);
      this.status = "success";
      this.activeStep = "";
      this.render();
      this.dispatchEvent(new CustomEvent("authenticated", {
        bubbles: true,
        composed: true,
        detail: { user, sessionId }
      }));
    } catch (error) {
      this.fail(error.message || t("oauth.unknown_error"));
    } finally {
      this.popup?.close();
      this.popup = null;
      window.removeEventListener("message", this.onMessage);
    }
  }

  markStep(step) {
    const index = STEPS.indexOf(step);
    if (index < 0) return;
    for (const previous of STEPS.slice(0, index)) this.completedSteps.add(previous);
    this.activeStep = step;
    this.render();
  }

  fail(message) {
    this.errorMessage = message;
    this.status = "error";
    this.render();
    window.removeEventListener("message", this.onMessage);
    this.popup?.close();
    this.popup = null;
  }

  close() {
    window.removeEventListener("message", this.onMessage);
    this.popup?.close();
    this.popup = null;
    this.root.querySelector("dialog")?.close();
  }
}

customElements.define("obm-oauth-dialog", ObmOauthDialog);
