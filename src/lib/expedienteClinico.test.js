import {
  armarHistorial,
  chipsSignos,
  edadDesdeNacimiento,
  edadPaciente,
  familiasQueAvisan,
  filtrarHistorial,
  indicadores,
  insigniaEstado,
  medicamentosEnUso,
  pacienteDesde,
  proximoSeguimiento,
  resumenSignos,
  serieSignos,
  tallaEImc,
  visibles,
} from "./expedienteClinico";

const HOY = "2026-12-04";

const citas = [
  { id: 1, fecha: "2026-09-01", hora: "10:00", estado: "completada", diagnostico: "Gripa", signos_vitales: { ta: "118/76", peso: "70", talla: "170", temp: "36.5" }, duracion_consulta_segundos: 960 },
  { id: 2, fecha: "2026-10-10", hora: "10:00", estado: "completada", diagnostico: "Hipertensión", signos_vitales: { ta: "135/88", peso: "72", sat: "93" }, seguimiento_fecha: "2026-12-10", seguimiento_nota: "Control TA" },
  { id: 3, fecha: "2026-11-20", hora: "09:00", estado: "completada", diagnostico: "Control", signos_vitales: { ta: "128/82", peso: "71.5" } },
  { id: 4, fecha: "2026-12-04", hora: "11:00", estado: "en_consulta", motivo: "Control" },
  { id: 5, fecha: "2026-12-20", hora: "11:00", estado: "agendada" },
];

