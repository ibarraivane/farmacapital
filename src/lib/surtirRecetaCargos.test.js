import {
  cargosProcedimientoPendientes,
  encontrarCitaCargosParaReceta,
  totalCargos,
} from "./surtirRecetaCargos";

test("filtra solo procedimientos pendientes", () => {
  const list = [
    { id: 1, estado: "pendiente", tipo: "procedimiento", precio: 300 },
    { id: 2, estado: "cobrado", tipo: "procedimiento", precio: 100 },
    { id: 3, estado: "pendiente", tipo: "consulta", precio: 200 },
    { id: 4, estado: "pendiente", precio: 150 },
  ];
  expect(cargosProcedimientoPendientes(list).map((g) => g.id)).toEqual([1, 4]);
  expect(totalCargos(list)).toBe(450);
});

test("encuentra cargos por cita_id o por teléfono", () => {
  const filas = [
    { cita_id: 10, telefono: "525512345678", cargos: [{ id: 1 }], cliente: { id: 5 } },
    { cita_id: 11, telefono: "5511111111", cargos: [{ id: 2 }], cliente: { id: 6 } },
  ];
  expect(encontrarCitaCargosParaReceta(filas, { cita_id: 10 })?.cliente.id).toBe(5);
  expect(encontrarCitaCargosParaReceta(filas, { paciente_telefono: "5511111111" })?.cita_id).toBe(11);
  expect(encontrarCitaCargosParaReceta(filas, { cita_id: 99 })).toBeNull();
});
