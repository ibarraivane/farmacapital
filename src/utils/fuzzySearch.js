/**
 * Búsqueda tolerante a errores de escritura (distancia de edición) + sugerencias.
 * Un solo motor para tienda, POS, inventario y lotes.
 */

import {
  someFieldIncludesNormalizedQuery,
  isNormalizedDoseUnitToken,
  tokenMatchesInNormalizedHaystack,
} from "../utils";
import { coincidenciaIntencionMostrador, consultaEsIntencionExacta, tokenEsPalabraDeIntencion } from "./intencionMostrador";
import {
  normalizarCampo,
  normalizarConsulta,
  sinonimosDeBusqueda,
  alCambiarAliasBusqueda,
  esTokenTipoSku,
  palabrasConPartes,
  tokensDeConsulta,
} from "../lib/busqueda/normalizar";
import { CATALOG_NAME_LIKE_KINDS, getProductoIndexado, tieneStockPositivo } from "../lib/busqueda/indice";

const AMBIGUOUS_SHORT_SUBSTRING_TOKENS = new Set(["para"]);

/** Conectores y talla de frase. No tumban el AND si ya pegó el ancla (pañales para adultos). */
const WEAK_QUERY_TOKENS = new Set([
  "para", "de", "del", "al", "la", "el", "los", "las",
  "un", "una", "unos", "unas", "y", "o", "en", "con", "por", "sin", "tipo",
  "adulto", "adultos", "adulta", "adultas",
  "pieza", "piezas", "pza", "pzas", "caja", "cajas",
]);

function isWeakQueryToken(tok) {
  return WEAK_QUERY_TOKENS.has(String(tok || "").toLowerCase());
}

function requiredCatalogQueryTokens(tokens) {
  const required = (tokens || []).filter((t) => !isWeakQueryToken(t));
  return required.length ? required : tokens || [];
}

const CATALOG_UNIT_TOKENS = new Set([
  "cm", "mm", "m", "ml", "mg", "mcg", "g", "kg", "l", "lt", "iu", "ui",
  "tab", "tabs", "tableta", "tabletas", "cap", "caps", "capsula", "capsulas",
  "comprimido", "comprimidos", "pza", "pieza", "piezas",
]);

function isPureNumericSearchToken(tok) {
  return /^\d+(\.\d+)?$/.test(String(tok || ""));
}

function isCatalogUnitToken(tok) {
  return CATALOG_UNIT_TOKENS.has(String(tok || "").toLowerCase());
}

function catalogQueryAnchorToken(tokens) {
  return tokens.find(
    (t) =>
      !isWeakQueryToken(t) &&
      t.length >= 5 &&
      /[a-z]/.test(t) &&
      !esTokenTipoSku(t) &&
      !/^\d{8,}$/.test(t)
  );
}

const regexCache = new Map();
function cachedRegex(source) {
  let re = regexCache.get(source);
  if (!re) {
    if (regexCache.size > 500) regexCache.clear();
    re = new RegExp(source, "i");
    regexCache.set(source, re);
  }
  return re;
}

function unitTokenAdjacentToNumber(numTok, tokens) {
  const idx = tokens.indexOf(numTok);
  if (idx < 0) return null;
  if (idx + 1 < tokens.length && isCatalogUnitToken(tokens[idx + 1])) return tokens[idx + 1];
  if (idx > 0 && isCatalogUnitToken(tokens[idx - 1])) return tokens[idx - 1];
  return null;
}

function catalogNumericTokenMatchesField(numTok, fieldNorm, unitTok) {
  const n = String(numTok);
  const f = String(fieldNorm || "");
  if (!n || !f) return false;
  if (unitTok) {
    const u = String(unitTok).toLowerCase();
    return cachedRegex(`(^|[^\\d])${n.replace(/\./g, "\\.")}\\s*${u}(?=\\s|$|x)`).test(` ${f} `);
  }
  let i = 0;
  while ((i = f.indexOf(n, i)) !== -1) {
    const before = i === 0 ? "" : f[i - 1];
    const afterPos = i + n.length;
    const after = afterPos >= f.length ? "" : f[afterPos];
    if (/\d/.test(before) || /\d/.test(after)) {
      i += 1;
      continue;
    }
    const tail = f.slice(afterPos).trimStart();
    for (const u of CATALOG_UNIT_TOKENS) {
      if (tail.startsWith(u)) return true;
    }
    return true;
  }
  return false;
}

function catalogUnitTokenMatchesField(unitTok, fieldNorm) {
  const u = String(unitTok || "").toLowerCase();
  const f = String(fieldNorm || "");
  if (!u || !f) return false;
  return cachedRegex(`(^|[^a-z])\\d+(?:\\.\\d+)?\\s*${u}(?=\\s|$|x)`).test(` ${f} `);
}

const tokenClaseCache = new Map();

/** Clasificación del token (una vez por token, no por producto × campo). */
function claseDeToken(t) {
  let c = tokenClaseCache.get(t);
  if (!c) {
    c = {
      numerico: isPureNumericSearchToken(t),
      unidad: isCatalogUnitToken(t),
      ambiguo: AMBIGUOUS_SHORT_SUBSTRING_TOKENS.has(t),
      // Dosis y medidas (500mg, 7cm) son exactas: 400iu no es una errata de 1000iu.
      fuzzy: t.length >= 5 && !/[\d\s]/.test(t) && !esTokenTipoSku(t),
    };
    if (tokenClaseCache.size > 500) tokenClaseCache.clear();
    tokenClaseCache.set(t, c);
  }
  return c;
}

function catalogTokenMatchesField(tok, kind, fieldNorm, { queryTokens = [], product = null } = {}) {
  if (!tok || !fieldNorm) return false;
  const t = typeof tok === "string" && tok === tok.toLowerCase() ? tok : String(tok).toLowerCase();
  const clase = claseDeToken(t);

  if (clase.numerico) {
    if (kind === "sku" || kind === "codigo_barras") {
      return t.length >= 6 && fieldNorm.includes(t);
    }
    if (!CATALOG_NAME_LIKE_KINDS.has(kind)) return false;
    return catalogNumericTokenMatchesField(t, fieldNorm, unitTokenAdjacentToNumber(t, queryTokens));
  }

  if (clase.unidad) {
    if (!CATALOG_NAME_LIKE_KINDS.has(kind)) return false;
    return catalogUnitTokenMatchesField(t, fieldNorm);
  }

  const esCodigo = kind === "sku" || kind === "codigo_barras";
  if (esCodigo && t.length <= 4) {
    return false;
  }

  if (clase.ambiguo) {
    return matchesAmbiguousShortCatalogToken(t, fieldNorm);
  }
  // "vitamina c" no es la C de "C/30". La letra sola solo cuenta como palabra.
  if (t.length === 1 && /[a-z]/.test(t)) {
    return palabraLetraSuelta(t, fieldNorm);
  }
  if (tokenMatchesInNormalizedHaystack(t, fieldNorm)) return true;
  if (coincideSinGuion(t, fieldNorm)) return true;
  // Un código no se corrige por typo: "paracetmol" contra un SKU solo gasta tiempo.
  if (clase.fuzzy && !esCodigo && !tokenAncladoAlCatalogo(t, product) && normalizedTextFuzzyMatch(t, fieldNorm)) return true;
  return false;
}

