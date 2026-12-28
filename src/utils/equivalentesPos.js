/** Opciones visuales del POS relacionadas por principio activo. */
import { normalizeForSearch } from "../utils";
import { normalizedTextFuzzyMatch } from "./fuzzySearch";

const RUIDO_SUSTANCIA = new Set(["clorhidrato", "hidrocloruro", "maleato", "sulfato", "fosfato", "nitrato", "acetato", "tartrato", "citrato", "succinato", "besilato", "mesilato", "sodico", "sodica", "sodio", "calcico", "calcio", "potasico", "potasio", "magnesico", "acido", "dihidratado", "monohidratado", "trihidrato", "anhidro", "micronizado", "purificado", "del", "con", "mas", "por"]);
const NO_ES_SUSTANCIA = new Set(["producto", "homeopatico", "homeopatica", "natural", "naturales", "material", "curacion", "plastico", "sintetico", "sinteticos", "suplemento", "nutricional", "alimento", "cosmetico", "cosmeticos", "formula", "surfactantes", "tensioactivos", "detergentes", "capilar", "corporal", "facial", "emolientes", "humectantes", "antitranspirante", "desodorante", "jabon", "latex", "absorbente", "celulosa", "limpiadora", "limpiador", "solucion", "higiene", "aseo", "varios", "otros", "generico", "genericos"]);
const CONSULTAS_AMBIGUAS = new Set(["para", "dolor", "medicina", "medicamento", "pastilla", "pastillas", "jarabe", "crema", "gotas", "adulto", "nino", "nina"]);
const MAX_OPCIONES_GRUPO = 36;
const MAX_OPCIONES_SUSTANCIA = 80;
const RESULTADOS_QUE_DECIDEN = 24;
const cacheClave = new WeakMap();

export function claveSustancia(producto) {
  if (producto && typeof producto === "object" && cacheClave.has(producto)) return cacheClave.get(producto);
  const crudo = String(producto?.principio_activo || producto?.denominacion_generica || "");
  let s = normalizeForSearch(crudo);
  if (s) s = s.replace(/\b\d+([.,]\d+)?\s*(mg|mcg|ug|g|gr|kg|ml|l|lt|ui|iu|meq|%)\b/g, " ").replace(/\d+\s*\/\s*\d+/g, " ").replace(/\b\d+([.,]\d+)?\b/g, " ").replace(/[^a-z]+/g, " ");
  const palabras = s.split(" ").filter((w) => w.length > 2 && !RUIDO_SUSTANCIA.has(w));
  const clave = !palabras.length || palabras.some((w) => NO_ES_SUSTANCIA.has(w)) ? "" : [...new Set(palabras)].sort().join("+");
  if (producto && typeof producto === "object") cacheClave.set(producto, clave);
  return clave;
}

function norm(value) { return normalizeForSearch(String(value || "")).replace(/\s+/g, " ").trim(); }

function formaDe(producto) {
  const s = norm(`${producto?.forma_farmaceutica || ""} ${producto?.presentacion || ""} ${producto?.nombre || ""}`);
  if (/\b(tableta|tabletas|tab|comprimido|comprimidos|gragea|grageas)\b/.test(s)) return "tabletas";
  if (/\b(capsula|capsulas|cap)\b/.test(s)) return "capsulas";
  if (/\b(suspension|jarabe|solucion oral)\b/.test(s)) return "suspension";
  if (/\b(gota|gotas)\b/.test(s)) return "gotas";
  if (/\b(unguento|pomada)\b/.test(s)) return "unguento";
  if (/\b(crema)\b/.test(s)) return "crema";
  if (/\b(ampolleta|inyectable|frasco ampula)\b/.test(s)) return "inyectable";
  if (/\b(polvo|sobre|sobres)\b/.test(s)) return "polvo";
  return norm(producto?.forma_farmaceutica);
}

function viaDe(producto) {
  const declarada = norm(producto?.via_administracion || producto?.via || "");
  if (declarada) return declarada;
  const s = norm(`${producto?.forma_farmaceutica || ""} ${producto?.presentacion || ""} ${producto?.nombre || ""}`);
  if (/oftalm|ocular/.test(s)) return "oftalmica";
  if (/otico|auricular/.test(s)) return "otica";
  if (/nasal/.test(s)) return "nasal";
  if (/topico|topica|crema|unguento|pomada/.test(s)) return "topica";
  if (/inyectable|ampolleta|intramuscular|intravenosa/.test(s)) return "inyectable";
  if (/tableta|capsula|comprimido|gragea|suspension|jarabe|solucion oral|sobre/.test(s)) return "oral";
  return "";
}

