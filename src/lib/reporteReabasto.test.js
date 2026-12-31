import {
  agruparFilasPorSurtidor,
  buildReporteReabastoSheets,
  calcMejorTiendaPedido,
  cantidadSugerida,
  clasificarAlertas,
  coberturaAgotado,
  estadoAgotado,
  filasReporte,
  idFuenteSurtidor,
  indiceSustanciaConStock,
  itemsParaPedir,
  filasAlertaStockAnaquel,
  nivelStockUrgencia,
  opcionesPedidoProducto,
  stockVisiblePorIdentidad,
} from "./reporteReabasto";
import { claveSustancia } from "../utils/equivalentesPos";

const prod = (over = {}) => ({
  id: 1,
  nombre: "Tegaderm",
  sku: "FC-1",
  stock: 0,
  stock_minimo: 4,
  costo: 40,
  ...over,
});

describe("urgencia de stock", () => {
  test("0 es agotado, ≤50% crítico, ≤mínimo bajo", () => {
    expect(nivelStockUrgencia(prod({ stock: 0, stock_minimo: 10 }))).toBe("AGOTADO");
    expect(nivelStockUrgencia(prod({ stock: 3, stock_minimo: 10 }))).toBe("CRÍTICO");
    expect(nivelStockUrgencia(prod({ stock: 8, stock_minimo: 10 }))).toBe("BAJO");
    expect(nivelStockUrgencia(prod({ stock: 12, stock_minimo: 10 }))).toBe("PRONTO");
    expect(nivelStockUrgencia(prod({ stock: 40, stock_minimo: 10 }))).toBe(null);
    // Bajo pedido: vitrina, no hueco de anaquel.
    expect(nivelStockUrgencia(prod({ stock: 0, stock_minimo: 10, bajo_pedido: true }))).toBe(null);
    expect(clasificarAlertas([prod({ bajo_pedido: true }), prod({ id: 2 })]).agotados.map((p) => p.id)).toEqual([2]);
    expect(filasReporte([prod({ bajo_pedido: true })])).toEqual([]);
    expect(filasAlertaStockAnaquel([
      prod({ id: 1, bajo_pedido: true }),
      prod({ id: 2 }),
    ]).map((p) => p.id)).toEqual([2]);
  });

  test("un servicio con stock 0 no es agotado ni se pide", () => {
    const presion = prod({ id: 7, nombre: "Toma de presión arterial", tipo: "servicio", stock: 0, stock_minimo: 0 });
    expect(nivelStockUrgencia(presion)).toBe(null);
    expect(clasificarAlertas([presion, prod({ id: 2, stock: 0 })]).agotados.map((p) => p.id)).toEqual([2]);
    expect(filasAlertaStockAnaquel([presion, prod({ id: 2 })]).map((p) => p.id)).toEqual([2]);
  });

  test("caja abierta con piezas sí entra a surtido: no quedan cajas cerradas", () => {
    expect(nivelStockUrgencia(prod({ stock: 0, stock_unidades: 40, stock_minimo: 5 }))).toBe("AGOTADO");
    expect(nivelStockUrgencia(prod({ stock: 0, stock_blisters: 2, stock_minimo: 5 }))).toBe("AGOTADO");
    expect(
      clasificarAlertas([prod({ id: 9, stock: 0, stock_unidades: 12 })]).agotados.map((p) => p.id),
    ).toEqual([9]);
  });

  test("otra presentación con el mismo nombre sigue en agotados", () => {
    const tabs = prod({
      id: 1,
      nombre: "Clamoxin (Amoxicilina/Clavulánico 500/125 mg)",
      sku: "FC-5F30F9D4",
      presentacion: "10 tabletas",
      concentracion: "500/125 mg",
      forma_farmaceutica: "Tabletas",
      stock: 4,
      stock_minimo: 5,
      precio: 78,
    });
    const susp = prod({
      id: 2,
      nombre: "Clamoxin (Amoxicilina/Clavulánico 500/125 mg)",
      sku: "FC-6519183A",
      presentacion: "60 ml",
      concentracion: "125/31.25 mg/5 ml",
      forma_farmaceutica: "Suspensión",
      stock: 0,
      stock_minimo: 5,
      precio: 55,
    });
    const { agotados, bajo, paraPedir } = clasificarAlertas([tabs, susp]);
    expect(agotados.map((p) => p.id)).toEqual([2]);
    expect(bajo.map((p) => p.id)).toEqual([1]);
    expect(paraPedir.map((p) => p.id).sort()).toEqual([1, 2]);
  });

  test("el código repetido de la misma presentación no se pide dos veces", () => {
    const base = {
      nombre: "Amlodipino",
      presentacion: "100 tabletas",
      concentracion: "5 mg",
      forma_farmaceutica: "Tabletas",
      stock_minimo: 5,
    };
    const conStock = prod({ ...base, id: 1, sku: "FC-4A0245DA", stock: 4 });
    const vacio = prod({ ...base, id: 2, sku: "FC-97BEFA1A", stock: 0 });
    const { agotados, bajo, paraPedir } = clasificarAlertas([conStock, vacio]);
    expect(agotados).toHaveLength(0);
    expect(bajo.map((p) => p.id)).toEqual([1]);
    expect(paraPedir.map((p) => p.id)).toEqual([1]);
    expect(itemsParaPedir([conStock, vacio]).map((x) => x.producto.id)).toEqual([1]);
  });

  test("dos códigos iguales suman stock y se pide una sola vez", () => {
    const base = {
      nombre: "Amlodipino",
      presentacion: "100 tabletas",
      concentracion: "5 mg",
      forma_farmaceutica: "Tabletas",
      stock_minimo: 5,
    };
    const a = prod({ ...base, id: 1, stock: 1 });
    const b = prod({ ...base, id: 2, stock: 1 });
    const { criticos, paraPedir } = clasificarAlertas([a, b]);
    expect(criticos.map((p) => p.id)).toEqual([1]);
    expect(paraPedir).toHaveLength(1);
    expect(itemsParaPedir([a, b])[0].cantidad).toBe(13);
  });

  test("otra dosis con el mismo nombre se pide aunque la otra tenga stock", () => {
    const baja = prod({
      id: 1,
      nombre: "Irbesartan",
      presentacion: "14 tabletas",
      concentracion: "150 mg",
      forma_farmaceutica: "Tabletas",
      stock: 0,
      stock_minimo: 5,
    });
    const alta = prod({
      id: 2,
      nombre: "Irbesartan",
      presentacion: "14 tabletas",
      concentracion: "300 mg",
      forma_farmaceutica: "Tabletas",
      stock: 4,
      stock_minimo: 5,
    });
    const { agotados, bajo } = clasificarAlertas([baja, alta]);
    expect(agotados.map((p) => p.id)).toEqual([1]);
    expect(bajo.map((p) => p.id)).toEqual([2]);
  });

  test("si la misma presentación está en 0 en todos los códigos, se pide una vez", () => {
    const a = prod({ id: 1, nombre: "Clamoxin", presentacion: "10 tabletas", concentracion: "500/125 mg", stock: 0 });
    const b = prod({ id: 2, nombre: "Clamoxin", presentacion: "10 tabletas", concentracion: "500/125 mg", stock: 0 });
    const { agotados, paraPedir } = clasificarAlertas([a, b]);
    expect(agotados.map((p) => p.id)).toEqual([1]);
    expect(paraPedir).toHaveLength(1);
  });

  test("sin mínimo usa 5", () => {
    expect(nivelStockUrgencia(prod({ stock: 0, stock_minimo: 0 }))).toBe("AGOTADO");
    expect(nivelStockUrgencia(prod({ stock: 2, stock_minimo: 0 }))).toBe("CRÍTICO");
    expect(cantidadSugerida(prod({ stock: 0, stock_minimo: 4 }))).toBe(12);
  });
});

