import { borrarPacienteConExpediente, CONFIRMACION_BORRAR_EXPEDIENTE } from "./borrarPacienteExpediente";
import { supabase } from "../supabase";

jest.mock("../supabase", () => ({
  supabase: {
    rpc: jest.fn(),
    storage: { from: jest.fn() },
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
});

test("rechaza confirmación incorrecta sin llamar RPC", async () => {
  const r = await borrarPacienteConExpediente({
    sessionToken: "tok",
    clienteId: 7,
    confirmacion: "borrar",
  });
  expect(r.success).toBe(false);
  expect(r.error).toMatch(/ELIMINAR EXPEDIENTE/);
  expect(supabase.rpc).not.toHaveBeenCalled();
});

test("llama RPC admin y limpia Storage con los paths", async () => {
  const remove = jest.fn().mockResolvedValue({ data: null, error: null });
  supabase.storage.from.mockReturnValue({ remove });
  supabase.rpc.mockResolvedValue({
    data: {
      success: true,
      modo: "hard",
      mensaje: "ok",
      storage_paths: ["7/a.pdf", "7/b.png"],
    },
    error: null,
  });

  const r = await borrarPacienteConExpediente({
    sessionToken: "tok",
    clienteId: 7,
    confirmacion: CONFIRMACION_BORRAR_EXPEDIENTE,
  });

  expect(r.success).toBe(true);
  expect(supabase.rpc).toHaveBeenCalledWith("admin_eliminar_paciente_con_expediente", {
    p_session_token: "tok",
    p_cliente_id: 7,
    p_confirmacion: CONFIRMACION_BORRAR_EXPEDIENTE,
  });
  expect(supabase.storage.from).toHaveBeenCalledWith("expediente-clinico");
  expect(remove).toHaveBeenCalledWith(["7/a.pdf", "7/b.png"]);
});

test("propaga error del RPC", async () => {
  supabase.rpc.mockResolvedValue({
    data: { success: false, error: "Solo admin" },
    error: null,
  });
  const r = await borrarPacienteConExpediente({
    sessionToken: "tok",
    clienteId: 3,
    confirmacion: "ELIMINAR EXPEDIENTE",
  });
  expect(r).toEqual({ success: false, error: "Solo admin" });
});