// Si falta un atributo en uno de los dos, no afirmamos compatibilidad.
// Dos valores vacíos sí son iguales; vacío frente a un dato declarado, no.
function igualSiDeclarado(a, b) { return a === b; }
/**
 * Misma dosis aunque la ficha la escriba distinto:
 * "80 mg / 12.5 mg" = "80/12.5 mg", "1 g" = "1000 mg".
 * Si algún pedazo no es número + unidad, compara el texto tal cual.
 */
export function concentracionComparable(p) {
  const s = norm(p?.concentracion).replace(/\s+/g, "").replace(/miligramos?/g, "mg").replace(/,(?=\d)/g, ".");
  const partes = s.split(/[/+]/).map((x) => /^(\d*\.?\d+)([a-z%]*)$/.exec(x));
  if (!s || partes.some((m) => !m)) return s;
  let unidad = "";
  const salida = [];
  // De derecha a izquierda: en "80/12.5 mg" el 80 toma la unidad que sigue.
  for (let i = partes.length - 1; i >= 0; i -= 1) {
    unidad = partes[i][2] || unidad;
    const n = Number(partes[i][1]);
    const gramos = unidad === "g" || unidad === "gr";
    salida.unshift(gramos ? `${Number((n * 1000).toFixed(6))}mg` : `${n}${unidad}`);
  }
  return salida.join("/");
}
function presentacionDe(p) { return norm(p?.contenido || p?.presentacion); }

/** 7 tabletas vs "caja con 7 tabletas" / C/20 es el mismo empaque. */
export function empaqueComparable(producto) {
  const upc = Number(producto?.unidades_por_caja);
  const s = norm(`${producto?.contenido || ""} ${producto?.presentacion || ""} ${producto?.nombre || ""}`);
  const m =
    s.match(/\b(?:c\/\s*|caja\s+(?:con\s+|c\/\s*))(\d+)\b/) ||
    s.match(/\b(\d+)\s*(tabletas?|tabs?|capsulas?|caps?|comprimidos?|grageas?)\b/);
  if (m) return `${m[1]}-${formaDe(producto)}`;
  if (Number.isFinite(upc) && upc > 0) return `${upc}-${formaDe(producto)}`;
  return presentacionDe(producto);
}

export function clasificarRelacionProducto(producto, ancla) {
  if (claveSustancia(producto) !== claveSustancia(ancla)) return "ninguna";
  if (!igualSiDeclarado(formaDe(producto), formaDe(ancla)) || !igualSiDeclarado(viaDe(producto), viaDe(ancla)) || !igualSiDeclarado(concentracionComparable(producto), concentracionComparable(ancla))) return "otra_forma";
  return igualSiDeclarado(empaqueComparable(producto), empaqueComparable(ancla)) ? "misma_configuracion" : "otro_contenido";
}

function precioNum(p) { const n = parseFloat(p?.precio); return Number.isFinite(n) ? n : Infinity; }

/** Sólo respeta el dato explícito; no infiere clasificación desde el nombre. */
export function etiquetaTipoProducto(producto) {
  const tipo = norm(producto?.tipo);
  if (tipo === "marca" || tipo === "patente") return "Patente";
  if (tipo === "generico") return "Genérico";
  return "";
}

function consultaEsClara(query, resultados) {
  const q = norm(query);
  if (q.length < 4 || CONSULTAS_AMBIGUAS.has(q)) return false;
  const tokens = q.split(" ").filter((t) => t.length >= 4 && !CONSULTAS_AMBIGUAS.has(t));
  if (!tokens.length) return false;
  return (resultados || []).slice(0, RESULTADOS_QUE_DECIDEN).some((p) => {
    const campos = [p?.nombre, p?.marca, p?.principio_activo, p?.denominacion_generica].map(norm).filter(Boolean);
    return tokens.every((token) => campos.some((campo) => normalizedTextFuzzyMatch(token, campo)));
  });
}

/** Jaloma, Colgate…: la misma marca cubre familias distintas. */
function marcaConVariasFamilias(resultados, query) {
  const directos = (resultados || []).filter((p) => coincideConsultaDirecta(p, query));
  if (directos.length < 2) return false;
  const claves = new Set(directos.map((p) => claveSustancia(p)));
  return claves.size > 1;
}

