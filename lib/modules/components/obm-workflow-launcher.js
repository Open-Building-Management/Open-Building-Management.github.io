import { getSession, getSessionId } from "../obm-oauth.js";
import { t } from "../locales/locales.js";

const RUNNER_URL =
  "https://obm-workflow-runner.alexandrep-cuer.workers.dev";


class ObmWorkflowLauncher extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.editor = null;
    this.geometryYaml = "";
    this.onYamlChange = (event) => {
      this.geometryYaml = event.detail.value;
      this.updateButtonState();
    };
    this.isTyping = false;
    this.onTypingChange = (event) => {
      this.isTyping = event.detail.typing;
      this.updateButtonState();
    };
    this.session = null;
    this.generating = false;
    this.workflowRunUrl = null;
    this.onAuthChanged = () => this.updateSession();
    this.onLocaleChanged = () => this.render();
  }

  updateButtonState() {
    const button = this.root.querySelector(".action");
    if (button) {
      button.disabled =
        !this.session?.github_login ||
        !this.geometryYaml?.trim() ||
        this.generating ||
        this.isTyping;
    }
  }

  connectedCallback() {
    window.addEventListener("obm-auth-changed", this.onAuthChanged);
    document.addEventListener("obm-locale-changed", this.onLocaleChanged);
    this.editor = document.querySelector("geometry-yml-editor");
    if (this.editor) {
      this.geometryYaml = this.editor.value;
      this.isTyping = this.editor.isTyping;
      this.editor.addEventListener("yaml-change", this.onYamlChange);
      this.editor.addEventListener("typing-change", this.onTypingChange);
    } {
      console.warn("Geometry editor not found");
    }
    this.render();
    this.updateSession();
  }

  disconnectedCallback() {
    window.removeEventListener("obm-auth-changed", this.onAuthChanged);
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
    this.editor?.removeEventListener("yaml-change", this.onYamlChange);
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

  async generateIdf() {
    // Évite les doubles clics
    if (this.generating) return;

    // Vérifie la session
    const sessionId = getSessionId();

    if (!sessionId) {
      this.session = null;
      this.render();
      return;
    }

    // Vérifie le contenu YAML
    if (!this.geometryYaml?.trim()) {
      const status = this.root.querySelector(".status");
      if (status) {
        status.textContent = t("workflow.empty_geometry");
      }
      return;
    }

    // Prépare l'interface
    this.generating = true;
    this.workflowRunUrl = null;

    const button = this.root.querySelector(".action");
    const status = this.root.querySelector(".status");

    if (button) button.disabled = true;
    if (status) status.textContent = t("workflow.generating");

    try {
      // Appel du Worker Runner
      const response = await fetch(
        `${RUNNER_URL}/generate-geometry-idf`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            session_id: sessionId,
            geometry_yaml: this.geometryYaml
          })
        }
      );

      // Récupération de la réponse JSON
      const result = await response.json().catch(() => ({}));

      // Gestion des erreurs HTTP
      if (!response.ok) {
        throw new Error(
          result.error || result.message || `HTTP ${response.status}`
        );
      }

      // Le workflow a été lancé
      this.workflowRunUrl = result.html_url || null;

      if (status) {
        status.textContent = t("workflow.success");

        // Ajoute un lien vers GitHub Actions si disponible
        if (this.workflowRunUrl) {
          const link = document.createElement("a");
          link.href = this.workflowRunUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = t("workflow.view_run");

          status.append(" ", link);
        }
      }

      console.info("OBM workflow launched:", result);

    } catch (error) {
      console.error("Unable to launch OBM workflow:", error);

      if (status) {
        status.textContent =
          `${t("workflow.error")} : ${error.message}`;
      }

    } finally {
      this.generating = false;
      this.updateButtonState();
    }
  }

  render() {
    const authenticated = Boolean(this.session?.github_login);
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
          background: #fff;
          color: #222;
          font: inherit;
          cursor: pointer;
        }
        .action:disabled {
          background: #e8e8e8;
          color: #999;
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
            ? t("workflow.authenticated").replace("{login}", this.session.github_login)
            : t("workflow.not_authenticated")}</p>
        </div>
        <button class="action" type="button">
          ${t("workflow.generate_idf")}
        </button>
      </section>
    `;
    this.updateButtonState();
    this.root.querySelector(".action").addEventListener(
      "click",
      () => this.generateIdf()
    );
  }
}

customElements.define("obm-workflow-launcher", ObmWorkflowLauncher);