describe("mejor surtidor", () => {
  test("El Surtidor gana si el ticket es más barato que Levic", () => {
    const refs = { levic: { fuente: "levic", precio: 55 } };
    const best = calcMejorTiendaPedido(refs, { proveedor: "El surtidor de su farmacia", precio: 42 });
    expect(best.fuente).toBe("surtidor:el_surtidor");
    expect(best.label).toBe("El Surtidor");
    expect(best.precio).toBe(42);
    expect(best.opciones.map((o) => o.fuente)).toEqual(["surtidor:el_surtidor", "levic"]);
  });

  test("última compra Levic se fusiona con la lista y se queda el más barato", () => {
    const refs = { levic: { fuente: "levic", precio: 55 } };
    const ops = opcionesPedidoProducto(refs, { proveedor: "Levic", precio: 49 });
    expect(ops).toHaveLength(1);
    expect(ops[0].fuente).toBe("levic");
    expect(ops[0].precio).toBe(49);
  });

  test("lista Farma City y ticket Cityfarma son la misma tienda", () => {
    const refs = { farmacity: { fuente: "farmacity", precio: 28 } };
    const ops = opcionesPedidoProducto(refs, { proveedor: "Cityfarma Iztapalapa", precio: 22 });
    expect(ops).toHaveLength(1);
    expect(ops[0].fuente).toBe("farmacity");
    expect(ops[0].label).toBe("Farma City");
    expect(ops[0].precio).toBe(22);
  });

  test("id de surtidor conocido", () => {
    expect(idFuenteSurtidor("El Surtidor de su Farmacia")).toBe("surtidor:el_surtidor");
    expect(idFuenteSurtidor("Cityfarma Iztapalapa")).toBe("farmacity");
    expect(idFuenteSurtidor("Farmalive Club")).toBe("farmalive");
    expect(idFuenteSurtidor("FARMA MAYOREO")).toBe("surtidor:farma_mayoreo");
  });
});

