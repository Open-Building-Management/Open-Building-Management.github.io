import { getSession } from "../obm-oauth.js";
import { t } from "../locales/locales.js";

class ObmWorkflowLauncher extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.session = null;
    this.onAuthChanged = () => this.updateSession();
    this.onLocaleChanged = () => this.render();
  }

  connectedCallback() {
    window.addEventListener("obm-auth-changed", this.onAuthChanged);
    document.addEventListener("obm-locale-changed", this.onLocaleChanged);
    this.render();
    this.updateSession();
  }

  disconnectedCallback() {
    window.removeEventListener("obm-auth-changed", this.onAuthChanged);
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
  }

  async updateSession() {
    try {
      this.session = await getSession();
    } catch (error) {
      console.error("Unable to retrieve OBM session:", error);
      this.session = null;
    }
    this.render();
  }

  render() {
    const authenticated = Boolean(this.session?.github_login);
    const account = authenticated
      ? t("workflow.account", "fr").replace("{login}", this.session.github_login)
      : t("workflow.not_authenticated");

    this.root.innerHTML = `
      <style>
        :host { display: block; }
        .panel {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 12px 14px;
          border: 1px solid #d5d5d5;
          border-radius: 4px;
          background: #f7f7f7;
          font: 14px/1.45 Arial, sans-serif;
        }
        .details { min-width: 0; }
        .title { margin: 0 0 3px; font-size: 15px; font-weight: 600; }
        .status { margin: 0; color: #555; }
        .action {
          flex: 0 0 auto;
          padding: 8px 12px;
          border: 1px solid #888;
          border-radius: 4px;
          background: #e8e8e8;
          color: #555;
          font: inherit;
          cursor: not-allowed;
        }
        @media (max-width: 600px) {
          .panel { align-items: stretch; flex-direction: column; }
          .action { width: 100%; }
        }
      </style>
      <section class="panel" aria-label="${t("workflow.panel")}">
        <div class="details">
          <h2 class="title">${t("workflow.title")}</h2>
          <p class="status" role="status">${authenticated
            ? t("workflow.authenticated", "fr").replace("{login}", this.session.github_login)
            : t("workflow.not_authenticated")}</p>
        </div>
        <button class="action" type="button" disabled>
          ${t("workflow.generate_idf")}
        </button>
      </section>
    `;
  }
}

customElements.define("obm-workflow-launcher", ObmWorkflowLauncher);
