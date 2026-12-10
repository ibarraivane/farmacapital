"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");

describe("promoPaquetePos", async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, "promoPaquetePos.js")).href);
  const { indexarPromosPos, desglosarCarritoPromos, totalesConPromos, cartItemsConPromo, lineaAdmitePromo, faltanteParaPromo, promosParaFranja, debeRecordarPromos, piezasCajaEnCarrito } = mod;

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
  const catalogo = [
    { id: 131, nombre: "Gelubrin", precio: 35, stock: 28 },
    { id: 934, nombre: "Ketorolaco sublingual", precio: 18, stock: 24 },
    { id: 500, nombre: "Tarmin 2 mg/12", precio: 20, stock: 1 },
  ];
  const stockDe = (p) => p.stock;

  it("franja: muestra las 3, ordenadas, y marca sin stock", () => {
    const f = promosParaFranja(promos, catalogo, [], new Map(), stockDe);
    assert.equal(f.length, 3);
    assert.deepEqual(f.map((x) => x.productoId), ["131", "934", "500"]); // Tarmin al final: 1 en stock, necesita 2
    assert.equal(f[2].sinStock, true);
    assert.equal(f[0].faltan, 2);
    assert.equal(f[0].ahorro, 15);
  });

  it("franja: con 1 en el carrito falta 1; con el paquete armado queda aplicada", () => {
    const cart1 = [{ id: 131, producto_id: 131, precio: 35, qty: 1 }];
    const f1 = promosParaFranja(promos, catalogo, cart1, desglosarCarritoPromos(cart1, promos), stockDe);
    assert.equal(f1.find((x) => x.productoId === "131").faltan, 1);
    const cart2 = [{ id: 131, producto_id: 131, precio: 35, qty: 2 }];
    const f2 = promosParaFranja(promos, catalogo, cart2, desglosarCarritoPromos(cart2, promos), stockDe);
    assert.equal(f2.find((x) => x.productoId === "131").aplicada, true);
  });

  it("franja: no aparece si el producto no está en el catálogo cargado", () => {
    const f = promosParaFranja(promos, catalogo.slice(0, 1), [], new Map(), stockDe);
    assert.deepEqual(f.map((x) => x.productoId), ["131"]);
  });

  it("aviso del carrito: con 1 Gelubrin falta 1 y ahorra $15; con 2 ya no sale", () => {
    const it1 = { id: 131, producto_id: 131, precio: 35, qty: 1 };
    const a = faltanteParaPromo(it1, promos, desglosarCarritoPromos([it1], promos).get(131));
    assert.equal(a.faltan, 1);
    assert.equal(a.ahorro, 15);
    const it2 = { ...it1, qty: 2 };
    assert.equal(faltanteParaPromo(it2, promos, desglosarCarritoPromos([it2], promos).get(131)), null);
    assert.equal(faltanteParaPromo({ ...it1, esUnidad: true }, promos, null), null);
  });

  it("piezas en caja: no cuenta pieza suelta ni blister", () => {
    const cart = [
      { id: 131, producto_id: 131, qty: 1 },
      { id: "131_unit", producto_id: 131, qty: 5, esUnidad: true },
    ];
    assert.equal(piezasCajaEnCarrito(cart, 131), 1);
  });

  it("recordatorio al cobrar: solo si hay promos, el ticket no lleva ninguna y trae productos", () => {
    const cart = [{ id: 9, producto_id: 9, qty: 1 }];
    assert.equal(debeRecordarPromos(promos, cart, 0, false), true);
    assert.equal(debeRecordarPromos(promos, cart, 15, false), false); // ya lleva promo
    assert.equal(debeRecordarPromos(promos, cart, 0, true), false); // ya se ofreció
    assert.equal(debeRecordarPromos(new Map(), cart, 0, false), false); // hoy no hay promos
    assert.equal(debeRecordarPromos(promos, [{ id: "c1", esCargo: true, qty: 1 }], 0, false), false); // solo consultorio
  });
});

