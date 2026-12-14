import { festivoMedico, resumenCorteMensual, salarioMedicoDelMes } from "./corteMedico";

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

  test("diciembre 2026 no es el mes completo: el 25 el médico no pasa", () => {
    const r = salarioMedicoDelMes({ salarioMensual: 12000, mes: "2026-12" });
    expect(r.esCompleto).toBe(false);
    expect(r.horario).toBe(27);
    expect(r.trabaja).toBe(26);
    expect(r.noPasa.map((f) => f.fecha)).toEqual(["2026-12-25"]);
    expect(r.salario).toBe(11555.56);
    expect(festivoMedico("2026-12-25")?.nombre).toBe("Navidad");
  });

  test("si entró el 14 de diciembre, solo cuentan sus días desde ahí", () => {
    const r = salarioMedicoDelMes({ salarioMensual: 12000, mes: "2026-12", desde: "2026-12-14" });
    expect(r.horario).toBe(27);
    expect(r.antesIngreso).toBe(11);
    expect(r.trabaja).toBe(15);
    expect(r.noPasa.map((f) => f.fecha)).toEqual(["2026-12-25"]);
    expect(r.ingreso).toBe("2026-12-14");
    expect(r.esCompleto).toBe(false);
    expect(r.salario).toBe(6666.67);
    const c = resumenCorteMensual({ salario: 12000, precioConsulta: 80, mes: "2026-12-01", fechaIngreso: "2026-12-14", dias: [] });
    expect(c.salario).toBe(6666.67);
    expect(c.consultasParaCubrir).toBe(84);
  });

  test("una fecha de ingreso de un mes anterior no recorta el mes", () => {
    const r = salarioMedicoDelMes({ salarioMensual: 12000, mes: "2026-08", desde: "2026-07-01" });
    expect(r.ingreso).toBeNull();
    expect(r.salario).toBe(12000);
  });

  test("antes del mes de ingreso el salario es cero", () => {
    const r = salarioMedicoDelMes({ salarioMensual: 12000, mes: "2026-11", desde: "2026-12-14" });
    expect(r.trabaja).toBe(0);
    expect(r.salario).toBe(0);
  });

  test("el 1 de enero tampoco entra, aunque caiga en su horario", () => {
    expect(festivoMedico("2027-01-01")?.nombre).toBe("Año Nuevo");
    const r = salarioMedicoDelMes({ salarioMensual: 12000, mes: "2027-01" });
    expect(r.noPasa.map((f) => f.fecha)).toEqual(["2027-01-01"]);
    expect(r.salario).toBeLessThan(12000);
  });

  test("un mes sin festivo entre semana se queda en los $12,000", () => {
    const r = salarioMedicoDelMes({ salarioMensual: 12000, mes: "2026-08" });
    expect(r.noPasa).toEqual([]);
    expect(r.salario).toBe(12000);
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