/** La vendedora escribió la marca: todos esos SKU van arriba, no solo el primero. */
function nombreContieneConsulta(texto, q) {
  const n = norm(texto);
  if (!n || !q || q.length < 4) return false;
  const palabras = n.split(" ").filter(Boolean);
  // Solo palabras internas: el primer token sigue las reglas de marca/patente.
  return palabras.slice(1).some((w) => w === q || w === `${q}s` || (q.endsWith("s") && w === q.slice(0, -1)));
}

export function coincideConsultaDirecta(producto, query) {
  const q = norm(query);
  if (!q || q.length < 4) return false;
  const marca = norm(producto?.marca);
  const nombre = norm(producto?.nombre);
  const dist = norm(producto?.denominacion_distintiva);
  if (nombreContieneConsulta(nombre, q) || nombreContieneConsulta(dist, q)) return true;
  if (marca && marca.length >= 4 && (marca === q || marca.startsWith(q) || q.startsWith(marca))) return true;
  const tipo = norm(producto?.tipo);
  const esPatenteTipo = tipo === "marca" || tipo === "patente";
  const primera = (nombre.split(" ")[0] || "");
  if (primera === q && (esPatenteTipo || primera === marca)) return true;
  const primDist = (dist.split(" ")[0] || "");
  if (primDist === q && (esPatenteTipo || primDist === marca)) return true;
  return false;
}

function etiquetaDirectaDe(productos, query) {
  const marcas = [...new Set((productos || []).map((p) => String(p?.marca || "").trim()).filter(Boolean))];
  if (marcas.length === 1) return marcas[0];
  const q = String(query || "").trim();
  if (!q) return "Lo que buscaste";
  return q.charAt(0).toUpperCase() + q.slice(1);
}


function tokensDeClave(clave) {
  return String(clave || "").split("+").filter(Boolean);
}

function tokenCubreSustancia(token, sustancia) {
  if (!token || !sustancia) return false;
  if (token === sustancia) return true;
  // Prefijo largo: "levofloxaci" (11) abre levofloxacino. "neomici" (7) no.
  if (token.length >= 8 && (sustancia.startsWith(token) || token.startsWith(sustancia))) return true;
  if (token.length >= 8 && normalizedTextFuzzyMatch(token, sustancia)) return true;
  return false;
}

/** Si la consulta nombra la sustancia del ancla (loratadina, árnica…), expandimos a claves que la contengan. */
function tokensSustanciaBuscada(query, claveAncla) {
  const qTokens = norm(query).split(" ").filter((t) => t.length >= 4);
  if (!qTokens.length || !claveAncla) return [];
  const anclaTokens = tokensDeClave(claveAncla);
  const cubiertos = qTokens.filter((t) => anclaTokens.some((s) => tokenCubreSustancia(t, s)));
  // Sustancia completa o prefijo largo ("levofloxaci"). "neomici" (7) no.
  return cubiertos.length === qTokens.length ? cubiertos : [];
}

function claveContieneSustancia(clave, tokensSustancia) {
  if (!tokensSustancia.length) return false;
  const claveTokens = tokensDeClave(clave);
  return tokensSustancia.every((t) => claveTokens.some((s) => tokenCubreSustancia(t, s) || tokenCubreSustancia(s, t)));
}

function ordenarProductos(opciones, query) {
  const q = norm(query);
  return [...opciones].sort((a, b) => {
    const aDirecto = q && [a?.nombre, a?.marca].some((x) => norm(x).includes(q));
    const bDirecto = q && [b?.nombre, b?.marca].some((x) => norm(x).includes(q));
    if (aDirecto !== bDirecto) return aDirecto ? -1 : 1;
    // Al buscar el genérico, la patente no debe hundirse solo por precio.
    const aPat = etiquetaTipoProducto(a) === "Patente" ? 0 : 1;
    const bPat = etiquetaTipoProducto(b) === "Patente" ? 0 : 1;
    if (aPat !== bPat) return aPat - bPat;
    return precioNum(a) - precioNum(b) || String(a?.nombre || "").localeCompare(String(b?.nombre || ""), "es");
  });
}

