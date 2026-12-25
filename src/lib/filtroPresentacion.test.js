import {
  dosisFiltroProducto,
  grupoFormaProducto,
  filtrarGrupoPresentacion,
  opcionesFiltroPresentacion,
  productoPasaFiltroPresentacion,
} from "./filtroPresentacion";

test("tableta, TABLETAS y cápsula caen en Pastillas", () => {
  expect(grupoFormaProducto({ forma_farmaceutica: "TABLETAS" })).toBe("pastillas");
  expect(grupoFormaProducto({ forma_farmaceutica: "Tableta" })).toBe("pastillas");
  expect(grupoFormaProducto({ forma_farmaceutica: "Cápsulas" })).toBe("pastillas");
  expect(grupoFormaProducto({ nombre: "Amoxicilina suspensión 250 mg" })).toBe("jarabe");
});

test("la dosis se unifica y sale del nombre si falta la ficha", () => {
  expect(dosisFiltroProducto({ concentracion: "500MG" })).toBe("500 mg");
  expect(dosisFiltroProducto({ nombre: "Ibuprofeno 400 mg", concentracion: "" })).toBe("400 mg");
  expect(dosisFiltroProducto({ concentracion: "500/125 mg" })).toBe("500/125 mg");
});

test("un inyectable no entra en Gotas aunque el nombre traiga la sustancia", () => {
  const alin = {
    nombre: "Alin dexametasona 8 mg/2 mL ampolleta",
    forma_farmaceutica: "Solucion inyectable",
    presentacion: "C/1 ampolleta 2 mL",
    concentracion: "8 mg/2 mL",
  };
  const gotas = {
    nombre: "Dexametasona/neomicina gotas 1/3.5 mg/10 mL",
    forma_farmaceutica: "Gotas",
    presentacion: "Frasco gotero 10 ml",
  };
  const nasal = {
    nombre: "Mometasona suspensión nasal 0.05%",
    forma_farmaceutica: "Suspensión nasal",
    presentacion: "Frasco nebulizador 18 ml",
  };
  expect(grupoFormaProducto(alin)).toBe("inyectable");
  expect(grupoFormaProducto(gotas)).toBe("gotas");
  expect(grupoFormaProducto({ nombre: "Dexne Oftálmico", forma_farmaceutica: null, presentacion: "Frasco gotero 5 mL" })).toBe("gotas");
  expect(grupoFormaProducto(nasal)).toBe("aerosol");
  expect(grupoFormaProducto({ nombre: "Combedi DX Complejo B / Dexametasona 6 amp" })).toBe("inyectable");
  expect(grupoFormaProducto({ nombre: "Neomicina ungüento oftálmico", forma_farmaceutica: "Ungüento oftálmico" })).toBe("topico");
  expect(productoPasaFiltroPresentacion(alin, { forma: "gotas" })).toBe(false);
  expect(productoPasaFiltroPresentacion(gotas, { forma: "gotas" })).toBe(true);
});

test("con Gotas elegido, las dosis son solo las de las gotas", () => {
  const opts = opcionesFiltroPresentacion([
    { forma_farmaceutica: "Gotas", concentracion: "1 mg/ml" },
    { forma_farmaceutica: "Solucion inyectable", concentracion: "8 mg/2 ml" },
  ], { forma: "gotas" });
  expect(opts.formas.map((f) => f.id)).toEqual(["gotas", "inyectable"]);
  expect(opts.dosis.map((d) => d.id)).toEqual(["1 mg/ml"]);
  expect(dosisFiltroProducto({ concentracion: "8 mg/2 mL" })).toBe("8 mg/2 ml");
});

test("el tablero de equivalentes no vuelve a meter el inyectable al filtrar gotas", () => {
  const grupo = filtrarGrupoPresentacion({
    total: 2,
    coincidenciasDirectas: [
      { id: 1, nombre: "Dexametasona/neomicina gotas", forma_farmaceutica: "Gotas" },
    ],
    mismaConfiguracion: [],
    otroContenido: [],
    otrasPresentaciones: [
      { id: 2, nombre: "Alin dexametasona 8 mg/2 mL ampolleta", forma_farmaceutica: "Solucion inyectable" },
    ],
  }, { forma: "gotas" });
  expect(grupo.total).toBe(1);
  expect(grupo.coincidenciasDirectas).toHaveLength(1);
  expect(grupo.otrasPresentaciones).toHaveLength(0);
});

test("los botones solo listan lo que hay en esos resultados", () => {
  const opts = opcionesFiltroPresentacion([
    { forma_farmaceutica: "Tabletas", concentracion: "500 mg" },
    { forma_farmaceutica: "Suspensión", concentracion: "250 mg" },
  ]);
  expect(opts.formas.map((f) => f.id)).toEqual(["pastillas", "jarabe"]);
  expect(opts.dosis.map((d) => d.id)).toEqual(["250 mg", "500 mg"]);
  expect(productoPasaFiltroPresentacion(
    { forma_farmaceutica: "Tabletas", concentracion: "500 mg" },
    { forma: "pastillas", dosis: "500 mg" },
  )).toBe(true);
  expect(productoPasaFiltroPresentacion(
    { forma_farmaceutica: "Suspensión", concentracion: "250 mg" },
    { forma: "pastillas" },
  )).toBe(false);
});