const sinGuionCache = new Map();
function sinGuion(fieldNorm) {
  let v = sinGuionCache.get(fieldNorm);
  if (v === undefined) {
    v = fieldNorm.replace(/-/g, "");
    if (sinGuionCache.size > 30000) sinGuionCache.clear();
    sinGuionCache.set(fieldNorm, v);
  }
  return v;
}

/** Códigos de marca con guion: "xl3" encuentra "XL-3" y "xl-3" encuentra "XL3". */
function coincideSinGuion(tok, fieldNorm) {
  if (tok.includes("-")) return tokenMatchesInNormalizedHaystack(tok.replace(/-/g, ""), fieldNorm);
  return fieldNorm.includes("-") && tokenMatchesInNormalizedHaystack(tok, sinGuion(fieldNorm));
}

const prepCache = new Map();

/**
 * Palabras del catálogo que se está buscando. Si la persona ya escribió una
 * palabra que existe (o el prefijo de una), no se “corrige” hacia otra palabra
 * distinta: «complejo» no es «complete», aunque se parezcan.
 * Sin catálogo registrado se conserva el fuzzy de siempre (pruebas de una ficha).
 */
let vocabularioCatalogo = null;
let productosDelVocabulario = null;
const prefijoVocabularioCache = new Map();

export function registrarVocabularioCatalogo(productos) {
  prefijoVocabularioCache.clear();
  if (!Array.isArray(productos)) {
    vocabularioCatalogo = null;
    productosDelVocabulario = null;
    return;
  }
  const vocab = new Set();
  const miembros = new WeakSet();
  for (const p of productos) {
    if (!p || typeof p !== "object") continue;
    miembros.add(p);
    for (const tok of getProductoIndexado(p).tokens) {
      if (tok.length >= 4 && /[a-z]/.test(tok)) vocab.add(tok);
    }
  }
  vocabularioCatalogo = vocab;
  productosDelVocabulario = miembros;
}

/** True cuando el token ya es palabra del catálogo o prefijo de una. */
function tokenAncladoAlCatalogo(tok, product) {
  const prefijoSinonimo = String(tok || "");
  // "dihidroxi" es el inicio de dihidroxiyodoquinolina, no un typo de Hidroxin.
  if (prefijoSinonimo.length >= 8 && esPrefijoDeSinonimoVernaculo(prefijoSinonimo)) return true;
  if (!vocabularioCatalogo || !productosDelVocabulario || !product || !productosDelVocabulario.has(product)) {
    return false;
  }
  const t = String(tok || "");
  if (!t || t.length < 5) return false;
  if (vocabularioCatalogo.has(t)) return true;
  const previo = prefijoVocabularioCache.get(t);
  if (previo !== undefined) return previo;
  let prefijo = false;
  for (const palabra of vocabularioCatalogo) {
    if (palabra.length > t.length && palabra.startsWith(t)) {
      prefijo = true;
      break;
    }
  }
  prefijoVocabularioCache.set(t, prefijo);
  return prefijo;
}

/** Consulta ya normalizada y partida en tokens (memorizada: se pide por cada producto). */
function prepararConsulta(queryRaw) {
  const key = queryRaw == null ? "" : String(queryRaw);
  const hit = prepCache.get(key);
  if (hit) return hit;
  const q = normalizeCatalogSearchQuery(key);
  const tokens = tokensDeConsulta(q);
  const required = requiredCatalogQueryTokens(tokens);
  const prep = {
    raw: key,
    q,
    directQ: normalizarConsulta(key),
    tokens,
    required,
    anchor: catalogQueryAnchorToken(required),
  };
  if (prepCache.size > 200) prepCache.clear();
  prepCache.set(key, prep);
  return prep;
}

function catalogFieldsMatchAllTokens(product, queryRaw, { inventario = false } = {}) {
  const prep = prepararConsulta(queryRaw);
  if (!prep.q || !prep.tokens.length) return true;

  const ix = getProductoIndexado(product);
  const entries = inventario ? ix.entriesInv : ix.entries;
  const { required, anchor } = prep;
  const modos = required.map((tok) => modoDeCoincidencia(tok, ix.hay, product));
  if (modos.includes(MODO_NINGUNA)) return false;

  const coincideEn = (tok, modo, lista) => {
    if (modo === MODO_SOLO_TYPO) {
      return lista.some(
        (e) => e.kind !== "sku" && e.kind !== "codigo_barras" && normalizedTextFuzzyMatch(tok, e.norm)
      );
    }
    return lista.some((e) => catalogTokenOrVernacularMatches(tok, e.kind, e.norm, required, product));
  };

  if (anchor && !coincideEn(anchor, modos[required.indexOf(anchor)], ix.nameLike)) return false;
  return required.every((tok, i) => coincideEn(tok, modos[i], entries));
}

const MODO_NINGUNA = 0;
const MODO_COMPLETO = 1;
const MODO_SOLO_TYPO = 2;

/**
 * Descarte barato antes de recorrer campo por campo. Un token exacto (número,
 * unidad, palabra corta, SKU) o una alternativa de mostrador solo puede
 * coincidir si su texto existe en algún campo; una palabra larga que no está
 * escrita tal cual en ningún campo solo puede coincidir por typo.
 */
function modoDeCoincidencia(tok, hay, product) {
  if (hay.includes(tok)) return MODO_COMPLETO;
  if (tok.includes("-") && hay.includes(tok.replace(/-/g, ""))) return MODO_COMPLETO;
  const clase = claseDeToken(tok);
  for (const alt of vernacularAltsForToken(tok)) {
    if (alt !== tok && hay.includes(alt)) return MODO_COMPLETO;
  }
  if (clase.fuzzy && !clase.ambiguo && !tokenAncladoAlCatalogo(tok, product)) return MODO_SOLO_TYPO;
  return clase.ambiguo ? MODO_COMPLETO : MODO_NINGUNA;
}

