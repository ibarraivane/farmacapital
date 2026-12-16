/**
 * Finanzas del día para el Dashboard: ventas con y sin pedidos especiales,
 * utilidad neta, punto de equilibrio, ISR estimado (RESICO) y metas al ritmo
 * real del día y de la semana.
 *
 * Funciones puras. Reciben lo que devuelve `admin_dashboard_finanzas`
 * (sql/patch_finanzas_dashboard_20261215.sql). Fechas como "YYYY-MM-DD"
 * en día civil de CDMX; la aritmética de fechas se hace en UTC para no
 * depender del huso del navegador.
 */

const n = (v) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
};
const r2 = (v) => Math.round(n(v) * 100) / 100;

/** Días promedio de un mes, para pasar gastos mensuales a diarios. */
export const DIAS_MES_PROM = 30.4;

// ---------------------------------------------------------------- fechas

function ymdToUtc(ymd) {
  const [y, m, d] = String(ymd).split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}
function utcToYmd(dt) {
  return dt.toISOString().slice(0, 10);
}
export function sumarDias(ymd, k) {
  const d = ymdToUtc(ymd);
  d.setUTCDate(d.getUTCDate() + k);
  return utcToYmd(d);
}
/** 1 = lunes … 7 = domingo. */
export function diaSemanaIso(ymd) {
  const g = ymdToUtc(ymd).getUTCDay();
  return g === 0 ? 7 : g;
}
export function lunesDe(ymd) {
  return sumarDias(ymd, 1 - diaSemanaIso(ymd));
}
export function inicioMes(ymd) {
  return `${String(ymd).slice(0, 7)}-01`;
}
export function diasEnMes(ymd) {
  const [y, m] = String(ymd).split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
/** Mismo día del mes anterior (recortado al último día si no existe). */
export function mismoDiaMesAnterior(ymd) {
  const [y, m, d] = String(ymd).split("-").map(Number);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const fin = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  return `${py}-${String(pm).padStart(2, "0")}-${String(Math.min(d, fin)).padStart(2, "0")}`;
}
function rangoYmd(desde, hasta) {
  const out = [];
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) out.push(d);
  return out;
}

/** Hora y minuto actuales en CDMX. */
export function horaMexico(fecha = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(fecha);
  const get = (t) => Number(parts.find((p) => p.type === t)?.value || 0);
  return { hora: get("hour"), minuto: get("minute") };
}

// ---------------------------------------------------------------- datos

/** Filas del RPC → mapa ymd → números. */
export function indexarDias(dias) {
  const out = {};
  for (const r of Array.isArray(dias) ? dias : []) {
    if (!r || !r.dia) continue;
    out[String(r.dia).slice(0, 10)] = {
      ventas: n(r.ventas), ventasEsp: n(r.ventas_esp), tickets: n(r.tickets), ticketsEsp: n(r.tickets_esp),
      costo: n(r.costo), costoEsp: n(r.costo_esp), devol: n(r.devol), compras: n(r.compras),
      gastos: n(r.gastos), nomina: n(r.nomina), retiros: n(r.retiros), comisiones: n(r.comisiones),
      retirosPersonal: n(r.retiros_personal), retirosCompra: n(r.retiros_compra), retirosBanco: n(r.retiros_banco),
      tarjeta: n(r.tarjeta), tarjetaEsp: n(r.tarjeta_esp),
    };
  }
  return out;
}

/** Venta neta del día (menos devoluciones), con o sin pedidos especiales. */
export function ventaDia(row, incluirEspeciales) {
  if (!row) return 0;
  return n(row.ventas) - n(row.devol) - (incluirEspeciales ? 0 : n(row.ventasEsp));
}
export function costoDia(row, incluirEspeciales) {
  if (!row) return 0;
  return n(row.costo) - (incluirEspeciales ? 0 : n(row.costoEsp));
}

/**
 * Resta las ventas especiales a la serie que ya usa el Dashboard
 * (`ventasPorDia` del RPC de serie). Si no hay datos de especiales, la deja igual.
 */
export function quitarEspecialesDeSerie(ventasPorDia, idx) {
  const out = { ...(ventasPorDia || {}) };
  for (const [dia, row] of Object.entries(idx || {})) {
    if (row.ventasEsp > 0 && out[dia] != null) out[dia] = Math.max(0, n(out[dia]) - row.ventasEsp);
  }
  return out;
}

