import {
  getSession,
  logout,
  storeSession,
  CLI_URL,
  RETURN_URL_KEY
} from "../obm-oauth.js";

import { getLocale, setLocale, t } from "../locales/locales.js";


/**
 * Reusable GitHub login control.
 * The component owns the OAuth popup flow; session handling remains in obm-oauth.js.
 */
class ObmLogin extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.oauthPopup = null;
    this.onAuthChanged = () => this.updateSession();
    this.onLocaleChanged = () => this.render();
    this.render();
  }

  connectedCallback() {
    window.addEventListener("obm-auth-changed", this.onAuthChanged);
    document.addEventListener("obm-locale-changed", this.onLocaleChanged);
    this.updateSession();
  }

  disconnectedCallback() {
    window.removeEventListener("obm-auth-changed", this.onAuthChanged);
    document.removeEventListener("obm-locale-changed", this.onLocaleChanged);
  }

  render() {
    const label = t("oauth.authorize_with_github", getLocale());
    const isLink = this.getAttribute("variant") === "link";

    this.root.innerHTML = `
      <style>
        :host { display: inline-block; }
        :host([hidden]) { display: none; }
        button {
          padding: 5px 9px;
          color: #fff;
          background: #222;
          border: 1px solid #777;
          border-radius: 4px;
          cursor: pointer;
          font: 13px Arial, sans-serif;
        }
        button:hover { background: #444; }
        button.link {
          padding: 0;
          color: inherit;
          background: none;
          border: 0;
          border-radius: 0;
          font: inherit;
          text-decoration: underline;
        }
        button.link:hover { background: none; }
      </style>
      <button class="${isLink ? "link" : ""}" type="button">${label}</button>
    `;

    this.root.querySelector("button")
      .addEventListener("click", () => this.openOAuthPopup());
  }

  async updateSession() {
    try {
      const session = await getSession();
      this.hidden = !!session;
    } catch (error) {
      console.error("Unable to retrieve OBM session:", error);
      this.hidden = false;
    }
  }

  openOAuthPopup() {
    if (this.oauthPopup && !this.oauthPopup.closed) {
      this.oauthPopup.focus();
      return;
    }

    const popup = window.open(
      CLI_URL,
      "obm-github-oauth",
      "popup=yes,width=760,height=620,resizable=yes,scrollbars=yes"
    );

    if (!popup) {
      // Continue the OAuth flow in this tab when popups are blocked.
      sessionStorage.setItem(RETURN_URL_KEY, window.location.href);
      window.location.assign(CLI_URL);
      return;
    }

    this.oauthPopup = popup;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearInterval(closeCheck);
      if (this.oauthPopup === popup) this.oauthPopup = null;
    };

    const onMessage = event => {
      if (
        event.origin !== window.location.origin ||
        event.source !== popup ||
        event.data?.type !== "obm-oauth-result"
      ) {
        return;
      }

      if (event.data.success) {
        try {
          storeSession(event.data.sessionId, event.data.user);
        } catch (error) {
          console.error("Unable to store the OBM session:", error);
        }
      } else {
        console.error("GitHub authentication failed:", event.data.error);
      }

      cleanup();
    };

    window.addEventListener("message", onMessage);

    const closeCheck = window.setInterval(() => {
      if (popup.closed) cleanup();
    }, 500);

    popup.focus();
  }
}

customElements.define("obm-login", ObmLogin);

