import { puedeCancelarCitaCaja, esCitaNoShow } from "./citasAgenda";

const base = {
  id: 1,
  nombre: "Ivan",
  estado: "agendada",
  pago_estado: "pendiente",
  pedido_consulta_id: null,
  fecha: "2026-07-29",
  hora: "13:00",
};

describe("cancelar cita en caja", () => {
  test("cita pagada no se cancela", () => {
    expect(puedeCancelarCitaCaja({ ...base, pago_estado: "pagada" })).toBe(false);
  });

  test("cita de un día anterior sin pago sí se puede cancelar (no-show)", () => {
    const cita = { ...base };
    expect(puedeCancelarCitaCaja(cita)).toBe(true);
    expect(esCitaNoShow(cita, 10, Date.parse("2026-08-19T21:00:00"))).toBe(true);
  });

  test("cita futura: se puede cancelar, todavía no es no-show", () => {
    const cita = { ...base, fecha: "2026-12-01", hora: "10:00" };
    expect(puedeCancelarCitaCaja(cita)).toBe(true);
    expect(esCitaNoShow(cita, 10, Date.parse("2026-08-19T12:00:00"))).toBe(false);
  });

  test("hoy, 11 min después de la hora: no-show", () => {
    const cita = { ...base, fecha: "2026-08-19", hora: "13:00" };
    const now = Date.parse("2026-08-19T13:11:00");
    expect(esCitaNoShow(cita, 10, now)).toBe(true);
  });

  test("hoy, 5 min después: aún no es no-show, pero sí se puede cancelar", () => {
    const cita = { ...base, fecha: "2026-08-19", hora: "13:00" };
    const now = Date.parse("2026-08-19T13:05:00");
    expect(puedeCancelarCitaCaja(cita)).toBe(true);
    expect(esCitaNoShow(cita, 10, now)).toBe(false);
  });
});

import {
  horariosDisponiblesCita,
  motivoSinHorariosCita,
  normalizarHoraCita,
  rejillaHorariosCita,
  HORARIOS_CITA_SABADO,
  HORARIOS_CITA_SEMANA,
} from "./citasAgenda";

describe("horarios disponibles consultorio", () => {
  test("sin fecha no ofrece slots (hay que elegir día)", () => {
    expect(horariosDisponiblesCita("")).toEqual([]);
    expect(motivoSinHorariosCita("")).toMatch(/fecha/i);
  });

  test("el 25 de diciembre y el 1 de enero el médico no pasa; la farmacia sí", () => {
    expect(rejillaHorariosCita("2026-12-25")).toEqual([]);
    expect(horariosDisponiblesCita("2026-12-25")).toEqual([]);
    expect(motivoSinHorariosCita("2026-12-25")).toMatch(/Navidad/);
    expect(motivoSinHorariosCita("2026-12-25")).toMatch(/farmacia sí abre/);
    expect(rejillaHorariosCita("2027-01-01")).toEqual([]);
    expect(motivoSinHorariosCita("2027-01-01")).toMatch(/Año Nuevo/);
  });

  test("domingo cerrado", () => {
    // 2026-12-20 es domingo
    expect(rejillaHorariosCita("2026-12-20")).toEqual([]);
    expect(horariosDisponiblesCita("2026-12-20")).toEqual([]);
    expect(motivoSinHorariosCita("2026-12-20")).toMatch(/Domingo/i);
  });

  test("sábado sigue el turno del médico (08:00 a 15:00)", () => {
    // 2026-12-19 es sábado
    expect(rejillaHorariosCita("2026-12-19")).toEqual(HORARIOS_CITA_SABADO);
    expect(horariosDisponiblesCita("2026-12-19")).toEqual(HORARIOS_CITA_SABADO);
    expect(HORARIOS_CITA_SABADO[0]).toBe("08:00");
    expect(HORARIOS_CITA_SABADO.at(-1)).toBe("14:30");
    expect(HORARIOS_CITA_SABADO).not.toContain("15:00");
    expect(HORARIOS_CITA_SABADO.some((h) => h >= "15:00")).toBe(false);
  });

  test("entre semana el médico atiende de 15:00 a 22:30", () => {
    // 2026-12-14 es lunes
    expect(rejillaHorariosCita("2026-12-14")).toEqual(HORARIOS_CITA_SEMANA);
    expect(horariosDisponiblesCita("2026-12-14")).toEqual(HORARIOS_CITA_SEMANA);
    expect(rejillaHorariosCita("2026-12-14")[0]).toBe("15:00");
    expect(rejillaHorariosCita("2026-12-14").at(-1)).toBe("22:00");
    expect(rejillaHorariosCita("2026-12-14")).not.toContain("09:00");
    expect(rejillaHorariosCita("2026-12-14")).not.toContain("14:00");
    expect(rejillaHorariosCita("2026-12-14")).not.toContain("22:30");
  });

  test("normaliza hora con segundos", () => {
    expect(normalizarHoraCita("09:00:00")).toBe("09:00");
    expect(normalizarHoraCita("9:30")).toBe("09:30");
  });
});
