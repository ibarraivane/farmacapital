import { idMedicoParaCuenta, medicoDePerfilDoctor, medicoTieneFirmaRegistrada } from "./firmaMedico";

describe("firma registrada del médico", () => {
  test("Andrik, por cédula, tiene firma", () => {
    expect(medicoTieneFirmaRegistrada({ nombre: "Andrik Rodrigo Pérez Chávez", cedula: "12902081" })).toBe(true);
    expect(medicoTieneFirmaRegistrada({ cedula: "12 902 081" })).toBe(true);
  });

  test("otra cédula no usa esa firma", () => {
    expect(medicoTieneFirmaRegistrada({ nombre: "Doctor Simi", cedula: "1" })).toBe(false);
    expect(medicoTieneFirmaRegistrada(null)).toBe(false);
  });

  test("el perfil de la doctora queda fijo en Andrik", () => {
    const medicos = [
      { id: 2, nombre: "Otra", cedula: "111" },
      { id: 6, nombre: "Andrik Rodrigo Pérez Chávez", cedula: "12902081" },
    ];
    expect(medicoDePerfilDoctor(medicos)?.id).toBe(6);
    expect(idMedicoParaCuenta(medicos, { rol: "doctora" }, "2")).toBe("6");
    expect(idMedicoParaCuenta(medicos, { rol: "admin" }, "2")).toBe("2");
  });
});
