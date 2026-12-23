import test from "node:test";
import assert from "node:assert/strict";
import {
  sumarDias, diaSemanaIso, lunesDe, mismoDiaMesAnterior, indexarDias, ventaDia,
  quitarEspecialesDeSerie, gastosFijosMes, tasaResico, isrResicoMes, resumenPeriodo,
  repartoDelDia, puntoEquilibrio, fraccionDelDia, pesosSemana, ritmoAlMomento, variacionPct,
  ventaParaGanar, serieVentasGastos,
} from "./finanzasDia.js";

test("fechas en día civil", () => {
  assert.equal(diaSemanaIso("2026-12-15"), 2); // martes
  assert.equal(diaSemanaIso("2026-12-13"), 7); // domingo
  assert.equal(lunesDe("2026-12-15"), "2026-12-14");
  assert.equal(lunesDe("2026-12-14"), "2026-12-14");
  assert.equal(sumarDias("2026-12-31", 1), "2027-01-01");
  assert.equal(mismoDiaMesAnterior("2026-12-15"), "2026-11-15");
  assert.equal(mismoDiaMesAnterior("2026-03-31"), "2026-02-28");
  assert.equal(mismoDiaMesAnterior("2026-01-10"), "2025-12-10");
});

const DIAS = [
  { dia: "2026-12-11", ventas: 5105, ventas_esp: 0, costo: 3812.8, costo_esp: 0, devol: 0, gastos: 3012, retiros: 12000, compras: 23270.78, tickets: 39 },
  { dia: "2026-12-12", ventas: 171389, ventas_esp: 169414, costo: 135017.32, costo_esp: 133700, devol: 0, tickets: 31, tickets_esp: 3 },
  { dia: "2026-12-13", ventas: 2254, ventas_esp: 0, costo: 1515.59, costo_esp: 0, devol: 0, gastos: 500, tickets: 35 },
];

test("con y sin pedidos especiales", () => {
  const idx = indexarDias(DIAS);
  assert.equal(ventaDia(idx["2026-12-12"], false), 1975);
  assert.equal(ventaDia(idx["2026-12-12"], true), 171389);
  const serie = quitarEspecialesDeSerie({ "2026-12-12": 171389, "2026-12-13": 2254 }, idx);
  assert.deepEqual(serie, { "2026-12-12": 1975, "2026-12-13": 2254 });
});

test("gastos fijos al mes suman al personal sin sueldo registrado", () => {
  const fijos = [{ monto_mes: 6500 }, { monto_mes: 6500 }, { monto_mes: 2166.67 }, { monto_mes: 399 }, { monto_mes: 400 }];
  assert.equal(gastosFijosMes(fijos, []), 15965.67);
  assert.equal(gastosFijosMes(fijos, [{ nombre: "Doctor", salario_mes: 12000 }]), 27965.67);
  assert.equal(gastosFijosMes(fijos, [{ salario_mes: 12000 }], false), 15965.67);
});

test("tarifa RESICO se aplica al total del mes", () => {
  assert.equal(tasaResico(20000), 0.01);
  assert.equal(tasaResico(25000), 0.01);
  assert.equal(tasaResico(25000.01), 0.011);
  assert.equal(tasaResico(60000), 0.015);
  assert.equal(tasaResico(200000), 0.02);
  assert.equal(tasaResico(217213), 0.025);
  assert.deepEqual(isrResicoMes(217213), { tasa: 0.025, isr: 5430.33 });
});

test("resumen del periodo sin especiales prorratea fijos por día", () => {
  const idx = indexarDias(DIAS);
  const r = resumenPeriodo(idx, { desde: "2026-12-11", hasta: "2026-12-13", fijosMes: 30400, tasaIsr: 0.015 });
  assert.equal(r.dias, 3);
  assert.equal(r.ventas, 9334);
  assert.equal(r.costo, 6645.71);
  assert.equal(r.fijos, 3000);
  assert.equal(r.retiros, 12000);
  assert.equal(r.utilidadNeta, Math.round((9334 - 6645.71 - 3000 - 9334 * 0.015) * 100) / 100);
  const conEsp = resumenPeriodo(idx, { desde: "2026-12-11", hasta: "2026-12-13", incluirEspeciales: true, fijosMes: 30400, tasaIsr: 0.015 });
  assert.equal(conEsp.ventas, 178748);
});

test("reparto del día y punto de equilibrio", () => {
  const r = repartoDelDia({ ventas: 3000, costo: 2070, fijosDia: 920, tasaIsr: 0.015 });
  assert.deepEqual(r, { ventas: 3000, reponer: 2070, impuesto: 45, fijos: 920, ganancia: -35 });
  const pe = puntoEquilibrio({ fijosMes: 27966, margen: 0.31, tasaIsr: 0.015 });
  assert.equal(pe.mes, 94800);
  assert.equal(pe.dia, 3118);
  assert.equal(puntoEquilibrio({ fijosMes: 1000, margen: 0.01 }).mes, null);
});

