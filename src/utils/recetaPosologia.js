/**
 * Posología de la receta: frase indicada (RIS art. 30), cantidad a surtir y duración en días.
 * El verbo depende de la vía; la doctora puede editar la frase.
 */

const norm = (t) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

/** @returns {"oral"|"topica"|"oftalmica"|"otica"|"inyectable"|"inhalada"|"nasal"|"sublingual"} */
export function viaCategoria({ via, forma_farmaceutica: forma, medicamento } = {}) {
  const v = norm(via);
  const f = norm(`${forma || ""} ${medicamento || ""}`);
  const s = `${v} ${f}`;
  if (/oftalm|ocular|ojo/.test(s)) return "oftalmica";
  if (/otic|oido/.test(s)) return "otica";
  if (/inyect|intramusc|intraven|subcutan|ampolleta|jeringa/.test(s)) return "inyectable";
  if (/inhal|aerosol|nebuliz|inhalador/.test(s)) return "inhalada";
  if (/nasal|nariz/.test(s)) return "nasal";
  if (/sublingual/.test(s)) return "sublingual";
  if (/topic|cutane|crema|gel\b|ungu|pomada|locion|champu|spray cutaneo/.test(s)) return "topica";
  return "oral";
}

export const VERBO_POR_VIA = {
  oral: "Tomar",
  topica: "Aplicar",
  oftalmica: "Aplicar",
  otica: "Aplicar",
  inyectable: "Aplicar",
  inhalada: "Inhalar",
  nasal: "Aplicar",
  sublingual: "Colocar",
};

export function frecuenciaLegible(frec) {
  const t = String(frec || "").trim();
  if (!t) return "";
  const m = norm(t).match(/^c\/?\s*(\d+)\s*(h|hr|hrs|horas?)$/);
  if (m) return `cada ${m[1]} horas`;
  const n = norm(t);
  if (/dosis unica/.test(n)) return "en dosis única";
  if (/^si hay|^si |en caso/.test(n)) return t.toLowerCase();
  return t;
}

export function duracionLegible(dur) {
  const t = String(dur || "").trim();
  if (!t) return "";
  const n = norm(t);
  if (/continu/.test(n)) return "de forma continua";
  if (/^durante|^por /.test(n)) return t;
  return `durante ${t}`;
}

/** Días de tratamiento a partir de «7 días», «2 semanas», «1 mes». null si es continuo o no se entiende. */
export function duracionEnDias(dur) {
  const n = norm(dur);
  if (!n || /continu/.test(n)) return null;
  const m = n.match(/(\d+(?:[.,]\d+)?)\s*(dias?|d\b|semanas?|sem\b|meses|mes)/);
  if (!m) return null;
  const x = parseFloat(m[1].replace(",", "."));
  if (!Number.isFinite(x) || x <= 0) return null;
  if (/^sem/.test(m[2])) return Math.round(x * 7);
  if (/^mes/.test(m[2])) return Math.round(x * 30);
  return Math.round(x);
}

/** Tomas por día: «c/8 h» → 3, «3 veces al día» → 3, «c/24 h» → 1. null si no se entiende. */
export function tomasPorDia(frec) {
  const n = norm(frec);
  if (!n) return null;
  let m = n.match(/c\/?\s*(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|horas?)/) || n.match(/cada\s+(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|horas?)/);
  if (m) {
    const h = parseFloat(m[1].replace(",", "."));
    return h > 0 ? Math.max(1, Math.round(24 / h)) : null;
  }
  m = n.match(/(\d+)\s*veces?\s*(al|por|x)?\s*dia/);
  if (m) return Number(m[1]);
  if (/una vez al dia|1 vez al dia|diari[oa]/.test(n)) return 1;
  if (/dosis unica/.test(n)) return 1;
  return null;
}

const PIEZAS = "tabletas?|capsulas?|comprimidos?|grageas?|sobres?|ampolletas?|ovulos?|supositorios?|piezas?|pastillas?|parches?|tabs?|caps?";