/** Gastos fijos al mes: plantillas activas + personal con sueldo sin plantilla. */
export function gastosFijosMes(fijos, personalSinSueldo = [], incluirPersonalSinSueldo = true) {
  const base = (Array.isArray(fijos) ? fijos : []).reduce((a, f) => a + n(f.monto_mes), 0);
  const extra = incluirPersonalSinSueldo
    ? (Array.isArray(personalSinSueldo) ? personalSinSueldo : []).reduce((a, p) => a + n(p.salario_mes), 0)
    : 0;
  return r2(base + extra);
}

// ---------------------------------------------------------------- impuestos

/** Tarifa mensual RESICO personas físicas (LISR art. 113-E). Se aplica al total del mes. */
export const TABLA_RESICO = [
  [25000, 0.01],
  [50000, 0.011],
  [83333.33, 0.015],
  [208333.33, 0.02],
  [Infinity, 0.025],
];
export function tasaResico(ingresoMes) {
  const v = n(ingresoMes);
  for (const [lim, t] of TABLA_RESICO) if (v <= lim) return t;
  return 0.025;
}
/** ISR estimado del mes sobre lo cobrado (sin restar IVA: queda un poco alto). */
export function isrResicoMes(ingresoMes) {
  const v = Math.max(0, n(ingresoMes));
  const tasa = tasaResico(v);
  return { tasa, isr: r2(v * tasa) };
}

// ---------------------------------------------------------------- utilidad

/**
 * Estado del periodo [desde, hasta] con o sin especiales.
 * Los gastos fijos se prorratean por día (sueldo semanal ≠ gasto del viernes).
 */
export function resumenPeriodo(idx, { desde, hasta, incluirEspeciales = false, fijosMes = 0, tasaIsr = null, pctTerminal = 0 } = {}) {
  let ventas = 0, costo = 0, compras = 0, gastosReg = 0, retiros = 0, comisiones = 0, tickets = 0, dias = 0;
  let ventasTodas = 0, tarjeta = 0, retPersonal = 0, retCompra = 0, retBanco = 0;
  for (const d of rangoYmd(desde, hasta)) {
    const row = idx?.[d];
    dias += 1;
    if (!row) continue;
    ventas += ventaDia(row, incluirEspeciales);
    ventasTodas += ventaDia(row, true);
    costo += costoDia(row, incluirEspeciales);
    compras += row.compras; gastosReg += row.gastos; retiros += row.retiros; comisiones += row.comisiones;
    tarjeta += n(row.tarjeta) - (incluirEspeciales ? 0 : n(row.tarjetaEsp));
    retPersonal += n(row.retirosPersonal); retCompra += n(row.retirosCompra); retBanco += n(row.retirosBanco);
    tickets += row.tickets + (incluirEspeciales ? row.ticketsEsp : 0);
  }
  const utilidadBruta = ventas - costo;
  const fijos = (n(fijosMes) / DIAS_MES_PROM) * dias;
  // El ISR se calcula sobre todo lo cobrado del mes (los especiales también son ingreso).
  const tasa = tasaIsr ?? tasaResico((ventasTodas / Math.max(dias, 1)) * DIAS_MES_PROM);
  const isr = ventas * tasa;
  // Comisión de la terminal: % configurado sobre lo cobrado con tarjeta.
  const comisionTerminal = tarjeta * (n(pctTerminal) / 100);
  const retirosSinClasificar = Math.max(0, retiros - retPersonal - retCompra - retBanco);
  return {
    dias, tickets,
    ventas: r2(ventas), costo: r2(costo), utilidadBruta: r2(utilidadBruta),
    margen: ventas > 0 ? utilidadBruta / ventas : 0,
    fijos: r2(fijos), isr: r2(isr), tasaIsr: tasa, comisiones: r2(comisiones),
    tarjeta: r2(tarjeta), comisionTerminal: r2(comisionTerminal),
    utilidadNeta: r2(utilidadBruta + comisiones - fijos - isr - comisionTerminal),
    compras: r2(compras), gastosRegistrados: r2(gastosReg), retiros: r2(retiros),
    retirosPersonal: r2(retPersonal), retirosCompra: r2(retCompra), retirosBanco: r2(retBanco),
    retirosSinClasificar: r2(retirosSinClasificar),
  };
}

/**
 * De lo vendido en el día: cuánto es para volver a comprar, cuánto para
 * gastos fijos, cuánto de impuesto y cuánto queda de ganancia real.
 */
export function repartoDelDia({ ventas, costo, fijosDia, tasaIsr = 0.015 }) {
  const v = n(ventas);
  const reponer = Math.min(n(costo), v);
  const impuesto = v * n(tasaIsr);
  const fijos = n(fijosDia);
  return {
    ventas: r2(v), reponer: r2(reponer), impuesto: r2(impuesto), fijos: r2(fijos),
    ganancia: r2(v - reponer - impuesto - fijos),
  };
}

