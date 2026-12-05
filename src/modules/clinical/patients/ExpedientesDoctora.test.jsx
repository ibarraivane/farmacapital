import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ExpedientesDoctora from "./ExpedientesDoctora";
import { supabase } from "../../../supabase";

jest.mock("../../../supabase", () => ({
  supabase: { rpc: jest.fn(), from: jest.fn() },
}));

const CON_ID = { telefono: "525537275035", nombre: "Ivan ibarra", ultima: "2026-07-30", primera: "2026-04-19", n: 2, n_completadas: 2, cliente_id: 41 };
const LEGADO = { telefono: "525599998888", nombre: "Paciente Viejo", ultima: "2026-06-01", primera: "2026-06-01", n: 1, n_completadas: 1, cliente_id: null };

beforeEach(() => {
  sessionStorage.clear();
  sessionStorage.setItem("farmacapital_session_token", "tok");
  supabase.rpc.mockImplementation((name) => {
    if (name === "empleado_listar_pacientes_expedientes") return Promise.resolve({ data: [CON_ID, LEGADO], error: null });
    if (name === "medico_resolver_cliente_expediente") return Promise.resolve({ data: { success: true, cliente_id: 77 }, error: null });
    return Promise.resolve({ data: null, error: null });
  });
});

test("«Ver expediente» navega a la página completa, sin popup", async () => {
  const onNavigate = jest.fn();
  render(<ExpedientesDoctora onNavigate={onNavigate} />);
  await screen.findByText("Ivan ibarra");
  fireEvent.click(screen.getAllByRole("button", { name: /Ver expediente/i })[0]);
  await waitFor(() => expect(onNavigate).toHaveBeenCalledWith("expediente", { clienteId: 41 }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(supabase.rpc).not.toHaveBeenCalledWith("medico_resolver_cliente_expediente", expect.anything());
});

test("un paciente viejo solo con teléfono se resuelve a su cliente_id", async () => {
  const onNavigate = jest.fn();
  render(<ExpedientesDoctora onNavigate={onNavigate} />);
  await screen.findByText("Paciente Viejo");
  fireEvent.click(screen.getAllByRole("button", { name: /Ver expediente/i })[1]);
  await waitFor(() => expect(onNavigate).toHaveBeenCalledWith("expediente", { clienteId: 77 }));
  expect(supabase.rpc).toHaveBeenCalledWith(
    "medico_resolver_cliente_expediente",
    expect.objectContaining({ p_telefono: "525599998888" })
  );
});

test("la búsqueda se conserva al volver de la página", async () => {
  const { unmount } = render(<ExpedientesDoctora onNavigate={jest.fn()} />);
  await screen.findByText("Ivan ibarra");
  fireEvent.change(screen.getByPlaceholderText(/Buscar por nombre/i), { target: { value: "Viejo" } });
  expect(screen.queryByText("Ivan ibarra")).toBeNull();
  unmount();

  render(<ExpedientesDoctora onNavigate={jest.fn()} />);
  await screen.findByText("Paciente Viejo");
  expect(screen.getByPlaceholderText(/Buscar por nombre/i)).toHaveValue("Viejo");
  expect(screen.queryByText("Ivan ibarra")).toBeNull();
});

test("admin ve botones Borrar; médico no", async () => {
  const { unmount } = render(<ExpedientesDoctora usuario={{ rol: "admin" }} onNavigate={jest.fn()} />);
  await screen.findByText("Ivan ibarra");
  expect(screen.getAllByRole("button", { name: /^Borrar$/i }).length).toBeGreaterThan(0);
  unmount();

  render(<ExpedientesDoctora usuario={{ rol: "medico" }} onNavigate={jest.fn()} />);
  await screen.findByText("Ivan ibarra");
  expect(screen.queryByRole("button", { name: /^Borrar$/i })).toBeNull();
});
