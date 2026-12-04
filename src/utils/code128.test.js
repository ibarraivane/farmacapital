import { codigosCode128B, modulosCode128B, code128SvgString } from "./code128";

describe("code128", () => {
  test("checksum del ejemplo clásico 'PJJ123C' (Code 128-B)", () => {
    // Verificado contra python-barcode 0.16.1: [104,48,42,42,17,18,19,35,55,106]
    const c = codigosCode128B("PJJ123C");
    expect(c[0]).toBe(104);
    expect(c[c.length - 2]).toBe(55);
    expect(c[c.length - 1]).toBe(106);
  });

  test("el folio de receta se codifica y mide (11 módulos por símbolo + paro)", () => {
    const folio = "FC-RX-2026-000001";
    const n = codigosCode128B(folio).length;
    expect(modulosCode128B(folio)).toBe((n - 1) * 11 + 13);
  });

  test("SVG solo negro sobre blanco", () => {
    const svg = code128SvgString("FC-RX-2026-000001");
    expect(svg).toContain("<svg");
    expect(svg).toContain('fill="#000"');
    expect(svg).not.toMatch(/#(?!000|fff)[0-9a-f]{3,6}/i);
  });

  test("rechaza caracteres fuera del juego B", () => {
    expect(() => codigosCode128B("ñ")).toThrow();
  });
});