/** Venta mínima para no perder: gastos fijos ÷ (margen − ISR). */
export function puntoEquilibrio({ fijosMes, margen, tasaIsr = 0.015 }) {
  const contrib = n(margen) - n(tasaIsr);
  if (!(contrib > 0)) return { mes: null, dia: null, contribucion: contrib };
  const mes = n(fijosMes) / contrib;
  return { mes: Math.round(mes), dia: Math.round(mes / DIAS_MES_PROM), contribucion: contrib };
}

/**
 * Punto de equilibrio con los datos de admin_dashboard_finanzas.
 * Margen de la venta normal (sin especiales) del mes anterior y el actual; la
 * comisión de terminal se come parte del margen de lo cobrado con tarjeta; el
 * ISR usa la tarifa RESICO del mes en curso. Mismo cálculo en el Dashboard y
 * en el panel de utilidad, para que los dos digan la misma cifra.
 */
export function equilibrioFinanzas(finanzas, hoy) {
  if (!finanzas || !hoy) return null;
  const idx = indexarDias(finanzas.dias);
  const sinSueldo = Array.isArray(finanzas.personal_sin_sueldo) ? finanzas.personal_sin_sueldo : [];
  const fijosMes = gastosFijosMes(finanzas.fijos, sinSueldo, true);
  const pctTerminal = finanzas.comision_tpv_pct != null && Number.isFinite(Number(finanzas.comision_tpv_pct))
    ? Number(finanzas.comision_tpv_pct) : 3.5;
  const ini = inicioMes(hoy);
  const mes = resumenPeriodo(idx, { desde: ini, hasta: hoy, incluirEspeciales: true, fijosMes, pctTerminal });
  const iniAnt = inicioMes(sumarDias(ini, -1));
  const base = resumenPeriodo(idx, { desde: iniAnt, hasta: hoy, incluirEspeciales: false, fijosMes });
  const margen = base.ventas > 0 ? base.margen : 0.3;
  const partTarjeta = base.ventas > 0 ? base.tarjeta / base.ventas : 0;
  const eq = puntoEquilibrio({ fijosMes, margen: margen - partTarjeta * (pctTerminal / 100), tasaIsr: mes.tasaIsr });
  return { ...eq, margen, partTarjeta, fijosMes, pctTerminal, tasaIsr: mes.tasaIsr };
}

/**
 * Piso de venta (punto de equilibrio) repartido por día de la semana con el
 * historial: el lunes, que vende más, pide más; el jueves, menos. La semana
 * suma 7 días de equilibrio y el mes, sus días con el mismo reparto.
 */
export function pisosDelPeriodo({ eqDia, promDow, hoy }) {
  if (!(n(eqDia) > 0) || !hoy) return null;
  const pesos = pesosSemana(promDow);
  const semana = n(eqDia) * 7;
  const ini = inicioMes(hoy);
  let mes = 0;
  for (let k = 0; k < diasEnMes(hoy); k += 1) mes += semana * pesos[diaSemanaIso(sumarDias(ini, k))];
  const porDow = {};
  for (let d = 1; d <= 7; d += 1) porDow[d] = r2(semana * pesos[d]);
  return { dia: r2(semana * pesos[diaSemanaIso(hoy)]), semana: r2(semana), mes: r2(mes), porDow };
}

// ---------------------------------------------------------------- ritmo

const HORA_ABRE = 8;
const HORA_CIERRA = 23;

/**
 * Parte de la venta de un día que normalmente ya se lleva a esta hora (0–1).
 * Usa la curva por hora del histórico; con poco histórico, una recta de
 * 8:00 a 23:00.
 */
export function fraccionDelDia(porHora, hora, minuto = 0, diasHistoria = 0) {
  const h = n(hora), m = n(minuto);
  const curva = porHora && typeof porHora === "object" ? porHora : {};
  const total = Object.values(curva).reduce((a, v) => a + n(v), 0);
  if (diasHistoria < 21 || total <= 0) {
    const t = (h + m / 60 - HORA_ABRE) / (HORA_CIERRA - HORA_ABRE);
    return Math.min(1, Math.max(0, t));
  }
  let acc = 0;
  for (let k = 0; k < h; k += 1) acc += n(curva[k]);
  acc += n(curva[h]) * Math.min(1, Math.max(0, m / 60));
  return Math.min(1, Math.max(0, acc / total));
}

