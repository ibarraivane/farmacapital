import test from "node:test";
import assert from "node:assert/strict";
import {
  calcularPeriodo, lineasEstado, notasCalidad, variacion, pct, rangoTexto, etiquetaMes, moverMes,
  textoFrecuencia, validarPlantilla, payloadPlantilla, cambiarPeriodicidad, formPlantillaVacio,
  formDesdePlantilla, fmtMxn,
} from "./estadoResultados.js";

const NOV = {
  tickets: 687, ventas_brutas: 82750.5, devoluciones: 908, costo_vendido: 57111.8,
  comisiones_servicio: 224.67,
  gastos_operacion: [{ categoria: "nomina", monto: 12000, n: 8 }],
  extra_ventas: 141000, extra_costo: 116274, extra_gastos: 0,
  flujo: { entro_ventas: 222842.5, entro_comisiones: 224.67, compras: 72126.77, compras_n: 58, nomina: 12000, otros_gastos: 0 },
  costo_corregido_n: 175, costo_corregido_dif: 48714.74, sin_costo_n: 3, servicios_descartados_n: 0,
};
const OCT = {
  tickets: 639, ventas_brutas: 44682.5, devoluciones: 832, costo_vendido: 28950.2,
  comisiones_servicio: 220.43,
  gastos_operacion: [{ categoria: "nomina", monto: 15000, n: 10 }, { categoria: "renta", monto: 3000, n: 1 }],
  extra_ventas: 0, extra_costo: 0, extra_gastos: 0,
  flujo: { entro_ventas: 43850.5, entro_comisiones: 220.43, compras: 68221.58, nomina: 15000, otros_gastos: 3000 },
};

test("calcularPeriodo arma el estado como contador", () => {
  const a = calcularPeriodo(NOV);
  assert.equal(a.ventasNetas, 81842.5);
  assert.equal(a.utilidadBruta, 24730.7);
  assert.equal(a.gastosTotal, 12000);
  assert.equal(a.utilidadOperacion, 12955.37);
  assert.equal(a.resultadoExtra, 24726);
  assert.equal(a.utilidadNeta, 37681.37);
  assert.equal(a.flujo.salio, 84126.77);
  assert.equal(a.flujo.diferencia, 138940.4);
  assert.ok(Math.abs(a.margenBruto - 30.217) < 0.01);
});

test("calcularPeriodo tolera null", () => {
  const a = calcularPeriodo(null);
  assert.equal(a.ventasNetas, 0);
  assert.equal(a.margenBruto, null);
  assert.equal(a.utilidadNeta, 0);
});

test("lineasEstado: orden, categorías de ambos meses y extraordinarias", () => {
  const { filas } = lineasEstado(NOV, OCT);
  const ids = filas.map((f) => f.id);
  assert.deepEqual(ids.slice(0, 7), ["sec_ingresos", "ventas_brutas", "devoluciones", "ventas_netas", "costo", "utilidad_bruta", "otros_ingresos"]);
  assert.ok(ids.includes("gasto_renta"), "la renta del mes anterior aparece aunque este mes sea 0");
  const renta = filas.find((f) => f.id === "gasto_renta");
  assert.equal(renta.actual, 0);
  assert.equal(renta.anterior, 3000);
  assert.ok(ids.includes("extra_ventas"));
  assert.equal(ids[ids.length - 1], "utilidad_neta");
  const vn = filas.find((f) => f.id === "ventas_netas");
  assert.equal(vn.pctVentas, 100);
  assert.equal(vn.variacion.dif, 81842.5 - 43850.5);
});

test("lineasEstado sin extraordinarias no pinta la sección", () => {
  const { filas } = lineasEstado(OCT, OCT);
  assert.ok(!filas.some((f) => f.id === "sec_extra"));
});

