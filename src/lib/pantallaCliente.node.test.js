"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { pathToFileURL } = require("url");

describe("pantallaCliente", async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, "pantallaCliente.js")).href);
  const promoMod = await import(pathToFileURL(path.join(__dirname, "promoPaquetePos.js")).href);
  const { snapshotCarrito, snapshotVentaTerminada, snapshotExtras, snapshotServicio, snapshotServicioTerminado, formatoTelefonoRecarga, telefonosRecargaCoinciden, armarDiapositivas, nombreCortoCliente, formatoPesos, firmaMensaje, resumenPago, estadoMedico, hayConsultaEnCurso, relojMexico, cuandoPromos, nombreMedicoPantalla, fotoBuenaProducto, esTemporadaNavidad, MOSTRAR_CONSULTORIO, MUSICA_PANTALLA, musicaPantallaActiva } = mod;
  const { indexarPromosPos, desglosarCarritoPromos, totalesConPromos, promosParaFranja } = promoMod;

  const promos = indexarPromosPos({
    promos: [{ promo_id: 1, producto_id: 131, etiqueta: "2 por $55", piezas: 2, precio_paquete: 55, precio_unitario_promo: 27.5, precio_regular: 70, max_paquetes_por_ticket: 1 }],
  });
  const importeLinea = (c) => Math.round((Number(c.precio) || 0) * (Number(c.qty) || 0) * 100) / 100;

  it("arma las líneas con promo, total y cliente corto, sin datos internos", () => {
    const cart = [
      { id: 131, producto_id: 131, nombre: "Gelubrin", presentacion: "Caja con 10", qty: 3, precio: 35, costo: 20, lote_id: 9 },
      { id: "cargo-5", esCargo: true, nombre: "Sutura simple", precio: 500, qty: 1 },
      { id: 77, producto_id: 77, nombre: "Paracetamol", qty: 2, precio: 3, esUnidad: true },
    ];
    const desglose = desglosarCarritoPromos(cart, promos);
    const { total, ahorro } = totalesConPromos(cart, desglose, importeLinea);
    const s = snapshotCarrito({ cart, desglose, importeLinea, total, ahorro, puntos: Math.floor(total / 10), cliente: { nombre: "María Guadalupe Pérez", puntos: 1240, telefono: "5512345678" } });

    assert.equal(s.tipo, "carrito");
    assert.equal(s.items.length, 3);
    assert.equal(s.items[0].importe, 90); // 55 + 35
    assert.equal(s.items[0].importeNormal, 105);
    assert.deepEqual(s.items[0].promo, { etiqueta: "2 por $55", ahorro: 15 });
    assert.equal(s.items[0].detalle, "Caja con 10");
    assert.equal(s.items[1].importe, 500);
    assert.equal(s.items[1].detalle, "Consultorio médico");
    assert.equal(s.items[2].detalle, "2 piezas");
    assert.equal(s.subtotal, 611);
    assert.equal(s.ahorro, 15);
    assert.equal(s.total, 596);
    assert.equal(s.puntos, 59);
    assert.deepEqual(s.cliente, { nombre: "María G.", puntos: 1240, registrado: true });

    const json = JSON.stringify(s);
    for (const prohibido of ["costo", "lote", "5512345678", "telefono"]) {
      assert.ok(!json.includes(prohibido), `no debe viajar "${prohibido}"`);
    }
  });

  it("carrito vacío da cero", () => {
    const s = snapshotCarrito({ cart: [], desglose: new Map(), importeLinea, total: 0, ahorro: 0, puntos: 0, cliente: null });
    assert.equal(s.items.length, 0);
    assert.equal(s.total, 0);
    assert.equal(s.cliente, null);
  });

  it("venta terminada: puntos solo con cliente registrado con teléfono", () => {
    const sin = snapshotVentaTerminada({ total: 120, recibido: 200, cambio: 80, ptsG: 12 });
    assert.equal(sin.cambio, 80);
    assert.equal(sin.puntos, 0);
    const con = snapshotVentaTerminada({ total: 120, ptsG: 12, cli: { nombre: "Juan Pérez", telefono: "55 1234 5678" } });
    assert.equal(con.puntos, 12);
    assert.equal(con.recibido, null);
    assert.deepEqual(con.cliente, { nombre: "Juan P.", registrado: true });
    assert.equal(JSON.stringify(con).includes("5678"), false);
    const sinTel = snapshotVentaTerminada({ total: 120, ptsG: 12, cli: { nombre: "Juan Pérez" } });
    assert.equal(sinTel.puntos, 0);
    assert.deepEqual(sinTel.cliente, { nombre: "Juan P.", registrado: false });
  });

  it("la promo que no se anuncia llega marcada", () => {
    const m = indexarPromosPos({ promos: [{ promo_id: 2, producto_id: 934, etiqueta: "2da al 50%", piezas: 2, precio_paquete: 27, precio_regular: 36, anunciar: false }] });
    assert.equal(m.get("934").anunciar, false);
    const franja = promosParaFranja(m, [{ id: 934, nombre: "Ketorolaco" }], [], new Map(), () => 9);
    const e = snapshotExtras({ promosFranja: franja });
    assert.equal(e.promos[0].anunciar, false);
  });

  it("extras: promos con stock y consulta", () => {
    const productos = [{ id: 131, nombre: "Gelubrin", presentacion: "Caja", imagen_url: "https://x/g.png", costo: 20 }];
    const franja = promosParaFranja(promos, productos, [], new Map(), () => 10);
    const e = snapshotExtras({ promosFranja: franja, precioConsulta: 80 });
    assert.equal(e.promos.length, 1);
    assert.equal(e.promos[0].precioPaquete, 55);
    assert.equal(e.promos[0].ahorro, 15);
    assert.ok(!JSON.stringify(e).includes("costo"));
    assert.deepEqual(e.consulta, { precio: 80, disponible: true });

    const agotada = promosParaFranja(promos, productos, [], new Map(), () => 0);
    assert.equal(snapshotExtras({ promosFranja: agotada, precioConsulta: 0 }).promos.length, 0);
    assert.equal(snapshotExtras({ promosFranja: agotada, precioConsulta: 0 }).consulta, null);
  });

  it("diapositivas: primero la zona pantalla, vigentes, en orden; si no hay, el carrusel de la tienda", () => {
    const banners = [
      { id: 1, slot: "hero", activo: true, imagen_url: "h.png", orden: 1 },
      { id: 2, slot: "pantalla", activo: true, video_url: "v.mp4", imagen_url: "p.png", orden: 2 },
      { id: 3, slot: "pantalla", activo: true, imagen_url: "a.png", orden: 1 },
      { id: 4, slot: "pantalla", activo: false, imagen_url: "off.png", orden: 0 },
      { id: 5, slot: "pantalla", activo: true, imagen_url: "vieja.png", vigente_hasta: "2026-12-01" },
    ];
    const extras = { promos: [{ productoId: "131", nombre: "Gelubrin" }], consulta: { precio: 80, disponible: true } };
    const d = armarDiapositivas({ banners, extras, hoyISO: "2026-12-13" });
    assert.deepEqual(d.map((x) => x.key), ["banner-3", "banner-2", "promo-131"]);
    assert.equal(d[1].tipo, "video");
    assert.equal(d[1].poster, "p.png");

    const soloHero = armarDiapositivas({ banners: [banners[0]], extras: null, hoyISO: "2026-12-13" });
    assert.deepEqual(soloHero.map((x) => x.key), ["banner-1"]);
  });

  it("pago: el cambio y lo que falta, en vivo mientras se teclea", () => {
    assert.deepEqual(resumenPago({ metodo: "efectivo", recibido: 600, aCobrar: 593 }, 593), { metodo: "efectivo", tipo: "efectivo", etiqueta: "Efectivo", aCobrar: 593, recibido: 600, cambio: 7, falta: null });
    assert.equal(resumenPago({ metodo: "efectivo", recibido: 500, aCobrar: 593 }, 593).falta, 93);
    assert.equal(resumenPago({ metodo: "efectivo", recibido: "", aCobrar: 593 }, 593).recibido, null);
    assert.equal(resumenPago({ metodo: "tarjeta", recibido: 600 }, 593).cambio, null);
    assert.equal(resumenPago({ metodo: "mixto", recibido: 200, parteEfectivo: 193, aCobrar: 593 }, 593).cambio, 7);
    assert.equal(resumenPago(null, 10), null);
    assert.equal(resumenPago({ metodo: "bbva_terminal" }, 100).tipo, "tarjeta");
    assert.equal(resumenPago({ metodo: "bbva_terminal" }, 100).etiqueta, "Tarjeta");
    assert.equal(resumenPago({ metodo: "spei" }, 100).tipo, "transferencia");
    const mx = resumenPago({ metodo: "mixto", parteEfectivo: 200, aCobrar: 593 }, 593);
    assert.equal(mx.parteEfectivo, 200);
    assert.equal(mx.parteTarjeta, 393);
    const s = snapshotCarrito({ cart: [], desglose: new Map(), importeLinea, total: 0, ahorro: 0, puntos: 0, cliente: null, pago: { metodo: "tarjeta" } });
    assert.equal(s.pago.etiqueta, "Tarjeta");
  });

  it("médico: disponible, atendiendo o fuera de horario", () => {
    const L = 1, S = 6, D = 0;
    assert.equal(estadoMedico({ dia: L, minuto: 16 * 60 }, false).estado, "disponible");
    assert.equal(estadoMedico({ dia: L, minuto: 16 * 60 }, true).estado, "en_consulta");
    assert.equal(estadoMedico({ dia: L, minuto: 10 * 60 }, false).detalle, "Llega hoy a las 3:00 pm.");
    assert.equal(estadoMedico({ dia: L, minuto: 22 * 60 + 30 }, false).detalle, "Regresa mañana a las 3:00 pm.");
    assert.equal(estadoMedico({ dia: S, minuto: 9 * 60 }, false).estado, "disponible");
    assert.equal(estadoMedico({ dia: S, minuto: 15 * 60 }, false).detalle, "Regresa el lunes a las 3:00 pm.");
    assert.equal(estadoMedico({ dia: D, minuto: 12 * 60 }, false).detalle, "Regresa mañana a las 3:00 pm.");
    const r = relojMexico(new Date("2026-12-14T22:00:00Z")); // lunes 16:00 CDMX
    assert.deepEqual(r, { dia: 1, minuto: 16 * 60 });
  });

  it("consulta en curso: iniciada hoy y sin terminar", () => {
    const hoy = "2026-12-14";
    assert.equal(hayConsultaEnCurso([{ fecha: hoy, estado: "confirmada", confirmada_inicio_at: "x" }], hoy), true);
    assert.equal(hayConsultaEnCurso([{ fecha: hoy, estado: "confirmada", confirmada_inicio_at: "x", consulta_fin_at: "y" }], hoy), false);
    assert.equal(hayConsultaEnCurso([{ fecha: hoy, estado: "completada", confirmada_inicio_at: "x" }], hoy), false);
    assert.equal(hayConsultaEnCurso([{ fecha: "2026-12-13", estado: "confirmada", confirmada_inicio_at: "x" }], hoy), false);
    assert.equal(hayConsultaEnCurso([], hoy), false);
  });

  it("extras lleva al médico sin datos de más", () => {
    const e = snapshotExtras({ promosFranja: [], precioConsulta: 80, medico: { nombre: "Andrik Rodrigo Pérez Chávez", especialidad: "Medicina general", cedula: "12902081", porcentaje: 0, modelo_pago: "salario" }, enConsulta: true });
    assert.deepEqual(e.medico, { nombre: "Andrik Rodrigo Pérez Chávez", especialidad: "Medicina general", cedula: "12902081" });
    assert.equal(e.enConsulta, true);
    assert.ok(!JSON.stringify(e).includes("salario"));
  });

  it("utilidades", () => {
    assert.equal(nombreCortoCliente("  Andrik  "), "Andrik");
    assert.equal(nombreCortoCliente(""), "");
    assert.equal(formatoPesos(1234.5), "$1,234.50");
    assert.equal(formatoPesos(-57.8), "−$57.80");
    assert.equal(firmaMensaje({ tipo: "x", ts: 1, a: 1 }), firmaMensaje({ tipo: "x", ts: 2, a: 1 }));
  });

  it("anuncia las promos del próximo día que tenga", () => {
    const productos = [{ id: 131, nombre: "Gelubrin", presentacion: "" }];
    const franja = promosParaFranja(promos, productos, [], new Map(), () => 10);
    const e = snapshotExtras({ promosFranja: [], precioConsulta: 80, proximas: { fecha: "2026-12-16", esHoy: false, franja } });
    assert.equal(e.promos.length, 0);
    assert.equal(e.proximas.fecha, "2026-12-16");
    assert.equal(e.proximas.promos[0].nombre, "Gelubrin");
    assert.equal(e.proximas.promos[0].etiqueta, "2 por $55");
    assert.equal(e.proximas.promos[0].ahorro, 15);
    assert.equal(snapshotExtras({ promosFranja: [], proximas: null }).proximas, null);
  });

  it("dice cuándo son las promos", () => {
    assert.equal(cuandoPromos("2026-12-16", "2026-12-14"), "Este miércoles 16 de diciembre");
    assert.equal(cuandoPromos("2026-12-16", "2026-12-16"), "Hoy");
    assert.equal(cuandoPromos("2026-12-16", "2026-12-15"), "Mañana");
    assert.equal(cuandoPromos("", "2026-12-15"), "");
  });

  it("muestra al médico con primer nombre y apellidos, sin cédula", () => {
    assert.equal(nombreMedicoPantalla("Andrik Rodrigo Pérez Chávez"), "Dr. Andrik Pérez Chávez");
    assert.equal(nombreMedicoPantalla("Juan Pérez"), "Dr. Juan Pérez");
    assert.equal(nombreMedicoPantalla(""), "");
  });

  it("en vertical el video no repite las promos", () => {
    const extras = { promos: [{ productoId: "131", nombre: "Gelubrin" }] };
    const banners = [{ id: 1, activo: true, slot: "pantalla", video_url: "https://x/v.mp4", orden: 1 }];
    assert.equal(armarDiapositivas({ banners, extras, hoyISO: "2026-12-16", conPromos: false }).length, 1);
    assert.equal(armarDiapositivas({ banners, extras, hoyISO: "2026-12-16" }).length, 2);
    const tienda = [{ id: 9, activo: true, slot: "hero", imagen_url: "https://x/h.jpg", orden: 1 }];
    assert.equal(armarDiapositivas({ banners: tienda, extras: {}, hoyISO: "2026-12-16", conPromos: false, soloPropios: true }).length, 0);
    assert.equal(armarDiapositivas({ banners: tienda, extras: {}, hoyISO: "2026-12-16" }).length, 1);
  });

  it("la pantalla solo manda la foto buena del producto", () => {
    const base = "https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos";
    assert.equal(fotoBuenaProducto({ imagen_url: `${base}/catalogo-web/131/abc.webp` }), `${base}/catalogo-web/131/abc.webp`);
    assert.equal(fotoBuenaProducto({ imagen_url: `${base}/productos/131/desktop.jpg` }), "");
    assert.equal(fotoBuenaProducto({ imagen_url: "https://www.fahorro.com/media/x.jpg" }), "");
    assert.equal(fotoBuenaProducto({ imagen_url: "", imagen_mobile_url: `${base}/rappi/1/1.webp` }), `${base}/rappi/1/1.webp`);
    assert.equal(fotoBuenaProducto({ esCargo: true, imagen_url: `${base}/x.webp` }), "");
    const snap = snapshotCarrito({ cart: [{ id: 1, nombre: "Gelubrin", qty: 1, precio: 35, imagen_url: `${base}/rappi/7503027446279/1.webp` }], importeLinea: (x) => x.precio * x.qty, total: 35 });
    assert.equal(snap.items[0].imagen, `${base}/rappi/7503027446279/1.webp`);
  });

  it("el gracias dice quién atendió, con nombre corto", () => {
    assert.equal(snapshotVentaTerminada({ total: 10 }, { atendio: "Raquel" }).atendio, "Raquel");
    assert.equal(snapshotVentaTerminada({ total: 10 }).atendio, "");
  });

  it("la temporada navideña va del 1 de diciembre al 6 de enero", () => {
    assert.equal(esTemporadaNavidad("2026-12-01"), true);
    assert.equal(esTemporadaNavidad("2026-12-31"), true);
    assert.equal(esTemporadaNavidad("2027-01-06"), true);
    assert.equal(esTemporadaNavidad("2027-01-07"), false);
    assert.equal(esTemporadaNavidad("2026-11-30"), false);
    assert.equal(esTemporadaNavidad("2026-07-15", "navidad"), true);
    assert.equal(esTemporadaNavidad("2026-12-15", "normal"), false);
  });

  it("consultorio en pantalla apagado: se reactiva con MOSTRAR_CONSULTORIO = true", () => {
    assert.equal(MOSTRAR_CONSULTORIO, false);
  });

  it("música de la pantalla apagada: ?musica=1 la enciende solo en esa ventana", () => {
    assert.equal(MUSICA_PANTALLA, false);
    assert.equal(musicaPantallaActiva(""), false);
    assert.equal(musicaPantallaActiva("?demo=1"), false);
    assert.equal(musicaPantallaActiva("?musica=0"), false);
    assert.equal(musicaPantallaActiva("?musica=1"), true);
    assert.equal(musicaPantallaActiva("demo=1&musica=1"), true);
  });

  it("la recarga de celular lleva el número para que el cliente lo confirme", () => {
    assert.equal(formatoTelefonoRecarga("55"), "55");
    assert.equal(formatoTelefonoRecarga("551234"), "55 1234");
    assert.equal(formatoTelefonoRecarga("55 1234 5678"), "55 1234 5678");
    assert.equal(formatoTelefonoRecarga("525512345678"), "55 1234 5678");
    const s = snapshotServicio({
      servicio: { id: "telcel", categoria: "recarga", proveedor: "Telcel" },
      referencia: "5512345678",
      monto: 100,
      comision: 0,
      total: 100,
      metodo: "efectivo",
    });
    assert.equal(s.tipo, "servicio");
    assert.equal(s.recargaCelular, true);
    assert.equal(s.referenciaFmt, "55 1234 5678");
    assert.equal(s.pregunta, "Revisa tu número");
    assert.equal(s.confirmado, false);
    assert.equal(telefonosRecargaCoinciden("55 1234 5678", "5512345678"), true);
    assert.equal(telefonosRecargaCoinciden("5512345678", "5512345670"), false);
    assert.equal(telefonosRecargaCoinciden("5512345678", "551234567"), false);
    const ok = snapshotServicio({
      servicio: { id: "telcel", categoria: "recarga", proveedor: "Telcel" },
      referencia: "5512345678",
      monto: 100,
      total: 100,
      confirmado: true,
    });
    assert.equal(ok.confirmado, true);
    assert.equal(ok.pregunta, "Número confirmado");
    assert.equal(s.titulo, "Tu recarga");
    assert.equal(s.total, 100);
    assert.equal(s.etiquetaPago, "Efectivo");
    const json = JSON.stringify(s);
    for (const prohibido of ["notas", "saldo", "utilidad", "compensacion"]) {
      assert.ok(!json.includes(prohibido), `no debe viajar "${prohibido}"`);
    }
  });

  it("un recibo pide revisar la referencia, no un teléfono de puntos", () => {
    const s = snapshotServicio({
      servicio: { id: "cfe", categoria: "luz", proveedor: "CFE" },
      referencia: "123456789012",
      monto: 350,
      comision: 8,
      total: 358,
      metodo: "tarjeta",
    });
    assert.equal(s.recargaCelular, false);
    assert.equal(s.pregunta, "Revisa tu referencia");
    assert.equal(s.titulo, "Tu pago");
    assert.equal(s.recargo, 8);
    assert.equal(s.referenciaFmt, "123456789012");
  });

  it("al terminar la recarga el número sigue visible", () => {
    const t = snapshotServicioTerminado({
      proveedor: "Telcel",
      categoria: "recarga",
      referencia: "5512345678",
      montoServicio: 50,
      comision: 0,
      total: 50,
      metodoPago: "tarjeta",
      folio: "SRV-1",
    }, { atendio: "Raquel" });
    assert.equal(t.tipo, "servicio_terminado");
    assert.equal(t.referenciaFmt, "55 1234 5678");
    assert.equal(t.atendio, "Raquel");
    assert.equal(t.folio, "SRV-1");
  });
});
