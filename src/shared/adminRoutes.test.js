import { adminPathnameToCitaId, adminPathnameToPageId, pageIdToAdminPath } from "./adminRoutes";

describe("ruta de consulta en pantalla", () => {
  it("arma y lee /admin/consulta/:citaId", () => {
    expect(pageIdToAdminPath("consulta", { citaId: 42 })).toBe("/admin/consulta/42");
    expect(adminPathnameToPageId("/admin/consulta/42")).toBe("consulta");
    expect(adminPathnameToCitaId("/admin/consulta/42")).toBe(42);
    expect(adminPathnameToCitaId("/admin/consulta")).toBeNull();
    expect(adminPathnameToCitaId("/admin/agenda-consultas")).toBeNull();
  });
});