test("notasCalidad avisa costo corregido, sin costo, renta y fijos", () => {
  const notas = notasCalidad(NOV, { gastosFijosMes: 13799 });
  const t = notas.map((x) => x.texto).join(" | ");
  assert.doesNotMatch(t, /175 renglones/, "lo de costos va en Recomendaciones");
  assert.match(t, /13,799\.00/);
  assert.equal(notasCalidad(OCT).some((x) => /renta/.test(x.texto)), false, "no se paga renta: no se pide");
});

test("variacion y pct", () => {
  assert.deepEqual(variacion(110, 100), { dif: 10, pct: 10 });
  assert.equal(variacion(5, 0).pct, null);
  assert.equal(pct(1, 0), null);
  assert.equal(fmtMxn(-1234.5), "−$1,234.50");
});

test("fechas y meses", () => {
  assert.equal(rangoTexto("2026-12-01", "2026-12-10"), "1 al 10 de diciembre de 2026");
  assert.equal(etiquetaMes(2026, 11), "Noviembre 2026");
  assert.deepEqual(moverMes({ anio: 2026, mes: 1 }, -1), { anio: 2025, mes: 12 });
  assert.deepEqual(moverMes({ anio: 2026, mes: 12 }, 1), { anio: 2027, mes: 1 });
});

test("gastos fijos: frecuencia, validación y payload", () => {
  assert.equal(textoFrecuencia({ periodicidad: "semanal", dia: 5 }), "Cada viernes");
  assert.equal(textoFrecuencia({ periodicidad: "mensual", dia: 1 }), "Día 1 de cada mes");
  assert.equal(textoFrecuencia({ periodicidad: "mensual", dia: 31 }), "Último día de cada mes");
  const f = { ...formPlantillaVacio("2026-12-10"), concepto: "ChatGPT", monto: "399" };
  assert.equal(validarPlantilla(f), null);
  assert.match(validarPlantilla({ ...f, monto: "0" }), /mayor a 0/);
  assert.match(validarPlantilla({ ...f, periodicidad: "semanal", dia: "9" }), /semana/);
  assert.equal(payloadPlantilla(f).monto, 399);
  assert.equal(payloadPlantilla(f).monto_usd, null);
  assert.equal("aplicar_desde" in payloadPlantilla(f, { inicioMes: "2026-12-01" }), false, "nuevo: no aplica");
  const ed = formDesdePlantilla({ id: 3, concepto: "ChatGPT Pro", categoria: "licencias", monto: 399, periodicidad: "mensual", dia: 1, fecha_inicio: "2026-12-01" });
  assert.equal(payloadPlantilla({ ...ed, monto: "420" }, { inicioMes: "2026-12-01" }).aplicar_desde, "2026-12-01");
  assert.equal("aplicar_desde" in payloadPlantilla({ ...ed, aplicar_mes: false }, { inicioMes: "2026-12-01" }), false);
  assert.equal(cambiarPeriodicidad(f, "semanal").dia, "5");
});

test("extraordinarias sin % y utilidad neta sobre todo lo vendido", () => {
  const { filas } = lineasEstado(NOV, OCT);
  assert.equal(filas.find((f) => f.id === "extra_ventas").pctVentas, null);
  const neta = filas.find((f) => f.id === "utilidad_neta");
  assert.ok(Math.abs(neta.pctVentas - (37681.37 / (81842.5 + 141000)) * 100) < 0.001);
});

test("interpretarEstado: lectura en palabras y recomendaciones", async () => {
  const { interpretarEstado } = await import("./estadoResultados.js");
  const out = interpretarEstado(NOV, OCT, { parcial: false, dias: 30, desde: "2026-11-01" }, { gastosFijosMes: 13799 });
  const t = out.lectura.join(" ");
  assert.match(t, /vendiste \$81,843 en 687 tickets/);
  assert.match(t, /De cada \$100 que cobraste, unos \$70/);
  assert.match(t, /operación normal de la farmacia ganó \$12,955/);
  assert.match(t, /partidas extraordinarias dejaron \$24,726/);
  assert.match(t, /Punto de equilibrio/);
  const titulos = out.recomendaciones.map((r) => r.titulo);
  assert.ok(titulos.includes("Margen bajo") || titulos.includes("Margen ajustado"));
  assert.ok(titulos.includes("Costos de piezas sueltas"));
  assert.ok(titulos.includes("Comisiones de la terminal"));
  assert.equal(out.recomendaciones[out.recomendaciones.length - 1].nivel === "alerta", false);
});

