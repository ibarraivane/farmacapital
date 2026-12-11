/**
 * Detalle de un corte (admin/gerente): qué guardó el corte al hacerse y qué
 * dice hoy el sistema para ese mismo turno, después de corregir ventas.
 * El servidor manda (admin_corte_detalle / admin_recalcular_corte).
 */

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export function puedeVerDetalleCorte(usuario) {
  return ["admin", "gerente"].includes(String(usuario?.rol || "").toLowerCase());
}

/** Ventana del corte para filtrar transacciones (ISO). */
export function rangoDeCorte(detalle) {
  const v = detalle?.ventana;
  if (!v?.inicio) return null;
  return { desde: v.inicio, hasta: v.fin || null };
}

const CAMPOS = [
  { id: "efectivo_sistema", label: "Efectivo que debía haber (ventas en efectivo)" },
  { id: "tarjeta", label: "Tarjeta" },
  { id: "spei", label: "Transferencia" },
  { id: "mercadopago", label: "Mercado Pago" },
];

/**
 * Filas guardado vs. ahora. `cambia` marca las que ya no coinciden porque
 * se corrigió una venta (método, cancelación, eliminación…).
 */
export function comparativoCorte(detalle) {
  const c = detalle?.corte || {};
  const a = detalle?.actual || {};
  return CAMPOS.map((f) => {
    const guardado = r2(c[f.id]);
    const ahora = r2(a[f.id]);
    return { ...f, guardado, ahora, cambia: Math.abs(guardado - ahora) >= 0.005 };
  });
}

/** Resumen de la diferencia: registrada → con ajustes → si se recalcula. */
export function resumenDetalleCorte(detalle) {
  const c = detalle?.corte || {};
  const a = detalle?.actual || {};
  const registrada = r2(c.diferencia);
  const ajustada = r2(c.diferencia_ajustada ?? c.diferencia);
  const recalculada = r2(a.diferencia_ajustada ?? a.diferencia ?? ajustada);
  const cambio = Boolean(detalle?.cambio);
  return {
    registrada,
    ajustada,
    recalculada,
    cambio,
    cuadra: Math.abs(cambio ? recalculada : ajustada) < 0.5,
    contado: r2(c.efectivo_declarado),
    fondo: r2(c.fondo_inicial),
  };
}

/** "10 dic · 8:06 a 15:12" en hora de CDMX. */
export function etiquetaVentana(ventana) {
  if (!ventana?.inicio) return "";
  const tz = "America/Mexico_City";
  const ini = new Date(ventana.inicio);
  const fin = ventana.fin ? new Date(ventana.fin) : null;
  const dia = (d) => d.toLocaleDateString("es-MX", { timeZone: tz, day: "numeric", month: "short" }).replace(".", "");
  const hora = (d) => d.toLocaleTimeString("es-MX", { timeZone: tz, hour: "numeric", minute: "2-digit" });
  if (!fin) return `${dia(ini)} · desde ${hora(ini)}`;
  const mismoDia = dia(ini) === dia(fin);
  return mismoDia
    ? `${dia(ini)} · ${hora(ini)} a ${hora(fin)}`
    : `${dia(ini)} ${hora(ini)} a ${dia(fin)} ${hora(fin)}`;
}
