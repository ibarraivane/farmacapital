import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import COFEPRISModule from "./COFEPRISModule";
import { supabase } from "./supabase";

jest.mock("./supabase", () => ({ supabase: { rpc: jest.fn() } }));

const venta = (extra) => ({
  id: 1, pedido_id: 12, created_at: "2026-12-16T23:52:04Z", medicamento: "Amoxicilina 500 mg",
  cantidad: 1, lote: "A1", caducidad: "2028-07-31", fecha_adquisicion: "2026-12-01", con_receta: false, ...extra,
});

beforeEach(() => {
  sessionStorage.setItem("farmacapital_session_token", "t");
  supabase.rpc.mockImplementation((fn, args) => {
    if (fn === "admin_cofepris_pendientes") return Promise.resolve({ data: [
      { id: 1, grupo: "Paso 1", titulo: "Revisar aviso", hecho: false },
      { id: 2, grupo: "Procedimientos (PNO)", titulo: "PNO 1. Elaboración de procedimientos", hecho: false },
    ], error: null });
    if (fn === "admin_cofepris_ventas") return Promise.resolve({ data: args.p_tipo === "antibiotico"
      ? [venta(), venta({ id: 2, medicamento: "Cefalexina 500 mg", con_receta: true, medico: "Dr. Prueba" })] : [], error: null });
    return Promise.resolve({ data: { success: true }, error: null });
  });
});

test("marca un pendiente y no mezcla los procedimientos", async () => {
  render(<COFEPRISModule />);
  const casilla = await screen.findByRole("checkbox", { name: /Revisar aviso/ });
  expect(screen.queryByText(/PNO 1\./)).not.toBeInTheDocument();
  fireEvent.click(casilla);
  await waitFor(() => expect(screen.getByText("1 de 1 listos")).toBeInTheDocument());
  expect(supabase.rpc).toHaveBeenCalledWith("admin_cofepris_marcar_pendiente", { p_session_token: "t", p_id: 1, p_hecho: true });
});

test("si no se guarda, el pendiente sigue abierto", async () => {
  render(<COFEPRISModule />);
  const casilla = await screen.findByRole("checkbox", { name: /Revisar aviso/ });
  supabase.rpc.mockResolvedValueOnce({ data: null, error: { message: "Sin conexión" } });
  fireEvent.click(casilla);
  await waitFor(() => expect(casilla).not.toBeDisabled());
  expect(casilla).not.toBeChecked();
});

test("los procedimientos traen su texto", async () => {
  render(<COFEPRISModule />);
  fireEvent.click(screen.getByRole("tab", { name: /Procedimientos/ }));
  expect(await screen.findByText(/Redactar objetivo, alcance/)).toBeInTheDocument();
});

test("antibióticos distingue ventas con y sin receta", async () => {
  render(<COFEPRISModule />);
  fireEvent.click(screen.getByRole("tab", { name: /Antibióticos/ }));
  expect(await screen.findByText("Amoxicilina 500 mg")).toBeInTheDocument();
  expect(screen.getAllByText("31/07/2028")).toHaveLength(2);
  fireEvent.click(screen.getByRole("checkbox", { name: /Solo sin receta/ }));
  expect(screen.queryByText("Cefalexina 500 mg")).not.toBeInTheDocument();
});

test("controlados no muestra antibióticos", async () => {
  render(<COFEPRISModule />);
  fireEvent.click(screen.getByRole("tab", { name: /Controlados/ }));
  expect(await screen.findByText(/Sin ventas de controlados/)).toBeInTheDocument();
});
