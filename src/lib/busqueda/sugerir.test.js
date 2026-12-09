/**
 * Casos probados el 8 dic contra el catálogo real de producción.
 * Fixture local con las palabras necesarias (sin depender de la BD).
 */
import {
  claveFonetica,
  buildVocabulario,
  buildVocabularioDesdeFilas,
  tokenNecesitaCorreccion,
  candidatosPorToken,
  sugerirCorrecciones,
  maxTypoSugerencia,
} from "./sugerir";
import { setAliasBusqueda } from "./normalizar";

const P = (id, o) => ({
  id,
  activo: true,
  stock: o.stock ?? 5,
  stock_unidades: o.stock ?? 5,
  categoria: "Medicamento",
  ...o,
});

/** Catálogo mínimo que cubre las palabras de los casos del 8 dic. */
const catalogo = [
  P(1, { nombre: "Paracetamol 500 mg C/20", marca: "Genérico", principio_activo: "Paracetamol" }),
  P(2, { nombre: "Paracetamol infantil 160 mg", marca: "Tempra", principio_activo: "Paracetamol" }),
  P(3, { nombre: "Aspirina Protect 100 mg C/28", marca: "Aspirina", principio_activo: "Ácido acetilsalicílico" }),
  P(4, { nombre: "Ibuprofeno 400 mg C/10", marca: "Genérico", principio_activo: "Ibuprofeno" }),
  P(5, { nombre: "Amoxicilina 500 mg C/12", marca: "Genérico", principio_activo: "Amoxicilina" }),
  P(6, { nombre: "Omeprazol 20 mg C/14", marca: "Genérico", principio_activo: "Omeprazol" }),
  P(7, { nombre: "Loratadina 10 mg C/10", marca: "Genérico", principio_activo: "Loratadina" }),
  P(8, { nombre: "Diclofenaco 50 mg C/20", marca: "Genérico", principio_activo: "Diclofenaco" }),
  P(9, { nombre: "Metformina 850 mg C/30", marca: "Genérico", principio_activo: "Metformina" }),
  P(10, { nombre: "Clonixinato de lisina 125 mg", marca: "Genérico", principio_activo: "Clonixinato" }),
  P(11, { nombre: "Ketorolaco 10 mg C/10", marca: "Genérico", principio_activo: "Ketorolaco" }),
  P(12, { nombre: "Ambroxol 30 mg C/20", marca: "Genérico", principio_activo: "Ambroxol" }),
  P(13, { nombre: "Pañal etapa 4 C/40", marca: "Huggies" }),
  P(14, { nombre: "Bisolvon jarabe 120 ml", marca: "Bisolvon", forma_farmaceutica: "Jarabe" }),
  P(15, { nombre: "Vitacilina ungüento 16 g", marca: "Vitacilina" }),
  P(16, { nombre: "Suspensión oral rehidratante", marca: "Electrolit", forma_farmaceutica: "Suspensión" }),
  P(17, { nombre: "Pastilla del día siguiente", marca: "Postday", principio_activo: "Levonorgestrel" }),
  P(18, { nombre: "Gasa estéril 10x10", marca: "Mercurio" }),
  P(19, { nombre: "Pañales para adulto", marca: "Tena" }),
  P(20, { nombre: "Vaporub ungüento 50 g", marca: "Vick" }),
  P(21, { nombre: "Naproxeno 250 mg C/10", marca: "Genérico", principio_activo: "Naproxeno" }),
  P(22, { nombre: "Salbutamol aerosol", marca: "Genérico", principio_activo: "Salbutamol" }),
  P(23, { nombre: "Desodorante clinical", marca: "Rexona" }),
  P(24, { nombre: "Agave jarabe natural 250 ml", marca: "Naturex" }),
  P(25, { nombre: "Tempra Forte 650 mg", marca: "Tempra", principio_activo: "Paracetamol" }),
  // Más paracetamoles para conteo > 1
  P(26, { nombre: "Paracetamol 650 mg C/20", marca: "Genérico", principio_activo: "Paracetamol" }),
  P(27, { nombre: "Tabletas de calcio", marca: "Genérico", forma_farmaceutica: "Tabletas" }),
];

beforeEach(() => {
  setAliasBusqueda([
    { termino: "omeprasol", apunta_a: "omeprazol", tipo: "errata", activo: true },
  ]);
});

afterEach(() => setAliasBusqueda([]));