describe("reporte", () => {
  test("separa agotados, bajo y agrupa por surtidor", () => {
    const productos = [
      {
        ...prod({ id: 1, nombre: "Agua", stock: 0 }),
        mejorTienda: { fuente: "exprezo", label: "Exprezo", precio: 8, opciones: [] },
      },
      {
        ...prod({ id: 2, nombre: "Amox", stock: 2, stock_minimo: 6 }),
        mejorTienda: {
          fuente: "surtidor:el_surtidor",
          label: "El Surtidor",
          precio: 42,
          opciones: [{ label: "Levic", precio: 55 }],
        },
      },
      {
        ...prod({ id: 3, nombre: "Jabón", stock: 80, stock_minimo: 5 }),
        mejorTienda: { fuente: "exprezo", label: "Exprezo", precio: 12, opciones: [] },
      },
    ];
    const { agotados, paraPedir } = clasificarAlertas(productos);
    expect(agotados).toHaveLength(1);
    expect(paraPedir.map((p) => p.nombre)).toEqual(["Agua", "Amox"]);

    const filas = filasReporte(productos);
    expect(filas.map((f) => f.urgencia)).toEqual(["AGOTADO", "CRÍTICO"]);
    const grupos = agruparFilasPorSurtidor(filas);
    expect(grupos.map((g) => g.label)).toEqual(["Exprezo", "El Surtidor"]);

    const sheets = buildReporteReabastoSheets(filas);
    expect(sheets.Agotados[1][1]).toBe("Agua");
    expect(sheets["Stock bajo"][1][1]).toBe("Amox");
    expect(sheets["Por surtidor"].length).toBe(3);
    expect(sheets["Cubiertos por equivalente"][0][3]).toBe("Equivalente con piezas");
    expect(itemsParaPedir(productos)).toHaveLength(2);
  });
});

