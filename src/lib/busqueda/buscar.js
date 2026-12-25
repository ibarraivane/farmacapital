/**
 * Búsqueda de catálogo en memoria para POS, Inventario y Lotes.
 *
 * Orden: 1) escaneo exacto (EAN/UPC/SKU): si hay uno, es el único resultado;
 *        2) coincidencia de texto, ordenada por rango de relevancia;
 *        3) a igual rango, con stock > 0 primero.
 * El rango se calcula UNA vez por producto (antes el sort lo recalculaba en
 * cada comparación).
 */
import {
  inventarioProductMatchesBusqueda,
  inventarioSearchRelevanceRank,
  tiendaProductMatchesBusqueda,
  tiendaSearchRelevanceRank,
  registrarVocabularioCatalogo,
  correccionPalabrasBusqueda,
} from "../../utils/fuzzySearch";
import { findProductExactScan } from "../../utils/barcodeProductLookup";
import { buildSearchIndex, tieneStockPositivo } from "./indice";

/**
 * @param {object[]} productos
 * @param {string} queryRaw
 * @param {{ modo?: "tienda"|"inventario", soloActivos?: boolean, exacto?: boolean, desempateNombre?: boolean }} [opciones]
 */
export function buscarProductos(productos, queryRaw, opciones = {}) {
  const { modo = "tienda", soloActivos = false, exacto = true, desempateNombre = false } = opciones;
  if (!Array.isArray(productos)) return [];
  const q = String(queryRaw ?? "").trim();
  const activos = (p) => !soloActivos || p?.activo !== false;

  if (!q) return productos.filter((p) => p && activos(p));

  if (exacto) {
    const hit = findProductExactScan(productos, q, { activeOnly: soloActivos });
    if (hit && activos(hit)) return [hit];
  }

  buildSearchIndex(productos);
  registrarVocabularioCatalogo(productos);
  const match = modo === "inventario" ? inventarioProductMatchesBusqueda : tiendaProductMatchesBusqueda;
  const rankear = modo === "inventario" ? inventarioSearchRelevanceRank : tiendaSearchRelevanceRank;
  // El typo sigue encontrando; el orden usa la palabra corregida ("paracetmol" → paracetamol).
  const correccion = correccionPalabrasBusqueda(productos, q);
  const qRango = correccion?.corregida || q;

  const puntuados = [];
  for (let i = 0; i < productos.length; i += 1) {
    const p = productos[i];
    if (!p || !activos(p) || !match(p, q)) continue;
    puntuados.push({ p, i, rango: rankear(p, qRango), sinStock: tieneStockPositivo(p) ? 0 : 1 });
  }

  puntuados.sort(
    (a, b) =>
      a.rango - b.rango ||
      a.sinStock - b.sinStock ||
      (desempateNombre
        ? String(a.p.nombre || "").localeCompare(String(b.p.nombre || ""), "es", { sensitivity: "base" })
        : 0) ||
      a.i - b.i
  );
  return puntuados.map((x) => x.p);
}

/** Ordena una lista ya filtrada por rango y luego stock (para pantallas que filtran aparte). */
export function ordenarPorRelevancia(lista, queryRaw, { modo = "inventario" } = {}) {
  const q = String(queryRaw ?? "").trim();
  if (!q) return lista;
  const rankear = modo === "inventario" ? inventarioSearchRelevanceRank : tiendaSearchRelevanceRank;
  registrarVocabularioCatalogo(lista);
  return lista
    .map((p, i) => ({ p, i, rango: rankear(p, q), sinStock: tieneStockPositivo(p) ? 0 : 1 }))
    .sort((a, b) => a.rango - b.rango || a.sinStock - b.sinStock || a.i - b.i)
    .map((x) => x.p);
}
