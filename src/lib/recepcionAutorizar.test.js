import * as m from "./recepcionAutorizar";

const expect_eq = (a, b) => expect(a).toBe(b);
const expect_deep = (a, b) => expect(a).toEqual(b);
const expect_ok = (a) => expect(a).toBeTruthy();

describe("recepcionAutorizar", () => {
  const HOY = "2026-12-10";

  const tarmin = {
    id: 1, producto_id: 485, cantidad: 10, fecha_caducidad: "2027-11-01", costo: 8.6,
    en_inventario: false, revision_estado: "pendiente", costo_compra_anterior: 6.22, cantidad_usual: 10,
    producto: { id: 485, nombre: "Tarmin 2 mg/12", tipo: "generico", precio: 16, costo: 6.22, categoria: "Medicamentos" },
  };

  test("caducidad: formatos de captura", () => {
    expect_eq(m.caducidadAIso("11/2027"), "2027-11-01");
    expect_eq(m.caducidadAIso("1127"), "2027-11-01");
    expect_eq(m.caducidadAIso("11/27"), "2027-11-01");
    expect_eq(m.caducidadAIso("2027-11"), "2027-11-01");
    expect_eq(m.caducidadAIso("13/2027"), null);
    expect_eq(m.isoACaducidad("2027-11-01"), "11/2027");
  });

  test("margen antes (precio actual vs costo anterior) y nuevo (precio final vs costo nuevo)", () => {
    const e = { ...m.edicionInicial(tarmin) };
    const g = m.margenesRenglon(tarmin, e);
    expect_eq(g.antes, 61.1); // (16 - 6.22) / 16
    expect_eq(g.nuevo, 46.3); // (16 - 8.60) / 16
    const g2 = m.margenesRenglon(tarmin, { ...e, precio: "19" });
    expect_eq(g2.nuevo, 54.7); // (19 - 8.60) / 19
  });

  test("alertas: costo +38%; sin alertas si el costo no cambió", () => {
    const a = m.alertasRenglon(tarmin, m.edicionInicial(tarmin), HOY);
    expect_deep(a.map((x) => x.texto), ["Costo +38%"]);
    const igual = { ...tarmin, costo: 6.22 };
    expect_deep(m.alertasRenglon(igual, m.edicionInicial(igual), HOY), []);
  });

  test("alertas: caducidad corta, vencida y lejana", () => {
    const base = { ...tarmin, costo: 6.22 };
    expect_eq(m.alertasRenglon(base, { ...m.edicionInicial(base), caducidad: "04/2027" }, HOY)[0].texto, "Caduca en 4 meses");
    expect_eq(m.alertasRenglon(base, { ...m.edicionInicial(base), caducidad: "10/2026" }, HOY)[0].texto, "Ya caducó");
    expect_eq(m.alertasRenglon(base, { ...m.edicionInicial(base), caducidad: "01/2033" }, HOY)[0].texto, "Caducidad muy lejana");
  });

  test("alertas: cantidad fuera de lo usual y precio bajo costo", () => {
    const base = { ...tarmin, costo: 6.22 };
    expect_eq(m.alertasRenglon(base, { ...m.edicionInicial(base), cantidad: "120" }, HOY)[0].texto, "Cantidad 120 (usual 10)");
    const bajo = m.alertasRenglon(base, { ...m.edicionInicial(base), precio: "5" }, HOY).map((x) => x.texto);
    expect_ok(bajo.includes("Precio debajo del costo"));
  });

  test("producto no registrado bloquea", () => {
    const a = m.alertasRenglon({ ...tarmin, producto_id: null, pendiente_alta: true }, {}, HOY);
    expect_eq(a[0].tipo, "alta");
  });

  test("solo manda lo que cambió", () => {
    const e = m.edicionInicial(tarmin);
    expect_deep(m.cambiosParaAutorizar(tarmin, e), {});
    expect_deep(
      m.cambiosParaAutorizar(tarmin, { ...e, cantidad: "9", caducidad: "12/2027", costo: "8.5", precio: "19" }),
      { cantidad: 9, fecha_caducidad: "2027-12-01", costo: 8.5, precio: 19 },
    );
  });

  test("validación de captura", () => {
    const e = m.edicionInicial(tarmin);
    expect_eq(m.validarEdicion(e), null);
    expect_eq(m.validarEdicion({ ...e, cantidad: "0" }), "Cantidad inválida");
    expect_eq(m.validarEdicion({ ...e, caducidad: "99/99" }), "Caducidad inválida (MM/AAAA)");
    expect_eq(m.validarEdicion({ ...e, precio: "" }), "Precio inválido");
  });

  test("costo anterior: solo la compra anterior, nunca el costo de la ficha", () => {
    expect_eq(m.costoAnterior({ ...tarmin, costo_compra_anterior: null, en_inventario: true, producto: { costo: 8.6 } }), null);
    expect_eq(m.costoAnterior({ ...tarmin, costo_compra_anterior: null }), null);
    expect_eq(m.costoAnterior(tarmin), 6.22);
  });

  test("cuadre del ticket sin rechazados", () => {
    const t = { total_ticket: 100, items: [
      { cantidad: 2, costo: 30, revision_estado: "pendiente" },
      { cantidad: 1, costo: 39, revision_estado: "autorizado" },
      { cantidad: 5, costo: 10, revision_estado: "rechazado" },
    ] };
    expect_deep(m.cuadreTicket(t), { suma: 99, total: 100, diferencia: -1, descuadre: false });
  });

  test("autorizar los que no tienen alertas", () => {
    const ok = { ...tarmin, id: 2, costo: 6.22 };
    const t = { items: [tarmin, ok, { ...ok, id: 3, revision_estado: "autorizado" }] };
    expect_deep(m.pendientesSinAlertas(t, {}, HOY).map((i) => i.id), [2]);
  });
});
