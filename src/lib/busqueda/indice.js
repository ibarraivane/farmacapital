/**
 * Índice de búsqueda en memoria.
 *
 * Normalizar ~12 campos por producto en cada tecla es lo que hacía lenta la
 * búsqueda (y el sort re-normalizaba en cada comparación). Aquí se hace una
 * vez por producto y se reutiliza hasta que cambie algún campo de texto.
 *
 *  - getProductoIndexado(p): entrada de un producto, memorizada por identidad
 *    del objeto y validada contra los valores crudos (si editan el nombre en
 *    sitio, se reconstruye).
 *  - buildSearchIndex(productos): índice del arreglo completo, memorizado por
 *    identidad del arreglo (igual que getScanIndex de barcodeProductLookup).
 */
import { normalizarCampo, palabrasConPartes } from "./normalizar";

/** Campos de catálogo. El orden fija el de los entries. */
const CAMPOS_BASE = [
  "nombre",
  "principio_activo",
  "denominacion_generica",
  "denominacion_distintiva",
  "marca",
  "laboratorio",
  "concentracion",
  "presentacion",
  "forma_farmaceutica",
  "sku",
  "codigo_barras",
  "categoria",
  "subcategoria",
];

/** Solo en Inventario. `ubicacion` sale de ubicacion_texto || ubicacion. */
const CAMPOS_INVENTARIO = ["ubicacion", "zona", "anaquel", "cajon", "proveedor"];

/** Campos que cuentan como "nombre" (ancla, rango por nombre). */
export const CATALOG_NAME_LIKE_KINDS = new Set([
  "nombre",
  "marca",
  "laboratorio",
  "principio_activo",
  "denominacion_generica",
  "denominacion_distintiva",
  "concentracion",
  "presentacion",
  "forma_farmaceutica",
  "subcategoria",
]);

/** Desempate de búsqueda: a igual rango, lo que sí hay en anaquel va primero. */
export function tieneStockPositivo(p) {
  const v = Number(p?.stock ?? p?.stock_total ?? p?.piezas ?? 0);
  return Number.isFinite(v) && v > 0;
}

const TODOS = [...CAMPOS_BASE, ...CAMPOS_INVENTARIO];
const N_BASE = CAMPOS_BASE.length;
const IDX_UBICACION = TODOS.indexOf("ubicacion");

/** Claves leídas del producto, en el mismo orden que TODOS, más ubicacion_texto al final. */
const CLAVES_LECTURA = [...TODOS, "ubicacion_texto"];

function leerCrudo(p) {
  const out = new Array(CLAVES_LECTURA.length);
  for (let i = 0; i < CLAVES_LECTURA.length; i += 1) out[i] = p[CLAVES_LECTURA[i]];
  return out;
}

function mismoCrudo(cached, p) {
  for (let i = 0; i < CLAVES_LECTURA.length; i += 1) {
    if (cached[i] !== p[CLAVES_LECTURA[i]]) return false;
  }
  return true;
}

function textoDe(crudo, i) {
  if (i === IDX_UBICACION) {
    const v = crudo[CLAVES_LECTURA.length - 1] || crudo[i];
    return v == null ? "" : String(v);
  }
  const v = crudo[i];
  return v == null ? "" : String(v);
}

function construirEntrada(p, crudo) {
  const norm = {};
  const entries = [];
  const entriesInv = [];
  for (let i = 0; i < TODOS.length; i += 1) {
    const kind = TODOS[i];
    const n = normalizarCampo(textoDe(crudo, i));
    norm[kind] = n;
    if (!n) continue;
    const e = { kind, norm: n };
    if (i < N_BASE) entries.push(e);
    entriesInv.push(e);
  }
  const nameLike = entries.filter((e) => CATALOG_NAME_LIKE_KINDS.has(e.kind));
  const tokens = new Set();
  for (const e of nameLike) for (const w of palabrasConPartes(e.norm)) tokens.add(w);
  // Todo el texto junto: filtro barato ("¿esta subcadena existe en algún campo?").
  let hay = entriesInv.map((e) => e.norm).join("\n");
  // Códigos con guion (XL-3): también existe la forma pegada, para que "xl3" pase el filtro barato.
  for (const e of nameLike) if (e.norm.includes("-")) hay += "\n" + e.norm.replace(/-/g, "");
  return { p, crudo, norm, entries, entriesInv, nameLike, tokens, hay };
}

const porProducto = new WeakMap();

const ENTRADA_VACIA = construirEntrada({}, leerCrudo({}));

export function getProductoIndexado(p) {
  if (!p || typeof p !== "object") return ENTRADA_VACIA;
  const hit = porProducto.get(p);
  if (hit && mismoCrudo(hit.crudo, p)) return hit;
  const nuevo = construirEntrada(p, leerCrudo(p));
  porProducto.set(p, nuevo);
  return nuevo;
}

const porArreglo = new WeakMap();

/**
 * @returns {{ length: number, entradas: Array<ReturnType<typeof construirEntrada>|null> }}
 */
export function buildSearchIndex(productos) {
  if (!Array.isArray(productos)) return { length: 0, entradas: [] };
  const hit = porArreglo.get(productos);
  if (hit && hit.length === productos.length) return hit;
  const entradas = productos.map((p) => (p ? getProductoIndexado(p) : null));
  const idx = { length: productos.length, entradas };
  porArreglo.set(productos, idx);
  return idx;
}
