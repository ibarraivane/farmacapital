/**
 * Lecturas del catálogo.
 *
 * Suplementos y dermatología (bajo_pedido) siguen en `productos`. No se bajan
 * en la consulta del anaquel: la tienda, el POS y el inventario piden solo el
 * medicamento, y la vitrina aparte cuando hace falta.
 *
 * La tienda pública no filtra `visible_tienda` en el query (null sigue
 * visible). Un servicio de salud (`tipo = servicio`) se quita aquí aunque
 * alguien lo marque visible: no se vende en línea.
 */
import { esServicio } from "./servicioSalud";

export const PAGE_CATALOGO = 400;

/**
 * Columnas que pinta la tienda. `select *` detoasta descripciones y ficha
 * y en producción cancela con 57014 (statement timeout).
 */
export const COLUMNAS_TIENDA = [
  "id",
  "nombre",
  "sku",
  "codigo_barras",
  "marca",
  "presentacion",
  "concentracion",
  "principio_activo",
  "denominacion_distintiva",
  "denominacion_generica",
  "forma_farmaceutica",
  "categoria",
  "subcategoria",
  "vitrina_seccion",
  "vitrina_subseccion",
  "precio",
  "precio_marca",
  "descuento_pct",
  "stock",
  "activo",
  "bajo_pedido",
  "imagen_url",
  "imagen_mobile_url",
  "requiere_receta",
  "controlado",
  "grupo_controlado",
  "visible_tienda",
  "venta_unidad",
  "stock_unidades",
  "stock_blisters",
  "tipo",
  "laboratorio",
].join(",");

/**
 * Todas las columnas de `productos` que se pueden leer con la llave pública:
 * todas menos `costo` y `costo_incluye_iva`, que el personal pide con
 * `empleado_costos_productos` (ver src/lib/costosProductos.js).
 * Es la misma lista del GRANT en sql/cutover_costo_privado_20261210.sql.
 * Úsala en lugar de `select("*")`: con el costo cerrado al público, `*` falla.
 */
export const COLUMNAS_PRODUCTO_PUBLICAS = [
  "id", "sku", "nombre", "categoria", "precio", "precio_marca", "stock",
  "stock_minimo", "disponible", "tipo", "marca", "descripcion", "requiere_receta",
  "activo", "created_at", "descuento_pct", "descuento_mxn", "precio_similares",
  "precio_del_ahorro", "fecha_actualizacion_precios", "venta_unidad",
  "unidades_por_caja", "precio_unidad", "stock_unidades", "codigo_barras",
  "sucursal_id", "imagen_url", "imagen_mobile_url", "denominacion_generica",
  "denominacion_distintiva", "concentracion", "forma_farmaceutica",
  "ubicacion_texto", "presentacion", "principio_activo", "pricing_rule_id",
  "markup_percentage", "calculated_price", "manual_price_override",
  "price_needs_review", "price_updated_at", "tasa_iva", "subcategoria",
  "laboratorio", "bajo_pedido", "controlado", "grupo_controlado",
  "visible_tienda", "grupo_publico", "variante_publica", "vitrina_seccion",
  "vitrina_subseccion", "updated_at", "piezas_por_blister", "precio_blister",
  "stock_blisters", "busqueda_texto", "no_resurtir", "siempre_tener",
].join(",");

/** 57014 y el timeout del gateway: se puede reintentar. */
export function esErrorTimeoutCatalogo(error) {
  const code = String(error?.code || "");
  const msg = String(error?.message || error || "").toLowerCase();
  return code === "57014"
    || msg.includes("statement timeout")
    || msg.includes("canceling statement")
    || msg.includes("upstream request timeout")
    || msg === "timeout";
}

/**
 * PostgREST: null y false son anaquel. true es la vitrina.
 * Si ya hay stock (>0) y el flag quedó en vitrina, igual entra al anaquel
 * (Inventario/POS no pueden ocultar piezas físicas).
 */
export const FILTRO_ANAQUEL =
  "bajo_pedido.eq.false,bajo_pedido.is.null,and(bajo_pedido.eq.true,stock.gt.0)";

export function aplicarModoCatalogo(q, modo = "anaquel") {
  if (!q) return q;
  if (modo === "vitrina") return q.eq("bajo_pedido", true);
  if (modo === "todos") return q;
  return q.or(FILTRO_ANAQUEL);
}

/**
 * Páginas de productos activos.
 * modo "anaquel" omite la vitrina. "vitrina" trae solo esa. limite 0 = todas.
 */
export async function traerProductosActivos(client, {
  modo = "anaquel",
  select = COLUMNAS_TIENDA,
  limite = 0,
  pageSize = PAGE_CATALOGO,
  order = "id",
} = {}) {
  const filas = [];
  const tope = limite > 0 ? limite : Infinity;
  for (let desde = 0; filas.length < tope; desde += pageSize) {
    const pedidas = Math.min(pageSize, tope - filas.length);
    let q = client.from("productos").select(select).eq("activo", true);
    q = aplicarModoCatalogo(q, modo);
    const { data, error } = await q.order(order).order("id").range(desde, desde + pedidas - 1);
    if (error) return { data: null, error };
    const crudo = data || [];
    // El corte de página usa el lote crudo: si se descarta un servicio, la
    // página sigue llena y hay que pedir la siguiente.
    filas.push(...crudo.filter((row) => !esServicio(row)));
    if (crudo.length < pedidas) break;
  }
  return { data: limite > 0 ? filas.slice(0, limite) : filas, error: null };
}

/**
 * Un producto por id (enlace directo). El catálogo de inicio es una muestra;
 * el deep-link no puede depender de `productos.find` sobre esa lista corta.
 */
export async function traerProductoPorId(client, id, { select = COLUMNAS_PRODUCTO_PUBLICAS } = {}) {
  const key = String(id || "").trim();
  if (!key) return { data: null, error: null };
  const numeric = /^\d+$/.test(key);
  const { data, error } = await client
    .from("productos")
    .select(select)
    .eq("id", numeric ? Number(key) : key)
    .maybeSingle();
  if (error || !data || esServicio(data)) return { data: null, error: error || null };
  return { data, error: null };
}
