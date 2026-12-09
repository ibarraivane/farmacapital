/**
 * Sugerencias «¿Quisiste decir?» por token (no por nombre completo de producto).
 * Vocabulario cacheado por arreglo de productos (igual que buildSearchIndex).
 */
import {
  normalizarCampo,
  esTokenTipoSku,
  destinoAliasErrata,
  palabrasAliasParaVocabulario,
  alCambiarAliasBusqueda,
} from "./normalizar";
import { buildSearchIndex, tieneStockPositivo } from "./indice";
import { buscarProductos } from "./buscar";
import { levenshteinTope, maskLetras } from "../../utils/fuzzySearch";
import { looksLikeCompleteScanInput } from "../../utils/barcodeProductLookup";

const CAMPOS_VOCAB = [
  "nombre",
  "marca",
  "principio_activo",
  "denominacion_generica",
  "laboratorio",
];

/** Tope de typo para sugerencias: 1 en 4–5 letras, 2 en 6+. */
export function maxTypoSugerencia(len) {
  if (len <= 3) return 0;
  if (len <= 5) return 1;
  return 2;
}

/**
 * Clave fonética en español para unificar sonidos comunes de mostrador.
 * Ej.: pastiya→pastilla, jarave→jarabe, gasas→gasa, pañalez→panales.
 */
export function claveFonetica(w) {
  let s = String(w || "").toLowerCase();
  if (!s) return "";
  s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ñ/g, "n");
  s = s.replace(/ll/g, "y");
  s = s.replace(/v/g, "b");
  s = s.replace(/z/g, "s");
  s = s.replace(/c([ei])/g, "s$1");
  s = s.replace(/qu/g, "k");
  s = s.replace(/c([aou])/g, "k$1");
  s = s.replace(/g([ei])/g, "j$1");
  // x→j solo al inicio («xarabe»).
  s = s.replace(/^x/, "j");
  s = s.replace(/h/g, "");
  // Plurales: s / es finales.
  if (s.endsWith("es") && s.length > 4) s = s.slice(0, -2);
  else if (s.endsWith("s") && s.length > 3) s = s.slice(0, -1);
  return s;
}

