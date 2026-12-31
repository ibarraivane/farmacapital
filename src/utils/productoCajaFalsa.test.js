import {
  cajasAAbrirParaPiezas,
  cajasAAbrirPorError,
  esErrorPiezasSueltas,
  existenciaMostradorPos,
  piezasSueltasDisponibles,
  precioMostradorPos,
  productoCajaEsFalsa,
  productoConPvpMostrador,
  puedeAbrirCajaParaPiezas,
  stockMostradorPos,
} from "./productoCajaFalsa";
import { precioLineaCajaPos } from "../lib/precioVentaExclusivo";

test("Jaloma pomada: el pote de 60 no es una caja", () => {
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 60,
      precio: 8,
      precio_unidad: 6,
      nombre: "Jaloma pomada labios sabores 3 g",
      presentacion: "3 g",
      forma_farmaceutica: "Pomada",
    }),
  ).toBe(true);
});

test("venda Quirmex: cada rollo, no la caja de 12", () => {
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 12,
      precio: 8.16,
      precio_unidad: 6,
      nombre: "Quirmex venda elastica premium 5 cm x 5 m",
      presentacion: "5 CM x 5 M",
    }),
  ).toBe(true);
});

test("Chupón y jeringa C/1 también son pieza", () => {
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 18,
      precio: 6,
      precio_unidad: 6,
      nombre: "Chupón con miel Ternura",
      presentacion: "1 PZA",
    }),
  ).toBe(true);
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 100,
      precio: 1,
      precio_unidad: 1,
      nombre: "Aguja-Hipodermica-Sensimedical 22G",
      presentacion: "C/1",
    }),
  ).toBe(true);
});

test("no marca cajas reales de mostrador", () => {
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 100,
      precio: 347,
      precio_unidad: 8,
      nombre: "Alka-Seltzer",
    }),
  ).toBe(false);
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 3,
      precio: 543,
      precio_unidad: 218,
      nombre: "Dolo-Neurobion solucion inyectable C/3",
      presentacion: "C/3 jeringas prellenadas 3 mL",
    }),
  ).toBe(false);
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 8,
      precio: 19.29,
      precio_unidad: 7,
      nombre: "Saba buenas noches",
      presentacion: "C/8",
    }),
  ).toBe(false);
});

test("óxido de zinc C/50 es frasco, no 50 piezas", () => {
  expect(
    productoCajaEsFalsa({
      venta_unidad: true,
      unidades_por_caja: 50,
      precio: 14,
      precio_unidad: 7,
      nombre: "Mercurio Oxido De Zinc",
      presentacion: "C/50",
      forma_farmaceutica: "Pomada",
    }),
  ).toBe(false);
});

test("sin venta_unidad no aplica", () => {
  expect(productoCajaEsFalsa({ venta_unidad: false, precio: 6, precio_unidad: 6, unidades_por_caja: 60 })).toBe(false);
});

test("Amox C/12: 3 cajas cubren 2 piezas aunque no haya sueltas", () => {
  const amox = {
    venta_unidad: true,
    unidades_por_caja: 12,
    precio: 37,
    precio_unidad: 10,
    stock_unidades: 0,
    nombre: "Amoxicilina 500 mg",
    presentacion: "Caja con 12 cápsulas",
    forma_farmaceutica: "Cápsula",
  };
  expect(puedeAbrirCajaParaPiezas(amox)).toBe(true);
  expect(piezasSueltasDisponibles(amox, 3)).toBe(36);
  expect(cajasAAbrirParaPiezas(amox, 3, 2)).toBe(1);
  const msg = "piezas sueltas insuficientes para producto 1181 (faltan 2)";
  expect(esErrorPiezasSueltas(msg)).toBe(true);
  expect(cajasAAbrirPorError(amox, 3, msg)).toBe(1);
});

test("caja abierta: no está agotada mientras queden piezas", () => {
  const aspirina = {
    venta_unidad: true,
    unidades_por_caja: 80,
    precio: 75,
    precio_unidad: 3,
    stock_unidades: 40,
    nombre: "Aspirina 500 mg",
    presentacion: "C/80 tabletas 500 mg",
  };
  const abierta = existenciaMostradorPos(aspirina, 0);
  expect(abierta.agotado).toBe(false);
  expect(abierta.texto).toBe("Caja abierta · 40 piezas");
  expect(existenciaMostradorPos({ ...aspirina, stock_unidades: 0 }, 0).agotado).toBe(true);
  expect(existenciaMostradorPos(aspirina, 2).texto).toBe("2 en stock · Caja abierta · 40 piezas");
});