describe("estadoAgotado / cobertura por sustancia", () => {
  test("Vivradoxil cubierto por Doxiciclina alpharma solo si no se vendió; con venta o siempre_tener → comprar", () => {
    const vivra = prod({
      id: 10,
      nombre: "Vivradoxil doxiciclina 100 mg",
      principio_activo: "Doxiciclina",
      concentracion: "100 mg",
      forma_farmaceutica: "Tableta",
      presentacion: "10 tabletas",
      stock: 0,
    });
    const alpha = prod({
      id: 11,
      nombre: "Doxiciclina 100 mg alpharma",
      principio_activo: "Doxiciclina",
      concentracion: "100 mg",
      forma_farmaceutica: "Tableta",
      presentacion: "10 tabletas",
      stock: 8,
    });
    const stockPorIdentidad = stockVisiblePorIdentidad([vivra, alpha]);
    const indice = indiceSustanciaConStock([vivra, alpha], stockPorIdentidad);
    expect(coberturaAgotado(vivra, indice).nivel).toBe("cubierto");
    expect(estadoAgotado(vivra, { stockPorIdentidad, indice, senal: [true, 0, "2026-08-01"] })).toBe("cubierto");
    expect(estadoAgotado(vivra, { stockPorIdentidad, indice, senal: [true, 2, "2026-11-01"] })).toBe("comprar");
    expect(estadoAgotado(
      { ...vivra, siempre_tener: true },
      { stockPorIdentidad, indice, senal: [true, 0, "2026-08-01"] },
    )).toBe("comprar");
    const senalesSinVenta = { 10: [true, 0, "2026-08-01"], 11: [true, 1, "2026-11-01"] };
    expect(clasificarAlertas([vivra, alpha], senalesSinVenta).agotados.map((p) => p.id)).toEqual([]);
    expect(clasificarAlertas([vivra, alpha], { 10: [true, 2, "2026-11-01"] }).agotados.map((p) => p.id)).toEqual([10]);
    expect(clasificarAlertas([{ ...vivra, siempre_tener: true }, alpha], senalesSinVenta).agotados.map((p) => p.id)).toEqual([10]);
  });

  test("Ardosons en 0 con venta sigue en agotados aunque Veratrin tenga piezas", () => {
    const ardosons = prod({
      id: 1007,
      nombre: "Ardosons 215/25/0.75 mg cápsulas C/20",
      principio_activo: "Indometacina / Betametasona / Metocarbamol",
      concentracion: "215/25/0.75 mg",
      forma_farmaceutica: "Cápsulas",
      presentacion: "Caja con 20 cápsulas",
      stock: 0,
      stock_minimo: 1,
    });
    const veratrin = prod({
      id: 975,
      nombre: "Veratrin",
      principio_activo: "Betametasona / Indometacina / Metocarbamol",
      concentracion: "215/25/0.75 mg",
      forma_farmaceutica: "Cápsula",
      presentacion: "C/20",
      stock: 1,
      stock_minimo: 1,
    });
    const stockPorIdentidad = stockVisiblePorIdentidad([ardosons, veratrin]);
    const indice = indiceSustanciaConStock([ardosons, veratrin], stockPorIdentidad);
    expect(coberturaAgotado(ardosons, indice).nivel).toBe("cubierto");
    expect(estadoAgotado(ardosons, { stockPorIdentidad, indice, senal: [true, 2, "2026-12-19"] })).toBe("comprar");
    expect(clasificarAlertas([ardosons, veratrin], { 1007: [true, 2, "2026-12-19"] }).agotados.map((p) => p.id)).toEqual([1007]);
  });

  test("otra caja de la misma sustancia no cubre el agotado", () => {
    const c30 = prod({
      id: 50,
      nombre: "Omeprazol 20 mg cápsulas C/30",
      principio_activo: "Omeprazol",
      concentracion: "20 mg",
      forma_farmaceutica: "Cápsula",
      presentacion: "Caja con 30 cápsulas",
      stock: 0,
    });
    const c14 = prod({
      id: 51,
      nombre: "Sarox 20 mg cápsulas C/14",
      principio_activo: "Omeprazol",
      concentracion: "20 mg",
      forma_farmaceutica: "Cápsula",
      presentacion: "Caja con 14 cápsulas",
      stock: 8,
    });
    const stockPorIdentidad = stockVisiblePorIdentidad([c30, c14]);
    const indice = indiceSustanciaConStock([c30, c14], stockPorIdentidad);
    expect(coberturaAgotado(c30, indice).nivel).toBe("otra_dosis");
    expect(estadoAgotado(c30, { stockPorIdentidad, indice, senal: [true, 0, null] })).toBe("comprar");
  });

  test("Advil 200 mg cápsula agotado + Adopren 600 mg tableta → comprar (otra dosis no cubre)", () => {
    const advil = prod({
      id: 20,
      nombre: "Advil 200 mg",
      principio_activo: "Ibuprofeno",
      concentracion: "200 mg",
      forma_farmaceutica: "Cápsula",
      presentacion: "20 cápsulas",
      stock: 0,
    });
    const adopren = prod({
      id: 21,
      nombre: "Adopren 600 mg",
      principio_activo: "Ibuprofeno",
      concentracion: "600 mg",
      forma_farmaceutica: "Tableta",
      presentacion: "10 tabletas",
      stock: 4,
    });
    const stockPorIdentidad = stockVisiblePorIdentidad([advil, adopren]);
    const indice = indiceSustanciaConStock([advil, adopren], stockPorIdentidad);
    expect(coberturaAgotado(advil, indice).nivel).toBe("otra_dosis");
    expect(estadoAgotado(advil, { stockPorIdentidad, indice, senal: [true, 5, "2026-12-01"] })).toBe("comprar");
  });

  test("Rexona (PA antitranspirante) + Axe → comprar (claveSustancia vacía)", () => {
    const rexona = prod({
      id: 30,
      nombre: "Rexona Clinical",
      principio_activo: "antitranspirante",
      stock: 0,
    });
    const axe = prod({
      id: 31,
      nombre: "Axe Dark Temptation",
      principio_activo: "antitranspirante",
      stock: 4,
    });
    expect(claveSustancia(rexona)).toBe("");
    const stockPorIdentidad = stockVisiblePorIdentidad([rexona, axe]);
    const indice = indiceSustanciaConStock([rexona, axe], stockPorIdentidad);
    expect(estadoAgotado(rexona, { stockPorIdentidad, indice, senal: [true, 1, "2026-10-01"] })).toBe("comprar");
  });

  test("señal nunca surtido y no_resurtir", () => {
    const p = prod({ id: 40, nombre: "Algo", stock: 0, principio_activo: "Paracetamol", concentracion: "500 mg", forma_farmaceutica: "Tableta" });
    const stockPorIdentidad = stockVisiblePorIdentidad([p]);
    const indice = indiceSustanciaConStock([p], stockPorIdentidad);
    expect(estadoAgotado(p, { stockPorIdentidad, indice, senal: [false, 0] })).toBe("nunca_surtido");
    expect(estadoAgotado(
      { ...p, no_resurtir: true },
      { stockPorIdentidad, indice, senal: [true, 9, "2026-12-01"] },
    )).toBe("no_resurtir");
    expect(nivelStockUrgencia({ ...p, no_resurtir: true }, stockPorIdentidad)).toBe(null);
    expect(nivelStockUrgencia(prod({ id: 41, stock: 2, stock_minimo: 10, no_resurtir: true }), stockPorIdentidad)).toBe(null);
  });

  test("amoxicilina/ac. clavulanico vs amoxicilina / ácido clavulánico → misma clave", () => {
    expect(claveSustancia({ principio_activo: "amoxicilina/ac. clavulanico" }))
      .toBe(claveSustancia({ principio_activo: "amoxicilina / ácido clavulánico" }));
  });

  test("telmisartán/HCTZ: 80 mg / 12.5 mg agotado queda cubierto por 80/12.5 mg", () => {
    const base = { principio_activo: "Telmisartán / Hidroclorotiazida", presentacion: "Caja con 14 tabletas", forma_farmaceutica: "Tableta" };
    const ultra = prod({ ...base, id: 50, nombre: "Telmisartán/HCTZ Ultra", stock: 0, concentracion: "80 mg / 12.5 mg" });
    const amsa = prod({ ...base, id: 51, nombre: "Telmisartán/HCTZ AMSA", stock: 13, concentracion: "80/12.5 mg" });
    const stockPorIdentidad = stockVisiblePorIdentidad([ultra, amsa]);
    const indice = indiceSustanciaConStock([ultra, amsa], stockPorIdentidad);
    expect(estadoAgotado(ultra, { stockPorIdentidad, indice, senal: [true, 1, "2026-11-06"] })).toBe("cubierto");
  });
});