test("fracción del día: curva histórica o recta", () => {
  const curva = { 8: 2, 9: 2, 10: 11, 11: 3, 12: 5, 13: 5, 14: 8, 15: 4, 16: 6, 17: 6, 18: 7, 19: 9, 20: 8, 21: 14, 22: 7, 23: 3 };
  assert.equal(fraccionDelDia(curva, 10, 0, 60), 0.04);
  assert.ok(Math.abs(fraccionDelDia(curva, 10, 30, 60) - 0.095) < 1e-9);
  assert.equal(fraccionDelDia(curva, 23, 59, 60) > 0.99, true);
  // Con poco histórico: recta 8–23.
  assert.equal(fraccionDelDia(curva, 15, 30, 5), 0.5);
  assert.equal(fraccionDelDia({}, 7, 0, 60), 0);
});

test("pesos por día de la semana", () => {
  const p = pesosSemana({ 1: 2889, 2: 1900, 3: 1939, 4: 1676, 5: 1753, 6: 2194, 7: 2106 });
  const suma = Object.values(p).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(suma - 1) < 1e-9);
  assert.ok(p[1] > p[4]);
  assert.equal(pesosSemana({})[3], 1 / 7);
});

test("ritmo al momento: martes 9:56 no se compara contra el día completo", () => {
  const ritmo = {
    dias_historia: 84,
    por_hora: { 8: 0.02, 9: 0.02, 10: 0.11, 11: 0.03, 12: 0.05, 13: 0.05, 14: 0.08, 15: 0.04, 16: 0.06, 17: 0.06, 18: 0.07, 19: 0.09, 20: 0.08, 21: 0.14, 22: 0.07, 23: 0.03 },
    prom_dow: { 1: 2889, 2: 1900, 3: 1939, 4: 1676, 5: 1753, 6: 2194, 7: 2106 },
  };
  const porDia = {
    "2026-12-07": 1573.5, "2026-12-08": 1628, "2026-12-14": 5263, "2026-12-15": 0,
    "2026-11-01": 1000, "2026-11-14": 2000, "2026-11-15": 3000, "2026-12-01": 2109, "2026-12-14b": 0,
  };
  const r = ritmoAlMomento({
    porDia, hoy: "2026-12-15", ahora: { hora: 9, minuto: 56 }, ritmo,
    metas: { dia: 4000, semana: 27200, mes: 110000 },
  });
  // A las 9:56 se suele llevar ~4 % del día.
  assert.ok(r.fraccionHoy > 0.035 && r.fraccionHoy < 0.045);
  assert.ok(r.dia.meta < 200);
  assert.equal(r.dia.metaCompleta, 4000);
  // Semana: lunes completo + 4 % del martes.
  assert.equal(r.semana.real, 5263);
  assert.ok(r.semana.anterior > 1573.5 && r.semana.anterior < 1640);
  assert.ok(r.semana.fraccion > 0.19 && r.semana.fraccion < 0.21);
  assert.ok(r.semana.meta > 5000 && r.semana.meta < 5800);
  // Mes: 1–14 dic + parte de hoy contra 1–14 nov + parte del 15 nov.
  assert.equal(r.mes.real, 2109 + 1573.5 + 1628 + 5263);
  assert.ok(r.mes.anterior > 3000 && r.mes.anterior < 3200);
  assert.ok(r.mes.fraccion > 0.42 && r.mes.fraccion < 0.46);
});

test("variación", () => {
  assert.equal(variacionPct(150, 100), 50);
  assert.equal(variacionPct(10, 0), null);
});

test("comisión de terminal y retiros por destino", () => {
  const idx = indexarDias([
    { dia: "2026-12-12", ventas: 171389, ventas_esp: 169414, costo: 135017, costo_esp: 133700,
      tarjeta: 169604, tarjeta_esp: 169414, retiros: 0 },
    { dia: "2026-12-11", ventas: 2000, costo: 1400, retiros: 12000, retiros_compra: 12000 },
    { dia: "2026-12-14", ventas: 2000, costo: 1400, retiros: 5500 },
  ]);
  const total = resumenPeriodo(idx, { desde: "2026-12-11", hasta: "2026-12-14", incluirEspeciales: true, pctTerminal: 3.5, tasaIsr: 0 });
  const base = resumenPeriodo(idx, { desde: "2026-12-11", hasta: "2026-12-14", incluirEspeciales: false, pctTerminal: 3.5, tasaIsr: 0 });
  assert.equal(total.comisionTerminal, 5936.14);
  assert.equal(base.comisionTerminal, 6.65);
  assert.equal(total.retirosCompra, 12000);
  assert.equal(total.retirosSinClasificar, 5500);
  assert.equal(total.retirosPersonal, 0);
});