/**
 * Término de mostrador → marcas/nombres del catálogo.
 * No sustituye la palabra (suero sigue encontrando suero glucosado);
 * añade alternativas con OR. Las alias no usan fuzzy de typos.
 */
const CATALOG_VERNACULAR_GROUPS = [
  {
    query: ["suero", "sueros", "rehidratante", "rehidratacion", "sro"],
    catalog: [
      "suero",
      "electrolit",
      "pedialyte",
      "oralit",
      "oraliv",
      "hydralyte",
      "sueroral",
      "rehidrat",
    ],
  },
  {
    query: ["panal", "panales", "incontinencia", "incontinente"],
    catalog: [
      "panal",
      "diapro",
      "tena",
      "affective",
      "depend",
      "molicare",
      "molimed",
      "indasec",
    ],
  },
  {
    query: ["empapador", "empapadores", "sabanilla", "sabanillas", "chux", "underpad"],
    catalog: ["affective", "cover pro", "empapador", "sabanilla"],
  },
  {
    query: ["tempra", "tylenol", "acetaminofen", "paracetamol"],
    catalog: ["paracetamol", "tempra", "tylenol", "acetaminofen"],
    bidirectional: true,
  },
  {
    query: ["advil", "motrin", "ibuprofeno"],
    catalog: ["ibuprofeno", "advil", "motrin"],
    bidirectional: true,
  },
  {
    query: ["clarityne", "claritin", "loratadina"],
    catalog: ["loratadina", "clarityne", "claritin"],
    bidirectional: true,
  },
  {
    // Mostrador suele decir "Terbutan"; en caja es Tervutan (oxitetraciclina).
    query: ["terbutan", "tervutan"],
    catalog: ["tervutan", "oxitetraciclina"],
    bidirectional: true,
  },
  {
    // Ticket Nadro decía "Ken LGEN"; en caja es Kenciclen (doxiciclina Kener).
    query: ["kenciclen", "kenciclén"],
    catalog: ["kenciclen", "doxiciclina"],
    bidirectional: true,
  },
  {
    query: ["curita", "curitas", "bandaid", "band-aid"],
    catalog: ["curita", "bandaid", "band-aid", "nexcare", "aposito"],
  },
  {
    query: ["condon", "condones", "preservativo", "preservativos"],
    catalog: ["condon", "preservativo", "durex", "prudence", "trojan", "sico"],
  },
  {
    query: ["cubrebocas", "cubreboca", "mascarilla", "mascarillas"],
    catalog: ["cubrebocas", "cubreboca", "mascarilla", "n95", "kn95"],
  },
  {
    query: ["paleta", "paletas", "paleto", "paletos"],
    catalog: ["paleta", "broncolin"],
  },
  {
    query: ["bloqueador", "bloqueadores", "solar", "anthelios"],
    catalog: [
      "bloqueador",
      "protector solar",
      "fotosun",
      "solsun",
      "sol sun",
      "fps",
      "spf",
      "fotoprotector",
      "anthelios",
      "nivea sun",
      "la roche",
      "roche posay",
      "uvair",
      "anthe",
    ],
  },
  {
    query: ["roche", "roch"],
    catalog: ["la roche", "roche posay", "anthelios", "uvair", "anthe"],
  },
  {
    query: ["pegamento", "corega", "fixodent", "polident"],
    catalog: ["corega", "fixodent", "polident", "protesis"],
  },
  {
    query: ["dentifrico", "dentifricos"],
    catalog: [
      "pasta dent",
      "pasta dental",
      "colgate triple",
      "colgate max",
      "colgate total",
      "sensodyne",
    ],
  },
  {
    query: ["toalla-sanitaria", "sanitaria", "sanitarias"],
    catalog: ["saba", "kotex", "always"],
  },
  {
    query: ["cotonete", "cotonetes", "q-tips", "qtips"],
    catalog: ["hisopo", "hisopos", "kiuts"],
  },
  {
    query: ["formula", "formulas"],
    catalog: ["nan", "enfamil", "similac", "formula"],
  },
  {
    query: ["viagra", "cialis"],
    catalog: ["sildenafil", "tadalafil", "viagra", "cialis"],
    bidirectional: true,
  },
  {
    // En caja: diyodohidroxiquinoleína. En receta también dihidroxiyodoquinolina / iodoquinol.
    query: [
      "dihidroxiyodoquinolina",
      "dihidroxiyodoquinoleina",
      "diyodohidroxiquinolina",
      "diyodohidroxiquinoleina",
      "iodoquinol",
      "diiodohydroxyquinoline",
      "diiodohidroxiquinolina",
    ],
    catalog: [
      "diyodohidroxiquinoleina",
      "dihidroxiyodoquinolina",
      "dihidroxiyodoquinoleina",
      "diyodohidroxiquinolina",
      "iodoquinol",
    ],
    bidirectional: true,
  },
];

const PREFIJO_SINONIMO_MIN = 8;

function terminosVernaculosDeGrupo(g) {
  const query = g.query || [];
  if (!g.bidirectional) return query;
  return [...query, ...(g.catalog || [])];
}

/** Prefijo único y largo de un sinónimo ("dihidroxi" → el grupo de la diyodohidroxiquinoleína). */
function grupoPorPrefijoVernaculo(t) {
  if (!t || t.length < PREFIJO_SINONIMO_MIN) return null;
  let hit = null;
  for (const g of CATALOG_VERNACULAR_GROUPS) {
    const terminos = terminosVernaculosDeGrupo(g);
    if (terminos.some((w) => w === t)) return null;
    if (!terminos.some((w) => w.length > t.length && w.startsWith(t))) continue;
    if (hit) return null;
    hit = g;
  }
  return hit;
}

function esPrefijoDeSinonimoVernaculo(t) {
  return grupoPorPrefijoVernaculo(String(t || "")) != null;
}

const vernacularCache = new Map();

function vernacularAltsForToken(tok) {
  const t = String(tok || "").toLowerCase();
  if (!t) return [];
  let alts = vernacularCache.get(t);
  if (!alts) {
    alts = computeVernacularAlts(t);
    const extra = sinonimosDeBusqueda(t);
    if (extra.length) alts = [...new Set([...alts, ...extra])];
    if (vernacularCache.size > 500) vernacularCache.clear();
    vernacularCache.set(t, alts);
  }
  return alts;
}

