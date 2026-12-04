import {
  cantidadASurtir,
  contenidoNumerico,
  duracionEnDias,
  fraseIndicacion,
  piezasPorToma,
  tomasPorDia,
  viaCategoria,
} from "./recetaPosologia";

describe("recetaPosologia", () => {
  test("verbo según vía", () => {
    expect(fraseIndicacion({ dosis: "1 tableta", frecuencia: "c/8 h", duracion: "7 días", indicaciones: "con alimentos" })).toBe(
      "Tomar 1 tableta cada 8 horas durante 7 días, con alimentos."
    );
    expect(fraseIndicacion({ forma_farmaceutica: "Crema", frecuencia: "c/12 h", duracion: "5 días" })).toBe(
      "Aplicar una capa delgada en la zona afectada cada 12 horas durante 5 días."
    );
    expect(fraseIndicacion({ forma_farmaceutica: "Solución oftálmica", dosis: "2", frecuencia: "c/6 h", duracion: "7 días" })).toBe(
      "Aplicar 2 gotas en cada ojo cada 6 horas durante 7 días."
    );
    expect(fraseIndicacion({ forma_farmaceutica: "Solución inyectable", dosis: "1 ampolleta", frecuencia: "dosis única" })).toBe(
      "Aplicar 1 ampolleta vía intramuscular en dosis única."
    );
    expect(fraseIndicacion({ via: "inhalada", dosis: "2 disparos", frecuencia: "c/12 h" })).toBe("Inhalar 2 disparos cada 12 horas.");
  });

  test("sin datos no inventa frase", () => {
    expect(fraseIndicacion({})).toBe("");
  });

  test("categoría de vía", () => {
    expect(viaCategoria({ forma_farmaceutica: "Tabletas" })).toBe("oral");
    expect(viaCategoria({ via: "ótica" })).toBe("otica");
  });

  test("duración, tomas y piezas", () => {
    expect(duracionEnDias("7 días")).toBe(7);
    expect(duracionEnDias("2 semanas")).toBe(14);
    expect(duracionEnDias("tratamiento continuo")).toBeNull();
    expect(tomasPorDia("c/8 h")).toBe(3);
    expect(tomasPorDia("c/24 h")).toBe(1);
    expect(tomasPorDia("3 veces al día")).toBe(3);
    expect(piezasPorToma("1 tableta")).toBe(1);
    expect(piezasPorToma("1/2 tableta")).toBe(0.5);
    expect(piezasPorToma("2 cápsulas")).toBe(2);
  });

  test("contenido numérico", () => {
    expect(contenidoNumerico("Caja con 8 tabletas")).toEqual({ n: 8, unidad: "piezas" });
    expect(contenidoNumerico("Frasco 120 ml")).toEqual({ n: 120, unidad: "ml" });
    expect(contenidoNumerico("Contenido sin capturar")).toBeNull();
  });

  test("cantidad a surtir = ceil(tomas totales / piezas por caja)", () => {
    // 3 tomas × 7 días × 1 tableta = 21 → 3 cajas de 8
    expect(cantidadASurtir({ contenido: "Caja con 8 tabletas", dosis: "1 tableta", frecuencia: "c/8 h", duracion: "7 días" })).toBe(3);
    // 2 × 7 × 1 = 14 → 1 caja de 14
    expect(cantidadASurtir({ contenido: "Caja con 14 tabletas", dosis: "1 tableta", frecuencia: "c/12 h", duracion: "7 días" })).toBe(1);
    // jarabe: 5 ml × 3 × 5 días = 75 ml → 1 frasco de 120 ml
    expect(cantidadASurtir({ contenido: "Frasco 120 ml", dosis: "5 ml", frecuencia: "c/8 h", duracion: "5 días" })).toBe(1);
    expect(cantidadASurtir({ contenido: "Frasco 120 ml", dosis: "10 ml", frecuencia: "c/6 h", duracion: "10 días" })).toBe(4);
  });

  test("sin contenido numérico o sin duración → null (la receta usa 1)", () => {
    expect(cantidadASurtir({ contenido: "Contenido sin capturar", dosis: "1", frecuencia: "c/8 h", duracion: "7 días" })).toBeNull();
    expect(cantidadASurtir({ contenido: "Caja con 8 tabletas", dosis: "1", frecuencia: "c/8 h", duracion: "tratamiento continuo" })).toBeNull();
  });
});