describe("expedienteClinico", () => {
  test("edad: nacimiento manda, si no la última anotada", () => {
    expect(edadDesdeNacimiento("1990-12-05", HOY)).toBe(35);
    expect(edadDesdeNacimiento("1990-12-04", HOY)).toBe(36);
    expect(edadPaciente({ fecha_nacimiento: "1990-01-01" }, [], HOY)).toBe(36);
    expect(edadPaciente({}, [{ expediente_json: { edad: "41" } }], HOY)).toBe(41);
    expect(edadPaciente({}, [], HOY)).toBeNull();
  });

  test("paciente desde: mes y año de la primera cita", () => {
    expect(pacienteDesde(citas)).toBe("sep 2026");
  });

  test("chips: ámbar con TA ≥ 130/85, temp ≥ 37.5, SpO₂ < 94", () => {
    const c = (sv) => Object.fromEntries(chipsSignos(sv).map((x) => [x.clave, x.fuera]));
    expect(c({ ta: "130/80" }).ta).toBe(true);
    expect(c({ ta: "120/85" }).ta).toBe(true);
    expect(c({ ta: "129/84" }).ta).toBe(false);
    expect(c({ temp: "37.5" }).temp).toBe(true);
    expect(c({ temp: "37.4" }).temp).toBe(false);
    expect(c({ sat: "93" }).sat).toBe(true);
    expect(c({ sat: "94" }).sat).toBe(false);
  });

  test("medicamentos en uso: continuo o vigente por duración", () => {
    const recetas = [
      { created_at: "2026-12-01T18:00:00Z", folio: "A", medicamentos: [
        { medicamento: "Amoxicilina 500 mg", frecuencia: "c/8 h", duracion: "7 días" },
        { medicamento: "Paracetamol", frecuencia: "c/8 h", duracion: "2 días" },
      ] },
      { created_at: "2026-06-01T18:00:00Z", folio: "B", medicamentos: [
        { medicamento: "Losartán 50 mg", frecuencia: "c/24 h", duracion: "Tratamiento continuo" },
        { medicamento: "Ibuprofeno", duracion: "5 días" },
      ] },
    ];
    const uso = medicamentosEnUso(recetas, HOY);
    expect(uso.map((m) => m.nombre)).toEqual(["Amoxicilina 500 mg", "Losartán 50 mg"]);
    expect(uso[0].hasta).toBe("2026-12-08");
    expect(uso[1].continuo).toBe(true);
    expect(medicamentosEnUso(recetas, "2026-12-08").map((m) => m.nombre)).toContain("Amoxicilina 500 mg");
    expect(medicamentosEnUso(recetas, "2026-12-09").map((m) => m.nombre)).not.toContain("Amoxicilina 500 mg");
  });

  test("próximo seguimiento y «sin cita agendada»", () => {
    expect(proximoSeguimiento(citas, HOY)).toEqual({ fecha: "2026-12-10", nota: "Control TA", sinCita: true });
    const con = [...citas, { id: 9, fecha: "2026-12-10", estado: "agendada" }];
    expect(proximoSeguimiento(con, HOY).sinCita).toBe(false);
    expect(proximoSeguimiento(citas, "2026-12-11")).toBeNull();
  });

  test("indicadores", () => {
    const i = indicadores({ citas, recetas: [{ medicamentos: [{ medicamento: "A" }, { medicamento: "B" }] }] }, HOY);
    expect(i.consultas).toEqual({ total: 4, desde: "2026-09-01" });
    expect(i.ultima).toEqual({ fecha: "2026-12-04", diagnostico: "" });
    expect(i.recetas).toEqual({ total: 1, medicamentos: 2 });
  });

  test("historial: una tarjeta por consulta, filtros y páginas de 10", () => {
    const data = {
      citas,
      recetas: [{ id: 7, cita_id: 2, folio: "FC-RX-1", medicamentos: [{ medicamento: "Losartán" }] }],
      cargos: [{ cita_id: 3, tipo: "procedimiento", nombre: "Sutura", precio: 300, estado: "cobrado" }],
    };
    const h = armarHistorial(data);
    expect(h.map((x) => x.cita.id)).toEqual([4, 3, 2, 1]);
    expect(filtrarHistorial(h, "recetas").map((x) => x.cita.id)).toEqual([2]);
    expect(filtrarHistorial(h, "procedimientos").map((x) => x.cita.id)).toEqual([3]);
    expect(filtrarHistorial(h, "todo")).toHaveLength(4);
    const muchas = Array.from({ length: 25 }, (_, i) => i);
    expect(visibles(muchas, 1)).toHaveLength(10);
    expect(visibles(muchas, 3)).toHaveLength(25);
  });

  test("insignia de estado con duración", () => {
    expect(insigniaEstado(citas[0])).toBe("COMPLETADA · 16 min");
    expect(insigniaEstado(citas[3])).toBe("EN CONSULTA");
  });

  test("series: 3 consultas con signos dan 2 líneas de TA y cambio de peso", () => {
    const puntos = serieSignos(citas);
    const r = resumenSignos(puntos, citas);
    expect(r.ta.grafica).toBe(true);
    expect(r.ta.ultima.taTexto).toBe("128/82");
    expect(r.ta.arriba).toBe(true);
    expect(r.peso.cambio).toBe(1.5);
    expect(r.otros.sat).toBe(93);
    expect(r.otros.glucosa).toBeNull();
  });

  test("una sola consulta: valor sin gráfica", () => {
    const una = [citas[0]];
    const r = resumenSignos(serieSignos(una), una);
    expect(r.ta.grafica).toBe(false);
    expect(r.ta.ultima.taTexto).toBe("118/76");
    expect(r.peso.cambio).toBeNull();
  });

  test("IMC con la última talla medida", () => {
    const { talla, imc } = tallaEImc(serieSignos(citas));
    expect(talla).toBe(170);
    expect(imc).toBe(24.7);
  });

  test("familias que avisan", () => {
    expect(familiasQueAvisan("Penicilina")[0].texto).toBe("Avisa también con amoxicilina y cefalosporinas");
    expect(familiasQueAvisan("sulfas")[0].texto).toContain("sulfametoxazol");
    expect(familiasQueAvisan("polen")).toEqual([]);
    expect(familiasQueAvisan("ninguna")).toEqual([]);
  });
});