function computeVernacularAlts(t) {
  for (const g of CATALOG_VERNACULAR_GROUPS) {
    const query = g.query || [];
    const catalog = g.catalog || [];
    if (query.includes(t)) return catalog.filter((x) => x !== t);
    // Fármaco marca ↔ INN: si escribe Clarityne/Viagra/Tempra también abre el genérico y viceversa.
    // No aplicar a familias de categoría (pañal, suero…) para no mezclar marcas competidoras.
    if (g.bidirectional && catalog.includes(t)) {
      return [...new Set([...query, ...catalog])].filter((x) => x !== t);
    }
  }
  const porPrefijo = grupoPorPrefijoVernaculo(t);
  if (porPrefijo) {
    const query = porPrefijo.query || [];
    const catalog = porPrefijo.catalog || [];
    const alts = porPrefijo.bidirectional ? [...new Set([...query, ...catalog])] : catalog;
    return alts.filter((x) => x !== t);
  }
  return [];
}

function catalogTokenOrVernacularMatches(tok, kind, fieldNorm, queryTokens, product) {
  if (catalogTokenMatchesField(tok, kind, fieldNorm, { queryTokens, product })) return true;
  for (const alt of vernacularAltsForToken(tok)) {
    if (alt === tok) continue;
    if (tokenMatchesInNormalizedHaystack(alt, fieldNorm)) return true;
  }
  return false;
}

/** OCR / voz / plural → forma habitual en catálogo (solo consulta, no productos). */
const CATALOG_QUERY_REPLACEMENTS = [
  [/\bsueros?\s+oral(?:es)?\b/g, "suero"],
  [/\bsolucion(?:es)?\s+de\s+rehidratacion\b/g, "suero"],
  [/\belectrolitos?\b/g, "electrolit"],
  [/\belectrolid\b/g, "electrolit"],
  [/\bpedialytes?\b/g, "pedialyte"],
  [/\bparacetamols?\b/g, "paracetamol"],
  [/\bacetaminofens?\b/g, "paracetamol"],
  [/\bibuprofenos?\b/g, "ibuprofeno"],
  [/\bomeprazols?\b/g, "omeprazol"],
  [/\bantibioticos?\b/g, "antibiotico"],
  [/\bvitaminas?\b/g, "vitamina"],
  [/\bbloqueador(?:es)?(?:\s+solars?)?\b/g, "bloqueador"],
  [/\bprotector\s+solars?\b/g, "bloqueador"],
  [/\btoallitas?\s+humedas?\b/g, "toallitas humedas"],
  [/\btoa\s*hum\b/g, "toallitas humedas"],
  [/\bpanales?\s+(?:desechables?\s+)?(?:para\s+)?adultos?\b/g, "panal"],
  [/\bpants?\s+(?:desechables?\s+)?(?:para\s+)?adultos?\b/g, "panal"],
  [/\bropa\s+interior\s+desechable\b/g, "panal"],
  [/\bpegamentos?(?:\s+(?:dental(?:es)?|para\s+(?:la\s+|el\s+)?(?:dentadura|protesis|dientes)))?\b/g, "pegamento"],
  [/\badhesivos?\s+(?:dental(?:es)?|para\s+(?:la\s+|el\s+)?(?:dentadura|protesis|dientes)|protesis)\b/g, "pegamento"],
  [/\bcrema\s+adhesiva(?:\s+(?:dental(?:es)?|para\s+(?:la\s+|el\s+)?(?:dentadura|protesis)))?\b/g, "pegamento"],
  [/\bdientes?\s+postizos?\b/g, "pegamento"],
  [/\bprotesis\s+dental(?:es)?\b/g, "pegamento"],
  [/\bdentaduras?(?:\s+postizas?)?\b/g, "pegamento"],
  [/\bpastas?\s+(?:de\s+)?dientes?\b/g, "dentifrico"],
  [/\bpastas?\s+dentales?\b/g, "dentifrico"],
  [/\bdentifricos?\b/g, "dentifrico"],
  [/\btoallas?\s+(?:sanitarias?|femeninas?|higienicas?)\b/g, "toalla-sanitaria"],
  [/\bcotonetes?\b/g, "hisopo"],
  [/\b(?:q-?tips|qtips)\b/g, "hisopo"],
  [/\bleche\s+(?:de\s+)?formulas?\b/g, "formula"],
  [/\bformulas?\s+(?:para\s+)?(?:bebes?|infantil(?:es)?|lactantes?)\b/g, "formula"],
  [/\bleche\s+para\s+bebes?\b/g, "formula"],
  [/\bpastillas?\s+azul(?:es)?\b/g, "sildenafil"],
  [/\bviagras?\b/g, "sildenafil"],
];

const queryNormCache = new Map();

alCambiarAliasBusqueda(() => {
  queryNormCache.clear();
  prepCache.clear();
  vernacularCache.clear();
});

export function normalizeCatalogSearchQuery(raw) {
  const key = raw == null ? "" : String(raw);
  const hit = queryNormCache.get(key);
  if (hit !== undefined) return hit;
  let q = normalizarConsulta(key);
  if (q) {
    for (const [re, rep] of CATALOG_QUERY_REPLACEMENTS) {
      q = q.replace(re, rep);
    }
  }
  if (queryNormCache.size > 400) queryNormCache.clear();
  queryNormCache.set(key, q);
  return q;
}

export function matchesAmbiguousShortCatalogToken(tok, haystackNorm) {
  const n = String(tok || "");
  const h = String(haystackNorm || "");
  if (!n || !h || !AMBIGUOUS_SHORT_SUBSTRING_TOKENS.has(n)) return false;
  if (!h.includes(n)) return false;
  if (h.startsWith(n)) return true;
  if (h.includes(`/${n}`)) return true;
  for (const seg of h.split("/")) {
    if (seg.trimStart().startsWith(n)) return true;
  }
  let idx = 0;
  while ((idx = h.indexOf(n, idx)) !== -1) {
    const before = idx === 0 ? "" : h[idx - 1];
    const afterPos = idx + n.length;
    const after = afterPos >= h.length ? "" : h[afterPos];
    const isolatedPrep = before === " " && after === " ";
    if (!isolatedPrep) return true;
    idx += n.length;
  }
  return false;
}

function shortCatalogTokenMatchesNormalizedField(tok, fieldNorm, product) {
  if (!tok || !fieldNorm) return false;
  if (AMBIGUOUS_SHORT_SUBSTRING_TOKENS.has(tok)) {
    return matchesAmbiguousShortCatalogToken(tok, fieldNorm);
  }
  if (tokenMatchesInNormalizedHaystack(tok, fieldNorm)) return true;
  if (tok.length >= 5 && !tokenAncladoAlCatalogo(tok, product) && normalizedTextFuzzyMatch(tok, fieldNorm)) return true;
  return false;
}

