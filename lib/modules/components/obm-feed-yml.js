import { t } from "../locales/locales.js";

class ObmFeedYml extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.editor = null;
    this.onModelLoad = async () => {
      const select = this.root.querySelector("#model-select");
      const src = select.value;
      await this.loadModel(src);
    };
    this.clearEditor = () => {
      this.editor.cancel();
    };
    this.onLocaleChanged = () => this.render();
    this.render();
  }

  async loadModel(src) {
    const typewriter = this.root.querySelector("#typewriter-toggle").checked;
    try {
      await this.editor.loadModel(src, {
        typewriter: typewriter
      });
    } catch (error) {
      console.error("Unable to load model:", error);
    }
  }

  bindEvents() {
    this.root.querySelector("#load-model")
      .addEventListener("click", this.onModelLoad);
    this.root.querySelector("#clear")
      .addEventListener("click", this.clearEditor);
  }

  connectedCallback() {
    document.addEventListener("obm-locale-changed", this.onLocaleChanged);
    this.editor = document.querySelector("geometry-yml-editor");
    this.bindEvents();
  }

  disconnectedCallback() {
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
    this.root.querySelector("#load-model")
      .removeEventListener("click", this.onModelLoad);
    this.root.querySelector("#clear")
      .removeEventListener("click", this.clearEditor);
  }

  render() {
    const template = document.getElementById("feed-yml-css");
    const cssLink = template.content.querySelector("link").cloneNode(true);
    this.root.innerHTML = `
      <div class="model-loader">
        <select id="model-select">
          <option value="/models/container-like.yml">container office</option>
          <option value="/models/two-slope-roof.yml">two-slope roof home</option>
        </select>
        <button id="load-model" type="button">
          ${t("feed.load")}
        </button>
        <button id="clear" type="button">
          ${t("feed.clear")}
        </button>
        <label class="switch-label">
          <span>${t("feed.typewrite")}</span>
          <span class="switch">
            <input id="typewriter-toggle" type="checkbox">
            <span class="slider"></span>
          </span>
        </label>
      </div>
    `;
    this.root.prepend(cssLink);
    this.bindEvents();
  }
}

customElements.define("obm-feed-yml", ObmFeedYml);