/** Peso de cada día de la semana (suma 1). Sin histórico, todos iguales. */
export function pesosSemana(promDow) {
  const p = {};
  let t = 0;
  for (let d = 1; d <= 7; d += 1) { p[d] = n(promDow?.[d] ?? promDow?.[String(d)]); t += p[d]; }
  for (let d = 1; d <= 7; d += 1) p[d] = t > 0 ? p[d] / t : 1 / 7;
  return p;
}

function sumaSerie(porDia, desde, hasta) {
  let t = 0;
  for (const d of rangoYmd(desde, hasta)) t += n(porDia?.[d]);
  return t;
}

/**
 * Metas y comparativos "al momento":
 *  - hoy: lo vendido contra lo que normalmente se lleva a esta hora;
 *  - semana / mes: días cerrados completos + la parte de hoy que corresponde a la hora.
 * El "anterior" es el mismo punto del periodo anterior (misma hora, mismo día
 * de la semana / del mes), no el periodo completo.
 *
 * @param {object} p
 * @param {Record<string,number>} p.porDia ventas por día (ya sin especiales si así se quiere)
 * @param {string} p.hoy YYYY-MM-DD
 * @param {{hora:number,minuto:number}} p.ahora
 * @param {object} p.ritmo { por_hora, prom_dow, dias_historia }
 * @param {{dia:number, semana:number, mes:number}} p.metas metas completas
 */
export function ritmoAlMomento({ porDia, hoy, ahora, ritmo, metas }) {
  const frac = fraccionDelDia(ritmo?.por_hora, ahora?.hora, ahora?.minuto, n(ritmo?.dias_historia));
  const pesos = pesosSemana(ritmo?.prom_dow);
  const dowHoy = diaSemanaIso(hoy);
  const ayer = sumarDias(hoy, -1);
  const hoyVal = n(porDia?.[hoy]);

  // Hoy
  const mismoDiaSemPasada = sumarDias(hoy, -7);
  const promHoy = n(ritmo?.prom_dow?.[dowHoy] ?? ritmo?.prom_dow?.[String(dowHoy)]);
  const dia = {
    real: hoyVal,
    esperado: promHoy > 0 ? promHoy * frac : null,
    meta: n(metas?.dia) * frac,
    metaCompleta: n(metas?.dia),
    anterior: n(porDia?.[mismoDiaSemPasada]) * frac,
  };

  // Semana (lunes a domingo)
  const lunes = lunesDe(hoy);
  const lunesAnt = sumarDias(lunes, -7);
  let pesoTranscurrido = frac * pesos[dowHoy];
  for (let d = 1; d < dowHoy; d += 1) pesoTranscurrido += pesos[d];
  const semanaReal = (lunes <= ayer ? sumaSerie(porDia, lunes, ayer) : 0) + hoyVal;
  const semanaAnt = (lunesAnt <= sumarDias(ayer, -7) ? sumaSerie(porDia, lunesAnt, sumarDias(ayer, -7)) : 0)
    + n(porDia?.[mismoDiaSemPasada]) * frac;
  const semana = {
    real: semanaReal,
    meta: n(metas?.semana) * pesoTranscurrido,
    metaCompleta: n(metas?.semana),
    fraccion: pesoTranscurrido,
    anterior: semanaAnt,
  };

  // Mes
  const ini = inicioMes(hoy);
  const totalDiasMes = diasEnMes(hoy);
  let pesoMes = 0, pesoMesHecho = 0;
  for (let k = 0; k < totalDiasMes; k += 1) {
    const d = sumarDias(ini, k);
    const w = pesos[diaSemanaIso(d)];
    pesoMes += w;
    if (d < hoy) pesoMesHecho += w;
    else if (d === hoy) pesoMesHecho += w * frac;
  }
  const fracMes = pesoMes > 0 ? pesoMesHecho / pesoMes : 0;
  const mesReal = (ini <= ayer ? sumaSerie(porDia, ini, ayer) : 0) + hoyVal;
  const hoyMesAnt = mismoDiaMesAnterior(hoy);
  const iniAnt = inicioMes(hoyMesAnt);
  const ayerMesAnt = sumarDias(hoyMesAnt, -1);
  const mesAnt = (iniAnt <= ayerMesAnt ? sumaSerie(porDia, iniAnt, ayerMesAnt) : 0) + n(porDia?.[hoyMesAnt]) * frac;
  const mes = {
    real: mesReal,
    meta: n(metas?.mes) * fracMes,
    metaCompleta: n(metas?.mes),
    fraccion: fracMes,
    anterior: mesAnt,
  };

  return { fraccionHoy: frac, dia, semana, mes };
}

