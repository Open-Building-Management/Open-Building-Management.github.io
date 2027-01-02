import { getSession, getSessionId } from "../obm-oauth.js";
import { t } from "../locales/locales.js";
import { RUNNER_URL, DEFAULT_REPOSITORY } from "../obm-config.js";

const TRACKING_KEY = "obm_workflow_tracking";
const POLL_DELAYS = [3000, 5000, 10000, 20000, 30000];

const API_HEADERS = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28"
};


class ObmWorkflowLauncher extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.editor = null;
    this.artifactViewer = null;
    this.geometryYaml = "";
    this.session = null;
    this.generating = false;
    this.isTyping = false;
    this.activeRun = null;
    this.workflowRunUrl = null;
    this.statusState = null;
    this.pollingToken = null;
    this.pollController = null;
    this.pollTimer = null;
    this.pollWaitResolve = null;

    this.onYamlChange = (event) => {
      this.geometryYaml = event.detail.value;
      this.updateButtonState();
    };
    this.onTypingChange = (event) => {
      this.isTyping = event.detail.typing;
      this.updateButtonState();
    };
    this.onAuthChanged = () => this.updateSession();
    this.onLocaleChanged = () => this.render();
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
    } else {
      console.warn("Geometry editor not found");
    }

    this.artifactViewer = document.querySelector("obm-artifact-viewer");
    this.render();
    this.updateSession();
  }

  disconnectedCallback() {
    window.removeEventListener("obm-auth-changed", this.onAuthChanged);
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
    this.editor?.removeEventListener("yaml-change", this.onYamlChange);
    this.editor?.removeEventListener("typing-change", this.onTypingChange);

    // Stop only the browser-side polling. The GitHub Actions run continues.
    this.pollingToken = null;
    this.pollController?.abort();
    this.pollController = null;
    if (this.pollTimer !== null) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    this.pollWaitResolve?.();
    this.pollWaitResolve = null;
  }

  updateButtonState() {
    const button = this.root.querySelector(".action");
    if (!button) return;

    button.disabled =
      !this.session?.github_login ||
      !this.geometryYaml?.trim() ||
      this.generating ||
      this.isTyping ||
      Boolean(this.activeRun);

    button.textContent = this.activeRun
      ? t("workflow.following")
      : t("workflow.generate_idf");
  }

  setStatus(message, href = null, isError = false) {
    this.statusState = { message, href, isError };
    const status = this.root.querySelector(".status");
    if (!status) return;

    status.replaceChildren();
    status.classList.toggle("error", isError);
    status.append(document.createTextNode(message || ""));

    if (href) {
      const link = document.createElement("a");
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = t("workflow.view_run");
      status.append(" ", link);
    }
  }

  readTracking() {
    try {
      const raw = sessionStorage.getItem(TRACKING_KEY);
      if (!raw) return null;

      const tracking = JSON.parse(raw);
      if (!Number.isSafeInteger(tracking?.run_id) || tracking.run_id <= 0) {
        sessionStorage.removeItem(TRACKING_KEY);
        return null;
      }
      return tracking;
    } catch (error) {
      console.warn("Unable to read workflow tracking state:", error);
      return null;
    }
  }

  saveTracking(tracking) {
    this.activeRun = tracking;
    try {
      sessionStorage.setItem(TRACKING_KEY, JSON.stringify(tracking));
    } catch (error) {
      console.warn("Unable to persist workflow tracking state:", error);
    }
    this.workflowRunUrl = tracking.html_url || null;
    this.updateButtonState();
  }

  clearTracking() {
    this.activeRun = null;
    this.workflowRunUrl = null;
    try {
      sessionStorage.removeItem(TRACKING_KEY);
    } catch {
      // The current page can still complete the workflow without sessionStorage.
    }
    this.updateButtonState();
  }

  async updateSession() {
    try {
      this.session = await getSession();
    } catch (error) {
      console.error("Unable to retrieve OBM session:", error);
      this.session = null;
    }

    this.render();

    const tracking = this.readTracking();
    if (tracking) {
      this.activeRun = tracking;
      this.workflowRunUrl = tracking.html_url || null;

      if (this.session?.github_login) {
        this.startPolling(tracking);
      } else {
        this.setStatus(t("workflow.session_required"), tracking.html_url);
      }
    }
  }

  async generateIdf() {
    if (this.generating || this.activeRun) return;

    const sessionId = getSessionId();
    if (!sessionId) {
      this.session = null;
      this.render();
      return;
    }

    if (!this.geometryYaml?.trim()) {
      this.setStatus(t("workflow.empty_geometry"));
      return;
    }

    this.generating = true;
    this.updateButtonState();
    this.setStatus(t("workflow.generating"));

    try {
      const response = await fetch(`${RUNNER_URL}/generate-geometry-idf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_id: sessionId,
          geometry_yaml: this.geometryYaml
        })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          result.error || result.message || `HTTP ${response.status}`
        );
      }

      // The runner returns workflow_run_id from GitHub's dispatch response.
      // Never guess the run by selecting the most recent workflow execution.
      const runId = Number(result.workflow_run_id);
      if (!Number.isSafeInteger(runId) || runId <= 0) {
        throw new Error(t("workflow.run_id_missing"));
      }

      const tracking = {
        run_id: runId,
        html_url: result.html_url || null,
        started_at: new Date().toISOString()
      };

      this.saveTracking(tracking);
      this.setStatus(t("workflow.polling"), tracking.html_url);
      await this.startPolling(tracking);
    } catch (error) {
      console.error("Unable to launch or follow OBM workflow:", error);
      this.setStatus(
        `${t("workflow.error")} : ${error.message}`,
        this.workflowRunUrl,
        true
      );
    } finally {
      if (!this.activeRun) this.generating = false;
      this.updateButtonState();
    }
  }

  async startPolling(tracking) {
    if (
      this.pollingToken &&
      this.activeRun?.run_id === tracking.run_id
    ) {
      return;
    }

    const token = {};
    this.pollingToken = token;
    this.activeRun = tracking;
    this.generating = true;
    this.updateButtonState();

    let attempt = 0;

    try {
      while (this.isConnected && this.pollingToken === token) {
        const sessionId = getSessionId();
        if (!sessionId) {
          this.setStatus(t("workflow.session_required"), tracking.html_url);
          return;
        }

        const controller = new AbortController();
        this.pollController = controller;

        let response;
        let result;
        try {
          response = await fetch(`${RUNNER_URL}/workflow-status`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              session_id: sessionId,
              run_id: tracking.run_id
            }),
            signal: controller.signal
          });
          result = await response.json().catch(() => ({}));
        } finally {
          if (this.pollController === controller) {
            this.pollController = null;
          }
        }

        if (this.pollingToken !== token || !this.isConnected) return;

        // A newly dispatched run can take a short moment to become visible
        // through the GitHub Actions API.
        if (response.status === 404) {
          this.setStatus(t("workflow.polling"), tracking.html_url);
        } else if (!response.ok) {
          throw new Error(
            result.error || `Workflow status: HTTP ${response.status}`
          );
        } else {
          const run = result.workflow_run;
          if (!run || run.run_id !== tracking.run_id) {
            throw new Error(t("workflow.invalid_status"));
          }

          if (run.status === "completed") {
            if (run.conclusion === "success") {
              try {
                await this.loadWorkflowArtifact(tracking.run_id);
                if (this.pollingToken !== token) return;
                this.setStatus(t("workflow.completed"), tracking.html_url);
              } catch (error) {
                this.setStatus(
                  `${t("workflow.tracking_error")} : ${error.message}`,
                  tracking.html_url,
                  true
                );
              } finally {
                if (this.pollingToken === token) {
                  this.clearTracking();
                }
              }
            } else {
              this.clearTracking();
              this.setStatus(
                `${t("workflow.failed")} (${run.conclusion || "unknown"})`,
                tracking.html_url,
                true
              );
            }
            return;
          }
          this.setStatus(t("workflow.polling"), tracking.html_url);
        }

        const delay = POLL_DELAYS[Math.min(attempt, POLL_DELAYS.length - 1)];
        attempt++;
        await new Promise(resolve => {
          this.pollWaitResolve = resolve;
          this.pollTimer = setTimeout(() => {
            this.pollTimer = null;
            this.pollWaitResolve = null;
            resolve();
          }, delay);
        });
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Unable to follow workflow or load artifact:", error);
        this.setStatus(
          `${t("workflow.tracking_error")} : ${error.message}`,
          tracking.html_url,
          true
        );
      }
      // Keep the tracking record so the next page visit can resume polling.
    } finally {
      if (this.pollingToken === token) {
        this.pollingToken = null;
        this.generating = false;
        this.updateButtonState();
      }
    }
  }

  async loadWorkflowArtifact(runId) {
    const repository = this.getAttribute("repository") || DEFAULT_REPOSITORY;
    const [owner, repo] = repository.split("/");
    if (!owner || !repo) {
      throw new Error("The repository must use owner/repository format.");
    }

    const artifactName = `geometry-idf-${runId}`;
    const params = new URLSearchParams({
      name: artifactName,
      per_page: "100"
    });
    const response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}/actions/runs/${runId}/artifacts?${params}`,
      { headers: API_HEADERS }
    );

    if (!response.ok) {
      throw new Error(
        `Unable to list workflow artifacts: HTTP ${response.status}`
      );
    }

    const result = await response.json();
    const artifact = (result.artifacts || []).find(item =>
      item.name === artifactName && !item.expired
    );

    if (!artifact) {
      throw new Error(t("workflow.artifact_not_found"));
    }

    this.artifactViewer ||= document.querySelector("obm-artifact-viewer");
    if (!this.artifactViewer?.loadGitHubArtifact) {
      throw new Error(t("workflow.viewer_missing"));
    }

    this.setStatus(t("workflow.artifact_loading"), this.workflowRunUrl);
    await this.artifactViewer.loadGitHubArtifact(artifact.id);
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
        .status { margin: 0; color: #555; overflow-wrap: anywhere; }
        .status.error { color: #b42318; }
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
          <p class="status" role="status" aria-live="polite">${authenticated
            ? t("workflow.authenticated").replace("{login}", this.session.github_login)
            : t("workflow.not_authenticated")}</p>
        </div>
        <button class="action" type="button">${t("workflow.generate_idf")}</button>
      </section>
    `;

    this.root.querySelector(".action").addEventListener(
      "click",
      () => this.generateIdf()
    );

    if (this.statusState) {
      this.setStatus(
        this.statusState.message,
        this.statusState.href,
        this.statusState.isError
      );
    }
    this.updateButtonState();
  }
}

customElements.define("obm-workflow-launcher", ObmWorkflowLauncher);
