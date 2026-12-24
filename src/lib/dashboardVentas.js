/** Totales del Dashboard: un solo calendario (día civil CDMX) y ventas netas. */

import { addDaysISO, hoyISOMexico, lunesISODe, rangoDiaMexico, ultimoDiaMesISO } from "./fecha";

/** Último instante inclusive de un rango [start, end) para RPCs que usan `<= fin`. */
export function finInclusivoIso(endExclusiveIso) {
  const ms = new Date(endExclusiveIso).getTime();
  if (!Number.isFinite(ms)) return endExclusiveIso;
  return new Date(ms - 1).toISOString();
}

export function rangosDashboardMexico(now = new Date()) {
  const hoy = hoyISOMexico(now);
  const ayer = addDaysISO(hoy, -1);
  const today = rangoDiaMexico(hoy);
  const yesterday = rangoDiaMexico(ayer);
  const lunes = lunesISODe(hoy);
  const lunesAnt = addDaysISO(lunes, -7);
  const inicioMes = `${hoy.slice(0, 7)}-01`;
  const finMesAnt = addDaysISO(inicioMes, -1);
  const inicioMesAnt = `${finMesAnt.slice(0, 7)}-01`;
  return {
    hoy,
    ayer,
    lunes,
    lunesAnt,
    inicioMes,
    finMesAnt,
    inicioMesAnt,
    today,
    yesterday,
    week: { start: rangoDiaMexico(lunes).start, end: today.end },
    weekPrev: {
      start: rangoDiaMexico(lunesAnt).start,
      end: rangoDiaMexico(addDaysISO(lunes, -1)).end,
    },
    month: { start: rangoDiaMexico(inicioMes).start, end: today.end },
    monthPrev: {
      start: rangoDiaMexico(inicioMesAnt).start,
      end: rangoDiaMexico(finMesAnt).end,
    },
  };
}

/**
 * Mes calendario completo (o mes en curso hasta hoy).
 * Meses futuros se recortan al mes actual.
 */
export function rangoMesCalendarioMexico(anioMes, now = new Date()) {
  const hoy = hoyISOMexico(now);
  const mesHoy = hoy.slice(0, 7);
  const ym = String(anioMes || mesHoy).slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(ym) || ym > mesHoy) {
    return {
      desde: rangoDiaMexico(`${mesHoy}-01`).start,
      hasta: rangoDiaMexico(hoy).end,
      desdeFecha: `${mesHoy}-01`,
      hastaFecha: hoy,
    };
  }
  const desdeFecha = `${ym}-01`;
  const hastaFecha = ym === mesHoy ? hoy : ultimoDiaMesISO(ym);
  return {
    desde: rangoDiaMexico(desdeFecha).start,
    hasta: rangoDiaMexico(hastaFecha).end,
    desdeFecha,
    hastaFecha,
  };
}

/**
 * Resumen / margen: mismas ventanas que Operación.
 * Antes "Hoy" era las últimas 24 h (metía la tarde de ayer) y "mes" eran 30 días rodantes.
 * `anioMes` (YYYY-MM) solo aplica cuando periodo === "mes": permite historial.
 */
export function rangoReporteMexico(periodo, now = new Date(), { anioMes } = {}) {
  const r = rangosDashboardMexico(now);
  if (periodo === "dia") {
    return { desde: r.today.start, hasta: r.today.end, desdeFecha: r.hoy, hastaFecha: r.hoy };
  }
  if (periodo === "semana") {
    return { desde: r.week.start, hasta: r.today.end, desdeFecha: r.lunes, hastaFecha: r.hoy };
  }
  if (anioMes) return rangoMesCalendarioMexico(anioMes, now);
  return { desde: r.month.start, hasta: r.today.end, desdeFecha: r.inicioMes, hastaFecha: r.hoy };
}

export function sumPorDiaYmd(porDia, desdeYmd, hastaYmd) {
  let t = 0;
  for (const [dia, tot] of Object.entries(porDia || {})) {
    if (dia >= desdeYmd && dia <= hastaYmd) t += Number(tot) || 0;
  }
  return t;
}

export function sumPedidosTotal(pedidos) {
  return (pedidos || []).reduce((a, p) => a + (parseFloat(p.total || p.suma || 0) || 0), 0);
}

/** Suma de todos los días de la serie (ventas netas si el RPC manda devoluciones). */
export function sumSeriePorDia(porDia) {
  return Object.values(porDia || {}).reduce((a, v) => a + (Number(v) || 0), 0);
}

/**
 * Ventas acumuladas para la pestaña Proyecto (barra de recuperación / payback).
 * Prefiere el SUM del servidor; si falta, cae a ped_todos, serie diaria del POS
 * o un piso (p. ej. ventas del mes ya cargadas en Operación).
 */
export function resolverVentasAcumuladas({
  ventasAcumuladasRpc,
  pedTodos,
  ventasPorDia,
  piso = 0,
} = {}) {
  const fromRpc = Number(ventasAcumuladasRpc);
  if (Number.isFinite(fromRpc) && fromRpc > 0) return fromRpc;
  const fromPedidos = sumPedidosTotal(pedTodos);
  if (fromPedidos > 0) return fromPedidos;
  const fromSerie = sumSeriePorDia(ventasPorDia);
  if (fromSerie > 0) return fromSerie;
  const floor = Number(piso) || 0;
  return floor > 0 ? floor : 0;
}

/** Estimación operativa usada en Proyecto (misma que el subtítulo del KPI). */
export function gananciaNetaEstMes(ventasMes, ratio = 0.55) {
  const v = Number(ventasMes) || 0;
  const r = Number(ratio);
  const factor = Number.isFinite(r) && r > 0 ? r : 0.55;
  return v > 0 ? v * factor : 0;
}

/**
 * Serie RPC → totales por día civil.
 * `porDia` es neto (bruto − devoluciones del mismo día) si el RPC manda `devoluciones`.
 */
export function serieVentasDesdeRpc(raw) {
  const rows = Array.isArray(raw) ? raw : [];
  const porDia = {};
  const tickets = {};
  const brutas = {};
  const devoluciones = {};
  const especiales = {};
  let traeEspeciales = false;
  for (const r of rows) {
    const dia = String(r?.dia || r?.fecha || "").slice(0, 10);
    if (!dia) continue;
    const bruto = parseFloat(r.total) || 0;
    const dev = parseFloat(r.devoluciones ?? r.devs ?? 0) || 0;
    brutas[dia] = (brutas[dia] || 0) + bruto;
    devoluciones[dia] = (devoluciones[dia] || 0) + dev;
    porDia[dia] = (porDia[dia] || 0) + bruto - dev;
    tickets[dia] = (tickets[dia] || 0) + (parseInt(r.tickets, 10) || 0);
    if (r && Object.prototype.hasOwnProperty.call(r, "especial")) {
      traeEspeciales = true;
      especiales[dia] = (especiales[dia] || 0) + (parseFloat(r.especial) || 0);
    }
  }
  return { porDia, tickets, brutas, devoluciones, especiales, traeEspeciales };
}

/** Resta pedidos especiales (Exkruthera) de la serie que ya viene neta de devoluciones. */
export function restarEspecialesPorDia(ventasPorDia, especialesPorDia) {
  const out = { ...(ventasPorDia || {}) };
  for (const [dia, monto] of Object.entries(especialesPorDia || {})) {
    if (!(Number(monto) > 0) || out[dia] == null) continue;
    out[dia] = Math.max(0, (Number(out[dia]) || 0) - Number(monto));
  }
  return out;
}