function catalogTokenMatchRank(tok, fieldNorm) {
  if (!tok || !fieldNorm) return null;
  if (fieldNorm === tok) return 0;
  if (fieldNorm.startsWith(tok)) return 1;
  for (const word of palabrasConPartes(fieldNorm)) {
    if (word.startsWith(tok)) return 2;
  }
  if (fieldNorm.includes(` ${tok}`)) return 3;
  if (shortCatalogTokenMatchesNormalizedField(tok, fieldNorm)) return 6;
  return null;
}

function catalogPhraseMatchRank(qn, tokens, ...fields) {
  return catalogPhraseMatchRankNorm(qn, tokens, ...fields.map((f) => normalizarCampo(f)));
}

function catalogPhraseMatchRankNorm(qn, tokens, ...normFields) {
  let best = null;
  for (const nf of normFields) {
    if (!nf) continue;
    if (tokens.length >= 2 && nf.includes(qn)) {
      best = best == null ? 2 : Math.min(best, 2);
      continue;
    }
    for (const t of tokens) {
      const r = catalogTokenMatchRank(t, nf);
      if (r != null) best = best == null ? r : Math.min(best, r);
    }
  }
  return best;
}

function tiendaFieldsMatchNormalizedTokens(fieldsRaw, queryRaw) {
  const q = normalizeCatalogSearchQuery(queryRaw);
  if (!q) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const normalizedFields = fieldsRaw.map((f) => normalizarCampo(f)).filter((nf) => nf !== "");
  return tokens.every((tok) =>
    normalizedFields.some((nf) => shortCatalogTokenMatchesNormalizedField(tok, nf))
  );
}

function catalogTokensMatchNameLikeFields(tokens, product) {
  const entries = getProductoIndexado(product).nameLike;
  return tokens.every((tok) =>
    entries.some((e) => catalogTokenMatchesField(tok, e.kind, e.norm, { queryTokens: tokens, product }))
  );
}

function normalizedHaystackMatchesPhrase(haystackNorm, qn, tokens) {
  if (!haystackNorm || !qn) return false;
  if (tokens.length >= 2) return haystackNorm.includes(qn);
  const t = tokens[0];
  return shortCatalogTokenMatchesNormalizedField(t, haystackNorm);
}

