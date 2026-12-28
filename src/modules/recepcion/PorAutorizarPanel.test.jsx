import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PorAutorizarPanel from "./PorAutorizarPanel";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
jest.mock("../../ui", () => ({ showToast: jest.fn() }));

const { supabase } = require("../../supabase");

const TICKET = {
  id: 281, proveedor: "Nadro", folio: "454338", total_ticket: 86, creado_at: "2026-12-10T16:42:00Z", capturo: "Rosa",
  items: [
    {
      id: 11, producto_id: 485, nombre: "Tarmin 2 mg/12", cantidad: 10, fecha_caducidad: "2027-11-01", costo: 8.6,
      en_inventario: false, revision_estado: "pendiente", costo_compra_anterior: 6.22, cantidad_usual: 10,
      producto: { id: 485, nombre: "Tarmin 2 mg/12", tipo: "generico", precio: 16, costo: 6.22 },
    },
  ],
};

beforeEach(() => {
  sessionStorage.setItem("farmacapital_session_token", "tok");
  supabase.from.mockImplementation(() => ({ select: () => ({ in: () => Promise.resolve({ data: [], error: null }) }) }));
  supabase.rpc.mockImplementation((fn) => {
    if (fn === "admin_recepcion_por_autorizar") return Promise.resolve({ data: [TICKET], error: null });
    if (fn === "admin_recepcion_autorizar_item") return Promise.resolve({ data: { success: true, precio: 19 }, error: null });
    return Promise.resolve({ data: null, error: null });
  });
});

test("muestra el renglón en una línea con margen antes → nuevo y la alerta de costo", async () => {
  render(<PorAutorizarPanel />);
  expect(await screen.findByText("Tarmin 2 mg/12")).toBeInTheDocument();
  expect(screen.getByText(/Costo \+38%/)).toBeInTheDocument();
  expect(screen.getByText("61%")).toBeInTheDocument(); // antes: 16 vs 6.22
  expect(screen.getByText("46%")).toBeInTheDocument(); // nuevo: 16 vs 8.60
  expect(screen.getByLabelText("Precio final")).toHaveValue("16");
  expect(screen.getByLabelText("Caducidad MM/AAAA")).toHaveValue("11/2027");
});

test("al cambiar el precio final se recalcula el margen y se manda solo lo que cambió", async () => {
  render(<PorAutorizarPanel />);
  const precio = await screen.findByLabelText("Precio final");
  fireEvent.change(precio, { target: { value: "19" } });
  expect(screen.getByText("55%")).toBeInTheDocument(); // (19 - 8.60) / 19
  fireEvent.change(screen.getByLabelText("Caducidad MM/AAAA"), { target: { value: "12/2027" } });
  fireEvent.click(screen.getByRole("button", { name: "✓ Autorizar" }));
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("admin_recepcion_autorizar_item", {
    p_session_token: "tok",
    p_item_id: 11,
    p_cambios: { fecha_caducidad: "2027-12-01", precio: 19 },
  }));
  expect(await screen.findByText("✓ Autorizado")).toBeInTheDocument();
});

test("sin pendientes muestra 'Todo autorizado'", async () => {
  supabase.rpc.mockImplementation(() => Promise.resolve({ data: [], error: null }));
  render(<PorAutorizarPanel />);
  expect(await screen.findByText("Todo autorizado")).toBeInTheDocument();
});

test("producto nuevo sin compra anterior: guion en Compra ant. y en margen antes", async () => {
  const nuevo = {
    ...TICKET.items[0], id: 12, nombre: "Melox Plus cereza", costo: 128.79, costo_compra_anterior: null, cantidad_usual: null,
    producto: { id: 20737, nombre: "Melox Plus cereza", tipo: "marca", precio: 161, costo: 128.79 },
  };
  supabase.rpc.mockImplementation(() => Promise.resolve({ data: [{ ...TICKET, items: [nuevo] }], error: null }));
  render(<PorAutorizarPanel />);
  const celdas = (await screen.findByText("Melox Plus cereza")).closest("tr").querySelectorAll("td");
  expect(celdas[5]).toHaveTextContent(/^—$/);
  expect(celdas[7]).toHaveTextContent(/^— → 20%$/);
});