export function grupoOpcionesRelacionadas(productos, ancla, query = "") {
  const clave = claveSustancia(ancla);
  if (!clave) return null;
  const tokensBuscados = tokensSustanciaBuscada(query, clave);
  const expandirPorSustancia = tokensBuscados.length > 0;
  const opciones = (productos || []).filter((p) => {
    if (p?.activo === false) return false;
    const c = claveSustancia(p);
    if (!c) return false;
    if (c === clave) return true;
    // "loratadina" debe traer también Loratadina/Ambroxol; "arnica" → árnica montana.
    // "afrin" (marca) no expande: tokensBuscados queda vacío.
    return expandirPorSustancia && claveContieneSustancia(c, tokensBuscados);
  });
  const max = expandirPorSustancia ? MAX_OPCIONES_SUSTANCIA : MAX_OPCIONES_GRUPO;
  if (opciones.length < 2) return null;
  // Familias grandes: truncar, no tumbar el tablero (antes >max devolvía null y se perdía el agrupado).
  const opcionesCapped = opciones.length > max
    ? ordenarProductos(opciones, query).slice(0, max)
    : opciones;
  const totalReal = opciones.length;
  const secciones = { mismaConfiguracion: [], otroContenido: [], otrasPresentaciones: [] };
  opcionesCapped.forEach((p) => {
    const c = claveSustancia(p);
    // Combinaciones u otras claves que contienen la sustancia → otras presentaciones.
    const relacion = c === clave ? clasificarRelacionProducto(p, ancla) : "otra_forma";
    if (relacion === "misma_configuracion") secciones.mismaConfiguracion.push(p);
    else if (relacion === "otro_contenido") secciones.otroContenido.push(p);
    else if (relacion === "otra_forma") secciones.otrasPresentaciones.push(p);
  });
  Object.keys(secciones).forEach((k) => { secciones[k] = ordenarProductos(secciones[k], query); });

  const coincidenciasDirectas = [];
  const vistos = new Set();
  ["mismaConfiguracion", "otroContenido", "otrasPresentaciones"].forEach((k) => {
    secciones[k] = secciones[k].filter((p) => {
      if (!coincideConsultaDirecta(p, query)) return true;
      if (!vistos.has(p.id)) {
        vistos.add(p.id);
        coincidenciasDirectas.push(p);
      }
      return false;
    });
  });

  return {
    clave,
    etiqueta: String(ancla?.principio_activo || ancla?.denominacion_generica || "").trim(),
    etiquetaDirecta: coincidenciasDirectas.length ? etiquetaDirectaDe(coincidenciasDirectas, query) : "",
    ancla,
    total: totalReal,
    mostrados: opcionesCapped.length,
    coincidenciasDirectas: ordenarProductos(coincidenciasDirectas, query),
    ...secciones,
  };
}

/** Productos cuyo nombre/marca ya nombran lo tecleado (no solo el PA). */
function coincidenciasPorNombreOMarca(resultados, query) {
  const q = norm(query);
  if (!q || q.length < 4) return [];
  return (resultados || []).filter((p) => {
    const campos = [p?.nombre, p?.marca, p?.denominacion_distintiva].map(norm).filter(Boolean);
    return campos.some((campo) => campo === q || campo.startsWith(`${q} `) || campo.includes(` ${q} `) || campo.includes(` ${q}`) || campo.startsWith(q));
  });
}

/** Hits de búsqueda que nombran la consulta en nombre/marca/PA (para no esconderlos). */
function coincidenciasVisiblesDeBusqueda(resultados, query) {
  const q = norm(query);
  if (!q || q.length < 4) return [];
  const tokens = q.split(" ").filter((t) => t.length >= 4);
  return (resultados || []).filter((p) => {
    const campos = [p?.nombre, p?.marca, p?.denominacion_distintiva, p?.principio_activo, p?.denominacion_generica].map(norm).filter(Boolean);
    if (campos.some((campo) => campo === q || campo.startsWith(`${q} `) || campo.includes(` ${q} `) || campo.includes(` ${q}`) || campo.startsWith(q))) {
      return true;
    }
    // Token de sustancia como palabra completa en PA: "loratadina" en "loratadina ambroxol",
    // no dentro de "desloratadina".
    return tokens.some((t) => campos.some((campo) => {
      const partes = campo.split(" ").filter(Boolean);
      return partes.some((w) => w === t || w === `${t}s`);
    }));
  });
}

function idsDelGrupo(grupo) {
  const ids = new Set();
  for (const lista of [grupo?.coincidenciasDirectas, grupo?.mismaConfiguracion, grupo?.otroContenido, grupo?.otrasPresentaciones]) {
    (lista || []).forEach((p) => { if (p?.id != null) ids.add(p.id); });
  }
  return ids;
}

/**
 * El tablero sustituye la lista de búsqueda. Si deja fuera varios productos que
 * ya traen la consulta en el nombre (árnica montana vs árnica, homeopáticos sin
 * PA usable, misma marca con otra fórmula), la vendedora pierde piezas. En ese
 * caso se conserva TableroResultados.
 */
