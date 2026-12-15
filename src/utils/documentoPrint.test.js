import { aplicarVariables, fechaEnPalabras, htmlDocumento, textoDeCampo } from "./documentoPrint";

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
    expect(html).toContain("Cédula profesional 12902081");
    expect(html).not.toContain("Observaciones");
    expect(html).not.toContain("page-break-before");
    expect(html).not.toContain('class="pag"');
    expect(html).not.toMatch(/FarmaCapital|Farmax|Farmacia Ventura|Radiodifusora|55 6253 0631/i);
    expect(aplicarVariables("Dx {{cita.diagnostico}}", variables, {})).toBe("Dx Faringitis");
    expect(textoDeCampo({ tipo: "opcion", opciones: [{ valor: "sano", etiqueta: "Sano" }] }, "sano")).toBe("Sano");
    expect(textoDeCampo({ tipo: "texto" }, "")).toBe("");
  });

  it("dato vacío en el texto sale como raya, no como asteriscos", () => {
    const html = htmlDocumento({
      titulo: "CONSTANCIA DE ASISTENCIA",
      folio: "Vista previa",
      variables: { ...variables, paciente: {} },
      valores: { hora_llegada: "", hora_salida: "17:34" },
      bloques: [
        { tipo: "parrafo", texto: "Se hace constar que **{{paciente.nombre}}** acudió de las {{campo.hora_llegada}} a las {{campo.hora_salida}} horas." },
        { tipo: "campos", campos: [
          { clave: "hora_llegada", etiqueta: "Hora de llegada", tipo: "texto", obligatorio: true },
          { clave: "hora_salida", etiqueta: "Hora de salida", tipo: "texto", obligatorio: true },
          { clave: "acompanante", etiqueta: "Acompañante (opcional)", tipo: "texto" },
        ] },
        { tipo: "firmas", quienes: ["medico"] },
      ],
    });
    expect(html).not.toContain("****");
    expect(html).toContain('<strong><span class="hueco"></span></strong>');
    expect(html).toContain("a las 17:34 horas");
    // Lo que ya va en el texto no se repite como renglón; lo opcional vacío no se imprime.
    expect(html).not.toContain("Hora de llegada");
    expect(html).not.toContain("Acompañante");
    expect(html).toContain("Ciudad de México, a 13 de diciembre de 2026");
    expect(html).toContain('class="firmas sola"');
  });

  it("formato en blanco deja renglones para llenar a mano y las fechas salen en palabras", () => {
    const html = htmlDocumento({
      titulo: "CONSTANCIA MÉDICA",
      folio: "Formato en blanco",
      variables: { medico: {}, consultorio: {}, paciente: {}, cita: {} },
      valores: {},
      bloques: [
        { tipo: "campos", campos: [{ clave: "para", etiqueta: "Para", tipo: "texto" }, { clave: "indicaciones", etiqueta: "Indicaciones", tipo: "texto_largo" }] },
        { tipo: "firmas", quienes: ["medico"] },
      ],
    });
    expect(html).toContain('class="renglon"');
    expect(html).toContain("Nombre y firma del médico");
    expect(fechaEnPalabras("2026-12-14")).toBe("14 de diciembre de 2026");
    expect(textoDeCampo({ tipo: "fecha" }, "2026-01-05")).toBe("5 de enero de 2026");
    expect(aplicarVariables("del {{campo.desde}}", {}, { desde: "2026-12-14" })).toBe("del 14 de diciembre de 2026");
  });
});
