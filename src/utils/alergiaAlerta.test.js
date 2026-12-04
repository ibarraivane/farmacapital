import {
  alergiasQueCruzan,
  tokensAlergia,
  mensajeAlertaAlergia,
  evaluarAlergiaMedicamento,
  renglonesConAlergiaSinConfirmar,
} from "./alergiaAlerta";

describe("alergiaAlerta (C2)", () => {
  test("tokeniza alergias y ignora 'ninguna'", () => {
    expect(tokensAlergia("Penicilina, AINES; ninguna")).toEqual(["penicilina", "aines"]);
  });

  test("cruce directo por nombre", () => {
    expect(alergiasQueCruzan("penicilina", "Penicilina G sódica")).toEqual(["penicilina"]);
    expect(alergiasQueCruzan("ibuprofeno", "Paracetamol 500 mg")).toEqual([]);
  });

  test("mensaje vacío si no hay cruce", () => {
    expect(mensajeAlertaAlergia([])).toBe("");
    expect(mensajeAlertaAlergia(["penicilina"])).toMatch(/penicilina/);
  });
});

describe("familias de alergia", () => {
  test("Penicilina + Amoxicilina (principio activo) → roja", () => {
    const r = evaluarAlergiaMedicamento("Penicilina", { nombre: "Amoxicilina 500 mg", principio_activo: "Amoxicilina" });
    expect(r.nivel).toBe("roja");
    expect(r.mensaje).toMatch(/penicilina/i);
  });

  test("penicilina + Clamoxin (amoxicilina/clavulánico) → roja aunque el nombre sea comercial", () => {
    const r = evaluarAlergiaMedicamento("penicilina", {
      nombre: "Clamoxin 875/125",
      principio_activo: "AMOXICILINA / ÁCIDO CLAVULÁNICO",
    });
    expect(r.nivel).toBe("roja");
  });

  test("renglón escrito a mano con solo el principio activo", () => {
    expect(evaluarAlergiaMedicamento("Penicilina", "amoxicilina 500").nivel).toBe("roja");
    expect(evaluarAlergiaMedicamento("Penicilina", "Ampicilina").nivel).toBe("roja");
  });

  test("Penicilina + Cefalexina → precaución (no roja)", () => {
    const r = evaluarAlergiaMedicamento("Penicilina", { nombre: "Cefalexina 500 mg", principio_activo: "Cefalexina" });
    expect(r.nivel).toBe("precaucion");
    expect(r.mensaje).toMatch(/cruzada/i);
  });

  test("«Ninguna» no alerta", () => {
    expect(evaluarAlergiaMedicamento("Ninguna", { nombre: "Amoxicilina 500 mg", principio_activo: "Amoxicilina" }).nivel).toBeNull();
    expect(evaluarAlergiaMedicamento("", "Amoxicilina").nivel).toBeNull();
  });

  test("sulfonamidas: sulfas ↔ sulfametoxazol", () => {
    expect(evaluarAlergiaMedicamento("sulfas", "Trimetoprima / Sulfametoxazol").nivel).toBe("roja");
  });

  test("AINEs: clase completa roja; un AINE concreto → roja para sí mismo y precaución para otro", () => {
    expect(evaluarAlergiaMedicamento("AINES", "Naproxeno sódico 550 mg").nivel).toBe("roja");
    expect(evaluarAlergiaMedicamento("ibuprofeno", "Ibuprofeno 400 mg").nivel).toBe("roja");
    expect(evaluarAlergiaMedicamento("ibuprofeno", "Naproxeno 250 mg").nivel).toBe("precaucion");
    expect(evaluarAlergiaMedicamento("ibuprofeno", "Paracetamol 500 mg").nivel).toBeNull();
  });

  test("no inventa cruces: sulfato ferroso no es sulfonamida", () => {
    expect(evaluarAlergiaMedicamento("sulfas", "Sulfato ferroso 200 mg").nivel).toBeNull();
    expect(evaluarAlergiaMedicamento("sulfato", "Sulfametoxazol").nivel).toBeNull();
  });

  test("renglones con alerta roja sin confirmar", () => {
    const filas = [
      { medicamento: "Amoxicilina 500", alergia_confirmada: false },
      { medicamento: "Ampicilina", alergia_confirmada: true },
      { medicamento: "Paracetamol" },
    ];
    expect(renglonesConAlergiaSinConfirmar("Penicilina", filas)).toHaveLength(1);
  });
});
