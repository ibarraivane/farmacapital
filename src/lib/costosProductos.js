/**
 * Costo de productos para el personal.
 *
 * `productos.costo` y `productos.costo_incluye_iva` no se leen con la llave
 * pública. Las pantallas del personal piden el producto sin esas columnas y
 * luego les pegan el costo con `empleado_costos_productos`, que exige la
 * sesión de empleado (misma regla que `empleado_listar_productos_staff`).
 *
 * Si no hay sesión o la consulta falla, la lista se entrega igual: el renglón
 * conserva el costo que ya traía (si traía) o queda en null. La pantalla no se cae.
 */
import { supabase } from "../supabase";
import { getSessionToken } from "../utils";
import { COLUMNAS_PRODUCTO_PUBLICAS } from "./catalogoConsulta";

export const COLUMNAS_COSTO = ["costo", "costo_incluye_iva"];

/**
 * Quita las columnas de costo de un `select` de productos.
 * `*` se cambia por todas las columnas públicas y pide ambas de costo.
 * @returns {{ select: string, costo: string[] }}
 */
export function separarCosto(select) {
  const raw = String(select ?? "*").trim();
  if (raw === "*" || raw === "") {
    return { select: COLUMNAS_PRODUCTO_PUBLICAS, costo: [...COLUMNAS_COSTO] };
  }
  const cols = raw.split(",").map((c) => c.trim()).filter(Boolean);
  const costo = cols.filter((c) => COLUMNAS_COSTO.includes(c));
  const resto = cols.filter((c) => !COLUMNAS_COSTO.includes(c));
  return { select: resto.join(","), costo };
}

/** Mapa id -> { costo, costo_incluye_iva }, o null si no se pudo leer. */
export async function traerCostosProductos({ ids = null, client = supabase, token } = {}) {
  const tok = token === undefined ? getSessionToken() : token;
  if (!tok || !client || typeof client.rpc !== "function") return null;
  const args = { p_session_token: tok };
  if (Array.isArray(ids)) args.p_ids = ids.map(Number).filter(Number.isFinite);
  const { data, error } = await client.rpc("empleado_costos_productos", args);
  if (error) {
    // eslint-disable-next-line no-console
    console.warn("[costos] empleado_costos_productos:", error.message);
    return null;
  }
  let lista = data;
  if (typeof lista === "string") {
    try { lista = JSON.parse(lista); } catch { lista = null; }
  }
  if (!Array.isArray(lista)) return null;
  const mapa = new Map();
  for (const r of lista) mapa.set(String(r.id), r);
  return mapa;
}

/**
 * Pega a cada renglón las columnas de costo pedidas (`columnas`).
 * Con muchos renglones pide todos los costos de una vez; con pocos, solo esos ids.
 */
export async function agregarCostos(filas, columnas = COLUMNAS_COSTO, opts = {}) {
  const lista = Array.isArray(filas) ? filas : [];
  const cols = (columnas || []).filter((c) => COLUMNAS_COSTO.includes(c));
  if (!lista.length || !cols.length) return lista;
  const ids = lista.length <= 200 ? lista.map((f) => f?.id).filter((x) => x != null) : null;
  let mapa = null;
  try {
    mapa = await traerCostosProductos({ ...opts, ids });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("[costos] no se pudo leer el costo:", err?.message || err);
    mapa = null;
  }
  return lista.map((f) => {
    if (!f || typeof f !== "object") return f;
    const c = mapa ? mapa.get(String(f.id)) : null;
    const out = { ...f };
    for (const col of cols) {
      if (c && col in c) out[col] = c[col];
      else if (!(col in out)) out[col] = null;
    }
    return out;
  });
}

/**
 * `select` de productos que puede incluir costo: lee sin costo con la llave
 * pública y pega el costo con la sesión de empleado.
 * `construir(select)` arma el query (from/select/eq/order...) y lo devuelve.
 */
export async function selectProductosConCosto(select, construir, opts = {}) {
  const { select: sinCosto, costo } = separarCosto(select);
  const res = await construir(sinCosto);
  if (!res || res.error || !costo.length) return res;
  if (Array.isArray(res.data)) {
    return { ...res, data: await agregarCostos(res.data, costo, opts) };
  }
  if (res.data && typeof res.data === "object") {
    const [uno] = await agregarCostos([res.data], costo, opts);
    return { ...res, data: uno };
  }
  return res;
}