/** Piezas por toma a partir de «1 tableta», «2 cápsulas», «1/2 tableta». null si es líquido o no numérico. */
export function piezasPorToma(dosis) {
  const n = norm(dosis);
  if (!n) return 1;
  let m = n.match(new RegExp(`^(\\d+)\\s*/\\s*(\\d+)\\s*(${PIEZAS})`));
  if (m) return Number(m[1]) / Number(m[2]);
  m = n.match(new RegExp(`^(\\d+(?:[.,]\\d+)?)\\s*(${PIEZAS})`));
  if (m) return parseFloat(m[1].replace(",", "."));
  if (/^(media|1\/2)\s/.test(n)) return 0.5;
  if (/^(una|un)\s/.test(n) && new RegExp(PIEZAS).test(n)) return 1;
  if (/^\d+(\.\d+)?$/.test(n)) return parseFloat(n);
  return null;
}

/** «Caja con 8 tabletas» → { n: 8, unidad: "tabletas" } · «Frasco 120 ml» → { n: 120, unidad: "ml" } */
export function contenidoNumerico(contenido) {
  const t = norm(contenido);
  if (!t) return null;
  let m = t.match(new RegExp(`(\\d+)\\s*(${PIEZAS})`));
  if (m) return { n: Number(m[1]), unidad: "piezas" };
  m = t.match(/(\d+(?:[.,]\d+)?)\s*(ml|mililitros?)/);
  if (m) return { n: parseFloat(m[1].replace(",", ".")), unidad: "ml" };
  return null;
}

function mlPorToma(dosis) {
  const m = norm(dosis).match(/^(\d+(?:[.,]\d+)?)\s*(ml|mililitros?|cucharadita)/);
  if (!m) return null;
  const x = parseFloat(m[1].replace(",", "."));
  return /cucharadita/.test(m[2]) ? x * 5 : x;
}

/**
 * cantidad a surtir = ceil(tomas totales / piezas por caja) cuando el contenido es numérico.
 * @returns {number|null} null cuando no se puede calcular (la receta usa 1 y la doctora la ajusta)
 */
export function cantidadASurtir(row) {
  const cont = contenidoNumerico(row?.contenido);
  const tomas = tomasPorDia(row?.frecuencia);
  const dias = duracionEnDias(row?.duracion);
  if (!cont || !tomas || !dias) return null;
  let total;
  if (cont.unidad === "piezas") {
    const pz = piezasPorToma(row?.dosis);
    if (pz == null) return null;
    total = tomas * dias * pz;
  } else {
    const ml = mlPorToma(row?.dosis);
    if (ml == null) return null;
    total = tomas * dias * ml;
  }
  return Math.max(1, Math.ceil(total / cont.n - 1e-9));
}

function dosisFrase(dosis, cat) {
  const d = String(dosis || "").trim();
  if (!d) return "";
  if (cat === "oftalmica" || cat === "otica") {
    return /^\d+$/.test(d) ? `${d} ${Number(d) === 1 ? "gota" : "gotas"}` : d;
  }
  return d;
}

/** Frase al paciente: «Tomar 1 tableta cada 8 horas durante 7 días, con alimentos.» */
export function fraseIndicacion(row) {
  const cat = viaCategoria(row);
  const verbo = VERBO_POR_VIA[cat];
  const dosis = dosisFrase(row?.dosis, cat);
  const frec = frecuenciaLegible(row?.frecuencia);
  const dur = duracionLegible(row?.duracion);
  const ind = String(row?.indicaciones || "").trim();
  const via = String(row?.via || "").trim();

  let donde = "";
  if (cat === "topica") donde = "en la zona afectada";
  else if (cat === "oftalmica") donde = "en cada ojo";
  else if (cat === "otica") donde = "en el oído afectado";
  else if (cat === "nasal") donde = "en cada fosa nasal";
  else if (cat === "sublingual") donde = "debajo de la lengua";
  else if (cat === "inyectable") donde = /intra|subcut|endove|venos/i.test(via) ? `vía ${via.toLowerCase().replace(/^v[ií]a\s+/i, "")}` : "vía intramuscular";

  let nucleo;
  if (cat === "oftalmica" || cat === "otica") {
    nucleo = [verbo, dosis, donde, frec, dur];
  } else if (cat === "topica") {
    nucleo = [verbo, dosis || "una capa delgada", donde, frec, dur];
  } else {
    nucleo = [verbo, dosis, donde, frec, dur];
  }
  const base = nucleo.filter(Boolean).join(" ").replace(/\s+/g, " ").trim();
  if (!dosis && !frec && !dur && !ind && cat !== "topica") return "";
  return `${base}${ind ? `, ${ind}` : ""}.`;
}