test("venta para ganar y serie de ventas contra gastos", () => {
  assert.deepEqual(ventaParaGanar({ fijosMes: 28966, contribucion: 0.2936 }), { mes: 98658, dia: 3245 });
  assert.equal(ventaParaGanar({ fijosMes: 28966, contribucion: 0.2936, ganancia: 10000 }).dia, 4366);
  const idx = indexarDias([
    { dia: "2026-12-14", ventas: 3000, costo: 2000, tarjeta: 1000 },
    { dia: "2026-12-15", ventas: 1000, costo: 700, gastos: 3000 },
  ]);
  const dia = serieVentasGastos(idx, { grano: "dia", hoy: "2026-12-15", fijosMes: 3040, pctTerminal: 3.5, tasaIsr: 0.01, eqDia: 100, puntos: 2 });
  assert.equal(dia.length, 2);
  // 2000 costo + 100 fijos + 35 terminal + 30 ISR
  assert.equal(dia[0].gastos, 2165);
  assert.equal(dia[1].fijos, 100); // por día se prorratea aunque haya gasto registrado
  assert.equal(dia[0].equilibrio, 100);
  const sem = serieVentasGastos(idx, { grano: "semana", hoy: "2026-12-15", fijosMes: 3040, puntos: 2, desdeMin: "2026-12-08" });
  assert.equal(sem[sem.length - 1].desde, "2026-12-14");
  assert.equal(sem[sem.length - 1].fijos, 3000); // la semana usa lo registrado
  const mes = serieVentasGastos(idx, { grano: "mes", hoy: "2026-12-15", puntos: 3, desdeMin: "2026-11-01" });
  assert.deepEqual(mes.map((x) => x.label), ["nov 26", "dic 26"]);
  assert.equal(mes[1].dias, 15);
});

test("piso por día de la semana y equilibrio con los datos de finanzas", async () => {
  const { equilibrioFinanzas, pisosDelPeriodo } = await import("./finanzasDia.js");
  // Lunes vende el doble que los demás días.
  const promDow = { 1: 4000, 2: 2000, 3: 2000, 4: 2000, 5: 2000, 6: 2000, 7: 2000 };
  const p = pisosDelPeriodo({ eqDia: 3000, promDow, hoy: "2026-12-14" }); // lunes
  assert.equal(p.semana, 21000);
  assert.equal(p.porDow[1], 5250);
  assert.equal(p.porDow[4], 2625);
  assert.equal(p.dia, 5250);
  assert.ok(Math.abs(Object.values(p.porDow).reduce((a, b) => a + b, 0) - 21000) < 0.05);
  // Diciembre 2026 empieza en martes: 5 martes, miércoles y jueves; 4 lunes y 4 de los demás.
  assert.equal(p.mes, 4 * 5250 + 27 * 2625);
  assert.equal(pisosDelPeriodo({ eqDia: 0, promDow, hoy: "2026-12-14" }), null);
  // Sin historial: todos los días pesan igual.
  assert.equal(pisosDelPeriodo({ eqDia: 3000, promDow: null, hoy: "2026-12-17" }).dia, 3000);

  const finanzas = {
    dias: [
      { dia: "2026-12-01", ventas: 1000, costo: 700, tarjeta: 500 },
      { dia: "2026-12-02", ventas: 1000, costo: 700, tarjeta: 0 },
    ],
    fijos: [{ monto_mes: 9120 }],
    personal_sin_sueldo: [],
    comision_tpv_pct: 2.5,
  };
  const eq = equilibrioFinanzas(finanzas, "2026-12-02");
  assert.ok(Math.abs(eq.margen - 0.3) < 1e-9);
  assert.equal(eq.pctTerminal, 2.5);
  assert.ok(Math.abs(eq.partTarjeta - 0.25) < 1e-9);
  // $1,000 al día ≈ $30.4k al mes → RESICO 1.1%. contribución = 0.30 − 0.25×2.5% − 1.1% = 0.28275
  assert.equal(eq.tasaIsr, 0.011);
  assert.ok(Math.abs(eq.contribucion - 0.28275) < 1e-9);
  assert.equal(eq.mes, Math.round(9120 / 0.28275));
});

test("la línea de equilibrio de la gráfica sigue el reparto por día", () => {
  const promDow = { 1: 4000, 2: 2000, 3: 2000, 4: 2000, 5: 2000, 6: 2000, 7: 2000 };
  const plana = serieVentasGastos({}, { grano: "dia", hoy: "2026-12-14", eqDia: 3000, puntos: 2 });
  assert.deepEqual(plana.map((p) => p.equilibrio), [3000, 3000]);
  const rep = serieVentasGastos({}, { grano: "dia", hoy: "2026-12-14", eqDia: 3000, promDow, puntos: 2 });
  assert.deepEqual(rep.map((p) => p.equilibrio), [2625, 5250]); // domingo, lunes
  const sem = serieVentasGastos({}, { grano: "semana", hoy: "2026-12-20", eqDia: 3000, promDow, puntos: 1 });
  assert.equal(sem[0].equilibrio, 21000);
});
