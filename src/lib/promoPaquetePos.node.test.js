"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");

describe("promoPaquetePos", async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, "promoPaquetePos.js")).href);
  const { indexarPromosPos, desglosarCarritoPromos, totalesConPromos, cartItemsConPromo, lineaAdmitePromo } = mod;

  // Forma real de empleado_promos_pos_hoy (probada contra Supabase con rollback).
  const resp = {
    fecha: "2026-12-09",
    promos: [
      { promo_id: 1, producto_id: 131, etiqueta: "2 por $55", piezas: 2, precio_paquete: 55, precio_unitario_promo: 27.5, precio_regular: 70, max_paquetes_por_ticket: 1 },
      { promo_id: 2, producto_id: 934, etiqueta: "2da al 50%", piezas: 2, precio_paquete: 27, precio_unitario_promo: 13.5, precio_regular: 36, max_paquetes_por_ticket: 1 },
      { promo_id: 3, producto_id: 500, etiqueta: "2x1", piezas: 2, precio_paquete: 20, precio_unitario_promo: 10, precio_regular: 40, max_paquetes_por_ticket: 1 },
    ],
  };
  const promos = indexarPromosPos(resp);
  const importeNormal = (c) => Math.round(c.precio) * c.qty;

  it("ticket del ejemplo: 2 Gelubrin + 3 Loperamida + 2 Ketorolaco = $122, ahorro $44", () => {
    const cart = [
      { id: "a", producto_id: 131, precio: 35, qty: 2 },
      { id: "b", producto_id: 500, precio: 20, qty: 3 },
      { id: "c", producto_id: 934, precio: 18, qty: 2 },
    ];
    const d = desglosarCarritoPromos(cart, promos);
    assert.equal(d.get("a").importe, 55);
    assert.equal(d.get("b").importe, 40); // 1 paquete 2x1 + 1 normal
    assert.equal(d.get("b").resto, 1);
    assert.equal(d.get("c").importe, 27);
    assert.deepEqual(totalesConPromos(cart, d, importeNormal), { total: 122, ahorro: 44 });
  });

  it("una sola pieza no lleva promo", () => {
    const cart = [{ id: "a", producto_id: 131, precio: 35, qty: 1 }];
    const d = desglosarCarritoPromos(cart, promos);
    assert.equal(d.get("a").paquetes, 0);
    assert.equal(d.get("a").importe, 35);
  });

  it("tope 1 por ticket: 4 Gelubrin = 1 paquete + 2 normales", () => {
    const cart = [{ id: "a", producto_id: 131, precio: 35, qty: 4 }];
    const d = desglosarCarritoPromos(cart, promos).get("a");
    assert.equal(d.paquetes, 1);
    assert.equal(d.importe, 55 + 70);
  });

  it("tope por ticket aunque el producto venga en dos líneas", () => {
    const cart = [
      { id: "a", producto_id: 131, precio: 35, qty: 2 },
      { id: "a2", producto_id: 131, precio: 35, qty: 2 },
    ];
    const d = desglosarCarritoPromos(cart, promos);
    assert.equal(d.get("a").paquetes + d.get("a2").paquetes, 1);
  });

  it("no aplica a pieza, blister, cargo, servicio ni precio por caducar", () => {
    for (const extra of [{ esUnidad: true }, { esBlister: true }, { esCargo: true }, { tipo: "servicio" }, { fuentePrecio: "caducidad" }]) {
      assert.equal(lineaAdmitePromo({ id: "x", producto_id: 131, precio: 35, qty: 2, ...extra }), false);
    }
  });

  it("parte la línea para el RPC: paquete exacto + resto normal", () => {
    const cart = [{ id: "b", producto_id: 500, precio: 20, qty: 3 }];
    const d = desglosarCarritoPromos(cart, promos).get("b");
    const items = cartItemsConPromo({ producto_id: 500, cantidad: 3, precio_unitario: 20, modo_venta: "caja" }, d);
    assert.deepEqual(items, [
      { producto_id: 500, cantidad: 2, precio_unitario: 10, modo_venta: "caja", promo_id: 3 },
      { producto_id: 500, cantidad: 1, precio_unitario: 20, modo_venta: "caja" },
    ]);
    const totalRpc = items.reduce((a, it) => a + it.cantidad * it.precio_unitario, 0);
    assert.equal(totalRpc, 40);
  });

  it("sin promos del día no cambia nada", () => {
    const cart = [{ id: "a", producto_id: 131, precio: 35, qty: 2 }];
    const d = desglosarCarritoPromos(cart, indexarPromosPos({ promos: [] }));
    assert.equal(d.get("a").importe, 70);
    const base = { producto_id: 131, cantidad: 2, precio_unitario: 35, modo_venta: "caja" };
    assert.deepEqual(cartItemsConPromo(base, d.get("a")), [base]);
  });
});
