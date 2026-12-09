/**
 * Normalización única de búsqueda: la MISMA función para la consulta y para
 * cada campo del producto. Si una variante ("500 mg", "500mg", "500 MG.")
 * se normaliza distinto de un lado que del otro, el producto no aparece.
 *
 * Espejo SQL (fase 2): fc_norm_busqueda(text). Mantener ambos alineados.
 */
import { normalizeForSearch } from "../../utils";

/** unidad escrita → forma canónica (siempre pegada al número: 500mg). */
const UNIDADES_CANONICAS = {
  mg: "mg", mgs: "mg", miligramo: "mg", miligramos: "mg",
  mcg: "mcg", mcgs: "mcg", ug: "mcg", ugs: "mcg", microgramo: "mcg", microgramos: "mcg",
  g: "g", gr: "g", grs: "g", gramo: "g", gramos: "g",
  kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg", kilogramo: "kg", kilogramos: "kg",
  ml: "ml", mls: "ml", cc: "ml", mililitro: "ml", mililitros: "ml",
  l: "l", lt: "l", lts: "l", litro: "l", litros: "l",
  iu: "iu", ui: "iu",
  cm: "cm", cms: "cm", centimetro: "cm", centimetros: "cm",
  mm: "mm", milimetro: "mm", milimetros: "mm",
  m: "m", mt: "m", mts: "m", metro: "m", metros: "m",
};

const UNIDADES_ALT = Object.keys(UNIDADES_CANONICAS)
  .sort((a, b) => b.length - a.length)
  .join("|");

// número + unidad, con o sin espacio: "500 MG", "12,5ml", "7 cm x 5 m", "5 %".
const RE_NUMERO_UNIDAD = new RegExp(
  `(^|[^a-z0-9.])(\\d+(?:\\.\\d+)?)\\s*(${UNIDADES_ALT})(?![a-z])`,
  "g"
);
const RE_NUMERO_UNIDAD_X = new RegExp(
  `(^|[^a-z0-9.])(\\d+(?:\\.\\d+)?)\\s*(${UNIDADES_ALT})(?=x\\d)`,
  "g"
);
const RE_PORCENTAJE = /(\d+(?:\.\d+)?)\s+%/g;

/**
 * Abreviaturas de mostrador/ticket → palabra completa del catálogo.
 * Solo token completo. No incluir prefijos ambiguos (comp → complejo/compuesto).
 */
export const ABREVIATURAS = {
  tab: "tabletas", tabs: "tabletas", tbs: "tabletas", tableta: "tabletas",
  cap: "capsulas", caps: "capsulas", capsula: "capsulas",
  comprimido: "comprimidos",
  pza: "piezas", pzas: "piezas", pz: "piezas", pzs: "piezas", pieza: "piezas",
  gts: "gotas",
  vit: "vitamina",
  susp: "suspension",
  jbe: "jarabe",
  amp: "ampolletas", ampolleta: "ampolletas",
  iny: "inyectable", inyect: "inyectable",
  sob: "sobres", sobre: "sobres", sachet: "sobres", sachets: "sobres",
  crem: "crema",
  ung: "unguento",
  pom: "pomada",
  fco: "frasco",
  pq: "paquete", paq: "paquete",
};

const DASHES = /[\u2010-\u2015\u2212]/g;
const SLASHES = /[\u2044\u2215]/g;

function canonUnidad(u) {
  return UNIDADES_CANONICAS[u] || u;
}

/**
 * Campo del producto (o texto cualquiera) listo para comparar.
 * - minúsculas, sin acentos, ñ→n (normalizeForSearch)
 * - unidades pegadas al número y en forma canónica (500 mg = 500MG. = 500mg)
 * - abreviaturas expandidas (tab, caps, susp…)
 * - guiones y diagonales sin espacios sobrantes: "c / 24" → "c/24", "a - b" → "a b"
 * - miles con coma (1,000) → 1000; decimal con coma → punto; paréntesis y comillas fuera
 */
