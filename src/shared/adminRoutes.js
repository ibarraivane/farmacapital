/**
 * Rutas públicas del panel (/admin/…) ↔ ids internos de navegación (NAV_ITEMS).
 * Slugs legibles en español; se aceptan alias técnicos (p. ej. pos, cons, dash).
 */

const SLUG_TO_PAGE = {
  consultorio: "cons",
  cons: "cons",
  "punto-de-venta": "pos",
  pos: "pos",
  ventas: "dash",
  dash: "dash",
  expedientes: "exp_dr",
  exp_dr: "exp_dr",
  recetas: "rec_dr",
  rec_dr: "rec_dr",
  documentos: "doc_dr",
  doc_dr: "doc_dr",
  "mi-consultorio": "cons_dr",
  cons_dr: "cons_dr",
  "agenda-consultas": "agenda",
  agenda: "agenda",
  consulta: "consulta",
  expediente: "expediente",
  transacciones: "dash",
  trans: "dash",
  "pedidos-online": "ped_online",
  ped_online: "ped_online",
  "lo-que-buscan": "ped_mostrador",
  ped_mostrador: "ped_mostrador",
  cotizaciones: "cotiz",
  cotiz: "cotiz",
  "sinonimos-de-busqueda": "sinonimos",
  sinonimos: "sinonimos",
  inventario: "inv",
  "ingreso-inventario": "inv",
  recibir: "recibir",
  "recibir-mercancia": "recibir",
  manual: "ayuda",
  ayuda: "ayuda",
  /** Cobro de consultas vive en POS → pestaña Consultas (sin módulo aparte). */
  "cobrar-consulta": "pos",
  cons_cobro: "pos",
  /** Slugs técnicos (manifest PWA, enlaces directos) */
  inv: "inv",
  caja: "caja",
  resenas: "resenas",
};

/** Slug canónico en la barra de direcciones para cada módulo (solo los que pediste + cobrar consulta). */
const PAGE_TO_SLUG = {
  cons: "consultorio",
  insumos_cons: "consultorio/insumos",
  pos: "punto-de-venta",
  dash: "ventas",
  exp_dr: "expedientes",
  rec_dr: "recetas",
  doc_dr: "documentos",
  cons_dr: "mi-consultorio",
  agenda: "agenda-consultas",
  consulta: "consulta",
  expediente: "expediente",
  ped_online: "pedidos-online",
  ped_mostrador: "lo-que-buscan",
  cotiz: "cotizaciones",
  sinonimos: "sinonimos-de-busqueda",
  inv: "inventario",
  recibir: "recibir",
  ayuda: "manual",
  resenas: "resenas",
};

/**
 * @param {string} pathname ej. /admin/consultorio, /consultorio o /admin
 * @returns {string|null} id de página o null → usar sesión/default
 */
export function adminPathnameToPageId(pathname) {
  const raw = String(pathname || "").replace(/\/+$/, "") || "/";
  if (/^\/(?:admin\/)?consultorio\/insumos$/i.test(raw)) return "insumos_cons";
  let p = raw;
  if (!/^\/admin(\/|$)/i.test(p)) {
    const seg0 = p.split("/").filter(Boolean)[0]?.toLowerCase();
    if (seg0 && SLUG_TO_PAGE[seg0]) {
      p = `/admin/${seg0}`;
    }
  }
  const seg = p
    .replace(/^\/admin\/?/i, "")
    .split("/")
    .filter(Boolean)[0]
    ?.toLowerCase();
  if (!seg) return null;
  return SLUG_TO_PAGE[seg] ?? null;
}

/**
 * @param {string} pageId ej. cons, pos
 * @param {{citaId?: number|string, clienteId?: number|string}} [opts] «consulta»: /admin/consulta/:citaId · «expediente»: /admin/expediente/:clienteId
 * @returns {string} ruta bajo /admin (sin host)
 */
export function pageIdToAdminPath(pageId, opts = {}) {
  if (!pageId) return "/admin";
  if (pageId === "consulta" && opts?.citaId != null && opts.citaId !== "") {
    return `/admin/consulta/${encodeURIComponent(String(opts.citaId))}`;
  }
  if (pageId === "expediente" && opts?.clienteId != null && opts.clienteId !== "") {
    return `/admin/expediente/${encodeURIComponent(String(opts.clienteId))}`;
  }
  const slug = PAGE_TO_SLUG[pageId];
  if (slug) return `/admin/${slug}`;
  return `/admin/${encodeURIComponent(pageId)}`;
}

/** /admin/consulta/123 → 123 (número) o null. */
export function adminPathnameToCitaId(pathname) {
  const m = String(pathname || "").match(/^\/admin\/consulta\/(\d+)\/?$/i);
  return m ? Number(m[1]) : null;
}

/** /admin/expediente/123 → 123 (número) o null. */
export function adminPathnameToClienteId(pathname) {
  const m = String(pathname || "").match(/^\/admin\/expediente\/(\d+)\/?$/i);
  return m ? Number(m[1]) : null;
}

/** Si la URL legible es transacciones, abrir Dashboard en esa pestaña. */
export function pathnameSuggestsDashTab(pathname) {
  const p = String(pathname || "").toLowerCase();
  if (p.includes("transacciones") || p.endsWith("/trans")) return "transacciones";
  return null;
}

/** Si la URL legible es “cobrar consulta”, abrir POS en pestaña Consultas. */
export function pathnameSuggestsPosTab(pathname) {
  const p = String(pathname || "").toLowerCase();
  if (p.includes("cobrar-consulta")) return "consultas";
  return null;
}
