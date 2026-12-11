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
      return Promise.resolve({ data: { success: true, total: 500, salidas: [{ id: 9, tipo: "pago_proveedor", monto: 500, proveedor: "Nadro", concepto: "6093298897", registro: "Raquel" }],
        sin_ticket: [{ id: 9, tipo: "pago_proveedor", monto: 500, proveedor: "Nadro", concepto: "6093298897", created_at: "2026-12-10T15:00:00Z", registro: "Raquel" }] }, error: null });
    }
    if (fn === "empleado_registrar_salida_caja") return Promise.resolve({ data: { success: true, salida: { id: 10, monto: 120 } }, error: null });
    if (fn === "recepcion_registrar_pago") return Promise.resolve({ data: { success: true, salida: { monto: 622.05 } }, error: null });
    if (fn === "admin_ajustar_corte") {
      return Promise.resolve({ data: { success: true, diferencia_ajustada: -3.71, ajustes: [{ id: 1, tipo: "pago_proveedor", monto: 1146.29, efecto: 1146.29, descripcion: "Pago a Tenorio", registro: "Iván" }] }, error: null });
    }
    return Promise.resolve({ data: { success: true }, error: null });
  });
});

test("salida de efectivo: pide proveedor, folio y manda el pago", async () => {
  const onClose = jest.fn();
  render(<SalidaCajaModal open onClose={onClose} />);
  expect(await screen.findByText(/SALIDAS DE ESTE TURNO/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Monto"), { target: { value: "120" } });
  fireEvent.click(screen.getByText("Registrar salida"));
  expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/proveedor/), "warning");
  fireEvent.change(screen.getByLabelText("Proveedor"), { target: { value: "Fanasa" } });
  fireEvent.click(screen.getByText("Registrar salida"));
  expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/factura|folio/i), "warning");
  fireEvent.change(screen.getByLabelText("Concepto"), { target: { value: "F-991122" } });
  fireEvent.click(screen.getByText("Registrar salida"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("empleado_registrar_salida_caja", {
    p_session_token: "tok", p_salida: { tipo: "pago_proveedor", monto: 120, proveedor: "Fanasa", concepto: "F-991122", categoria: null },
  }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
});

test("recibir: ligar el ticket a una salida previa del mismo folio", async () => {
  const onClose = jest.fn();
  render(<PagoTicketModal ticket={{ id: 279, proveedor: "Nadro", folio: "6093298897", total: 500.5 }} onClose={onClose} />);
  await waitFor(() => expect(screen.getByText(/Ya hay una salida por la factura/)).toBeInTheDocument());
  fireEvent.click(screen.getByText("Guardar"));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("recepcion_registrar_pago", {
    p_session_token: "tok", p_recepcion_id: 279, p_metodo: "salida_previa", p_monto: null, p_salida_id: 9,
  }));
});

test("recibir: no deja crear otra salida si es el mismo folio", async () => {
  render(<PagoTicketModal ticket={{ id: 283, proveedor: "Nadro", folio: "6093298897", total: 2090.07 }} onClose={() => {}} />);
  await waitFor(() => expect(screen.getByText(/Ya hay una salida por la factura/)).toBeInTheDocument());
  const efectivo = screen.getByText("Efectivo de la caja, ahora").closest("label").querySelector("input");
  expect(efectivo).toBeDisabled();
  fireEvent.click(screen.getByText(/Sí es otra factura distinta/));
  expect(efectivo).not.toBeDisabled();
});

test("recibir: otra factura del mismo proveedor no se bloquea", async () => {
  render(<PagoTicketModal ticket={{ id: 284, proveedor: "Nadro", folio: "8888888888", total: 500 }} onClose={() => {}} />);
  await waitFor(() => expect(screen.getByText("Efectivo de la caja, ahora")).toBeInTheDocument());
  expect(screen.queryByText(/Ya hay una salida por la factura/)).not.toBeInTheDocument();
  const efectivo = screen.getByText("Efectivo de la caja, ahora").closest("label").querySelector("input");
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
