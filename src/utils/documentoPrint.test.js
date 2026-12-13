import { aplicarVariables, htmlDocumento, textoDeCampo } from "./documentoPrint";

const variables = {
  medico: { nombre: "Andrik Rodrigo Pérez Chávez", cedula: "12902081", especialidad: "Medicina general", institucion: "FES Iztacala UNAM" },
  consultorio: { nombre: "Consultorio Médico", domicilio: "", telefono: "" },
  paciente: { nombre: "Ana Pérez" },
  fecha: "13 de diciembre de 2026",
  hora: "16:40",
  folio: "CM-000001",
  cita: { diagnostico: "Faringitis" },
};

describe("impresión de documentos del consultorio", () => {
  it("arma el certificado en una hoja del consultorio, con campo vacío en blanco y sin datos de la farmacia", () => {
    const html = htmlDocumento({
      titulo: "CERTIFICADO MÉDICO",
      folio: "CM-000001",
      compacto: true,
      variables,
      valores: { nombre: "Ana Pérez", fines: ["escolar"] },
      bloques: [
        { tipo: "parrafo", texto: "Cédula **{{medico.cedula}}**. Paciente {{paciente.nombre}}." },
        { tipo: "campos", campos: [{ clave: "nombre", etiqueta: "Nombre", tipo: "texto" }, { clave: "observaciones", etiqueta: "Observaciones", tipo: "texto_largo" }] },
        { tipo: "firmas", quienes: ["medico", "paciente"] },
      ],
    });
    expect(html).toContain("CONSULTORIO MÉDICO");
    expect(html).toContain("CERTIFICADO MÉDICO");
    expect(html).toContain("12902081");
    expect(html).toContain("Ana Pérez");
    expect(html).toContain('class="linea"');
    expect(html).not.toContain("page-break-before");
    expect(html).not.toContain('class="pag"');
    expect(html).not.toMatch(/FarmaCapital|Farmax|Farmacia Ventura|Radiodifusora|55 6253 0631/i);
    expect(aplicarVariables("Dx {{cita.diagnostico}}", variables, {})).toBe("Dx Faringitis");
    expect(textoDeCampo({ tipo: "opcion", opciones: [{ valor: "sano", etiqueta: "Sano" }] }, "sano")).toBe("Sano");
    expect(textoDeCampo({ tipo: "texto" }, "")).toBe("");
  });
});
