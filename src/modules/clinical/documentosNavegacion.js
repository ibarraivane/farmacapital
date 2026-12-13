const LLAVE = "farmacapital_doc_ctx";

/** Abre Documentos médicos y, si viene de una consulta, deja la visita para prellenar. */
export function abrirDocumentos({ citaId, clienteId, clave } = {}) {
  const ctx = {
    citaId: citaId != null ? Number(citaId) : null,
    clienteId: clienteId != null ? Number(clienteId) : null,
    clave: clave || null,
  };
  sessionStorage.setItem(LLAVE, JSON.stringify(ctx));
  const path = "/admin/documentos";
  if (window.location.pathname !== path) {
    window.history.pushState({}, "", path);
  }
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.dispatchEvent(new CustomEvent("farmacapital-documentos"));
}

export function leerContextoDocumentos() {
  try {
    const raw = sessionStorage.getItem(LLAVE);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function limpiarContextoDocumentos() {
  sessionStorage.removeItem(LLAVE);
}
