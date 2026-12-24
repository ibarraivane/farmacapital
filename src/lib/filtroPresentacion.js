/**
 * Filtros de forma y dosis sobre resultados de búsqueda.
 * La forma sale de la ficha. Si falta, se lee el nombre y la presentación.
 * Un inyectable no entra en Gotas aunque la búsqueda sea de la misma sustancia.
 */

function texto(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const GRUPOS = [
  { id: "pastillas", label: "Pastillas" },
  { id: "jarabe", label: "Jarabe" },
  { id: "gotas", label: "Gotas" },
  { id: "inyectable", label: "Inyectable" },
  { id: "topico", label: "Crema" },
  { id: "aerosol", label: "Aerosol" },
  { id: "supositorio", label: "Óvulos" },
];

/**
 * Orden: primero lo que no se puede confundir.
 * Inyectable antes que gotas. Nasal en aerosol o gotas, nunca en jarabe.
 */
function clasificarTexto(fuente) {
  if (!fuente) return null;
  if (/\b(inyectable|ampolletas?|ampulas?|ampollas?|amps?|intravenos[ao]|frasco ampula|suspension inyectable|polvo para solucion inyectable)\b/.test(fuente)) {
    return "inyectable";
  }
  if (/\b(crema|gel|unguento|pomada|locion)\b/.test(fuente)) return "topico";
  if (/\b(gotas|gotero|oftalm|otic)/.test(fuente)) return "gotas";
  if (/\b(aerosol|spray|inhalador|nebuliz|suspension nasal|solucion nasal)\b/.test(fuente)) return "aerosol";
  if (/\b(ovulos?|supositorios?)\b/.test(fuente)) return "supositorio";
  if (/\b(tabletas?|comprimidos?|capsulas?|grageas?|pildoras?|pastillas?|perlas?)\b/.test(fuente)) return "pastillas";
  if (/\b(jarabes?|suspension(?:es)?(?: oral)?|solucion oral|suero oral)\b/.test(fuente)) return "jarabe";
  return null;
}

export function grupoFormaProducto(p) {
  const forma = texto(p?.forma_farmaceutica);
  const porForma = clasificarTexto(forma);
  if (porForma) return porForma;
  const resto = texto(`${p?.nombre || ""} ${p?.presentacion || ""}`);
  const porResto = clasificarTexto(resto);
  if (porResto) return porResto;
  if (!forma && !resto) return null;
  return "otros";
}

export function etiquetaGrupoForma(id) {
  if (id === "otros") return "Otros";
  return GRUPOS.find((g) => g.id === id)?.label || id;
}

function normalizarDosis(raw) {
  const t = texto(raw).replace(",", ".");
  const combo = t.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|ui|%)/);
  if (combo) return `${combo[1]}/${combo[2]} ${combo[3]}`;
  const por = t.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g)\s*\/\s*(\d+(?:\.\d+)?)?\s*ml/);
  if (por) return por[3] ? `${por[1]} ${por[2]}/${por[3]} ml` : `${por[1]} ${por[2]}/ml`;
  const simple = t.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|ui|%)/);
  if (simple) return `${simple[1]} ${simple[2]}`;
  return null;
}

export function dosisFiltroProducto(p) {
  return normalizarDosis(p?.concentracion) || normalizarDosis(`${p?.nombre || ""} ${p?.presentacion || ""}`);
}

export function opcionesFiltroPresentacion(productos, { forma = "" } = {}) {
  const formas = new Map();
  const dosis = new Map();
  for (const p of productos || []) {
    const f = grupoFormaProducto(p);
    if (f) formas.set(f, (formas.get(f) || 0) + 1);
    if (forma && f !== forma) continue;
    const d = dosisFiltroProducto(p);
    if (d) dosis.set(d, (dosis.get(d) || 0) + 1);
  }
  const ordenForma = [...GRUPOS.map((g) => g.id), "otros"];
  return {
    formas: ordenForma.filter((id) => formas.has(id)).map((id) => ({ id, label: etiquetaGrupoForma(id), n: formas.get(id) })),
    dosis: [...dosis.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "es", { numeric: true }))
      .map(([id, n]) => ({ id, label: id, n })),
  };
}

export function productoPasaFiltroPresentacion(p, { forma = "", dosis = "" } = {}) {
  if (forma && grupoFormaProducto(p) !== forma) return false;
  if (dosis && dosisFiltroProducto(p) !== dosis) return false;
  return true;
}

/** El tablero de equivalentes vuelve a abrir el catálogo: hay que recortar cada sección. */
export function filtrarGrupoPresentacion(grupo, filtro = {}) {
  if (!grupo) return null;
  if (!filtro.forma && !filtro.dosis) return grupo;
  const queda = (p) => productoPasaFiltroPresentacion(p, filtro);
  const coincidenciasDirectas = (grupo.coincidenciasDirectas || []).filter(queda);
  const mismaConfiguracion = (grupo.mismaConfiguracion || []).filter(queda);
  const otroContenido = (grupo.otroContenido || []).filter(queda);
  const otrasPresentaciones = (grupo.otrasPresentaciones || []).filter(queda);
  const total = coincidenciasDirectas.length + mismaConfiguracion.length + otroContenido.length + otrasPresentaciones.length;
  if (!total) return null;
  return {
    ...grupo,
    coincidenciasDirectas,
    mismaConfiguracion,
    otroContenido,
    otrasPresentaciones,
    total,
    mostrados: total,
  };
}
