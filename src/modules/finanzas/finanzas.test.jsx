import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import EstadoResultados from "./EstadoResultados";
import GastosFijosPanel from "./GastosFijosPanel";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("../../reportes/excelEstadoResultados", () => ({ descargarEstadoExcel: jest.fn(() => Promise.resolve()) }));
jest.mock("../../ui", () => ({
  showToast: jest.fn(),
  Box: ({ children }) => <div>{children}</div>,
  Btn: ({ children, onClick, dis }) => <button type="button" onClick={onClick} disabled={dis}>{children}</button>,
}));

const { supabase } = require("../../supabase");

const ER = {
  success: true,
  meta: { anio: 2026, mes: 11, desde: "2026-11-01", hasta: "2026-11-30", parcial: false, prev_desde: "2026-10-01", prev_hasta: "2026-10-31", primer_mes: "2026-08", generado_por: "Iván" },
  actual: {
    tickets: 687, ventas_brutas: 82750.5, devoluciones: 908, costo_vendido: 57111.8, comisiones_servicio: 224.67,
    gastos_operacion: [{ categoria: "nomina", monto: 12000, n: 8 }],
    extra_ventas: 141000, extra_costo: 116274, extra_gastos: 0,
    flujo: { entro_ventas: 222842.5, entro_comisiones: 224.67, compras: 72126.77, compras_n: 58, nomina: 12000, otros_gastos: 0 },
    costo_corregido_n: 175, costo_corregido_dif: 48714.74,
  },
  anterior: { tickets: 639, ventas_brutas: 44682.5, devoluciones: 832, costo_vendido: 28950.2, gastos_operacion: [{ categoria: "nomina", monto: 15000 }], flujo: {} },
  extraordinarias: [{ pedido_id: 1414, fecha: "2026-11-04", total: 141000, costo: 116274, cliente: "", motivo: "Venta a Exkruthera" }],
  gastos_detalle: [],
  gastos_fijos_mes: 13799,
};

const FIJOS = {
  success: true, generados_ahora: 0, total_mensual: 13799,
  plantillas: [
    { id: 3, concepto: "ChatGPT Pro", categoria: "licencias", monto: 399, monto_usd: null, periodicidad: "mensual", dia: 1, fecha_inicio: "2026-12-01", activa: true, proxima: "2027-01-01", mensual_equivalente: 399 },
    { id: 1, concepto: "Raquel", categoria: "nomina", monto: 1500, periodicidad: "semanal", dia: 5, fecha_inicio: "2026-12-11", activa: true, proxima: "2026-12-11", mensual_equivalente: 6500 },
  ],
};

beforeEach(() => {
  sessionStorage.setItem("farmacapital_session_token", "tok");
  supabase.rpc.mockImplementation((fn) => {
    if (fn === "admin_estado_resultados_periodo") return Promise.resolve({ data: ER, error: null });
    if (fn === "admin_gastos_fijos_listar") return Promise.resolve({ data: FIJOS, error: null });
    if (fn === "admin_gastos_fijos_guardar") return Promise.resolve({ data: { success: true, plantilla: {} }, error: null });
    if (fn === "admin_gastos_fijos_eliminar") return Promise.resolve({ data: { success: true, gastos_quitados: 0 }, error: null });
    return Promise.resolve({ data: { success: true }, error: null });
  });
});

test("estado de resultados: renglones de contador, extraordinarias aparte y notas", async () => {
  render(<EstadoResultados />);
  expect(await screen.findByText(/^Estado de resultados ·/)).toBeInTheDocument();
  expect(screen.getByText(/1 al 30 de noviembre de 2026/)).toBeInTheDocument();
  expect(screen.getAllByText("$81,842.50").length).toBeGreaterThan(0); // ventas netas
  expect(screen.getByText("Utilidad de operación")).toBeInTheDocument();
  expect(screen.getByText("Ventas extraordinarias")).toBeInTheDocument();
  expect(screen.getAllByText("$37,681.37").length).toBeGreaterThan(0); // utilidad neta
  expect(screen.getByText(/175 ventas de piezas sueltas/)).toBeInTheDocument();
  expect(screen.getByText("Es venta normal")).toBeInTheDocument();
  expect(screen.getByText("¿Cómo leer este periodo?")).toBeInTheDocument();
  expect(screen.getByText("Recomendaciones")).toBeInTheDocument();
  const args = supabase.rpc.mock.calls.find((c) => c[0] === "admin_estado_resultados_periodo")[1];
  expect(args.p_session_token).toBe("tok");
});

test("gastos fijos: lista, editar precio aplicando al mes, pausar y borrar", async () => {
  const confirm = jest.fn((t, m, run) => run());
  render(<GastosFijosPanel showConfirm={confirm} />);
  expect(await screen.findByText("ChatGPT Pro")).toBeInTheDocument();
  expect(screen.getByText("Cada viernes")).toBeInTheDocument();
  expect(screen.getByText("Día 1 de cada mes")).toBeInTheDocument();

  fireEvent.click(screen.getByLabelText("Editar ChatGPT Pro"));
  fireEvent.change(screen.getByLabelText("Monto en pesos"), { target: { value: "420" } });
  fireEvent.click(screen.getByText("Guardar cambios"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("admin_gastos_fijos_guardar", expect.anything()));
  const p = supabase.rpc.mock.calls.find((c) => c[0] === "admin_gastos_fijos_guardar")[1].p_plantilla;
  expect(p).toMatchObject({ id: 3, monto: 420, periodicidad: "mensual", dia: 1 });
  expect(p.aplicar_desde).toMatch(/^\d{4}-\d{2}-01$/);

  fireEvent.click(screen.getByLabelText("Pausar Raquel"));
  await waitFor(() => {
    const calls = supabase.rpc.mock.calls.filter((c) => c[0] === "admin_gastos_fijos_guardar");
    expect(calls[calls.length - 1][1].p_plantilla).toMatchObject({ id: 1, activa: false });
  });

  fireEvent.click(screen.getByLabelText("Borrar ChatGPT Pro"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("admin_gastos_fijos_eliminar", { p_session_token: "tok", p_id: 3, p_quitar_desde: null }));
});

test("estado de resultados: trimestre y descarga de lo que se ve", async () => {
  const { descargarEstadoExcel } = require("../../reportes/excelEstadoResultados");
  render(<EstadoResultados />);
  await screen.findByText(/Estado de resultados ·/);
  fireEvent.click(screen.getByRole("button", { name: "Trimestre" }));
  await waitFor(() => {
    const calls = supabase.rpc.mock.calls.filter((c) => c[0] === "admin_estado_resultados_periodo");
    expect(calls[calls.length - 1][1]).toMatchObject({ p_tipo: "trimestre", p_num: 4 });
  });
  fireEvent.click(screen.getByRole("button", { name: "Año" }));
  await waitFor(() => {
    const calls = supabase.rpc.mock.calls.filter((c) => c[0] === "admin_estado_resultados_periodo");
    expect(calls[calls.length - 1][1]).toMatchObject({ p_tipo: "anio" });
  });
  fireEvent.click(screen.getByRole("button", { name: /Descargar Excel/ }));
  await waitFor(() => expect(descargarEstadoExcel).toHaveBeenCalled());
  expect(descargarEstadoExcel.mock.calls[0][0].periodo).toMatchObject({ tipo: "anio" });
});