function popcount(x) {
  let v = x - ((x >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function cotaMascaras(mq, mw) {
  const a = popcount(mq & ~mw);
  const b = popcount(mw & ~mq);
  return a > b ? a : b;
}

function palabrasCrudasDeCampo(texto) {
  return String(texto || "").match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{4,}/g) || [];
}

/**
 * @typedef {{ palabra: string, peso: number, display: string, fonetica: string, mask: number }} VocabEntry
 * @typedef {{ byWord: Map<string, VocabEntry>, byLen: Map<number, VocabEntry[]>, byFonetica: Map<string, VocabEntry[]> }} Vocabulario
 */

/**
 * Construye (o reutiliza) el vocabulario de un catálogo en memoria.
 * @param {object[]} productos
 * @returns {Vocabulario}
 */
export function buildVocabulario(productos) {
  if (!Array.isArray(productos)) {
    return { byWord: new Map(), byLen: new Map(), byFonetica: new Map() };
  }
  const hit = vocabPorArreglo.get(productos);
  if (hit && hit.length === productos.length && hit.aliasGen === aliasVocabGen) {
    return hit.vocab;
  }

  buildSearchIndex(productos);
  /** @type {Map<string, { pesoBase: number, conStock: boolean, display: string }>} */
  const acc = new Map();

  const bump = (palabra, display, conStock) => {
    if (!palabra || palabra.length < 4 || /\d/.test(palabra)) return;
    let row = acc.get(palabra);
    if (!row) {
      row = { pesoBase: 0, conStock: false, display: display || palabra };
      acc.set(palabra, row);
    }
    row.pesoBase += 1;
    if (conStock) row.conStock = true;
    if (display && display.length >= row.display.length && /[áéíóúüñÁÉÍÓÚÜÑ]/.test(display)) {
      row.display = display;
    } else if (display && row.display === palabra) {
      row.display = display;
    }
  };

  for (const p of productos) {
    if (!p || p.activo === false) continue;
    const stock = tieneStockPositivo(p);
    for (const campo of CAMPOS_VOCAB) {
      const raw = p[campo];
      if (raw == null || raw === "") continue;
      for (const cruda of palabrasCrudasDeCampo(raw)) {
        if (/\d/.test(cruda)) continue;
        const n = normalizarCampo(cruda);
        if (!n || /\s/.test(n)) continue;
        bump(n, cruda, stock);
      }
      // También las formas ya normalizadas del campo (abreviaturas expandidas).
      const norm = normalizarCampo(raw);
      for (const w of norm.split(/\s+/)) {
        if (w.length >= 4 && !/\d/.test(w)) bump(w, w, stock);
      }
    }
  }

  for (const w of palabrasAliasParaVocabulario()) {
    bump(w, w, false);
  }

  /** @type {Map<string, VocabEntry>} */
  const byWord = new Map();
  /** @type {Map<number, VocabEntry[]>} */
  const byLen = new Map();
  /** @type {Map<string, VocabEntry[]>} */
  const byFonetica = new Map();

  for (const [palabra, row] of acc) {
    const peso = row.pesoBase + (row.conStock ? 0.5 * row.pesoBase : 0);
    const entry = {
      palabra,
      peso,
      display: row.display || palabra,
      fonetica: claveFonetica(palabra),
      mask: maskLetras(palabra),
    };
    byWord.set(palabra, entry);
    const listaLen = byLen.get(palabra.length) || [];
    listaLen.push(entry);
    byLen.set(palabra.length, listaLen);
    if (entry.fonetica) {
      const listaF = byFonetica.get(entry.fonetica) || [];
      listaF.push(entry);
      byFonetica.set(entry.fonetica, listaF);
    }
  }

  const vocab = { byWord, byLen, byFonetica };
  vocabPorArreglo.set(productos, {
    length: productos.length,
    vocab,
    aliasGen: aliasVocabGen,
  });
  return vocab;
}

const vocabPorArreglo = new WeakMap();
let aliasVocabGen = 0;

alCambiarAliasBusqueda(() => {
  aliasVocabGen += 1;
});

/**
 * Vocabulario desde filas RPC [{palabra, peso}] (Devoluciones / Pedidos / Cotización).
 * @param {{ palabra: string, peso?: number }[]} filas
 * @returns {Vocabulario}
 */
export function buildVocabularioDesdeFilas(filas) {
  const byWord = new Map();
  const byLen = new Map();
  const byFonetica = new Map();
  for (const f of Array.isArray(filas) ? filas : []) {
    const palabra = normalizarCampo(f?.palabra);
    if (!palabra || palabra.length < 4 || /\d/.test(palabra) || /\s/.test(palabra)) continue;
    const peso = Number(f?.peso);
    const entry = {
      palabra,
      peso: Number.isFinite(peso) && peso > 0 ? peso : 1,
      display: String(f?.palabra || palabra).trim() || palabra,
      fonetica: claveFonetica(palabra),
      mask: maskLetras(palabra),
    };
    if (byWord.has(palabra)) continue;
    byWord.set(palabra, entry);
    const listaLen = byLen.get(palabra.length) || [];
    listaLen.push(entry);
    byLen.set(palabra.length, listaLen);
    if (entry.fonetica) {
      const listaF = byFonetica.get(entry.fonetica) || [];
      listaF.push(entry);
      byFonetica.set(entry.fonetica, listaF);
    }
  }
  for (const w of palabrasAliasParaVocabulario()) {
    if (byWord.has(w)) continue;
    const entry = {
      palabra: w,
      peso: 1,
      display: w,
      fonetica: claveFonetica(w),
      mask: maskLetras(w),
    };
    byWord.set(w, entry);
    const listaLen = byLen.get(w.length) || [];
    listaLen.push(entry);
    byLen.set(w.length, listaLen);
  }
  return { byWord, byLen, byFonetica };
}

/**
 * ¿Sigue escribiendo? Solo tokens cortos (≤7): «vaporu» → vaporub.
 * «ibuprofen» (9) sí se corrige a ibuprofeno aunque sea prefijo.
 */
function esPrefijoDeEscrituraEnCurso(token, vocab) {
  if (token.length > 7) return false;
  for (const [palabra] of vocab.byWord) {
    if (palabra.length > token.length && palabra.startsWith(token)) return true;
  }
  return false;
}

/**
 * ¿Este token pide corrección?
 * Alfabético, ≥3, no SKU/número; no está en vocab (salvo errata alias);
 * no es prefijo corto de una palabra del vocab (sigue escribiendo: vaporu→vaporub).
 */
export function tokenNecesitaCorreccion(token, vocab) {
  const t = String(token || "");
  if (!t || t.length < 3) return false;
  if (esTokenTipoSku(t) || /^\d+$/.test(t)) return false;
  if (!/^[a-z]+$/.test(t)) return false;
  if (destinoAliasErrata(t)) return true;
  if (!vocab?.byWord) return false;
  if (vocab.byWord.has(t)) return false;
  if (esPrefijoDeEscrituraEnCurso(t, vocab)) return false;
  return true;
}

/**
 * Hasta 3 candidatos por token, ordenados por fonética → Damerau → peso.
 * @returns {{ palabra: string, display: string, dist: number, peso: number }[]}
 */
export function candidatosPorToken(token, vocab, { max = 3 } = {}) {
  const t = String(token || "");
  if (!t || !vocab?.byWord) return [];

  const errata = destinoAliasErrata(t);
  if (errata) {
    const hit = vocab.byWord.get(errata);
    return [
      {
        palabra: errata,
        display: hit?.display || errata,
        dist: 0,
        peso: hit?.peso || 1e9,
      },
    ];
  }

  const tope = maxTypoSugerencia(t.length);
  const mq = maskLetras(t);
  const fon = claveFonetica(t);
  /** @type {Map<string, { palabra: string, display: string, dist: number, peso: number, fonetica: boolean }>} */
  const scored = new Map();

  const consider = (entry, dist, fonetica) => {
    if (!entry || dist > tope) return;
    const prev = scored.get(entry.palabra);
    if (
      !prev ||
      (fonetica && !prev.fonetica) ||
      (fonetica === prev.fonetica &&
        (dist < prev.dist ||
          (dist === prev.dist && entry.peso > prev.peso) ||
          (dist === prev.dist && entry.peso === prev.peso && entry.palabra.length === t.length && prev.palabra.length !== t.length)))
    ) {
      scored.set(entry.palabra, {
        palabra: entry.palabra,
        display: entry.display,
        dist,
        peso: entry.peso,
        fonetica: Boolean(fonetica),
      });
    }
  };

  // 1) Misma clave fonética.
  for (const entry of vocab.byFonetica.get(fon) || []) {
    if (entry.palabra === t) continue;
    const dist = levenshteinTope(t, entry.palabra, Math.max(tope, 2));
    consider(entry, Math.min(dist, tope), true);
  }

  // 2) Damerau-Levenshtein en longitudes cercanas.
  for (let len = Math.max(4, t.length - tope); len <= t.length + tope; len += 1) {
    for (const entry of vocab.byLen.get(len) || []) {
      if (entry.palabra === t) continue;
      if (cotaMascaras(mq, entry.mask) > tope) continue;
      const dist = levenshteinTope(t, entry.palabra, tope);
      if (dist <= tope) consider(entry, dist, entry.fonetica === fon);
    }
  }

  return [...scored.values()]
    .sort(
      (a, b) =>
        Number(b.fonetica) - Number(a.fonetica) ||
        a.dist - b.dist ||
        b.peso - a.peso ||
        Math.abs(a.palabra.length - t.length) - Math.abs(b.palabra.length - t.length) ||
        a.palabra.localeCompare(b.palabra, "es")
    )
    .slice(0, max)
    .map(({ palabra, display, dist, peso }) => ({ palabra, display, dist, peso }));
}

/**
 * Combina candidatos de varios tokens en hasta `maxConsultas` consultas corregidas.
 * Conserva tokens que no necesitan corrección (y su forma escrita).
 */
function armarConsultasCorregidas(tokensOrig, tokensNorm, porToken, { maxConsultas = 3 } = {}) {
  const indices = [];
  for (let i = 0; i < tokensNorm.length; i += 1) {
    if (porToken[i]?.length) indices.push(i);
  }
  if (!indices.length) return [];

  const combos = [];
  const dfs = (k, acc) => {
    if (combos.length >= maxConsultas) return;
    if (k >= indices.length) {
      combos.push(acc.slice());
      return;
    }
    const i = indices[k];
    for (const cand of porToken[i]) {
      if (combos.length >= maxConsultas) return;
      acc[i] = cand;
      dfs(k + 1, acc);
    }
  };
  dfs(0, new Array(tokensNorm.length));

  const out = [];
  const seen = new Set();
  for (const combo of combos) {
    const parts = tokensOrig.map((orig, i) => {
      const c = combo[i];
      if (!c) return orig;
      return c.display || c.palabra;
    });
    const consulta = parts.join(" ").replace(/\s+/g, " ").trim();
    if (!consulta || seen.has(normalizarCampo(consulta))) continue;
    seen.add(normalizarCampo(consulta));
    out.push(consulta);
    if (out.length >= maxConsultas) break;
  }
  return out;
}

function tokenizarConsultaEscrita(queryRaw) {
  const raw = String(queryRaw || "").trim();
  if (!raw) return { tokensOrig: [], tokensNorm: [] };
  // Conservar tokens originales (con acentos) y su forma normalizada 1:1.
  const tokensOrig = raw.split(/\s+/).filter(Boolean);
  const tokensNorm = tokensOrig.map((t) => normalizarCampo(t)).filter(Boolean);
  // Si normalizarCampo fusionó algo raro, alinear por índice sobre orig filtrado.
  if (tokensNorm.length !== tokensOrig.length) {
    const orig2 = [];
    const norm2 = [];
    for (const t of tokensOrig) {
      const n = normalizarCampo(t);
      if (!n) continue;
      orig2.push(t);
      norm2.push(n.split(/\s+/)[0] || n);
    }
    return { tokensOrig: orig2, tokensNorm: norm2 };
  }
  return { tokensOrig, tokensNorm };
}

/**
 * Sugerencias de corrección para una consulta.
 *
 * @param {string} queryRaw
 * @param {{
 *   productos?: object[],
 *   vocabulario?: Vocabulario,
 *   buscar?: (consulta: string) => object[]|number,
 *   maxConsultas?: number,
 * }} [opts]
 * @returns {{ consulta: string, conteo: number }[]}
 */
export function sugerirCorrecciones(queryRaw, opts = {}) {
  const q = String(queryRaw || "").trim();
  if (q.length < 3) return [];
  if (looksLikeCompleteScanInput(q) || /^\d{8,}$/.test(q)) return [];

  const vocab =
    opts.vocabulario ||
    (opts.productos ? buildVocabulario(opts.productos) : null);
  if (!vocab?.byWord?.size) return [];

  const { tokensOrig, tokensNorm } = tokenizarConsultaEscrita(q);
  if (!tokensNorm.length) return [];

  const porToken = tokensNorm.map((tok) => {
    if (!tokenNecesitaCorreccion(tok, vocab)) return [];
    return candidatosPorToken(tok, vocab, { max: 3 });
  });

  if (!porToken.some((c) => c.length)) return [];

  const consultas = armarConsultasCorregidas(tokensOrig, tokensNorm, porToken, {
    maxConsultas: opts.maxConsultas || 3,
  });

  const buscar =
    opts.buscar ||
    (opts.productos
      ? (consulta) => buscarProductos(opts.productos, consulta, { soloActivos: true })
      : null);

  const out = [];
  for (const consulta of consultas) {
    if (normalizarCampo(consulta) === normalizarCampo(q)) continue;
    let conteo = null;
    if (typeof buscar === "function") {
      const r = buscar(consulta);
      conteo = typeof r === "number" ? r : Array.isArray(r) ? r.length : 0;
      if (conteo <= 0) continue;
    }
    // Sin `buscar` (pantallas RPC): se muestra la corrección sin conteo.
    out.push(conteo == null ? { consulta } : { consulta, conteo });
  }
  return out;
}
