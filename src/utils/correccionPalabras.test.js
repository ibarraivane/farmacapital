import { correccionPalabrasBusqueda } from "./fuzzySearch";

const catalogo = [
  { nombre: "Paracetamol 500 mg", marca: "Tempra", principio_activo: "Paracetamol" },
  { nombre: "Omeprazol 20 mg", marca: "Genoprazol", principio_activo: "Omeprazol" },
  { nombre: "Ibuprofeno 400 mg", marca: "Actron", principio_activo: "Ibuprofeno" },
];

test("parasetamol se corrige a paracetamol", () => {
  expect(correccionPalabrasBusqueda(catalogo, "parasetamol")?.corregida).toBe("paracetamol");
});

test("espirina se corrige a aspirina", () => {
  const conAspirina = [...catalogo, { nombre: "Aspirina 500 mg", marca: "Aspirina", principio_activo: "Ácido acetilsalicílico" }];
  expect(correccionPalabrasBusqueda(conAspirina, "espirina")?.corregida).toBe("aspirina");
});

test("omeprasol se corrige a omeprazol", () => {
  expect(correccionPalabrasBusqueda(catalogo, "omeprasol")?.corregida).toBe("omeprazol");
});

test("una palabra que ya existe no se cambia", () => {
  expect(correccionPalabrasBusqueda(catalogo, "paracetamol")).toBeNull();
});

test("una consulta inventada no inventa una corrección", () => {
  expect(correccionPalabrasBusqueda(catalogo, "xyzabc123")).toBeNull();
});
