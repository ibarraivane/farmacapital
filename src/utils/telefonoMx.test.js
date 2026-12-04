import { formatTelefonoMx, ultimos10 } from "./telefonoMx";

describe("telefonoMx", () => {
  test("nunca muestra 525512345678", () => {
    expect(formatTelefonoMx("525512345678")).toBe("55 1234 5678");
    expect(formatTelefonoMx("+52 55 1234 5678")).toBe("55 1234 5678");
    expect(formatTelefonoMx("5512345678")).toBe("55 1234 5678");
  });
  test("lo incompleto se deja como está", () => {
    expect(formatTelefonoMx("1234")).toBe("1234");
    expect(formatTelefonoMx(null)).toBe("");
  });
  test("últimos 10 dígitos", () => {
    expect(ultimos10("525512345678")).toBe("5512345678");
    expect(ultimos10("(55) 1234-5678")).toBe("5512345678");
  });
});
