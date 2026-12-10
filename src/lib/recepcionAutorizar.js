/**
 * Recibir → "Por autorizar": lógica pura (sin React ni Supabase).
 * El admin revisa renglón por renglón lo que capturaron en Recibir antes de que
 * entre a Inventario y POS. Aquí: márgenes, precio sugerido, alertas y qué se
 * manda a `admin_recepcion_autorizar_item`.
 */
import { calcMargenVenta, calcPrecioSugeridoReferencias, roundPrecioVenta } from "./preciosReferencia";

const num = (v) => {
  if (v == null || v === "") return null;
  const n = Number(String(v).replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const centavos = (n) => Math.round(n * 100) / 100;

/** Umbrales de alertas (ajustables). */
export const UMBRALES = {
  costoCambioPct: 15,
  caducidadCortaMeses: 6,
  caducidadLargaAnios: 5,
  cantidadVecesUsual: 3,
  cantidadMinimaParaAlertar: 6,
  diferenciaTicket: 5,
};

/** Margen bruto sobre venta en %, 1 decimal. null si no se puede calcular. */
export function margenPct(precio, costo) {
  const p = num(precio);
  const c = num(costo);
  if (!(p > 0) || !(c > 0)) return null;
  return Math.round(((p - c) / p) * 1000) / 10;
}

/** "2027-11-01" → "11/2027" */
export function isoACaducidad(iso) {
  const m = /^(\d{4})-(\d{2})/.exec(String(iso || ""));
  return m ? `${m[2]}/${m[1]}` : "";
}

/** "11/2027", "1127", "11/27", "2027-11" → "2027-11-01" (o null si no es válida). */
export function caducidadAIso(texto) {
  const t = String(texto || "").trim();
  let mm;
  let yy;
  let m = /^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/.exec(t);
  if (m) { yy = m[1]; mm = m[2]; }
  if (!m) {
    m = /^(\d{1,2})\s*[/.-]?\s*(\d{2}|\d{4})$/.exec(t);
    if (m) { mm = m[1]; yy = m[2]; }
  }
  if (!m) return null;
  const mes = Number(mm);
  let anio = Number(yy);
  if (anio < 100) anio += 2000;
  if (!(mes >= 1 && mes <= 12) || anio < 2000 || anio > 2099) return null;
  return `${anio}-${String(mes).padStart(2, "0")}-01`;
}

function mesesEntre(desdeIso, hastaIso) {
  const a = /^(\d{4})-(\d{2})/.exec(String(desdeIso || ""));
  const b = /^(\d{4})-(\d{2})/.exec(String(hastaIso || ""));
  if (!a || !b) return null;
  return (Number(b[1]) - Number(a[1])) * 12 + (Number(b[2]) - Number(a[2]));
}

/** Costo con el que se compraba antes (para "margen antes" y la alerta de costo). */
export function costoAnterior(item) {
  const ant = num(item?.costo_compra_anterior);
  if (ant > 0) return ant;
  // Flujo nuevo: el catálogo todavía tiene el costo anterior (aún no se autoriza).
  if (!item?.en_inventario) {
    const cat = num(item?.producto?.costo);
    if (cat > 0) return cat;
  }
  return null;
}

/** Valores editables iniciales del renglón. */
export function edicionInicial(item) {
  return {
    cantidad: item?.cantidad != null ? String(item.cantidad) : "",
    caducidad: isoACaducidad(item?.fecha_caducidad),
    costo: item?.costo != null ? String(item.costo) : "",
    precio: item?.producto?.precio != null ? String(roundPrecioVenta(item.producto.precio) ?? item.producto.precio) : "",
  };
}

/**
 * Precio sugerido con el costo nuevo: el mismo cálculo de Referencias de precio
 * (mercado + piso de margen). Sin referencias de mercado, el piso de margen
 * solo si el precio actual quedó debajo.
 */
export function precioSugerido(item, costoNuevo, refs) {
  const prod = item?.producto;
  const c = num(costoNuevo);
  if (!prod || !(c > 0)) return null;
  const conCosto = { ...prod, costo: c };
  const calc = calcPrecioSugeridoReferencias(conCosto, refs || {});
  if (calc?.sugerido > 0) return calc.sugerido;
  const actual = num(prod.precio);
  const m = calcMargenVenta(actual, conCosto);
  if (m?.piso && (!(actual > 0) || actual < m.piso)) return roundPrecioVenta(m.piso);
  return null;
}

/** Margen antes (precio actual vs costo anterior) y nuevo (precio final vs costo nuevo). */
export function margenesRenglon(item, edit) {
  const costoNuevo = num(edit?.costo) ?? num(item?.costo);
  const precioFinal = num(edit?.precio) ?? num(item?.producto?.precio);
  const antes = margenPct(item?.producto?.precio, costoAnterior(item));
  const nuevo = margenPct(precioFinal, costoNuevo);
  const tono = item?.producto && precioFinal > 0 && costoNuevo > 0
    ? calcMargenVenta(precioFinal, { ...item.producto, costo: costoNuevo })?.tone || null
    : null;
  return { antes, nuevo, tono, costoNuevo, precioFinal };
}

/** Alertas del renglón con lo que está escrito ahora. nivel: "alto" | "medio". */
export function alertasRenglon(item, edit, hoyIso) {
  const out = [];
  if (!item) return out;
  if (item.pendiente_alta || !item.producto_id) {
    out.push({ tipo: "alta", nivel: "alto", texto: "No está en catálogo: dar de alta primero" });
    return out;
  }
  const costoNuevo = num(edit?.costo) ?? num(item.costo);
  const ant = costoAnterior(item);
  if (!(costoNuevo > 0)) {
    out.push({ tipo: "sin_costo", nivel: "alto", texto: "Sin costo de compra" });
  } else if (ant > 0) {
    const pct = Math.round(((costoNuevo - ant) / ant) * 100);
    if (Math.abs(pct) >= UMBRALES.costoCambioPct) {
      out.push({ tipo: "costo", nivel: "medio", texto: `Costo ${pct > 0 ? "+" : ""}${pct}%` });
    }
  }
  const cadIso = caducidadAIso(edit?.caducidad) || item.fecha_caducidad;
  if (!cadIso) {
    out.push({ tipo: "caducidad", nivel: "alto", texto: "Falta caducidad" });
  } else if (hoyIso) {
    const meses = mesesEntre(hoyIso, cadIso);
    if (meses != null && meses < 0) out.push({ tipo: "caducidad", nivel: "alto", texto: "Ya caducó" });
    else if (meses != null && meses < UMBRALES.caducidadCortaMeses) out.push({ tipo: "caducidad", nivel: "alto", texto: `Caduca en ${meses} mes${meses === 1 ? "" : "es"}` });
    else if (meses != null && meses > UMBRALES.caducidadLargaAnios * 12) out.push({ tipo: "caducidad", nivel: "medio", texto: "Caducidad muy lejana" });
  }
  const qty = num(edit?.cantidad) ?? num(item.cantidad);
  const usual = num(item.cantidad_usual);
  if (qty > 0 && usual > 0 && qty >= UMBRALES.cantidadMinimaParaAlertar && qty > usual * UMBRALES.cantidadVecesUsual) {
    out.push({ tipo: "cantidad", nivel: "medio", texto: `Cantidad ${qty} (usual ${Math.round(usual)})` });
  }
  const { tono } = margenesRenglon(item, edit);
  if (tono === "debajo_costo") out.push({ tipo: "margen", nivel: "alto", texto: "Precio debajo del costo" });
  else if (tono === "debajo_piso") out.push({ tipo: "margen", nivel: "medio", texto: "Margen bajo" });
  return out;
}

/** Solo lo que cambió respecto a lo capturado / al precio actual. */
export function cambiosParaAutorizar(item, edit) {
  const c = {};
  const qty = num(edit?.cantidad);
  if (qty != null && qty !== num(item?.cantidad)) c.cantidad = Math.round(qty);
  const cadIso = caducidadAIso(edit?.caducidad);
  if (cadIso && cadIso.slice(0, 7) !== String(item?.fecha_caducidad || "").slice(0, 7)) c.fecha_caducidad = cadIso;
  const costo = num(edit?.costo);
  if (costo != null && centavos(costo) !== centavos(num(item?.costo) ?? -1)) c.costo = centavos(costo);
  const precio = num(edit?.precio);
  if (precio != null && centavos(precio) !== centavos(num(item?.producto?.precio) ?? -1)) c.precio = centavos(precio);
  return c;
}

/** Error de captura antes de mandar (o null). */
export function validarEdicion(edit) {
  const qty = num(edit?.cantidad);
  if (!(qty > 0) || Math.round(qty) !== qty) return "Cantidad inválida";
  if (!caducidadAIso(edit?.caducidad)) return "Caducidad inválida (MM/AAAA)";
  const costo = num(edit?.costo);
  if (costo != null && costo < 0) return "Costo inválido";
  const precio = num(edit?.precio);
  if (!(precio > 0)) return "Precio inválido";
  return null;
}

/** Suma capturada del ticket (sin rechazados) vs total del ticket. */
export function cuadreTicket(ticket) {
  const items = Array.isArray(ticket?.items) ? ticket.items : [];
  const suma = centavos(items
    .filter((i) => i.revision_estado !== "rechazado")
    .reduce((a, i) => a + (num(i.cantidad) || 0) * (num(i.costo) || 0), 0));
  const total = num(ticket?.total_ticket);
  const diferencia = total != null ? centavos(suma - total) : null;
  return { suma, total, diferencia, descuadre: diferencia != null && Math.abs(diferencia) > UMBRALES.diferenciaTicket };
}

/** Renglones pendientes sin ninguna alerta (para "Autorizar los que no tienen alertas"). */
export function pendientesSinAlertas(ticket, ediciones, hoyIso) {
  return (ticket?.items || []).filter((i) =>
    i.revision_estado === "pendiente" &&
    alertasRenglon(i, ediciones?.[i.id] || edicionInicial(i), hoyIso).length === 0);
}
