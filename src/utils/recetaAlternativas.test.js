import {
  NOTA_MISMA_CLASE,
  etiquetaGrupo,
  etiquetaPrincipio,
  hayAlternativaConExistencia,
  quitarDosis,
  seccionesAlternativas,
} from "./recetaBuscador";

describe("quitarDosis", () => {
  test("quita la dosis del principio activo", () => {
    expect(quitarDosis("Albendazol 200 mg")).toBe("Albendazol");
    expect(quitarDosis("CEFACLOR 250 mg/ 5 mL")).toBe("CEFACLOR");
    expect(quitarDosis("Irbesartán / Hidroclorotiazida 150 mg/12.5 mg")).toBe("Irbesartán / Hidroclorotiazida");
    expect(quitarDosis("Ibuprofeno/Cafeína. 400mg/100mg")).toBe("Ibuprofeno/Cafeína");
    expect(quitarDosis("Clotrimazol, 200 mg, 1%")).toBe("Clotrimazol");
    expect(quitarDosis("Vitamina C 2g")).toBe("Vitamina C");
  });

  test("no toca lo que no es dosis", () => {
    expect(quitarDosis("Vitamina B12")).toBe("Vitamina B12");
    expect(quitarDosis("Quinfamida / Albendazol")).toBe("Quinfamida / Albendazol");
    expect(quitarDosis("")).toBe("");
  });

  test("el título del grupo ya no lleva la dosis", () => {
    expect(etiquetaGrupo([{ principio_activo: "Albendazol 200 mg" }])).toBe("Albendazol");
    expect(etiquetaPrincipio({ principio_activo: "ALBENDAZOL/QUINFAMIDA" })).toBe("Albendazol/quinfamida");
  });
});

describe("seccionesAlternativas", () => {
  const data = {
    grupo: "albendazol",
    clase: { atc: "P02CA", nombre: "Antiparasitarios derivados del bencimidazol" },
    combinados: [
      { id: 1024, nombre: "Lo Bruquin", principio_activo: "Quinfamida / Albendazol", existencia: 10 },
      { id: 1031, nombre: "Farmiver Infantil", principio_activo: "Quinfamida / Albendazol", existencia: 1 },
    ],
    misma_clase: [{ id: 20036, nombre: "Exbenzol mebendazol 100 mg", principio_activo: "Mebendazol", existencia: 3 }],
  };

  test("arma «También contienen» y «Otras opciones de la misma clase»", () => {
    const s = seccionesAlternativas(data, { principio: "Albendazol" });
    expect(s.map((x) => x.tipo)).toEqual(["combinado", "misma_clase"]);
    expect(s[0].titulo).toBe("También contienen albendazol");
    expect(s[0].items.map((i) => i.id)).toEqual([1024, 1031]);
    expect(s[1].titulo).toBe("Otras opciones de la misma clase");
    expect(s[1].clase).toBe("Antiparasitarios derivados del bencimidazol");
    expect(s[1].nota).toBe(NOTA_MISMA_CLASE);
    expect(s[1].items.map((i) => i.id)).toEqual([20036]);
  });

  test("sin clase no hay sección de misma clase; quita lo que ya está en el grupo", () => {
    const s = seccionesAlternativas({ ...data, clase: null }, { principio: "Albendazol", excluirIds: [1031] });
    expect(s.map((x) => x.tipo)).toEqual(["combinado"]);
    expect(s[0].items.map((i) => i.id)).toEqual([1024]);
  });

  test("respuesta vacía o inesperada → sin secciones", () => {
    expect(seccionesAlternativas(null)).toEqual([]);
    expect(seccionesAlternativas([{ id: 1 }])).toEqual([]);
    expect(seccionesAlternativas({ combinados: [], misma_clase: [], clase: null })).toEqual([]);
  });

  test("aviso cuando el grupo no tiene existencia y una alternativa sí", () => {
    const s = seccionesAlternativas(data, { principio: "Albendazol" });
    expect(hayAlternativaConExistencia([{ id: 863, existencia: 0 }], s)).toBe(true);
    expect(hayAlternativaConExistencia([{ id: 863, existencia: 2 }], s)).toBe(false);
    expect(hayAlternativaConExistencia([{ id: 863, existencia: 0 }], [])).toBe(false);
  });
});
