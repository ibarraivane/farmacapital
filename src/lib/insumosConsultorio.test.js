import {
  cantidadSugerida,
  semaforoInsumo,
  usoDeConteo,
  marcarRevisar,
  botiquinIncompleto,
  caducaDentroDe,
  filasPlantilla,
  agruparPorCategoria,
} from "./insumosConsultorio";

test("sugerido: máximo − existencia, o 2 × mínimo, y el botiquín solo repone", () => {
  expect(cantidadSugerida({ existencia: 1, minimo: 10, maximo: 8 })).toBe(7);
  expect(cantidadSugerida({ existencia: 0, minimo: 10, maximo: null })).toBe(20);
  expect(cantidadSugerida({ existencia: 1, minimo: 3, existenciaFija: true })).toBe(2);
  expect(cantidadSugerida({ existencia: 5, minimo: 1, maximo: 4 })).toBe(0);
});

test("semáforo: cero rojo, en el mínimo amarillo, arriba verde", () => {
  expect(semaforoInsumo(0, 10)).toBe("rojo");
  expect(semaforoInsumo(10, 10)).toBe("amarillo");
  expect(semaforoInsumo(11, 10)).toBe("verde");
});

test("conteo: esperado 2 y contado ½ es uso 1.5", () => {
  expect(usoDeConteo(2, 0.5)).toBe(1.5);
  expect(usoDeConteo(1, 1)).toBe(0);
});

test("revisar solo si está en una plantilla y el uso no se explica", () => {
  expect(marcarRevisar({ enPlantilla: false, uso: 5, usoProcedimientos: 0, promedio: 0 })).toBe(false);
  expect(marcarRevisar({ enPlantilla: true, uso: 2, usoProcedimientos: 1, promedio: 0.5 })).toBe(true);
  expect(marcarRevisar({ enPlantilla: true, uso: 1, usoProcedimientos: 1, promedio: 0.5 })).toBe(false);
});

test("botiquín incompleto y caducidad a 45 días dentro del aviso de 60", () => {
  expect(botiquinIncompleto({ existencia_fija: true, existencia: 0, minimo: 3 })).toBe(true);
  expect(botiquinIncompleto({ existencia_fija: true, existencia: 3, minimo: 3 })).toBe(false);
  expect(botiquinIncompleto({ existencia_fija: false, existencia: 0, minimo: 1 })).toBe(false);
  const hoy = new Date("2026-12-14T12:00:00");
  expect(caducaDentroDe({ caducidad_proxima: "2027-01-28" }, 60, hoy)).toBe(true);
  expect(caducaDentroDe({ caducidad_proxima: "2027-04-01" }, 60, hoy)).toBe(false);
});

test("la plantilla conserva el insumo del consultorio y el producto", () => {
  expect(filasPlantilla([
    { producto_id: 1136, cantidad: 2 },
    { insumo_id: 9, cantidad: "1" },
  ])).toEqual([
    { producto_id: 1136, cantidad: 2 },
    { insumo_id: 9, cantidad: 1 },
  ]);
  expect(agruparPorCategoria([
    { categoria: "botiquin", nombre: "Adrenalina" },
    { categoria: "proteccion", nombre: "Guantes" },
  ]).map((g) => g.id)).toEqual(["proteccion", "botiquin"]);
});
