import {
  dosisFiltroProducto,
  grupoFormaProducto,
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
