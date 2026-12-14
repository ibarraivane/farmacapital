import { marcarRecetasConsultorioSurtidas, resolverRecetaMostrador } from "./recetaCitaSync";

test("al cobrar, marca surtidas las recetas del mostrador", async () => {
  const rpc = jest.fn().mockResolvedValue({ error: null });
  const out = await marcarRecetasConsultorioSurtidas({ rpc }, {
    p_session_token: "tok",
    recetaIds: [12, "12", null, 15],
    pedidoId: 900,
  });
  expect(out.ok).toBe(true);
  expect(out.ids).toEqual([12, 15]);
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rpc).toHaveBeenCalledWith("empleado_marcar_receta_surtida", {
    p_session_token: "tok",
    p_receta_id: 12,
    p_pedido_id: 900,
  });
});

test("el vendedor cierra la alerta sin borrar la receta", async () => {
  const rpc = jest.fn().mockResolvedValue({ data: { success: true, estado: "no_surtida" }, error: null });
  const out = await resolverRecetaMostrador({ rpc }, {
    p_session_token: "tok",
    recetaId: 9,
    decision: "no_surtida",
  });
  expect(out.ok).toBe(true);
  expect(rpc).toHaveBeenCalledWith("empleado_resolver_receta_mostrador", {
    p_session_token: "tok",
    p_receta_id: 9,
    p_decision: "no_surtida",
    p_pedido_id: null,
  });
  const mala = await resolverRecetaMostrador({ rpc }, { p_session_token: "tok", recetaId: 9, decision: "borrar" });
  expect(mala.ok).toBe(false);
});

test("sin receta no llama al servidor", async () => {
  const rpc = jest.fn();
  const out = await marcarRecetasConsultorioSurtidas({ rpc }, { p_session_token: "tok", recetaIds: [] });
  expect(out.ok).toBe(false);
  expect(rpc).not.toHaveBeenCalled();
});