describe("claveFonetica", () => {
  test("unifica ll/y, v/b, z/s y plurals", () => {
    expect(claveFonetica("pastiya")).toBe(claveFonetica("pastilla"));
    expect(claveFonetica("jarave")).toBe(claveFonetica("jarabe"));
    expect(claveFonetica("gasas")).toBe(claveFonetica("gasa"));
    expect(claveFonetica("pañalez")).toBe(claveFonetica("panales"));
  });

  test("xarabe → jarabe al inicio", () => {
    expect(claveFonetica("xarabe")).toBe(claveFonetica("jarabe"));
  });
});

describe("maxTypoSugerencia", () => {
  test("1 para 4–5 letras y 2 para 6+", () => {
    expect(maxTypoSugerencia(4)).toBe(1);
    expect(maxTypoSugerencia(5)).toBe(1);
    expect(maxTypoSugerencia(6)).toBe(2);
    expect(maxTypoSugerencia(10)).toBe(2);
  });
});

describe("sugerirCorrecciones — casos del 8 dic", () => {
  const primera = (q) => sugerirCorrecciones(q, { productos: catalogo })[0]?.consulta;

  test.each([
    ["paractamol", "paracetamol"],
    ["aspirna", "aspirina"],
    ["ibuprofen", "ibuprofeno"],
    ["amoxisilina", "amoxicilina"],
    ["omeprasol", "omeprazol"],
    ["loratadna", "loratadina"],
    ["dicofenaco", "diclofenaco"],
    ["metformna", "metformina"],
    ["clonaxinato", "clonixinato"],
    ["ketorolako", "ketorolaco"],
    ["ambroxl", "ambroxol"],
    ["huggis", "huggies"],
    ["bisolbon", "bisolvon"],
    ["vitasilina", "vitacilina"],
    ["suspencion", "suspensión"],
    ["siguente", "siguiente"],
    ["jarave", "jarabe"],
    ["pastiya", "pastilla"],
  ])("%s → %s", (escrito, esperado) => {
    const got = primera(escrito);
    expect(got).toBeTruthy();
    expect(String(got).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")).toContain(
      esperado.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    );
  });

  test("gasas → gasa (plural)", () => {
    const got = primera("gasas");
    expect(got).toMatch(/gasa/i);
  });

  test("pañalez → pañales o pañal", () => {
    const got = primera("pañalez");
    expect(got).toMatch(/pa[nñ]al/i);
  });

  test("pastiya del dia siguente corrige 2 tokens", () => {
    const got = primera("pastiya del dia siguente");
    expect(got).toBeTruthy();
    const n = String(got)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    expect(n).toMatch(/pastilla/);
    expect(n).toMatch(/siguiente/);
    expect(n).toMatch(/\bdel\b/);
    expect(n).toMatch(/\bdia\b/);
  });

  test("jarave prioriza jarabe sobre agave (fonética)", () => {
    const cands = candidatosPorToken("jarave", buildVocabulario(catalogo), { max: 3 });
    expect(cands[0]?.palabra).toBe("jarabe");
  });

  test("paractamol trae conteo > 0", () => {
    const s = sugerirCorrecciones("paractamol", { productos: catalogo });
    expect(s[0].conteo).toBeGreaterThan(0);
    expect(s[0].consulta.toLowerCase()).toContain("paracetamol");
  });
});

describe("sin sugerencia", () => {
  test.each([
    ["tempra"],
    ["naproxeno"],
    ["salbutamol"],
    ["desodorante rexona"],
    ["electrolit"],
    ["vaporu"],
    ["7501234567890"],
    ["ab"],
  ])("%s no sugiere", (q) => {
    expect(sugerirCorrecciones(q, { productos: catalogo })).toEqual([]);
  });
});

describe("vocabulario desde filas RPC", () => {
  test("arma sugerencias sin catálogo de productos", () => {
    const vocab = buildVocabularioDesdeFilas([
      { palabra: "paracetamol", peso: 40 },
      { palabra: "ibuprofeno", peso: 30 },
    ]);
    expect(tokenNecesitaCorreccion("paractamol", vocab)).toBe(true);
    const s = sugerirCorrecciones("paractamol", {
      vocabulario: vocab,
      buscar: (c) => (normaliza(c).includes("paracetamol") ? 12 : 0),
    });
    expect(s[0]?.consulta.toLowerCase()).toContain("paracetamol");
    expect(s[0]?.conteo).toBe(12);
  });
});

function normaliza(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