test("interpretarEstado: mes en curso proyecta y vacío no truena", async () => {
  const { interpretarEstado } = await import("./estadoResultados.js");
  const dic = { tickets: 235, ventas_brutas: 15797.5, devoluciones: 361, costo_vendido: 10145, comisiones_servicio: 149,
    gastos_operacion: [{ categoria: "nomina", monto: 3000 }, { categoria: "licencias", monto: 799 }],
    flujo: { entro_ventas: 15436.5, entro_comisiones: 149, compras: 20853, nomina: 3000, otros_gastos: 799 }, pagos_servicio_monto: 6918 };
  const out = interpretarEstado(dic, null, { parcial: true, dias: 10, desde: "2026-12-01" }, { gastosFijosMes: 13799 });
  assert.match(out.lectura[0], /primeros 10 días/);
  assert.match(out.lectura[0], /cerrarías el mes cerca de \$47,853/);
  assert.ok(out.recomendaciones.some((r) => r.titulo === "Recargas y servicios dejan muy poco"));
  assert.deepEqual(interpretarEstado({}, {}, {}).recomendaciones, []);
});

test("periodos: mover, cambiar tipo, etiquetas y archivo", async () => {
  const m = await import("./estadoResultados.js");
  const t4 = m.periodoDeFecha("trimestre", "2026-12-10");
  assert.deepEqual(t4, { tipo: "trimestre", anio: 2026, num: 4 });
  assert.deepEqual(m.moverPeriodo(t4, 1), { tipo: "trimestre", anio: 2027, num: 1 });
  assert.deepEqual(m.moverPeriodo({ tipo: "mes", anio: 2026, num: 1 }, -1), { tipo: "mes", anio: 2025, num: 12 });
  assert.deepEqual(m.cambiarTipoPeriodo({ tipo: "mes", anio: 2026, num: 11 }, "trimestre"), { tipo: "trimestre", anio: 2026, num: 4 });
  assert.deepEqual(m.cambiarTipoPeriodo(t4, "mes"), { tipo: "mes", anio: 2026, num: 10 });
  assert.equal(m.etiquetaPeriodo(t4), "4º trimestre 2026 (oct–dic)");
  assert.equal(m.etiquetaPeriodo({ tipo: "anio", anio: 2026 }), "Año 2026");
  assert.equal(m.inicioPeriodoKey(t4), "2026-10");
  assert.equal(m.finPeriodoKey(t4), "2026-12");
  assert.equal(m.nombreArchivoEstado(t4), "Estado de resultados - 4o trimestre 2026 oct-dic.xlsx");
  assert.equal(m.encabezadoColumna({ tipo: "trimestre", parcial: false, desde: "2026-07-01", hasta: "2026-09-30" }), "T3 2026");
  const filas = m.filasParaExcel(m.lineasEstado(NOV, OCT).filas);
  assert.equal(filas.find((f) => f.concepto === "Menos: Costo de lo vendido").actual, -57111.8);
  assert.equal(filas[0].actual, null);
});

test("interpretarEstado trimestral habla de trimestre y mensualiza", async () => {
  const { interpretarEstado } = await import("./estadoResultados.js");
  const out = interpretarEstado(NOV, OCT, { tipo: "trimestre", parcial: true, dias: 71, dias_periodo: 92, desde: "2026-10-01" }, { gastosFijosMes: 13799 });
  assert.match(out.lectura[0], /primeros 71 días del trimestre/);
  assert.match(out.lectura[0], /al mes\./);
});
