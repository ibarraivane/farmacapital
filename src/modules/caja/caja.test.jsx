import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SalidaCajaModal from "./SalidaCajaModal";
import AjustesCorteModal from "./AjustesCorteModal";
import PagoTicketModal from "../recepcion/PagoTicketModal";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("../../ui", () => ({
  showToast: jest.fn(),
  Modal: ({ open, title, children }) => (open ? <div role="dialog" aria-label={title}>{children}</div> : null),
}));
const { supabase } = require("../../supabase");
const { showToast } = require("../../ui");

beforeEach(() => {
  sessionStorage.setItem("farmacapital_session_token", "tok");
  supabase.rpc.mockImplementation((fn) => {
    if (fn === "empleado_salidas_caja") {
      return Promise.resolve({ data: { success: true, total: 500, salidas: [{ id: 9, tipo: "pago_proveedor", monto: 500, proveedor: "Nadro", registro: "Raquel" }],
        sin_ticket: [{ id: 9, tipo: "pago_proveedor", monto: 500, proveedor: "Nadro", created_at: "2026-12-10T15:00:00Z", registro: "Raquel" }] }, error: null });
    }
    if (fn === "empleado_registrar_salida_caja") return Promise.resolve({ data: { success: true, salida: { id: 10, monto: 120 } }, error: null });
    if (fn === "recepcion_registrar_pago") return Promise.resolve({ data: { success: true, salida: { monto: 622.05 } }, error: null });
    if (fn === "admin_ajustar_corte") {
      return Promise.resolve({ data: { success: true, diferencia_ajustada: -3.71, ajustes: [{ id: 1, tipo: "pago_proveedor", monto: 1146.29, efecto: 1146.29, descripcion: "Pago a Tenorio", registro: "Iván" }] }, error: null });
    }
    return Promise.resolve({ data: { success: true }, error: null });
  });
});

test("salida de efectivo: pide proveedor y manda el pago", async () => {
  const onClose = jest.fn();
  render(<SalidaCajaModal open onClose={onClose} />);
  expect(await screen.findByText(/SALIDAS DE ESTE TURNO/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Monto"), { target: { value: "120" } });
  fireEvent.click(screen.getByText("Registrar salida"));
  expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/proveedor/), "warning");
  fireEvent.change(screen.getByLabelText("Proveedor"), { target: { value: "Fanasa" } });
  fireEvent.click(screen.getByText("Registrar salida"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("empleado_registrar_salida_caja", {
    p_session_token: "tok", p_salida: { tipo: "pago_proveedor", monto: 120, proveedor: "Fanasa", concepto: null, categoria: null },
  }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});

test("recibir: ligar el ticket a una salida previa", async () => {
  const onClose = jest.fn();
  // Monto ±$1 de la salida mock ($500) → sugiere y preselecciona salida_previa.
  render(<PagoTicketModal ticket={{ id: 279, proveedor: "Nadro", total: 500.5 }} onClose={onClose} />);
  await waitFor(() => expect(screen.getByText(/Ya hay una salida/)).toBeInTheDocument());
  fireEvent.click(screen.getByText("Guardar"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("recepcion_registrar_pago", {
    p_session_token: "tok", p_recepcion_id: 279, p_metodo: "salida_previa", p_monto: null, p_salida_id: 9,
  }));
});

test("recibir: no deja crear otra salida si ya hay una del mismo proveedor y monto", async () => {
  render(<PagoTicketModal ticket={{ id: 283, proveedor: "Nadro", total: 500 }} onClose={() => {}} />);
  await waitFor(() => expect(screen.getByText(/Ya hay una salida/)).toBeInTheDocument());
  const efectivo = screen.getByText("Efectivo de la caja, ahora").closest("label").querySelector("input");
  expect(efectivo).toBeDisabled();
  fireEvent.click(screen.getByText(/Sí fue otro pago distinto/));
  expect(efectivo).not.toBeDisabled();
});

test("ajustes al corte: registrada → ajustada", async () => {
  const corte = { id: 221, cajero: "Raquel", turno: "matutino", diferencia: -1150, diferencia_ajustada: -1150, ajustes: [] };
  render(<AjustesCorteModal corte={corte} onClose={() => {}} />);
  fireEvent.change(screen.getByLabelText("Monto del ajuste"), { target: { value: "1146.29" } });
  expect(screen.getByText(/queda en/)).toHaveTextContent("−$3.71");
  fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "Pago a Tenorio" } });
  fireEvent.click(screen.getByText("Agregar ajuste"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("admin_ajustar_corte", expect.objectContaining({
    p_corte_id: 221, p_ajuste: expect.objectContaining({ tipo: "pago_proveedor", monto: 1146.29 }),
  })));
  expect(await screen.findByText("Pago a Tenorio", { exact: false })).toBeInTheDocument();
});
