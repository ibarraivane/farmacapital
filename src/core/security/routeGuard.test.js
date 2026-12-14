import { canAccessRoute } from "./routeGuard";
import { procedimientoPideConsentimiento } from "../../modules/clinical/AvisosDocumento";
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

describe("insumos del consultorio", () => {
  it("lo ve el médico y el admin, no la vendedora", () => {
    expect(puedeVerModulo({ rol: "doctora" }, "insumos_cons")).toBe(true);
    expect(puedeVerModulo({ rol: "doctora", modulos_custom: { activos: ["cons_dr"] } }, "insumos_cons")).toBe(true);
    expect(puedeVerModulo({ rol: "admin" }, "insumos_cons")).toBe(true);
    expect(puedeVerModulo({ rol: "vendedor" }, "insumos_cons")).toBe(false);
    expect(pageIdToAdminPath("insumos_cons")).toBe("/admin/consultorio/insumos");
  });
});

describe("documentos médicos", () => {
  it("lo ve el médico y el admin, no la vendedora", () => {
    expect(canAccessRoute("doctora", "/documentos")).toBe(true);
    expect(canAccessRoute("gerente", "/documentos")).toBe(true);
    expect(canAccessRoute("vendedor", "/documentos")).toBe(false);
    expect(puedeVerModulo({ rol: "vendedor" }, "doc_dr")).toBe(false);
    expect(puedeVerModulo({ rol: "doctora", modulos_custom: { activos: ["cons_dr"] } }, "doc_dr")).toBe(true);
    expect(puedeVerModulo({ rol: "admin" }, "doc_dr")).toBe(true);
    expect(pageIdToAdminPath("doc_dr")).toBe("/admin/documentos");
    expect(adminPathnameToPageId("/admin/documentos")).toBe("doc_dr");
    expect(procedimientoPideConsentimiento("Sutura simple (1-3 pts)")).toBe(true);
    expect(procedimientoPideConsentimiento("Inyección IV")).toBe(true);
    expect(procedimientoPideConsentimiento("Curación compleja")).toBe(true);
    expect(procedimientoPideConsentimiento("Toma de presión")).toBe(false);
  });
});

describe("adminRoutes · /admin/recetas", () => {
  it("mapea el slug recetas", () => {
    expect(pageIdToAdminPath("rec_dr")).toBe("/admin/recetas");
    expect(adminPathnameToPageId("/admin/recetas")).toBe("rec_dr");
  });
});
