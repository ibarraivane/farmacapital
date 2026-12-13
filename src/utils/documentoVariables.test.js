import { sumarDiasInclusive, tokenVariableValido, validarEmision, variableDesconocida } from "./documentoVariables";

describe("variables de documentos médicos", () => {
  it("acepta las variables del consultorio y rechaza un token mal escrito", () => {
    expect(tokenVariableValido("medico.cedula")).toBe(true);
    expect(tokenVariableValido("campo.diagnostico")).toBe(true);
    expect(tokenVariableValido("paciente.nombr")).toBe(false);
    expect(variableDesconocida([{ tipo: "parrafo", texto: "Cédula {{medico.cedula}} y {{paciente.nombr}}" }])).toBe("paciente.nombr");
  });

  it("exige un fin en el certificado y observaciones si no está apto", () => {
    expect(validarEmision("certificado_salud", { fines: [], resultado: "sano" })).toMatch(/fin/);
    expect(validarEmision("certificado_salud", { fines: ["escolar"], resultado: "no_apto", observaciones: "" })).toMatch(/observaciones/);
    expect(validarEmision("certificado_salud", { fines: ["escolar"], resultado: "sano" })).toBe("");
  });

  it("calcula el hasta del justificante contando el día de inicio", () => {
    expect(sumarDiasInclusive("2026-12-14", 1)).toBe("2026-12-14");
    expect(sumarDiasInclusive("2026-12-14", 3)).toBe("2026-12-16");
    expect(validarEmision("justificante", { dias: 0 })).toMatch(/1 a 7/);
    expect(validarEmision("justificante", { dias: 8, confirmar_dias: "" })).toMatch(/confirma/);
    expect(validarEmision("justificante", { dias: 3, confirmar_dias: "" })).toBe("");
  });
});
