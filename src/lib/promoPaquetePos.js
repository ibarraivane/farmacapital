/**
 * Promos de mostrador por día ("miércoles"): "al llevar N cajas, el paquete cuesta $X".
 *
 * El servidor es quien decide (RPC `empleado_promos_pos_hoy` + validación en el cobro).
 * Aquí solo se reparte cada línea del carrito en paquete(s) con promo + resto a precio
 * normal, para mostrarlo en pantalla y mandar los `cart_items` que el servidor espera:
 *   - una línea por paquete: { cantidad: piezas, precio_unitario: precio_unitario_promo }
 *   - una línea con el resto a precio normal (si sobra)
 *
 * Reglas (iguales a las del servidor):
 *   - solo modo caja (no pieza, blister, cargos del consultorio ni servicios)
 *   - no se combina con precio especial por caducidad
 *   - máximo `max_paquetes_por_ticket` paquetes de cada promo por ticket
 */
import { cobroLinea } from "../utils/pesoPublico.js";

const centavos = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Map producto_id (string) → promo, desde la respuesta de `empleado_promos_pos_hoy`. */
export function indexarPromosPos(respuesta) {
  const lista = Array.isArray(respuesta?.promos) ? respuesta.promos : Array.isArray(respuesta) ? respuesta : [];
  const m = new Map();
  for (const p of lista) {
    if (!p || p.producto_id == null) continue;
    const piezas = parseInt(p.piezas, 10);
    const paquete = Number(p.precio_paquete);
    if (!(piezas >= 2) || !(paquete > 0)) continue;
    m.set(String(p.producto_id), {
      promoId: p.promo_id,
      etiqueta: p.etiqueta || "",
      piezas,
      precioPaquete: centavos(paquete),
      precioUnitarioPromo: centavos(p.precio_unitario_promo ?? paquete / piezas),
      precioRegular: centavos(p.precio_regular),
      max: Math.max(1, parseInt(p.max_paquetes_por_ticket, 10) || 1),
      // false = aplica en mostrador pero no se anuncia en la pantalla del cliente.
      anunciar: p.anunciar !== false,
    });
  }
  return m;
}

/** ¿La línea del carrito puede llevar promo de paquete? */
export function lineaAdmitePromo(item) {
  if (!item) return false;
  if (item.esCargo || item.esUnidad || item.esBlister) return false;
  if (item.fuentePrecio === "caducidad") return false;
  if (item.modo_venta && item.modo_venta !== "caja") return false;
  const tipo = String(item.tipo || "").toLowerCase();
  if (tipo === "servicio") return false;
  return true;
}

/**
 * Reparte el carrito. Devuelve, por id de línea (`item.id`):
 *   { paquetes, piezasPromo, resto, importe, importeNormal, ahorro, etiqueta, promo }
 * Respeta el tope por ticket aunque el mismo producto venga en varias líneas.
 */
export function desglosarCarritoPromos(cart, promosMap) {
  const porLinea = new Map();
  const usados = new Map(); // promoId → paquetes ya usados en este ticket
  for (const item of cart || []) {
    const qty = parseInt(item?.qty, 10) || 0;
    const normal = cobroLinea(item?.precio, qty);
    const pid = String(item?.producto_id ?? item?.id ?? "");
    const promo = promosMap && lineaAdmitePromo(item) ? promosMap.get(pid) : null;
    if (!promo || qty < promo.piezas) {
      porLinea.set(item?.id, { paquetes: 0, piezasPromo: 0, resto: qty, importe: normal, importeNormal: normal, ahorro: 0, etiqueta: "", promo: null });
      continue;
    }
    const ya = usados.get(promo.promoId) || 0;
    const paquetes = Math.max(0, Math.min(Math.floor(qty / promo.piezas), promo.max - ya));
    usados.set(promo.promoId, ya + paquetes);
    const piezasPromo = paquetes * promo.piezas;
    const resto = qty - piezasPromo;
    const importe = centavos(paquetes * promo.precioPaquete + cobroLinea(item.precio, resto));
    porLinea.set(item.id, {
      paquetes,
      piezasPromo,
      resto,
      importe,
      importeNormal: normal,
      ahorro: centavos(normal - importe),
      etiqueta: paquetes > 0 ? promo.etiqueta : "",
      promo: paquetes > 0 ? promo : null,
    });
  }
  return porLinea;
}