class ObmSiteNav extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.session = null;
    this.resizeObserver = null;
    this.onAuthChanged = () => this.updateAccount();
    this.render();
    this.updateAccount();
    window.addEventListener("obm-auth-changed", this.onAuthChanged);
    document.addEventListener("obm-locale-changed", () => this.render());
  }

  disconnectedCallback() {
    this.resizeObserver?.disconnect();
    window.removeEventListener("obm-auth-changed", this.onAuthChanged);
  }

  render() {
    const locale = getLocale();
    this.root.innerHTML = `
      <style>
        :host { display: block; }
        nav {
          position: fixed; z-index: 1000; top: 0; left: 0; right: 0;
          min-height: 40px; padding: 0 12px; box-sizing: border-box;
          display: flex; align-items: center; gap: 16px;
          background: #000; color: #fff; font: 16px Arial, sans-serif;
        }
        a { color: #fff; text-decoration: none; }
        .logo { display: flex; align-items: center; flex: 0 0 auto; }
        .logo img { display: block; height: 40px; width: auto; }
        .toggle {
          display: none; margin-left: auto; padding: 6px 9px;
          color: #fff; background: transparent; border: 1px solid #888;
          border-radius: 4px; font-size: 20px; cursor: pointer;
        }
        .links { display: flex; align-items: center; gap: 20px; }
        .links a { padding: 10px 0; }
        .brand { margin-left: auto; white-space: nowrap; font-weight: bold; }
        .account {
          display: flex;
          align-items: center;
          gap: 8px;
          white-space: nowrap;
        }
        .account button {
          padding: 5px 9px;
          color: #fff;
          background: #222;
          border: 1px solid #777;
          border-radius: 4px;
          cursor: pointer;
          font-size: 13px;
        }
        .account button:hover {
          background: #444;
        }
        .user-label {
          font-size: 13px;
        }
        .language { color: #fff; background: #222; border: 1px solid #777; padding: 4px; }
        @media (max-width: 800px) {
          nav { flex-wrap: wrap; padding-bottom: 0; }
          .toggle { display: block; }
          .links {
            display: none;
            order: 3;
            flex: 0 0 100%;
            align-items: flex-start;
            flex-direction: column;
            gap: 0;
            padding: 0 0 8px 56px;
          }
          .links.open { display: flex; }
          .brand { display: none; }
          .language { margin-left: 0; }
        }
      </style>
      <nav aria-label="${t("nav.main", locale)}">
        <a class="logo" aria-label="${t("nav.home", locale)}">
          <img src="${window.OBM_CONFIG.logoUrl}" alt="OBM">
        </a>
        <button class="toggle" type="button" aria-expanded="false" aria-controls="site-links" aria-label="${t("nav.menu", locale)}">☰</button>
        <div class="links" id="site-links">
          <a class="bios">BIOS</a>
          <a class="hvac">${t("nav.gallery", locale)}</a>
        </div>
        <div class="brand">Open Building Management</div>
        <div class="account">
        <obm-login></obm-login>
        <span class="user-label" hidden></span>
        <button class="logout-button" type="button" hidden>
          Logout
        </button>
        </div>
        <label><span class="visually-hidden">${t("language", locale)}</span>
          <select class="language" aria-label="${t("language", locale)}">
            <option value="fr" ${locale === "fr" ? "selected" : ""}>Français</option>
            <option value="en" ${locale === "en" ? "selected" : ""}>English</option>
          </select>
        </label>
      </nav>
      <style>
        .visually-hidden {
          position: absolute;
          width: 1px; height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0, 0, 0, 0);
          white-space: nowrap;
          border: 0;
        }
      </style>`;
    const baseUrl = this.getAttribute('base-url') || '';
    this.root.querySelector(".logo").setAttribute(
      "href",
      `${baseUrl}/`
    );
    this.root.querySelector(".bios").setAttribute(
      "href",
      `${baseUrl}/${locale}/bios`
    );
    const galleryUrl = this.getAttribute('gallery-url') || '';
    this.root.querySelector(".hvac").setAttribute(
      "href",
      galleryUrl
    );
    const button = this.root.querySelector(".toggle");
    const links = this.root.querySelector(".links");
    button.addEventListener("click", () => {
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      links.classList.toggle("open", !expanded);
    });
    links.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        button.setAttribute("aria-expanded", "false");
        links.classList.remove("open");
      });
    });
    // gestion du changement de la langue
    this.root.querySelector(".language").addEventListener("change", event => {
      const newLocale = event.target.value;
      // Met à jour la langue de l'interface
      setLocale(newLocale);
      // Vérifie si la page possède des versions traduites
      const translatedUrl = document.documentElement.getAttribute(
        `data-lang-${newLocale}`
      );
      if (translatedUrl) {
        window.location.href = translatedUrl;
        return;
      }
      this.updateAccountUI();
    });

    // GitHub authentication
    this.root.querySelector(".logout-button")
      .addEventListener("click", async () => {
        try {
          await logout();
        } catch (error) {
          console.error("Erreur lors de la déconnexion :", error);
        } finally {
          this.session = null;
          this.updateAccountUI();
        }
      });
    const nav = this.root.querySelector("nav");
    // Déconnecte l'ancien observer
    this.resizeObserver?.disconnect();
    // initialise immédiatement la hauteur
    this.style.height = `${nav.offsetHeight}px`;
    // Observe la nouvelle navigation
    this.resizeObserver = new ResizeObserver(() => {
      this.style.height = `${nav.offsetHeight}px`;
    });
    this.resizeObserver.observe(nav);
  }

  async updateAccount() {
    try {
      this.session = await getSession();
      this.updateAccountUI();
    } catch (error) {
      console.error("Unable to retrieve OBM session:", error);
    }
  }

  updateAccountUI() {
    const logoutButton = this.root.querySelector(".logout-button");
    const userLabel = this.root.querySelector(".user-label");

    if (!logoutButton || !userLabel) return;

    const connected = !!this.session;

    logoutButton.hidden = !connected;
    userLabel.hidden = !connected;

    if (connected) {
      userLabel.textContent = this.session.github_login;
    }
  }
}
customElements.define("obm-site-nav", ObmSiteNav);

