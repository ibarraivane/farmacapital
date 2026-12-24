import { avisoHorarioFiestas, textoHorarioFiesta, HORARIOS_FIESTAS, horarioAtencionTienda } from "./horarioFiestasPantalla";

test("el 24 marca hoy y mañana, y deja el 31 y el 1", () => {
  const aviso = avisoHorarioFiestas("2026-12-24");
  expect(aviso.hoy.horario).toBe("10:00 a 22:00");
  expect(aviso.dias.map((d) => [d.cuando, d.horario])).toEqual([
    ["Hoy", "10:00 a 22:00"],
    ["Mañana", "11:00 a 19:00"],
    ["31 de diciembre", "10:00 a 20:00"],
    ["1 de enero", "11:00 a 19:00"],
  ]);
});

test("el 25 el de hoy es 11 a 7", () => {
  const aviso = avisoHorarioFiestas("2026-12-25");
  expect(aviso.hoy.horario).toBe("11:00 a 19:00");
  expect(aviso.dias.find((d) => d.fecha === "2026-12-24").cuando).toBe("24 de diciembre");
});

test("entre el 26 y el 30 sigue el aviso, sin inventar el horario de hoy", () => {
  const aviso = avisoHorarioFiestas("2026-12-28");
  expect(aviso.hoy).toBeNull();
  expect(aviso.dias).toHaveLength(4);
});

test("fuera de fiestas no hay aviso", () => {
  expect(avisoHorarioFiestas("2026-12-23")).toBeNull();
  expect(avisoHorarioFiestas("2027-01-02")).toBeNull();
});

test("la tienda usa el horario de fiestas solo en esos días", () => {
  expect(horarioAtencionTienda("2026-12-24").textoCorto).toBe("10:00–22:00");
  expect(horarioAtencionTienda("2026-12-25").textoCorto).toBe("11:00–19:00");
  expect(horarioAtencionTienda("2026-12-28").textoCorto).toBe("8:00–22:30");
  expect(horarioAtencionTienda("2026-12-28").aviso.dias).toHaveLength(4);
  expect(horarioAtencionTienda("2026-12-20").aviso).toBeNull();
});

test("los cuatro horarios son los que pidió el mostrador", () => {
  expect(HORARIOS_FIESTAS.map(textoHorarioFiesta)).toEqual([
    "10:00 a 22:00",
    "11:00 a 19:00",
    "10:00 a 20:00",
    "11:00 a 19:00",
  ]);
});