export function normalizarCampo(s) {
  let t = normalizeForSearch(s);
  if (!t) return "";

  t = t.replace(DASHES, "-").replace(SLASHES, "/");
  t = t.replace(/[µμ]g/g, "mcg");
  t = t.replace(/[()[\]{}"'`´*#“”‘’„‟«»]/g, " ");
  t = t.replace(/(^|[^\d.,])([1-9]\d{0,2}),(\d{3})(?!\d)/g, "$1$2$3");
  t = t.replace(/(\d),(\d)(?=\s*(?:[a-z]|%))/g, "$1.$2");
  t = t.replace(/[,;:]/g, " ");
  t = t.replace(/\.(?=\s|$)/g, "");
  t = t.replace(/\s*\/\s*/g, "/");
  t = t.replace(/\s+-+\s+/g, " ");
  t = t.replace(RE_PORCENTAJE, "$1%");

  const unidad = (_m, pre, num, u) => `${pre}${num}${canonUnidad(u)}`;
  t = t.replace(RE_NUMERO_UNIDAD, unidad).replace(RE_NUMERO_UNIDAD_X, unidad);

  t = t.replace(/\s+/g, " ").trim();
  if (!t) return "";

  let cambio = false;
  const partes = t.split(" ").map((w) => {
    const rep = ABREVIATURAS[w];
    if (rep) {
      cambio = true;
      return rep;
    }
    return w;
  });
  return cambio ? partes.join(" ") : t;
}

let aliasReemplazos = new Map();
let aliasSinonimos = new Map();
let frasesReemplazo = new Map();
let frasesSinonimo = new Map();
/** Todas las palabras de alias (termino + apunta_a) para el vocabulario de sugerencias. */
let aliasPalabrasVocab = [];
const oyentesAlias = [];

/** Frases agrupadas por su primera palabra, las más largas primero. */
function agruparFrases(frases) {
  const porPrimera = new Map();
  for (const f of frases) {
    const lista = porPrimera.get(f.palabras[0]) || [];
    lista.push(f);
    porPrimera.set(f.palabras[0], lista);
  }
  for (const lista of porPrimera.values()) lista.sort((x, y) => y.palabras.length - x.palabras.length);
  return porPrimera;
}

/** Recorre las palabras y, donde empieza una frase conocida, la cambia por `convertir(frase)`. */
function aplicarFrases(palabras, porPrimera, convertir) {
  if (!porPrimera.size) return palabras;
  const out = [];
  let i = 0;
  while (i < palabras.length) {
    const candidatas = porPrimera.get(palabras[i]);
    const desde = i;
    const hit = candidatas?.find((f) => f.palabras.every((w, k) => palabras[desde + k] === w));
    if (hit) {
      out.push(convertir(hit));
      i += hit.palabras.length;
    } else {
      out.push(palabras[i]);
      i += 1;
    }
  }
  return out;
}

/**
 * Carga la tabla busqueda_alias (filas {termino, apunta_a, tipo, activo}).
 * - errata / abreviatura: la palabra (o frase) se reemplaza en la consulta.
 * - sinonimo: la palabra (o frase) se mantiene y se añade como alternativa (OR).
 * Los términos pueden ser frases de varias palabras ("agua oxigenada"); se
 * normalizan igual que la consulta.
 */
export function setAliasBusqueda(filas) {
  const reemplazos = new Map();
  const sinonimos = new Map();
  const reemplazoFrases = [];
  const sinonimoFrases = new Map();
  const palabrasVocab = new Set();
  for (const f of Array.isArray(filas) ? filas : []) {
    if (!f || f.activo === false) continue;
    const termino = normalizarCampo(f.termino);
    const destino = normalizarCampo(f.apunta_a);
    if (!termino || !destino || termino === destino) continue;
    for (const w of `${termino} ${destino}`.split(/\s+/)) {
      if (w.length >= 4 && !/\d/.test(w)) palabrasVocab.add(w);
    }
    const esFrase = /\s/.test(termino);
    if (f.tipo === "sinonimo") {
      const lista = sinonimos.get(termino) || [];
      if (!lista.includes(destino)) lista.push(destino);
      sinonimos.set(termino, lista);
      if (esFrase) sinonimoFrases.set(termino, { palabras: termino.split(" "), texto: termino });
    } else if (esFrase) {
      if (!reemplazoFrases.some((r) => r.texto === termino)) {
        reemplazoFrases.push({ palabras: termino.split(" "), texto: termino, destino });
      }
    } else if (!reemplazos.has(termino)) {
      reemplazos.set(termino, destino);
    }
  }
  aliasReemplazos = reemplazos;
  aliasSinonimos = sinonimos;
  frasesReemplazo = agruparFrases(reemplazoFrases);
  frasesSinonimo = agruparFrases([...sinonimoFrases.values()]);
  aliasPalabrasVocab = [...palabrasVocab];
  for (const fn of oyentesAlias) fn();
}

export function sinonimosDeBusqueda(token) {
  return aliasSinonimos.get(token) || [];
}

/**
 * Destino de errata/abreviatura (una palabra). Null si no hay.
 * Sirve a «¿Quisiste decir?» cuando el token ya está en el vocabulario como alias.
 */
export function destinoAliasErrata(token) {
  const t = String(token || "");
  if (!t || !aliasReemplazos.has(t)) return null;
  return aliasReemplazos.get(t);
}

/** Palabras (≥4 letras, sin dígitos) de termino y apunta_a cargados. */
export function palabrasAliasParaVocabulario() {
  return aliasPalabrasVocab;
}

/** Para cachés que dependen de los alias (se vacían al cargarlos o editarlos). */
export function alCambiarAliasBusqueda(fn) {
  oyentesAlias.push(fn);
}

/**
 * Consulta del usuario. Misma normalización que los campos, más los
 * reemplazos de errata/abreviatura de busqueda_alias (o `opciones.alias`).
 * Las frases de errata/abreviatura se sustituyen enteras antes de mirar palabra por palabra.
 */
export function normalizarConsulta(q, opciones = {}) {
  let t = normalizarCampo(q);
  if (!t) return "";
  if (frasesReemplazo.size && !opciones.alias) {
    t = aplicarFrases(t.split(" "), frasesReemplazo, (f) => f.destino).join(" ");
  }
  const alias = opciones.alias || aliasReemplazos;
  if (alias && typeof alias.get === "function" && alias.size) {
    t = t
      .split(" ")
      .map((w) => alias.get(w) || w)
      .join(" ");
  }
  return t;
}

/**
 * Tokens de una consulta ya normalizada. Una frase de tipo sinónimo
 * ("agua oxigenada") viaja como UN token con espacios, para buscarla tal cual
 * o por sus equivalentes.
 */
export function tokensDeConsulta(qNorm) {
  const palabras = String(qNorm || "").split(/\s+/).filter(Boolean);
  return aplicarFrases(palabras, frasesSinonimo, (f) => f.texto);
}

/** Palabras de un texto ya normalizado, más sus partes separadas por guion/diagonal y la palabra sin ellos (xl-3 → xl3). */
export function palabrasConPartes(textoNorm) {
  const out = [];
  const visto = new Set();
  const push = (w) => {
    if (w && !visto.has(w)) {
      visto.add(w);
      out.push(w);
    }
  };
  for (const w of String(textoNorm || "").split(/\s+/)) {
    if (!w) continue;
    push(w);
    if (/[-/]/.test(w)) {
      for (const p of w.split(/[-/]+/)) push(p);
      push(w.replace(/[-/]/g, ""));
    }
  }
  return out;
}

/**
 * Token tipo SKU / código interno: letras y dígitos unidos por guion
 * (fc-12345678, fc-nd-00012345, ab-12). Nunca debe ser ancla de nombre.
 */
export function esTokenTipoSku(tok) {
  const t = String(tok || "").toLowerCase();
  if (!t) return false;
  if (/^fc-?(nd-?)?[0-9a-f]{6,}$/.test(t)) return true;
  if (!t.includes("-")) return false;
  const partes = t.split("-").filter(Boolean);
  if (partes.length < 2) return false;
  const joined = partes.join("");
  return /^[a-z0-9]+$/.test(joined) && /\d/.test(joined) && /[a-z]/.test(joined);
}