test("C/N en stock_unidades con stock>0 no se pinta como caja abierta (Topron)", () => {
  const topron = {
    venta_unidad: true,
    unidades_por_caja: 16,
    stock: 1,
    stock_unidades: 16,
    precio: 192,
    precio_unidad: 18,
    nombre: "Topron nifuroxazida 400 mg C/16",
    presentacion: "C/16 capsulas 400 mg",
  };
  const fantasma = existenciaMostradorPos(topron, 0);
  expect(fantasma.agotado).toBe(false);
  expect(fantasma.etiqueta).toBe("1 disp.");
  expect(fantasma.texto).toBe("1 en stock");
  // Caja abierta de verdad: stock ya en 0 tras abrir_caja
  const abierta = existenciaMostradorPos({ ...topron, stock: 0 }, 0);
  expect(abierta.etiqueta).toBe("16 pzas");
});

test("pote y caja falsa no se abren para vender piezas", () => {
  const jaloma = {
    venta_unidad: true,
    unidades_por_caja: 60,
    precio: 8,
    precio_unidad: 6,
    stock_unidades: 0,
    nombre: "Jaloma pomada labios sabores 3 g",
    presentacion: "3 g",
  };
  expect(puedeAbrirCajaParaPiezas(jaloma)).toBe(false);
  expect(piezasSueltasDisponibles(jaloma, 1)).toBe(0);
  expect(cajasAAbrirParaPiezas(jaloma, 1, 2)).toBe(0);
});

test("stock y precio de mostrador usan la pieza", () => {
  const jaloma = {
    venta_unidad: true,
    unidades_por_caja: 60,
    precio: 8,
    precio_unidad: 6,
    stock_unidades: 60,
    nombre: "Jaloma pomada labios sabores 3 g",
    presentacion: "3 g",
  };
  expect(stockMostradorPos(jaloma, 1)).toBe(60);
  expect(precioMostradorPos(jaloma)).toBe(6);
});

test("chupón Ternura: escaneo/Agregar cobra $6, no el $8 de caja", () => {
  const chupon = {
    venta_unidad: true,
    unidades_por_caja: 18,
    precio: 8,
    precio_unidad: 6,
    stock_unidades: 0,
    nombre: "Ternura 18 Pzs Chupon Ortodontico",
    presentacion: "18 Pzs",
    sku: "FC-20482092",
  };
  expect(productoCajaEsFalsa(chupon)).toBe(true);
  expect(precioMostradorPos(chupon)).toBe(6);
  const paraCobro = productoConPvpMostrador(chupon);
  expect(paraCobro.precio).toBe(6);
  const linea = precioLineaCajaPos(paraCobro, 1, {}, "2026-11-22");
  expect(linea.precio).toBe(6);
  expect(precioLineaCajaPos(chupon, 1, {}, "2026-11-22").precio).toBe(8);
});

test("caja real no cambia el PVP al cobrar", () => {
  const alka = {
    venta_unidad: true,
    unidades_por_caja: 100,
    precio: 347,
    precio_unidad: 8,
    nombre: "Alka-Seltzer",
  };
  expect(productoConPvpMostrador(alka)).toBe(alka);
});

test("Venda 7.5 cm colores: carrito $20 (pieza), no $22 de caja — evita Total mismatch", () => {
  const venda = {
    id: 19654,
    venta_unidad: true,
    unidades_por_caja: 24,
    precio: 22,
    precio_unidad: 20,
    stock: 23,
    stock_unidades: 0,
    nombre: "Venda elástica 7.5 cm colores C/24",
    presentacion: "C/24",
    tipo: "marca",
  };
  expect(productoCajaEsFalsa(venda)).toBe(true);
  expect(precioMostradorPos(venda)).toBe(20);
  const paraCobro = productoConPvpMostrador(venda);
  expect(paraCobro.precio).toBe(20);
  const linea = precioLineaCajaPos(paraCobro, 1, {}, "2026-12-13");
  expect(linea.precio).toBe(20);
  // Ticket del bug: Reumatolum 30 + venda 20 + outra venda 20 = 70.
  // Sin el SQL patch, el servidor seguía esperando 22 por la venda → 72.
  expect(30 + linea.precio + 20).toBe(70);
});

describe("blister: caja → blisters → piezas se abre sola", () => {
  const { blistersDisponibles, piezasSueltasDisponibles, puedeAbrirCajaParaPiezas, cajasAAbrirParaPiezas } = require("./productoCajaFalsa");
  const amox = { venta_unidad: true, unidades_por_caja: 10, piezas_por_blister: 5, stock_unidades: 1, stock_blisters: 0, precio: 120, precio_unidad: 14 };
  test("blisters disponibles cuenta cajas cerradas", () => {
    expect(blistersDisponibles(amox, 1)).toBe(2);
    expect(blistersDisponibles({ ...amox, stock_blisters: 1 }, 0)).toBe(1);
    expect(blistersDisponibles({ ...amox, piezas_por_blister: 0, stock_blisters: 0 }, 3)).toBe(0);
  });
  test("piezas: sueltas + blisters + cajas, sin abrir a mano", () => {
    expect(puedeAbrirCajaParaPiezas(amox)).toBe(true);
    expect(piezasSueltasDisponibles({ ...amox, stock_blisters: 1 }, 1)).toBe(1 + 5 + 10);
    expect(cajasAAbrirParaPiezas(amox, 1, 4)).toBe(0);
  });
});
