import { resumenCorteMensual } from "./corteMedico";

describe("corte mensual del médico", () => {
  test("a $80 el salario de $12,000 se cubre en la consulta 150", () => {
    const dias = [
      { fecha: "2026-12-01", consultas: 100, monto: 8000 },
      { fecha: "2026-12-02", consultas: 50, monto: 4000 },
      { fecha: "2026-12-03", consultas: 10, monto: 800 },
    ];
    const r = resumenCorteMensual({ salario: 12000, precioConsulta: 80, dias });
    expect(r.consultas).toBe(160);
    expect(r.monto).toBe(12800);
    expect(r.diaCubre).toBe("2026-12-02");
    expect(r.faltan).toBe(0);
    expect(r.extra).toBe(800);
    expect(r.mitadExtra).toBe(400);
    expect(r.consultasParaCubrir).toBe(150);
    expect(r.filas[1].cubre).toBe(true);
    expect(r.filas[2].acumulado).toBe(12800);
  });

  test("si el mes no alcanza, dice cuántas consultas faltan y no hay extra", () => {
    const r = resumenCorteMensual({
      salario: 12000,
      precioConsulta: 80,
      dias: [{ fecha: "2026-12-04", consultas: 2, monto: 160 }],
    });
    expect(r.diaCubre).toBeNull();
    expect(r.faltan).toBe(11840);
    expect(r.extra).toBe(0);
    expect(r.mitadExtra).toBe(0);
    expect(r.consultasFaltan).toBe(148);
  });

  test("sin salario no marca un día de cobertura", () => {
    const r = resumenCorteMensual({
      salario: 0,
      precioConsulta: 80,
      dias: [{ fecha: "2026-12-01", consultas: 1, monto: 80 }],
    });
    expect(r.diaCubre).toBeNull();
    expect(r.extra).toBe(80);
  });
});
