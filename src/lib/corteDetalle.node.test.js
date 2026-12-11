const test = require("node:test");
const assert = require("node:assert");

let mod;
test.before(async () => { mod = await import("./corteDetalle.js"); });

const detalle = {
  corte: { efectivo_sistema: 2659, tarjeta: 283, spei: 0, mercadopago: 0, diferencia: -1613, diferencia_ajustada: -0.1, efectivo_declarado: 12688, fondo_inicial: 11642 },
  actual: { efectivo_sistema: 2311, tarjeta: 631, spei: 0, mercadopago: 0, diferencia: -1265, diferencia_ajustada: 347.9 },
  ventana: { inicio: "2026-12-09T14:06:00Z", fin: "2026-12-09T21:12:51Z" },
  cambio: true,
};

test("solo admin y gerente entran al detalle", () => {
  assert.equal(mod.puedeVerDetalleCorte({ rol: "admin" }), true);
  assert.equal(mod.puedeVerDetalleCorte({ rol: "Gerente" }), true);
  assert.equal(mod.puedeVerDetalleCorte({ rol: "vendedor" }), false);
  assert.equal(mod.puedeVerDetalleCorte(null), false);
});

test("comparativo marca lo que cambió", () => {
  const filas = mod.comparativoCorte(detalle);
  assert.deepEqual(filas.map((f) => f.cambia), [true, true, false, false]);
  assert.equal(filas[0].guardado, 2659);
  assert.equal(filas[0].ahora, 2311);
});

test("resumen: registrada → ajustada → recalculada", () => {
  const r = mod.resumenDetalleCorte(detalle);
  assert.equal(r.registrada, -1613);
  assert.equal(r.ajustada, -0.1);
  assert.equal(r.recalculada, 347.9);
  assert.equal(r.cuadra, false);
  const sin = mod.resumenDetalleCorte({ ...detalle, cambio: false });
  assert.equal(sin.cuadra, true);
});

test("rango y etiqueta de la ventana", () => {
  assert.deepEqual(mod.rangoDeCorte(detalle), { desde: "2026-12-09T14:06:00Z", hasta: "2026-12-09T21:12:51Z" });
  assert.equal(mod.rangoDeCorte({}), null);
  const e = mod.etiquetaVentana(detalle.ventana);
  assert.match(e, /9 dic/);
  assert.match(e, /8:06/);
  assert.match(e, /3:12/);
});
