// connexion mixin
export const ConnexionMixin = (Base) => class extends Base {

    get base_url() {
        return (window.OBM_CONFIG?.baseUrl ?? "").replace(/\/+$/, "")
    }

    getUrl(path) {
        return `${this.base_url}/${path.replace(/^\/+/, "")}`
    }

}