function grupoCubreLoBuscado(grupo, resultados, query) {
  // Con la lista de búsqueda siempre visible debajo, el tablero puede quedarse
  // aunque no cubra el 100%. Sólo se descarta si casi no aporta (cubre < 40%).
  if (!grupo) return false;
  const directos = coincidenciasVisiblesDeBusqueda(resultados, query);
  if (directos.length <= 1) return true;
  const ids = idsDelGrupo(grupo);
  const cubiertos = directos.filter((p) => ids.has(p.id)).length;
  return cubiertos >= Math.max(1, Math.ceil(directos.length * 0.4));
}

/** Incorpora hits de búsqueda que el grupo exacto dejó fuera (homeopáticos, marcas sin PA…). */
function fusionarHitsFaltantes(grupo, resultados, query) {
  if (!grupo) return null;
  const ids = idsDelGrupo(grupo);
  const tokensGrupo = tokensDeClave(grupo.clave);
  const faltantes = coincidenciasVisiblesDeBusqueda(resultados, query).filter((p) => {
    if (p?.id == null || ids.has(p.id)) return false;
    const c = claveSustancia(p);
    // Homeopático / sin PA: si el nombre ya dice lo buscado, se queda.
    if (!c) return true;
    // Combinaciones de la misma sustancia (loratadina+ambroxol). No un SKU
    // que solo comparte prefijo de nombre ("neomici" → Neomici Polimixi…).
    return tokensGrupo.length > 0 && tokensGrupo.every((t) => tokensDeClave(c).includes(t));
  });
  if (!faltantes.length) return grupo;
  return {
    ...grupo,
    otrasPresentaciones: ordenarProductos([...(grupo.otrasPresentaciones || []), ...faltantes], query),
    total: grupo.total + faltantes.length,
  };
}

function conCoberturaONull(grupo, resultados, query) {
  const completo = fusionarHitsFaltantes(grupo, resultados, query);
  return grupoCubreLoBuscado(completo, resultados, query) ? completo : null;
}

export function grupoEquivalentesDeBusqueda(productos, resultados, query = "") {
  if (!consultaEsClara(query, resultados)) return null;
  const top = (resultados || []).slice(0, RESULTADOS_QUE_DECIDEN);
  const q = norm(query);
  const primero = top[0];
  // "paleta" no debe abrir un tablero de tabletas: el primer hit nombra
  // la consulta y no tiene familia de sustancia.
  if (primero && coincideConsultaDirecta(primero, query) && !claveSustancia(primero)) {
    return null;
  }

  // Una marca con varias familias (Jaloma aceite vs Jaloma agua) no se
  // puede colapsar a "opciones con PARAFINA": esconde el resto.
  if (marcaConVariasFamilias(resultados, query)) return null;

  // Marca o nombre escrito de verdad (Treda, Nineka), no un prefijo de sustancia
  // que también abre otro SKU ("neomici" → "Neomici Polimixi…").
  const anclaDirecta = top.find((p) => {
    if (!q) return false;
    const marca = norm(p?.marca);
    const nombre = norm(p?.nombre);
    const dist = norm(p?.denominacion_distintiva);
    if ([marca, nombre, dist].includes(q)) return true;
    if (marca && q.length >= 4 && marca.length >= 4 && (marca.startsWith(q) || q.startsWith(marca))) return true;
    const variasPalabras = q.split(" ").length >= 2;
    if (variasPalabras && [nombre, dist].some((campo) => campo.startsWith(`${q} `) || campo.includes(` ${q} `))) return true;
    return false;
  });
  if (anclaDirecta) {
    // Si el producto directo no tiene alternativas, no buscamos un grupo ajeno:
    // se conserva la lista/ficha normal para esa búsqueda.
    return conCoberturaONull(grupoOpcionesRelacionadas(productos, anclaDirecta, query), resultados, query);
  }

  const candidatos = new Map();
  top.forEach((p, orden) => {
    const clave = claveSustancia(p);
    if (!clave) return;
    if (!candidatos.has(clave)) candidatos.set(clave, { n: 0, orden, ancla: p });
    candidatos.get(clave).n += 1;
  });
  const ordenados = [...candidatos.values()].sort((a, b) => b.n - a.n || a.orden - b.orden);
  for (const candidato of ordenados) {
    const grupo = conCoberturaONull(grupoOpcionesRelacionadas(productos, candidato.ancla, query), resultados, query);
    if (grupo) return grupo;
  }
  return null;
}

export const agruparOpcionesEquivalentes = grupoOpcionesRelacionadas;
export const esPatente = (producto) => etiquetaTipoProducto(producto) === "Patente";