/** Total del ticket y ahorro total, con promos aplicadas. */
export function totalesConPromos(cart, desglose, importeLinea) {
  let total = 0;
  let ahorro = 0;
  for (const item of cart || []) {
    const d = desglose?.get(item.id);
    if (d && d.paquetes > 0) {
      total += d.importe;
      ahorro += d.ahorro;
    } else {
      total += importeLinea(item);
    }
  }
  return { total: centavos(total), ahorro: centavos(ahorro) };
}

/**
 * Convierte una línea ya mapeada para el RPC en una o varias, partiendo los paquetes.
 * `base` es lo que hoy arma POS.jsx: { producto_id, cantidad, precio_unitario, modo_venta }.
 */
export function cartItemsConPromo(base, desgloseLinea) {
  const d = desgloseLinea;
  if (!d || !d.promo || d.paquetes <= 0) return [base];
  const out = [];
  for (let i = 0; i < d.paquetes; i++) {
    out.push({
      producto_id: base.producto_id,
      cantidad: d.promo.piezas,
      precio_unitario: d.promo.precioUnitarioPromo,
      modo_venta: "caja",
      promo_id: d.promo.promoId,
    });
  }
  if (d.resto > 0) out.push({ ...base, cantidad: d.resto });
  return out;
}

/** Piezas en caja de un producto en el carrito (sin pieza suelta, blister ni cargos). */
export function piezasCajaEnCarrito(cart, productoId) {
  const pid = String(productoId);
  return (cart || []).reduce((a, c) => {
    if (!lineaAdmitePromo(c)) return a;
    return String(c.producto_id ?? c.id) === pid ? a + (parseInt(c.qty, 10) || 0) : a;
  }, 0);
}

/**
 * Lo que falta para completar el paquete de una línea (aviso "Lleva 1 más").
 * null si la línea no tiene promo o ya la tiene aplicada.
 */
export function faltanteParaPromo(item, promosMap, desgloseLinea) {
  if (!promosMap || !lineaAdmitePromo(item)) return null;
  if (desgloseLinea && desgloseLinea.paquetes > 0) return null;
  const promo = promosMap.get(String(item.producto_id ?? item.id));
  if (!promo) return null;
  const qty = parseInt(item.qty, 10) || 0;
  if (qty <= 0 || qty >= promo.piezas) return null;
  return {
    faltan: promo.piezas - qty,
    etiqueta: promo.etiqueta,
    ahorro: centavos(promo.precioRegular - promo.precioPaquete),
    promo,
  };
}

/**
 * Tarjetas de la franja "Promos de hoy".
 * productos: catálogo del POS (para nombre y stock). stockDe(p) → cajas disponibles.
 */
export function promosParaFranja(promosMap, productos, cart, desglose, stockDe) {
  if (!promosMap || promosMap.size === 0) return [];
  const porId = new Map();
  for (const p of productos || []) if (p?.id != null) porId.set(String(p.id), p);
  const aplicadas = new Set();
  for (const d of desglose ? desglose.values() : []) {
    if (d?.paquetes > 0 && d.promo) aplicadas.add(d.promo.promoId);
  }
  const out = [];
  for (const [pid, promo] of promosMap) {
    const producto = porId.get(pid);
    if (!producto) continue;
    const enCarrito = piezasCajaEnCarrito(cart, pid);
    const disponible = typeof stockDe === "function" ? Number(stockDe(producto)) || 0 : Infinity;
    const aplicada = aplicadas.has(promo.promoId);
    out.push({
      productoId: pid,
      producto,
      promo,
      enCarrito,
      aplicada,
      faltan: aplicada ? 0 : Math.max(1, promo.piezas - enCarrito),
      sinStock: !aplicada && disponible < Math.max(1, promo.piezas - enCarrito),
      ahorro: centavos(promo.precioRegular - promo.precioPaquete),
    });
  }
  return out.sort((a, b) => (a.sinStock - b.sinStock) || String(a.producto.nombre).localeCompare(String(b.producto.nombre), "es"));
}

/** ¿Recordar las promos antes de cobrar? Solo si hay promos hoy, el ticket no lleva ninguna y trae productos. */
export function debeRecordarPromos(promosMap, cart, ahorroPromos, yaOfrecida) {
  if (yaOfrecida || !promosMap || promosMap.size === 0) return false;
  if ((Number(ahorroPromos) || 0) > 0) return false;
  return (cart || []).some((c) => lineaAdmitePromo(c));
}
