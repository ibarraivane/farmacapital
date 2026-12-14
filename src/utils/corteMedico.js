/** Vista del corte mensual. El 50% del extra no se paga: solo se muestra. */

export const PARTE_EXTRA_FUTURA = 0.5;

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * @param {{ salario?: number, precioConsulta?: number, dias?: { fecha: string, consultas?: number, monto?: number }[] }} input
 */
export function resumenCorteMensual({ salario, precioConsulta, dias } = {}) {
  const base = round2(Math.max(0, Number(salario) || 0));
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
  };
}
