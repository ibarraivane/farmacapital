import { canAccessRoute } from "./routeGuard";
import { puedeVerModulo } from "../../utils/permissions";
import { adminPathnameToPageId, pageIdToAdminPath } from "../../shared/adminRoutes";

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

describe("routeGuard · /recetas", () => {
  it("solo doctora, admin y gerente", () => {
    expect(canAccessRoute("doctora", "/recetas")).toBe(true);
    expect(canAccessRoute("admin", "/recetas")).toBe(true);
    expect(canAccessRoute("gerente", "/recetas")).toBe(true);
    expect(canAccessRoute("vendedor", "/recetas")).toBe(false);
  });

  it("el módulo «rec_dr» es solo doctora/admin", () => {
    expect(puedeVerModulo({ rol: "vendedor", permisos: {} }, "rec_dr")).toBe(false);
    expect(puedeVerModulo({ rol: "doctora" }, "rec_dr")).toBe(true);
    expect(puedeVerModulo({ rol: "admin" }, "rec_dr")).toBe(true);
  });
});

describe("adminRoutes · /admin/recetas", () => {
  it("mapea el slug recetas", () => {
    expect(pageIdToAdminPath("rec_dr")).toBe("/admin/recetas");
    expect(adminPathnameToPageId("/admin/recetas")).toBe("rec_dr");
  });
});
