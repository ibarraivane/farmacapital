/** Vista del corte mensual. El 50% del extra no se paga: solo se muestra. */

export const PARTE_EXTRA_FUTURA = 0.5;

function isoUtc(year, month, day) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function dowUtc(iso) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

/** n-ésimo weekday (0=dom … 6=sáb) del mes (1–12). */
function enesimoDiaSemana(year, month, weekday, n) {
  const firstDow = new Date(Date.UTC(year, month - 1, 1, 12)).getUTCDay();
  const day = 1 + ((weekday - firstDow + 7) % 7) + (n - 1) * 7;
  return isoUtc(year, month, day);
}

/**
 * Días de descanso obligatorio en los que el médico no pasa consulta.
 * La farmacia sí abre. Domingos no van aquí: ese día ya no es su horario.
 */
export function festivosMedicoAnio(year) {
  const y = Number(year);
  const lista = [
    { fecha: isoUtc(y, 1, 1), nombre: "Año Nuevo" },
    { fecha: enesimoDiaSemana(y, 2, 1, 1), nombre: "Día de la Constitución" },
    { fecha: enesimoDiaSemana(y, 3, 1, 3), nombre: "Natalicio de Benito Juárez" },
    { fecha: isoUtc(y, 5, 1), nombre: "Día del Trabajo" },
    { fecha: isoUtc(y, 9, 16), nombre: "Independencia" },
    { fecha: enesimoDiaSemana(y, 11, 1, 3), nombre: "Revolución" },
    { fecha: isoUtc(y, 12, 25), nombre: "Navidad" },
  ];
  if (y % 6 === 2024 % 6) {
    lista.push({ fecha: isoUtc(y, 12, 1), nombre: "Transmisión del Poder Ejecutivo" });
  }
  return lista.sort((a, b) => a.fecha.localeCompare(b.fecha));
}

export function festivoMedico(iso) {
  const fecha = String(iso || "").slice(0, 10);
  const year = Number(fecha.slice(0, 4));
  if (!year) return null;
  return festivosMedicoAnio(year).find((f) => f.fecha === fecha) || null;
}

/**
 * $12,000 es un mes en el que pasa todos sus días (lunes a sábado).
 * Si un festivo cae en ese horario, el corte de ese mes no es el salario completo.
 * Con `desde` (fecha de ingreso), los días antes de que entrara tampoco cuentan.
 * El valor de cada día es salario / días de lunes a sábado del mes completo.
 */
export function salarioMedicoDelMes({ salarioMensual, mes, desde } = {}) {
  const ym = String(mes || "").slice(0, 7);
  const [y, m] = ym.split("-").map(Number);
  const completo = round2(Math.max(0, Number(salarioMensual) || 0));
  if (!y || !m) {
    return { salario: completo, completo, horario: 0, trabaja: 0, noPasa: [], antesIngreso: 0, ingreso: null, esCompleto: true };
  }
  const ingreso = /^\d{4}-\d{2}-\d{2}/.test(String(desde || "")) ? String(desde).slice(0, 10) : null;
  const ultimo = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
  const delMes = festivosMedicoAnio(y).filter((f) => f.fecha.startsWith(ym));
  let horario = 0;
  let antesIngreso = 0;
  const noPasa = [];
  for (let d = 1; d <= ultimo; d += 1) {
    const fecha = isoUtc(y, m, d);
    if (dowUtc(fecha) === 0) continue;
    horario += 1;
    if (ingreso && fecha < ingreso) {
      antesIngreso += 1;
      continue;
    }
    const fest = delMes.find((f) => f.fecha === fecha);
    if (fest) noPasa.push(fest);
  }
  const trabaja = horario - antesIngreso - noPasa.length;
  const salario = horario > 0 ? round2((completo * trabaja) / horario) : 0;
  return {
    salario,
    completo,
    horario,
    trabaja,
    noPasa,
    antesIngreso,
    ingreso: antesIngreso > 0 ? ingreso : null,
    esCompleto: trabaja === horario,
  };
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * @param {{ salario?: number, precioConsulta?: number, mes?: string, fechaIngreso?: string, dias?: { fecha: string, consultas?: number, monto?: number }[] }} input
 */
export function resumenCorteMensual({ salario, precioConsulta, mes, dias, fechaIngreso } = {}) {
  const delMes = mes ? salarioMedicoDelMes({ salarioMensual: salario, mes, desde: fechaIngreso }) : null;
  const base = delMes ? delMes.salario : round2(Math.max(0, Number(salario) || 0));
  const precio = Number(precioConsulta) > 0 ? round2(precioConsulta) : 80;
  let acumulado = 0;
  let diaCubre = null;
  const filas = (Array.isArray(dias) ? dias : []).map((d) => {
    const consultas = Math.max(0, Number(d.consultas) || 0);
    const monto = round2(Math.max(0, Number(d.monto) || 0));
    const antes = acumulado;
    acumulado = round2(acumulado + monto);
    const cubre = diaCubre == null && base > 0 && antes < base && acumulado >= base;
    if (cubre) diaCubre = d.fecha;
    return { fecha: d.fecha, consultas, monto, acumulado, cubre };
  });
  const monto = round2(acumulado);
  const consultas = filas.reduce((s, d) => s + d.consultas, 0);
  const faltan = round2(Math.max(0, base - monto));
  const extra = round2(Math.max(0, monto - base));
  const consultasParaCubrir = base > 0 ? Math.ceil(base / precio - 1e-9) : 0;
  const consultasFaltan = faltan > 0 ? Math.ceil(faltan / precio - 1e-9) : 0;
  return {
    filas,
    monto,
    consultas,
    faltan,
    extra,
    diaCubre,
    consultasParaCubrir,
    consultasFaltan,
    mitadExtra: round2(extra * PARTE_EXTRA_FUTURA),
    precio,
    salario: base,
    salarioCompleto: delMes ? delMes.completo : base,
    diasHorario: delMes ? delMes.horario : 0,
    diasTrabaja: delMes ? delMes.trabaja : 0,
    noPasa: delMes ? delMes.noPasa : [],
    ingreso: delMes ? delMes.ingreso : null,
    diasAntesIngreso: delMes ? delMes.antesIngreso : 0,
    esCompleto: delMes ? delMes.esCompleto : true,
  };
}
