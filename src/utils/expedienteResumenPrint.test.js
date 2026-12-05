import { buildResumenExpedienteHtml } from "./expedienteResumenPrint";

const base = {
  nombre: "Ana Pérez",
  telefono: "525512345678",
  edad: 36,
  sexo: "F",
  pacienteDesde: "sep 2026",
  alergias: "Penicilina",
  antecedentes: "Hipertensión",
  medicamentosEnUso: [{ nombre: "Losartán 50 mg", frecuencia: "c/24 h", desde: "2026-11-20", hasta: null, continuo: true }],
  consultas: Array.from({ length: 8 }, (_, i) => ({ fecha: `2026-0${i + 1}-10`, diagnostico: `Dx${i + 1}`, ta: "120/80", peso: "70 kg" })),
  medico: { nombre: "Dra. X", cedula: "1234567" },
  hoy: "2026-12-04",
};

describe("resumen de expediente impreso", () => {
  const html = buildResumenExpedienteHtml(base);

  it("lleva encabezado, paciente, alergias, antecedentes, medicamentos y solo las últimas 5 consultas", () => {
    expect(html).toContain("FarmaCapital · Consultorio médico");
    expect(html).toContain("Ana Pérez");
    expect(html).toContain("55 1234 5678");
    expect(html).toContain("Penicilina");
    expect(html).toContain("Hipertensión");
    expect(html).toContain("Losartán 50 mg");
    expect(html).toContain("Dx5");
    expect(html).not.toContain("Dx6");
    expect(html).toContain("Dra. X");
    expect(html).toContain("1234567");
    expect(html).toContain("Documento confidencial · expediente clínico");
    expect(html).toContain("size: letter");
  });

  it("es solo negro: sin rellenos de color ni grises más claros que #767676", () => {
    const fondos = [...html.matchAll(/background(?:-color)?\s*:\s*([^;}\s]+)/gi)].map((m) => m[1].toLowerCase());
    expect(fondos.filter((f) => f !== "#fff")).toEqual([]);
    const colores = [...html.matchAll(/#([0-9a-f]{3,6})\b/gi)].map((m) => m[1].toLowerCase());
    const claros = colores.filter((c) => {
      const h = c.length === 3 ? c.split("").map((x) => x + x).join("") : c;
      return parseInt(h.slice(0, 2), 16) > 0x76 || parseInt(h.slice(2, 4), 16) > 0x76 || parseInt(h.slice(4, 6), 16) > 0x76;
    });
    expect(claros.filter((c) => !["fff", "ffffff"].includes(c))).toEqual([]);
  });

  it("sin datos dice «sin registrar» en vez de inventar", () => {
    const vacio = buildResumenExpedienteHtml({ nombre: "Sin Datos" });
    expect(vacio).toContain("sin registrar");
    expect(vacio).toContain("Cédula ________________");
  });
});