class ObmSiteFooter extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.render();
    document.addEventListener("obm-locale-changed", () => this.render());
  }

  render() {
    const anneeActuelle = new Date().getFullYear();
    this.root.innerHTML = `
      <style>
        :host { display: block; font-family: Arial, sans-serif; color: #111; }
        .spacer { display: flex; align-items: flex-end; gap: 24px; height: 300px; }
        .swatches { width: 300px; height: 300px; flex: 0 1 300px; }
        .white { width: auto; max-width: 100%; height: 300px; object-fit: contain; object-position: bottom left; }
        footer { display: grid; grid-template-columns: 2fr 1fr; gap: 24px; }
        h5 { margin: 1em 0; font-size: 1.1em; }
        hr { border: 0; border-top: 1px solid #ddd; }
        p { line-height: 1.5; }
        @media (max-width: 600px) {
          .spacer { height: auto; min-height: 120px; }
          .white { height: 120px; }
          footer { grid-template-columns: 1fr; gap: 0; }
        }
      </style>
      <div class="spacer" aria-hidden="true">
        <svg class="swatches" viewBox="0 0 300 300">
          <g transform="translate(0,264)">
            <rect fill="#60EBE4" y="0" x="0" width="18" height="18"></rect>
            <rect fill="#9E62E1" y="0" x="36" width="18" height="18"></rect>
            <rect fill="#FFC000" y="0" x="72" width="18" height="18"></rect>
            <rect fill="#FC70E1" y="0" x="108" width="18" height="18"></rect>
          </g>
        </svg>
        <img class="white" src="${window.OBM_CONFIG.whiteUrl}" alt="">
      </div>
      <footer>
        <section>
          <h5><strong>Open Building Management SAS © ${anneeActuelle}</strong></h5><hr>
          <p>8, rue Bardoux<br>63000 Clermont-Ferrand</p>
        </section>
        <section>
          <h5><strong>${t("footer.contact")}</strong></h5><hr>
          <p>06 62 21 74 08</p>
        </section>
      </footer>`;
  }
}
customElements.define("obm-site-footer", ObmSiteFooter);
