import fixture from "./paridad.fixture.json";
import { normalizarCampo } from "./normalizar";

// El mismo fixture lo recorre scripts/check-busqueda.js contra fc_norm_busqueda (SQL).
describe("paridad front ↔ SQL (fc_norm_busqueda)", () => {
  test("el fixture no está vacío", () => {
    expect(fixture.length).toBeGreaterThan(100);
  });

  test.each(fixture)("normalizarCampo(%j) === %j", (entrada, esperado) => {
    expect(normalizarCampo(entrada)).toBe(esperado);
  });
});