/** Variación % contra el anterior; null si no hay base. */
export function variacionPct(actual, anterior) {
  const a = n(anterior);
  if (a <= 0) return null;
  return ((n(actual) - a) / a) * 100;
}

// ---------------------------------------------------------------- ventas contra gastos

/** Venta al mes (y al día) para ganar `ganancia` además de cubrir gastos. */
export function ventaParaGanar({ fijosMes, contribucion, ganancia = 0 }) {
  if (!(n(contribucion) > 0)) return { mes: null, dia: null };
  const mes = (n(fijosMes) + n(ganancia)) / n(contribucion);
  return { mes: Math.round(mes), dia: Math.round(mes / DIAS_MES_PROM) };
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function etiquetaYmd(ymd, grano) {
  const [y, m, d] = ymd.split("-").map(Number);
  if (grano === "mes") return `${MESES_CORTOS[m - 1]} ${String(y).slice(2)}`;
  return `${d} ${MESES_CORTOS[m - 1]}`;
}

/**
 * Serie para la gráfica de ventas contra gastos.
 * gastos = costo de lo vendido + gastos fijos + comisión de terminal + ISR.
 * Por día los gastos fijos se prorratean (la nómina se paga el viernes, pero
 * se gasta toda la semana); por semana y mes se usan los gastos registrados
 * cuando hay, o el prorrateo si el periodo no tiene ninguno.
 * `equilibrio` es la venta que cubre los gastos en ese periodo. Con `promDow`
 * se reparte por día de la semana como el piso del Dashboard (la semana sigue
 * sumando 7 días de equilibrio); sin él, cada día pesa igual.
 */
export function serieVentasGastos(idx, { grano = "dia", hoy, incluirEspeciales = false, fijosMes = 0, pctTerminal = 0, tasaIsr = 0.015, eqDia = null, promDow = null, puntos = 30, desdeMin = null } = {}) {
  const pesos = promDow ? pesosSemana(promDow) : null;
  const buckets = [];
  if (grano === "dia") {
    for (let k = puntos - 1; k >= 0; k -= 1) { const d = sumarDias(hoy, -k); buckets.push([d, d]); }
  } else if (grano === "semana") {
    const l = lunesDe(hoy);
    for (let k = puntos - 1; k >= 0; k -= 1) {
      const ini = sumarDias(l, -7 * k);
      const fin = sumarDias(ini, 6);
      buckets.push([ini, fin < hoy ? fin : hoy]);
    }
  } else {
    let ini = inicioMes(hoy);
    const lista = [];
    for (let k = 0; k < puntos; k += 1) {
      const fin = sumarDias(inicioMes(sumarDias(ini, 32)), -1);
      lista.unshift([ini, fin < hoy ? fin : hoy]);
      ini = inicioMes(sumarDias(ini, -1));
    }
    buckets.push(...lista);
  }
  return buckets
    .filter(([ini, fin]) => !desdeMin || fin >= desdeMin)
    .map(([ini0, fin]) => {
      const ini = desdeMin && ini0 < desdeMin ? desdeMin : ini0;
      let ventas = 0, costo = 0, gastosReg = 0, tarjeta = 0, dias = 0, pesoEq = 0;
      for (const d of rangoYmd(ini, fin)) {
        dias += 1;
        pesoEq += pesos ? pesos[diaSemanaIso(d)] * 7 : 1;
        const r = idx?.[d];
        if (!r) continue;
        ventas += ventaDia(r, incluirEspeciales);
        costo += costoDia(r, incluirEspeciales);
        gastosReg += n(r.gastos);
        tarjeta += n(r.tarjeta) - (incluirEspeciales ? 0 : n(r.tarjetaEsp));
      }
      const fijosProrr = (n(fijosMes) / DIAS_MES_PROM) * dias;
      const fijos = grano === "dia" || gastosReg <= 0 ? fijosProrr : gastosReg;
      const gastos = costo + fijos + tarjeta * (n(pctTerminal) / 100) + ventas * n(tasaIsr);
      return {
        desde: ini, hasta: fin, label: etiquetaYmd(ini, grano), dias,
        ventas: r2(ventas), gastos: r2(gastos), costo: r2(costo), fijos: r2(fijos),
        ganancia: r2(ventas - gastos),
        equilibrio: eqDia != null ? r2(n(eqDia) * pesoEq) : null,
      };
    });
}
