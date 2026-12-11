import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CorteDetalleVista from "./CorteDetalleVista";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("../../ui", () => ({
  showToast: jest.fn(),
  Modal: ({ open, title, children }) => (open ? <div role="dialog" aria-label={title}>{children}</div> : null),
  ConfirmDialog: ({ open, titulo, onConfirm }) => (open ? <button type="button" onClick={onConfirm}>Confirmar {titulo}</button> : null),
}));
const mockTabProps = [];
jest.mock("../../TransaccionesTab", () => (props) => {
  mockTabProps.push(props);
  return <button type="button" onClick={() => props.onCambio()}>simular cambio de venta</button>;
});
const { supabase } = require("../../supabase");
const { showToast } = require("../../ui");

const detalle = (cambio) => ({
  success: true,
  corte: { id: 222, cajero: "Raquel", turno: "matutino", efectivo_sistema: 2659, tarjeta: 283, spei: 0, mercadopago: 0,
    diferencia: -1613, diferencia_ajustada: -0.1, efectivo_declarado: 12688, fondo_inicial: 11642 },
  actual: cambio
    ? { efectivo_sistema: 2311, tarjeta: 631, spei: 0, mercadopago: 0, diferencia: -1265, diferencia_ajustada: 347.9 }
    : { efectivo_sistema: 2659, tarjeta: 283, spei: 0, mercadopago: 0, diferencia: -1613, diferencia_ajustada: -0.1 },
  ventana: { inicio: "2026-12-09T14:06:00Z", fin: "2026-12-09T21:12:51Z", fuente: "bitacora" },
  cambio,
  ajustes: [{ id: 1, tipo: "pago_proveedor", efecto: 1612.9, descripcion: "Fanasa + Nadro" }],
  salidas: [{ id: 5, tipo: "pago_proveedor", monto: 300, proveedor: "Nadro", created_at: "2026-12-09T16:00:00Z", registro: "Raquel" }],
  devoluciones: [],
});

beforeEach(() => {
  mockTabProps.length = 0;
  sessionStorage.setItem("farmacapital_session_token", "tok");
  supabase.rpc.mockReset();
  showToast.mockReset();
});

test("abre el corte y pasa la ventana del turno a Transacciones", async () => {
  supabase.rpc.mockResolvedValue({ data: detalle(false), error: null });
  render(<CorteDetalleVista corteId={222} usuario={{ rol: "admin" }} onVolver={() => {}} />);
  expect(await screen.findByText("✓ Cuadra")).toBeInTheDocument();
  expect(supabase.rpc).toHaveBeenCalledWith("admin_corte_detalle", { p_session_token: "tok", p_corte_id: 222 });
  expect(screen.getByText("✓ Cuadra")).toBeInTheDocument();
  expect(screen.getByText(/Salidas de efectivo del turno/)).toBeInTheDocument();
  const props = mockTabProps[mockTabProps.length - 1];
  expect(props.rangoFijo).toEqual({ desde: "2026-12-09T14:06:00Z", hasta: "2026-12-09T21:12:51Z" });
  expect(screen.queryByText("Recalcular corte")).toBeNull();
});

test("si se corrigió algo, muestra la diferencia nueva y recalcula", async () => {
  supabase.rpc.mockImplementation((fn) => {
    if (fn === "admin_corte_detalle") return Promise.resolve({ data: detalle(true), error: null });
    if (fn === "admin_recalcular_corte") return Promise.resolve({ data: { success: true, cambio: true, diferencia_ajustada: 347.9 }, error: null });
    return Promise.resolve({ data: { success: true }, error: null });
  });
  render(<CorteDetalleVista corteId={222} usuario={{ rol: "admin" }} onVolver={() => {}} />);
  expect(await screen.findByText(/Con las ventas como están hoy/)).toBeInTheDocument();
  expect(screen.getByText("+$347.90")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Recalcular corte"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("admin_recalcular_corte", { p_session_token: "tok", p_corte_id: 222 }));
  await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/recalculado/), "success"));
});

test("corregir una venta en la tabla recalcula el corte solo", async () => {
  supabase.rpc.mockImplementation((fn) => {
    if (fn === "admin_corte_detalle") return Promise.resolve({ data: detalle(false), error: null });
    return Promise.resolve({ data: { success: true, cambio: false }, error: null });
  });
  render(<CorteDetalleVista corteId={222} usuario={{ rol: "admin" }} onVolver={() => {}} />);
  fireEvent.click(await screen.findByText("simular cambio de venta"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("admin_recalcular_corte", { p_session_token: "tok", p_corte_id: 222 }));
  expect(showToast).not.toHaveBeenCalledWith("El corte ya estaba al día.", "info");
});

test("sin permiso muestra el error del servidor", async () => {
  supabase.rpc.mockResolvedValue({ data: null, error: { message: "Requiere rol admin o gerente" } });
  render(<CorteDetalleVista corteId={222} usuario={{ rol: "vendedor" }} onVolver={() => {}} />);
  expect(await screen.findByText(/Requiere rol admin/)).toBeInTheDocument();
});
