import {
  folioFromCita,
  esFolioReceta,
  validarRecetaMx,
  stockBadgeLabel,
  buildRecetaHtml,
  detallePosologia,
  paginarMedicamentos,
  recetaOptsDesdeFila,
} from "./recetaPrint";

describe("recetaPrint", () => {
  test("folio local de respaldo", () => {
    expect(folioFromCita(42)).toBe("FC-RX-LOCAL-42");
    expect(esFolioReceta("FC-RX-2026-000123")).toBe(true);
    expect(esFolioReceta("FC-RX-LOCAL-42")).toBe(true);
    expect(esFolioReceta("RX-1")).toBe(false);
  });

  test("validarRecetaMx exige médico, cédula, dx y meds", () => {
    const bad = validarRecetaMx({});
    expect(bad.ok).toBe(false);
    expect(bad.errores.join(" ")).toMatch(/médico/i);
    expect(bad.errores.join(" ")).toMatch(/cédula/i);

    const ok = validarRecetaMx({
      medico: { nombre: "Dra. Lucio", cedula: "1234567" },
      diagnostico: "IRA",
      medicamentos: [{ medicamento: "Paracetamol 500", dosis: "1 tab", frecuencia: "c/8 h" }],
      firmaModo: "digital",
      firmaDataUrl: "data:image/png;base64,AAAA",
    });
    expect(ok.ok).toBe(true);
    expect(validarRecetaMx({
      medico: { nombre: "Dra. Lucio", cedula: "1234567" },
      diagnostico: "IRA",
      medicamentos: [{ medicamento: "Paracetamol 500", dosis: "1 tab", frecuencia: "c/8 h" }],
      firmaModo: "digital",
    }).errores.join(" ")).toMatch(/firma digital/i);
  });

  test("stock badge", () => {
    expect(stockBadgeLabel(0).tone).toBe("red");
    expect(stockBadgeLabel(2).tone).toBe("amber");
    expect(stockBadgeLabel(10).tone).toBe("green");
  });

  test("detallePosologia junta dosis y frecuencia", () => {
    expect(detallePosologia({ dosis: "1 tab", frecuencia: "c/8 h", duracion: "5 días" })).toMatch(/Dosis: 1 tab/);
    expect(detallePosologia({ dosis: "1 tab", frecuencia: "c/8 h", duracion: "5 días" })).toMatch(/Frecuencia/);
  });

  test("HTML carta incluye folio, cédula y consultorio (no ticket de farmacia)", () => {
    const html = buildRecetaHtml({
      folio: "FC-RX-2026-000001",
      cita: { nombre: "Ana Pérez", telefono: "5512345678", fecha: "2026-09-01", hora: "10:00" },
      medico: { nombre: "Dra. Lucio", cedula: "1234567", especialidad: "Medicina general" },
      diagnostico: "Faringitis",
      medicamentos: [{ medicamento: "Amoxicilina 500", cantidad: 1, dosis: "1 cáps", frecuencia: "c/8 h", duracion: "7 días" }],
    });
    expect(html).toContain("FC-RX-2026-000001");
    expect(html).toContain("1234567");
    expect(html).toContain("Dra. Lucio");
    expect(html).toContain("AMOXICILINA 500");
    expect(html).not.toContain("Punto de Venta");
    expect(html).not.toContain("farmacapital-icon");
    expect(html).not.toContain("FarmaCapital · Consultorio médico");
  });

  test("con firma digital capturada, la hoja lleva la imagen", () => {
    const base = {
      folio: "FC-RX-2026-000002",
      cita: { nombre: "Ana", telefono: "1", fecha: "2026-09-01" },
      medico: { nombre: "Dra. Lucio", cedula: "1234567" },
      medicamentos: [{ medicamento: "X", dosis: "1" }],
      firmaModo: "digital",
      firmaDataUrl: "data:image/png;base64,AAAA",
    };
    expect(buildRecetaHtml(base)).toContain("data:image/png;base64,AAAA");
    expect(buildRecetaHtml(base)).toContain("Firma digital");
    expect(buildRecetaHtml({ ...base, firmaDataUrl: "" })).toContain("Firma autógrafa");
  });

  describe("Receta A", () => {
    const med = (i, extra = {}) => ({
      producto_id: i,
      medicamento: `Producto ${i}`,
      principio_activo: `Principio ${i}`,
      concentracion: "500 mg",
      forma_farmaceutica: "Tabletas",
      marca: `Marca ${i}`,
      contenido: "Caja con 8 tabletas",
      cantidad: 2,
      dosis: "1 tableta",
      frecuencia: "c/8 h",
      duracion: "7 días",
      ...extra,
    });
    const base = (n, extra = {}) => ({
      folio: "FC-RX-2026-000001",
      cita: { nombre: "Ana Pérez", telefono: "525512345678", fecha: "2026-12-04" },
      medico: { nombre: "Dra. Lucio", cedula: "1234567", especialidad: "Medicina general", institucion: "UNAM" },
      diagnostico: "Faringitis",
      alergias: "Penicilina",
      pacienteExtra: { edad: "34", sexo: "F", peso: "62" },
      medicamentos: Array.from({ length: n }, (_, i) => med(i + 1)),
      ...extra,
    });

    test("paginación: 6 por hoja, nunca cero hojas", () => {
      expect(paginarMedicamentos([]).length).toBe(1);
      expect(paginarMedicamentos(Array(6).fill(0)).map((h) => h.length)).toEqual([6]);
      expect(paginarMedicamentos(Array(7).fill(0)).map((h) => h.length)).toEqual([6, 1]);
      expect(paginarMedicamentos(Array(8).fill(0)).map((h) => h.length)).toEqual([6, 2]);
    });

    test("estructura: genérico en mayúsculas, marca, contenido, surtir y frase", () => {
      const html = buildRecetaHtml(base(1));
      expect(html).toContain("PRINCIPIO 1");
      expect(html).toContain("500 mg · Tabletas");
      expect(html).toContain("Marca 1 · Caja con 8 tabletas · Surtir: 2 cajas");
      expect(html).toContain("Tomar 1 tableta cada 8 horas durante 7 días.");
      expect(html).toContain("Dra. Lucio");
      expect(html).not.toContain("FarmaCapital · Consultorio médico");
      expect(html).not.toContain("farmacapital-icon");
      expect(html).toContain("Título: UNAM");
      expect(html).toContain("<strong>Alergias:</strong> Penicilina");
      expect(html).toContain("62 kg");
      expect(html).toContain("f-nombre");
      expect(html).toContain("@media screen");
      expect(html).toContain("Hoja 1 de 1");
      expect(html).toContain("Fin de la prescripción · 1 medicamento");
      expect(html).toContain("<svg");
    });

    test("renglón escrito a mano dice «No disponible en FarmaCapital»", () => {
      const html = buildRecetaHtml(base(0, { medicamentos: [{ medicamento: "Algo externo", dosis: "1", frecuencia: "c/12 h" }] }));
      expect(html).toContain("No disponible en FarmaCapital");
      expect(html).toContain("ALGO EXTERNO");
    });

    test("8 medicamentos → 2 hojas, mismo folio, firma en cada una, numeración continua y Fin en la última", () => {
      const html = buildRecetaHtml(base(8));
      expect((html.match(/<section class="hoja">/g) || []).length).toBe(2);
      expect(html).toContain("Hoja 1 de 2");
      expect(html).toContain("Hoja 2 de 2");
      expect((html.match(/Firma autógrafa/g) || []).length).toBe(2);
      expect((html.match(/FC-RX-2026-000001/g) || []).length).toBeGreaterThanOrEqual(6);
      expect(html).toContain("<div class=\"med-num\">7.</div>");
      expect(html).toContain("<div class=\"med-num\">8.</div>");
      expect((html.match(/Fin de la prescripción · 8 medicamentos/g) || []).length).toBe(1);
      expect(html.indexOf("Fin de la prescripción")).toBeGreaterThan(html.indexOf("Hoja 2 de 2"));
      expect((html.match(/<line /g) || []).length).toBe(1);
    });

    test("hoja 2 lleva encabezado compacto (sin domicilio completo)", () => {
      const html = buildRecetaHtml(base(7));
      const hoja2 = html.split('<section class="hoja">')[2];
      expect(hoja2).toContain("enc-c");
      expect(hoja2).toContain("Ana Pérez");
      expect(hoja2).not.toContain("Radiodifusora");
    });

    test("indicaciones generales y próxima cita solo en la última hoja", () => {
      const html = buildRecetaHtml(base(7, { indicacionesGenerales: "Reposo e hidratación", seguimiento: "en 7 días" }));
      expect((html.match(/Reposo e hidratación/g) || []).length).toBe(1);
      expect(html.indexOf("Reposo e hidratación")).toBeGreaterThan(html.indexOf("Hoja 2 de 2"));
      expect(html).toContain("Próxima cita:");
    });

    test("solo negro: sin colores ni grises más claros que #767676", () => {
      const html = buildRecetaHtml(base(8, { indicacionesGenerales: "x" }));
      const colores = [...html.matchAll(/#[0-9a-fA-F]{3,6}\b/g)].map((m) => m[0].toLowerCase());
      const permitido = (h) => {
        const hex = h.length === 4 ? "#" + [...h.slice(1)].map((x) => x + x).join("") : h;
        const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        return r === g && g === b && r <= 0x76 || hex === "#ffffff";
      };
      expect(colores.filter((h) => !permitido(h))).toEqual([]);
      expect(html).not.toMatch(/background(-color)?\s*:\s*#(?!fff)/i);
      expect(html).not.toMatch(/border[^;]*0\.\d+px/);
    });

    test("sin domicilio propio imprime la dirección del consultorio y el WhatsApp", () => {
      const html = buildRecetaHtml(base(1));
      expect(html).toContain("Consultorio médico");
      expect(html).toContain("Radiodifusora 100");
      expect(html).toContain("WhatsApp 55 6253 0631 · solo mensajes");
    });

    test("el teléfono del consultorio sale con formato cuando se captura", () => {
      expect(buildRecetaHtml({ ...base(1), telefono: "5512345678" })).toContain("WhatsApp 55 1234 5678");
    });

    test("la fecha de un timestamp UTC sale en día de CDMX", () => {
      const html = buildRecetaHtml({ ...base(1), cita: { nombre: "Ana", fecha: "2026-12-14T00:08:00Z" } });
      expect(html).toContain("13 de diciembre de 2026");
    });

    test("la fecha no se parte en dos renglones", () => {
      expect(buildRecetaHtml(base(1))).toMatch(/\.f-fecha p[^{]*\{[^}]*white-space:nowrap/);
    });

    test("recetaOptsDesdeFila conserva indicaciones generales (reimpresión con el mismo folio)", () => {
      const o = recetaOptsDesdeFila({ folio: "FC-RX-2026-000009", medicamentos: [], indicaciones_generales: "Reposo", cita_id: 1 });
      expect(o.folio).toBe("FC-RX-2026-000009");
      expect(o.indicacionesGenerales).toBe("Reposo");
    });
  });
});
