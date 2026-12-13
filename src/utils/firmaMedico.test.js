import { medicoTieneFirmaRegistrada } from "./firmaMedico";

describe("firma registrada del médico", () => {
  test("Andrik, por cédula, tiene firma", () => {
    expect(medicoTieneFirmaRegistrada({ nombre: "Andrik Rodrigo Pérez Chávez", cedula: "12902081" })).toBe(true);
    expect(medicoTieneFirmaRegistrada({ cedula: "12 902 081" })).toBe(true);
  });

  test("otra cédula no usa esa firma", () => {
    expect(medicoTieneFirmaRegistrada({ nombre: "Doctor Simi", cedula: "1" })).toBe(false);
    expect(medicoTieneFirmaRegistrada(null)).toBe(false);
  });
});