export function levenshtein(a, b) {
  const s = String(a);
  const t = String(b);
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;
  let prev = Array.from({ length: t.length + 1 }, (_, j) => j);
  for (let i = 1; i <= s.length; i++) {
    const cur = [i];
    for (let j = 1; j <= t.length; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[t.length];
}

/** "loratadina" dentro de "desloratadina" no es typo: es otra molécula. */
export function isAffixedSubstanceCollision(a, b) {
  if (!a || !b || a === b) return false;
  // Solo tokens sueltos: "desloratadina" vs "loratadina".
  // "loratadina ambroxol" sí debe poder coincidir con "loratadina".
  if (a.includes(" ") || b.includes(" ")) return false;
  // Prefijo de la misma palabra ("levofloxaci" → "levofloxacino") no es otra molécula.
  if (a.startsWith(b) || b.startsWith(a)) return false;
  return a.includes(b) || b.includes(a);
}

const wordsCache = new Map();

/** Palabras del campo (≥2 letras) y sus partes separadas por guion o diagonal. */
function palabrasFuzzy(textNorm) {
  let ws = wordsCache.get(textNorm);
  if (!ws) {
    ws = palabrasConPartes(textNorm)
      .filter((w) => w.length >= 2)
      .map((w) => ({ w, m: maskLetras(w) }));
    if (wordsCache.size > 30000) wordsCache.clear();
    wordsCache.set(textNorm, ws);
  }
  return ws;
}

/**
 * Máscara de caracteres distintos (hash a 31 bits). Cota inferior barata de la
 * distancia de edición: cada carácter de uno que el otro no tiene cuesta ≥ 1.
 */
function maskLetras(w) {
  let m = 0;
  for (let i = 0; i < w.length; i += 1) m |= 1 << (w.charCodeAt(i) % 31);
  return m;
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

/** Levenshtein con tope: si la distancia supera `max` devuelve max + 1 sin terminar la tabla. */
function levenshteinTope(a, b, max) {
  const n = a.length;
  const m = b.length;
  if (Math.abs(n - m) > max) return max + 1;
  if (a === b) return 0;
  if (!n) return m;
  if (!m) return n;
  let prev = new Array(m + 1);
  let cur = new Array(m + 1);
  for (let j = 0; j <= m; j += 1) prev[j] = j;
  for (let i = 1; i <= n; i += 1) {
    cur[0] = i;
    let minFila = cur[0];
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j += 1) {
      const cost = ai === b.charCodeAt(j - 1) ? 0 : 1;
      const v = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      cur[j] = v;
      if (v < minFila) minFila = v;
    }
    if (minFila > max) return max + 1;
    const t = prev;
    prev = cur;
    cur = t;
  }
  return prev[m];
}

export function minEditDistanceQueryToText(queryNorm, textNorm) {
  if (!queryNorm || !textNorm) return Infinity;
  const full = isAffixedSubstanceCollision(queryNorm, textNorm)
    ? Infinity
    : levenshtein(queryNorm, textNorm);
  let m = full;
  for (const { w } of palabrasFuzzy(textNorm)) {
    if (Math.abs(w.length - queryNorm.length) > 6) continue;
    if (isAffixedSubstanceCollision(queryNorm, w)) continue;
    const d = levenshtein(queryNorm, w);
    if (d < m) m = d;
  }
  return m;
}

/** Dos letras seguidas cambiadas de lugar: "cefagen" → "ceafgen". Cuenta como un error. */
function esTransposicionAdyacente(a, b) {
  if (!a || !b || a.length !== b.length || a === b) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  if (i >= a.length - 1) return false;
  if (a[i] !== b[i + 1] || a[i + 1] !== b[i]) return false;
  return a.slice(i + 2) === b.slice(i + 2);
}

function distanciaTypo(a, b, max) {
  if (esTransposicionAdyacente(a, b)) return 1;
  return levenshteinTope(a, b, max);
}

function maxTypoForLength(len) {
  // Hasta siete letras, dos cambios juntan palabras distintas:
  // "paleta"/"tableta", "fiebre"/"fibra", "diarrea"/"diaria", "agruras"/"agujas".
  if (len <= 7) return 1;
  // Tres cambios ya cruzan antibióticos distintos: azitromicina / eritromicina.
  return 2;
}

/**
 * Typo tolerado contra el campo completo o contra cada palabra (y cada parte
 * separada por guion/diagonal: "band-aid" → "band", "aid").
 * Mismo criterio que antes (distancia ≤ tope por longitud, o ratio ≤ 0.34),
 * pero con Levenshtein acotado: casi todas las palabras se descartan por longitud.
 */
const fuzzyMemo = new Map();

export function normalizedTextFuzzyMatch(queryNorm, textNorm) {
  if (!queryNorm || queryNorm.length < 2 || !textNorm) return false;
  // Marca, forma, categoría y laboratorio se repiten en cientos de productos:
  // el veredicto de (consulta, texto) se calcula una sola vez.
  let porTexto = fuzzyMemo.get(queryNorm);
  if (!porTexto) {
    if (fuzzyMemo.size >= 64) fuzzyMemo.clear();
    porTexto = new Map();
    fuzzyMemo.set(queryNorm, porTexto);
  }
  const previo = porTexto.get(textNorm);
  if (previo !== undefined) return previo;
  const veredicto = calcularFuzzyMatch(queryNorm, textNorm);
  if (porTexto.size > 60000) porTexto.clear();
  porTexto.set(textNorm, veredicto);
  return veredicto;
}

function calcularFuzzyMatch(queryNorm, textNorm) {
  if (tokenMatchesInNormalizedHaystack(queryNorm, textNorm)) return true;
  const maxTypo = maxTypoForLength(queryNorm.length);
  const words = palabrasFuzzy(textNorm);

  if (!isAffixedSubstanceCollision(queryNorm, textNorm)) {
    if (distanciaTypo(queryNorm, textNorm, maxTypo) <= maxTypo) return true;
    if (!words.length) {
      return distanciaTypo(queryNorm, textNorm, maxTypo) <= maxTypo;
    }
  }

  const mq = maskLetras(queryNorm);
  for (const { w, m } of words) {
    if (Math.abs(w.length - queryNorm.length) > maxTypo) continue;
    if (!esTransposicionAdyacente(queryNorm, w) && cotaMascaras(mq, m) > maxTypo) continue;
    if (isAffixedSubstanceCollision(queryNorm, w)) continue;
    const d = distanciaTypo(queryNorm, w, maxTypo);
    if (d <= maxTypo) return true;
  }
  return false;
}

/**
 * Motor unificado: tienda, POS, inventario, lotes, promociones.
 * @param {{ inventario?: boolean, allowDescripcion?: boolean }} options
 */
export function catalogProductMatchesBusqueda(product, queryRaw, options = {}) {
  const { inventario = false, allowDescripcion = false } = options;
  const raw = String(queryRaw || "").trim();
  if (!raw) return true;

  const prep = prepararConsulta(raw);
  const { q, directQ, tokens } = prep;
  if (!tokens.length) return true;

  // El texto persistido completo siempre se encuentra a sí mismo. Esto evita
  // que unidades/conectores de nombres largos rompan el AND por tokens.
  const nm = getProductoIndexado(product).norm;
  const directIdentityFields = [
    nm.nombre,
    nm.marca,
    nm.denominacion_distintiva,
    nm.principio_activo,
    nm.denominacion_generica,
  ];
  for (const field of directIdentityFields) {
    if (!field) continue;
    if (field === directQ) return true;
    // Evita desloratadina al buscar loratadina; permite "loratadina ambroxol".
    if (isAffixedSubstanceCollision(field, directQ)) continue;
    if (directQ.length <= 3 && /^[a-z]+$/.test(directQ)) {
      // "tos" no es "ricitos": las palabras cortas solo al inicio de palabra.
      if (field === directQ || field.startsWith(`${directQ}`) || field.includes(` ${directQ}`) || field.includes(`-${directQ}`) || field.includes(`/${directQ}`)) return true;
      continue;
    }
    if (field.includes(directQ)) return true;
  }

  if (catalogFieldsMatchAllTokens(product, raw, { inventario })) return true;

  if (!allowDescripcion) return false;

  const desc = normalizarCampo(product?.descripcion || "");
  if (desc && tokens.length >= 2 && desc.includes(q)) return true;
  if (desc && q.length >= 8 && tokens.every((t) => t.length >= 5 && shortCatalogTokenMatchesNormalizedField(t, desc))) {
    return true;
  }

  return false;
}

function catalogSearchRelevanceRank(product, queryRaw, { inventario = false } = {}) {
  const raw = String(queryRaw ?? "").trim();
  if (!raw) return 0;
  const prep = prepararConsulta(raw);
  const qn = prep.q;
  const directQn = prep.directQ;
  if (!qn) return 40;
  const tokens = prep.required;
  const nm = getProductoIndexado(product).norm;
  const n = nm.nombre;
  const pa = nm.principio_activo;
  const dg = nm.denominacion_generica;
  const dd = nm.denominacion_distintiva;
  const marca = nm.marca;
  const lab = nm.laboratorio;
  const conc = nm.concentracion;
  const pres = nm.presentacion;
  const forma = nm.forma_farmaceutica;
  const sku = nm.sku;
  const cb = nm.codigo_barras;
  const cat = nm.categoria;
  const sub = nm.subcategoria;
  const ubic = nm.ubicacion;
  const everyIn = (hay) =>
    tokens.length > 0 && tokens.every((t) => shortCatalogTokenMatchesNormalizedField(t, hay, product));
  const everyInNameLike = () => catalogTokensMatchNameLikeFields(tokens, product);

  // Identidad exacta antes de cualquier coincidencia fuzzy en otro campo.
  if (sku === directQn || cb === directQn) return 0;
  if (n === directQn) return 0;
  if (marca === directQn) return 1;
  if (dd === directQn) return 1;
  // Laboratorio: mismo criterio que marca, un escalón abajo.
  if (lab && lab === directQn) return 2;

  if (normalizedHaystackMatchesPhrase(n, qn, tokens)) {
    const pr = catalogPhraseMatchRankNorm(qn, tokens, n);
    return pr != null ? pr : 0;
  }
  if (everyIn(n)) {
    const pr = catalogPhraseMatchRankNorm(qn, tokens, n);
    return pr != null ? pr + 1 : 2;
  }
  if (normalizedHaystackMatchesPhrase(marca, qn, tokens)) return 1;
  if (everyIn(marca)) return 2;
  if (lab && normalizedHaystackMatchesPhrase(lab, qn, tokens)) return 2;
  if (lab && everyIn(lab)) return 3;
  const boostPatenteSiAplica = (rank) => {
    const tipo = String(product?.tipo || "").toLowerCase();
    // Buscar "loratadina" no debe hundir Clarityne debajo de todos los genéricos.
    if (tipo === "marca" || tipo === "patente") return Math.max(0, rank - 1);
    return rank;
  };
  if (normalizedHaystackMatchesPhrase(pa, qn, tokens)) return boostPatenteSiAplica(3);
  if (normalizedHaystackMatchesPhrase(dg, qn, tokens)) return boostPatenteSiAplica(3);
  if (normalizedHaystackMatchesPhrase(dd, qn, tokens)) return 4;
  if (everyIn(pa)) return boostPatenteSiAplica(4);
  if (everyIn(dg)) return boostPatenteSiAplica(5);
  if (everyIn(dd)) return 6;
  if (qn.length >= 2 && (sku.startsWith(qn) || cb.startsWith(qn))) return 5;
  if (everyInNameLike()) return 5;
  if (conc.includes(qn) || pres.includes(qn) || forma.includes(qn)) return 6;
  if (inventario && everyIn(ubic)) return 8;
  if (everyIn(sub)) return 10;
  if (everyIn(cat)) return 12;
  if (catalogProductMatchesBusqueda(product, raw, { inventario, allowDescripcion: false })) return 20;
  return 60;
}

export function catalogSearchSuggestions(products, queryRaw, { limit = 8, inventario = false } = {}) {
  const q = String(queryRaw ?? "").trim();
  if (q.length < 2 || !products?.length) return [];
  registrarVocabularioCatalogo(products);
  const qn = normalizeCatalogSearchQuery(q);
  if (!qn) return [];
  const qTokens = qn.split(/\s+/).filter(Boolean);
  const out = [];

  for (const p of products) {
    if (!p || p.activo === false) continue;
    if (!catalogProductMatchesBusqueda(p, q, { inventario, allowDescripcion: inventario })) continue;

    const sku = p.sku != null && String(p.sku).trim() !== "" ? normalizarCampo(String(p.sku)) : "";
    const cb =
      p.codigo_barras != null && String(p.codigo_barras).trim() !== ""
        ? normalizarCampo(String(p.codigo_barras))
        : "";
    let rank = catalogSearchRelevanceRank(p, q, { inventario });

    if (sku && sku === qn) rank = Math.min(rank, 0);
    else if (cb && cb === qn) rank = Math.min(rank, 0);
    else if (sku && sku.startsWith(qn)) rank = Math.min(rank, 1);
    else if (cb && cb.startsWith(qn)) rank = Math.min(rank, 1);

    const nameRank = catalogPhraseMatchRank(
      qn,
      qTokens,
      p.nombre,
      p.marca,
      p.principio_activo,
      p.denominacion_generica,
      p.denominacion_distintiva,
      p.forma_farmaceutica
    );
    if (nameRank != null) rank = Math.min(rank, nameRank);

    out.push({
      id: p.id,
      nombre: p.nombre || "",
      sku: p.sku != null ? String(p.sku) : "",
      codigo_barras: p.codigo_barras != null ? String(p.codigo_barras) : "",
      stock: p.stock,
      rank,
    });
  }

  out.sort(
    (a, b) =>
      a.rank - b.rank ||
      Number(tieneStockPositivo(b)) - Number(tieneStockPositivo(a)) ||
      String(a.nombre).localeCompare(String(b.nombre), "es")
  );
  return out.slice(0, limit);
}

/**
 * Búsqueda genérica (clientes, expedientes). Usa normalización de catálogo pero sin fuzzy amplio en textos largos.
 */
export function productMatchesSearchQuery(product, queryRaw, valueGetters) {
  if (!String(queryRaw || "").trim()) return true;
  const values = valueGetters.map((fn) => fn(product)).filter((v) => v != null && String(v).trim() !== "");
  const normalizedValues = values.map((v) => normalizarCampo(v));
  const qPhrase = normalizeCatalogSearchQuery(queryRaw);
  if (qPhrase.length >= 2) {
    if (normalizedValues.some((nv) => nv.includes(qPhrase))) return true;
  }
  if (someFieldIncludesNormalizedQuery(values, queryRaw)) return true;
  const tokens = qPhrase.split(/\s+/).filter(Boolean);
  if (!tokens.length) return false;
  return tokens.every((tok) => {
    if (tok.length <= 1) {
      return normalizedValues.some((nv) => nv.includes(tok));
    }
    if (isNormalizedDoseUnitToken(tok)) {
      return normalizedValues.some((nv) => tokenMatchesInNormalizedHaystack(tok, nv));
    }
    if (tok.length < 3) {
      return normalizedValues.some((nv) => nv.includes(tok) || normalizedTextFuzzyMatch(tok, nv));
    }
    return normalizedValues.some((nv) => shortCatalogTokenMatchesNormalizedField(tok, nv));
  });
}

/** Producto de catálogo con campos estándar (tienda / POS). */
export function tiendaProductMatchesBusqueda(product, queryRaw) {
  const catalogo = catalogProductMatchesBusqueda(product, queryRaw, { inventario: false, allowDescripcion: false });
  const intent = coincidenciaIntencionMostrador(product, queryRaw);
  // "formula" en mostrador es leche infantil. "formula corporal" del jabón no cuenta.
  if (normalizarCampo(queryRaw) === "formula") {
    if (intent) return true;
    const nombre = normalizarCampo(`${product?.nombre || ""} ${product?.marca || ""}`);
    return Boolean(catalogo && nombre.includes("formula"));
  }
  return catalogo || Boolean(intent);
}

/** La letra es palabra propia ("vitamina c"), no el prefijo de caja C/30. */
function palabraLetraSuelta(letra, fieldNorm) {
  const h = ` ${String(fieldNorm || "")} `;
  const re = new RegExp(`[^a-z0-9]${letra}(?![a-z0-9/])`);
  return re.test(h);
}

function productoPareceInyectable(product) {
  const texto = normalizarCampo(`${product?.forma_farmaceutica || ""} ${product?.subcategoria || ""} ${product?.nombre || ""}`);
  return /inyect|ampolleta|ampula|jeringa/.test(texto);
}

export function tiendaSearchRelevanceRank(product, queryRaw) {
  const catalogRank = catalogSearchRelevanceRank(product, queryRaw, { inventario: false });
  const intent = coincidenciaIntencionMostrador(product, queryRaw);
  // "formula", "diarrea" o "fiebre" son la pregunta del mostrador. Un jabón
  // con "formula corporal" o una crema "diaria" no debe quedar arriba.
  const qNorm = normalizarCampo(queryRaw);
  if (qNorm === "complejo" || qNorm === "complejo b") {
    const texto = normalizarCampo(`${product?.nombre || ""} ${product?.principio_activo || ""} ${product?.denominacion_generica || ""}`);
    const combo = /diclofenaco|dexametasona|lidocaina|ketorolaco/.test(texto);
    const vitaminaB = !combo && /complejo b|bedoyecta|aderogyl|tribedoce|neurobion/.test(texto);
    if (vitaminaB) return Math.min(catalogRank, 4);
    if (combo || /polimaltosado|ferrico/.test(texto)) return Math.max(catalogRank, 18);
  }
  if (qNorm === "vitamina c" || qNorm === "vitamina d") {
    const nombre = normalizarCampo(product?.nombre || "");
    const pa = normalizarCampo(product?.principio_activo || "");
    const propia = nombre.includes(qNorm) || pa === qNorm || pa.startsWith(`${qNorm} `) || pa.startsWith("acido ascorbico") || pa.startsWith("colecalciferol");
    const mezcla = pa.includes("+") || pa.includes("/");
    const cosmetico = /gel|serum|limpiador|facial|crema|jabon|shampoo/.test(nombre)
      || /cuidado personal|dermocosm|higiene/.test(normalizarCampo(product?.categoria || ""));
    if (cosmetico) return Math.max(catalogRank, 16);
    if (propia && !mezcla) return Math.min(catalogRank, 3);
    if (propia) return Math.max(Math.min(catalogRank, 12), 10);
    return Math.max(catalogRank, 16);
  }
  if (consultaEsIntencionExacta(queryRaw)) {
    let rank = intent ? (catalogRank < 60 ? Math.min(catalogRank, 8) : 8) : (catalogRank < 60 ? Math.max(catalogRank, 24) : catalogRank);
    // Dolor, fiebre y gripa de mostrador se atienden por vía oral. El inyectable no va primero.
    if (intent && /dolor-cabeza|fiebre|gripa|dolor-general/.test(intent.id) && productoPareceInyectable(product)) {
      rank += 12;
    }
    return rank;
  }
  // Identidad, marca, activo y atributos del SKU siempre ganan a una intención.
  if (catalogRank < 60) return catalogRank;
  return intent ? 30 : catalogRank;
}

export function tiendaCatalogSearchSuggestions(products, queryRaw, { limit = 8 } = {}) {
  const direct = catalogSearchSuggestions(products, queryRaw, { limit, inventario: false });
  if (direct.length >= limit) return direct;
  const seen = new Set(direct.map((item) => String(item.id)));
  const related = (products || [])
    .filter((product) => product?.activo !== false && !seen.has(String(product?.id)))
    .filter((product) => coincidenciaIntencionMostrador(product, queryRaw))
    .map((product) => ({
      id: product.id,
      nombre: product.nombre || "",
      sku: product.sku != null ? String(product.sku) : "",
      codigo_barras: product.codigo_barras != null ? String(product.codigo_barras) : "",
      stock: product.stock,
      rank: 30,
    }))
    .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
  return [...direct, ...related].slice(0, limit);
}

export function inventarioProductMatchesBusqueda(product, queryRaw) {
  return catalogProductMatchesBusqueda(product, queryRaw, { inventario: true, allowDescripcion: false });
}

export function inventarioSearchRelevanceRank(product, queryRaw) {
  return catalogSearchRelevanceRank(product, queryRaw, { inventario: true });
}

export function inventarioCatalogSearchSuggestions(products, queryRaw, { limit = 8 } = {}) {
  return catalogSearchSuggestions(products, queryRaw, { limit, inventario: true });
}

function palabrasDeProducto(p) {
  const texto = `${p?.nombre || ""} ${p?.marca || ""} ${p?.principio_activo || ""}`;
  return normalizarCampo(texto).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
}

/**
 * Corrige la consulta con palabras del catálogo.
 * "parasetamol" → "paracetamol". No propone nombres de productos ajenos.
 */
let vocabCorreccionProductos = null;
let vocabCorreccion = null;

function vocabularioDeCorreccion(products) {
  if (products === vocabCorreccionProductos && vocabCorreccion) return vocabCorreccion;
  const vocab = new Set();
  for (const p of products) {
    for (const w of palabrasDeProducto(p)) vocab.add(w);
  }
  vocabCorreccionProductos = products;
  vocabCorreccion = vocab;
  return vocab;
}

export function correccionPalabrasBusqueda(products, queryRaw) {
  const original = String(queryRaw || "").trim();
  if (original.length < 4 || !products?.length) return null;
  const vocab = vocabularioDeCorreccion(products);
  if (!vocab.size) return null;
  const partes = original.split(/(\s+)/);
  let cambio = false;
  const corregidas = partes.map((parte) => {
    if (/^\s+$/.test(parte)) return parte;
    const token = normalizarCampo(parte);
    if (token.length < 4 || vocab.has(token) || /^\d+$/.test(token)) return parte;
    if (esPrefijoDeSinonimoVernaculo(token)) return parte;
    // "diarrea" no es "diaria", "dolor" no es "dolo", "gripa" no es "grip3".
    if (tokenEsPalabraDeIntencion(token)) return parte;
    const maxTypo = maxTypoForLength(token.length);
    let mejor = null;
    let mejorDist = maxTypo + 1;
    for (const w of vocab) {
      if (Math.abs(w.length - token.length) > maxTypo) continue;
      const d = distanciaTypo(token, w, maxTypo);
      if (d > 0 && d < mejorDist) {
        mejorDist = d;
        mejor = w;
      }
    }
    if (!mejor) return parte;
    cambio = true;
    return mejor;
  });
  if (!cambio) return null;
  const corregida = corregidas.join("").replace(/\s+/g, " ").trim();
  if (!corregida || normalizarCampo(corregida) === normalizarCampo(original)) return null;
  return { original, corregida, label: corregida };
}

export function spellSuggestFromProducts(products, queryRaw, { limit = 4, minQueryLen = 3 } = {}) {
  const qRaw = String(queryRaw || "").trim();
  if (qRaw.length < minQueryLen || !products?.length) return [];
  const q = normalizeCatalogSearchQuery(qRaw);
  if (!q || q.length < minQueryLen) return [];
  const scored = [];
  for (const p of products) {
    const name = p.nombre;
    if (!name || !String(name).trim()) continue;
    const nn = normalizarCampo(name);
    const qTokens = q.split(/\s+/).filter(Boolean);
    if (qTokens.length && qTokens.every((t) => nn.includes(t))) continue;
    const dist = minEditDistanceQueryToText(q, nn);
    const maxLen = Math.max(q.length, nn.length);
    const ratio = maxLen ? dist / maxLen : 1;
    const maxTypo = maxTypoForLength(q.length);
    if (dist <= maxTypo + 1 || ratio <= 0.4) {
      scored.push({ label: name, dist, ratio, id: p.id });
    }
  }
  scored.sort((a, b) => a.dist - b.dist || a.ratio - b.ratio);
  const out = [];
  const seen = new Set();
  for (const s of scored) {
    const key = normalizarCampo(s.label);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label: s.label, productId: s.id });
    if (out.length >= limit) break;
  }
  return out;
}
