import { act, renderHook, waitFor } from "@testing-library/react";

const mockRpc = jest.fn();

jest.mock("../supabase", () => ({
  supabase: { rpc: (...args) => mockRpc(...args) },
}));

jest.mock("../utils/pedidosTiendaWeb", () => ({
  countPedidosTiendaPendientesHead: jest.fn(),
}));

// eslint-disable-next-line import/first
import useSidebarBadges from "./useSidebarBadges";
// eslint-disable-next-line import/first
import { avisarRecibirActualizado } from "../lib/recibirBadge";
// eslint-disable-next-line import/first
import { countPedidosTiendaPendientesHead } from "../utils/pedidosTiendaWeb";

const TICKETS = [
  { id: 1, proveedor: "Farmaceuticos Tenorio", renglones: 9, sin_confirmar: 9, estado: "borrador" },
  { id: 2, proveedor: "Nadro", renglones: 6, sin_confirmar: 2, estado: "borrador" },
  { id: 3, proveedor: "Ya recibido", renglones: 4, sin_confirmar: 0, sin_caducidad_anaquel: 0, estado: "borrador" },
];

function responder({ recibir = { data: TICKETS, error: null } } = {}) {
  mockRpc.mockImplementation((nombre) => {
    if (nombre === "recepcion_listar_abiertas") return Promise.resolve(recibir);
    return Promise.resolve({ data: 0, error: null });
  });
}

const llamadasRecibir = () => mockRpc.mock.calls.filter(([n]) => n === "recepcion_listar_abiertas");

beforeEach(() => {
  mockRpc.mockReset();
  // CRA activa resetMocks: la implementación se vuelve a poner en cada prueba.
  countPedidosTiendaPendientesHead.mockResolvedValue({ count: 0, error: null });
  sessionStorage.setItem("farmacapital_session_token", "tok-123");
});

afterEach(() => {
  sessionStorage.clear();
});

test("cuenta los tickets de Recibir con cajas pendientes y los marca críticos (rojo)", async () => {
  responder();
  const { result } = renderHook(() => useSidebarBadges("pos", { incluirRecibir: true }));
  await waitFor(() => expect(result.current.counts.recibir).toBe(2));
  expect(result.current.critical.recibir).toBe(true);
  expect(llamadasRecibir()[0][1]).toEqual({ p_session_token: "tok-123" });
});

test("un perfil sin Recibir (doctora) no consulta la cola y no muestra burbuja", async () => {
  responder();
  const { result } = renderHook(() => useSidebarBadges("pos", { incluirRecibir: false }));
  await waitFor(() => expect(result.current.loading).toBe(false));
  await waitFor(() => expect(result.current.counts).toHaveProperty("recibir"));
  expect(result.current.counts.recibir).toBe(0);
  expect(result.current.critical.recibir).toBe(false);
  expect(llamadasRecibir()).toHaveLength(0);
});

test("si no queda nada por recibir no hay burbuja", async () => {
  responder({ recibir: { data: [TICKETS[2]], error: null } });
  const { result } = renderHook(() => useSidebarBadges("pos", { incluirRecibir: true }));
  await waitFor(() => expect(result.current.counts).toHaveProperty("recibir"));
  expect(result.current.counts.recibir).toBe(0);
  expect(result.current.critical.recibir).toBe(false);
});

test("si el RPC falla no inventa un número y no rompe los demás badges", async () => {
  responder({ recibir: { data: null, error: { message: "boom" } } });
  const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
  const { result } = renderHook(() => useSidebarBadges("pos", { incluirRecibir: true }));
  await waitFor(() => expect(result.current.counts).toHaveProperty("recibir"));
  expect(result.current.counts.recibir).toBe(0);
  expect(result.current.counts).toHaveProperty("inv");
  aviso.mockRestore();
});

test("el aviso de Recibir vuelve a leer la cola sin esperar el refresco de 60 s", async () => {
  responder({ recibir: { data: [TICKETS[0], TICKETS[1]], error: null } });
  const { result } = renderHook(() => useSidebarBadges("recibir", { incluirRecibir: true }));
  await waitFor(() => expect(result.current.counts.recibir).toBe(2));

  responder({ recibir: { data: [TICKETS[0]], error: null } });
  await act(async () => {
    avisarRecibirActualizado();
  });
  await waitFor(() => expect(result.current.counts.recibir).toBe(1));
});
