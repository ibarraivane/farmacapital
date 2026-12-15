import test from "node:test";
import assert from "node:assert/strict";
import {
  efectoAjuste, validarSalida, payloadSalida, validarAjuste, resumenDiferencia, salidasParaTicket,
  salidaPreviaSugerida, etiquetaAjuste,
} from "./cajaSalidas.js";

test("efecto del ajuste igual que el servidor", () => {
  assert.equal(efectoAjuste("pago_proveedor", null, "1146.29"), 1146.29);
  assert.equal(efectoAjuste("venta_no_registrada", null, 10), -10);
  assert.equal(efectoAjuste("metodo_equivocado", "era_tarjeta", 13), 13);
  assert.equal(efectoAjuste("metodo_equivocado", "era_efectivo", 13), -13);
  assert.equal(efectoAjuste("metodo_equivocado", null, 13), null);
  assert.equal(efectoAjuste("corregir_conteo", "se_conto_de_mas", 5), -5);
  assert.equal(efectoAjuste("gasto", null, 0), null);
});

test("validar y armar salida", () => {
  assert.match(validarSalida({ tipo: "pago_proveedor", monto: "500" }), /proveedor/);
  assert.match(validarSalida({ tipo: "gasto", monto: "100" }), /En qué/);
  assert.match(validarSalida({ tipo: "retiro", monto: "" }), /monto/);
  assert.equal(validarSalida({ tipo: "pago_proveedor", monto: "500", proveedor: "Nadro" }), null);
  assert.deepEqual(payloadSalida({ tipo: "gasto", monto: "99.999", concepto: " Garrafón ", categoria: "insumos", proveedor: "x" }),
    { tipo: "gasto", monto: 100, proveedor: null, concepto: "Garrafón", categoria: "insumos" });
});

test("validar ajuste pide sentido cuando aplica", () => {
  assert.match(validarAjuste({ tipo: "metodo_equivocado", monto: 5, descripcion: "x" }), /cómo fue/);
  assert.equal(validarAjuste({ tipo: "metodo_equivocado", sentido: "era_tarjeta", monto: 5, descripcion: "x" }), null);
  assert.match(validarAjuste({ tipo: "gasto", monto: 5, descripcion: " " }), /Explica/);
});

test("resumen de diferencia registrada → ajustada", () => {
  const r = resumenDiferencia({ diferencia: -1150, diferencia_ajustada: -3.71, ajustes: [{}] });
  assert.equal(r.tieneAjustes, true);
  assert.equal(r.ajustada, -3.71);
  assert.equal(r.cuadra, false);
  assert.equal(resumenDiferencia({ diferencia: 10, diferencia_ajustada: 0, ajustes: [{}] }).cuadra, true);
  assert.equal(resumenDiferencia({ diferencia: -750 }).tieneAjustes, false);
});

test("salidas previas del mismo proveedor primero", () => {
  const out = salidasParaTicket([
    { id: 1, proveedor: "Fanasa", created_at: "2026-12-09T15:00:00Z" },
    { id: 2, proveedor: "Nadro", created_at: "2026-12-09T14:00:00Z" },
  ], "NADRO S.A.");
  assert.equal(out[0].id, 2);
  assert.equal(etiquetaAjuste({ tipo: "metodo_equivocado", sentido: "era_tarjeta" }),
    "Cobro con método equivocado: se registró en efectivo pero pagaron con tarjeta");
});

test("sugerir salida previa del mismo proveedor y monto (evita doble Nadro)", () => {
  const previas = [
    { id: 1, proveedor: "NADRO", monto: 2090, created_at: "2026-12-11T15:51:00Z" },
    { id: 2, proveedor: "Fanasa", monto: 500, created_at: "2026-12-11T16:00:00Z" },
  ];
  assert.equal(salidaPreviaSugerida(previas, "Nadro", 2090.07).id, 1);
  assert.equal(salidaPreviaSugerida(previas, "Tenorio", 100), null);
  assert.equal(salidaPreviaSugerida(previas, "Nadro", 50), null);
});

test("retiro pide para qué se sacó y lo guarda como categoría", () => {
  assert.equal(validarSalida({ tipo: "retiro", monto: "500", concepto: "Iván" }), "¿Para qué se sacó el dinero?");
  assert.equal(validarSalida({ tipo: "retiro", monto: "500", concepto: "Iván", destino: "personal" }), null);
  assert.equal(payloadSalida({ tipo: "retiro", monto: "500", concepto: "Iván", destino: "personal" }).categoria, "personal");
});
