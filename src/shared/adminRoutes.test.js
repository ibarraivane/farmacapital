import { adminPathnameToCitaId, adminPathnameToClienteId, adminPathnameToPageId, pageIdToAdminPath } from "./adminRoutes";

describe("ruta de consulta en pantalla", () => {
  it("arma y lee /admin/consulta/:citaId", () => {
    expect(pageIdToAdminPath("consulta", { citaId: 42 })).toBe("/admin/consulta/42");
    expect(adminPathnameToPageId("/admin/consulta/42")).toBe("consulta");
    expect(adminPathnameToCitaId("/admin/consulta/42")).toBe(42);
    expect(adminPathnameToCitaId("/admin/consulta")).toBeNull();
    expect(adminPathnameToCitaId("/admin/agenda-consultas")).toBeNull();
  });
});

describe("ruta de expediente en página completa", () => {
  it("arma y lee /admin/expediente/:clienteId", () => {
    expect(pageIdToAdminPath("expediente", { clienteId: 7 })).toBe("/admin/expediente/7");
    expect(adminPathnameToPageId("/admin/expediente/7")).toBe("expediente");
    expect(adminPathnameToClienteId("/admin/expediente/7")).toBe(7);
    expect(adminPathnameToClienteId("/admin/expediente")).toBeNull();
    expect(adminPathnameToClienteId("/admin/expedientes")).toBeNull();
  });
});

describe("ruta de insumos del consultorio", () => {
  it("vive en /admin/consultorio/insumos y no pisa el módulo Consultorio", () => {
    expect(pageIdToAdminPath("insumos_cons")).toBe("/admin/consultorio/insumos");
    expect(adminPathnameToPageId("/admin/consultorio/insumos")).toBe("insumos_cons");
    expect(adminPathnameToPageId("/admin/consultorio")).toBe("cons");
  });
});

describe("ruta de documentos médicos", () => {
  it("arma y lee /admin/documentos", () => {
    expect(pageIdToAdminPath("doc_dr")).toBe("/admin/documentos");
    expect(adminPathnameToPageId("/admin/documentos")).toBe("doc_dr");
  });
});

describe("ruta de recetas (módulo doctora)", () => {
  it("arma y lee /admin/recetas", () => {
    expect(pageIdToAdminPath("rec_dr")).toBe("/admin/recetas");
    expect(adminPathnameToPageId("/admin/recetas")).toBe("rec_dr");
  });
});
