import { descargarEstadoExcel } from "./excelEstadoResultados";
import { lineasEstado, interpretarEstado } from "../lib/estadoResultados";

test("genera el Excel del periodo que se ve, con nombre limpio", async () => {
  global.URL.createObjectURL = jest.fn(() => "blob:x");
  global.URL.revokeObjectURL = jest.fn();
  const clicks = [];
  const orig = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function click() { clicks.push(this.download); };
  const actual = { tickets: 10, ventas_brutas: 1000, devoluciones: 0, costo_vendido: 600, comisiones_servicio: 5,
    gastos_operacion: [{ categoria: "nomina", monto: 200 }], flujo: { entro_ventas: 1000, entro_comisiones: 5, compras: 700, compras_n: 2, nomina: 200, otros_gastos: 0 } };
  const meta = { tipo: "trimestre", desde: "2026-07-01", hasta: "2026-09-30", prev_desde: "2026-04-01", prev_hasta: "2026-06-30", parcial: false, dias: 92, dias_periodo: 92 };
  const data = { meta, actual, anterior: {}, gastos_detalle: [{ fecha: "2026-09-04", concepto: "Raquel", categoria: "nomina", monto: 200 }], extraordinarias: [] };
  await descargarEstadoExcel({
    periodo: { tipo: "trimestre", anio: 2026, num: 3 },
    data,
    estado: lineasEstado(actual, {}),
    lectura: interpretarEstado(actual, {}, meta),
  });
  HTMLAnchorElement.prototype.click = orig;
  expect(clicks).toEqual(["Estado de resultados - 3er trimestre 2026 jul-sep.xlsx"]);
  expect(global.URL.createObjectURL).toHaveBeenCalled();
  const blob = global.URL.createObjectURL.mock.calls[0][0];
  expect(blob.size).toBeGreaterThan(5000);
});
