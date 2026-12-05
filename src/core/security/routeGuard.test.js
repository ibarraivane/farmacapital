import { canAccessRoute } from "./routeGuard";
import { puedeVerModulo } from "../../utils/permissions";

describe("routeGuard · /expediente", () => {
  it("solo doctora, admin y gerente", () => {
    expect(canAccessRoute("doctora", "/expediente")).toBe(true);
    expect(canAccessRoute("admin", "/expediente")).toBe(true);
    expect(canAccessRoute("gerente", "/expediente")).toBe(true);
    expect(canAccessRoute("vendedor", "/expediente")).toBe(false);
  });

  it("el módulo «expediente» sigue los permisos de Expedientes", () => {
    expect(puedeVerModulo({ rol: "vendedor", permisos: {} }, "expediente")).toBe(false);
    expect(puedeVerModulo({ rol: "doctora" }, "expediente")).toBe(true);
    expect(puedeVerModulo({ rol: "admin" }, "expediente")).toBe(true);
  });
});
