import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import { hoyISOMexico } from "../../lib/fecha";
import { inicioMes, sumarDias } from "../../lib/finanzasDia";

/**
 * Datos de utilidad, especiales y ritmo para el Dashboard
 * (RPC admin_dashboard_finanzas, solo lectura). Trae seis meses para la
 * gráfica de ventas contra gastos y el comparativo con el mes pasado.
 * Si el RPC falla, reintenta dos veces y conserva los últimos datos;
 * si nunca cargaron, regresa `finanzas: null` y `error` para avisar.
 */
export default function useFinanzasDashboard({ activo = true, recargarKey = 0 } = {}) {
  const [finanzas, setFinanzas] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const cargar = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!activo || !tok) { setFinanzas(null); return; }
    setLoading(true);
    const hoy = hoyISOMexico();
    // Seis meses atrás: alcanza para la gráfica por mes y el comparativo.
    let desde = inicioMes(hoy);
    for (let k = 0; k < 6; k += 1) desde = inicioMes(sumarDias(desde, -1));
    // Si la base tarda (se cancela por tiempo cuando hay mucha carga), se
    // reintenta dos veces antes de rendirse, y nunca se borran los números
    // que ya estaban en pantalla.
    let ultimoError = null;
    for (let intento = 0; intento < 3; intento += 1) {
      if (intento > 0) await new Promise((r) => setTimeout(r, 1500 * intento));
      try {
        const { data, error: err } = await supabase.rpc("admin_dashboard_finanzas", {
          p_session_token: tok,
          p_desde: desde,
        });
        if (err) throw err;
        const obj = parseRpcJsonObject(data);
        if (!obj || obj.success === false) throw new Error(obj?.error || "Sin datos de finanzas");
        setFinanzas(obj);
        setError(null);
        setLoading(false);
        return;
      } catch (e) {
        ultimoError = e;
        console.warn(`[Dashboard] finanzas (intento ${intento + 1}):`, e?.message || e);
      }
    }
    setError(ultimoError?.message || String(ultimoError));
    setLoading(false);
  }, [activo]);

  useEffect(() => { cargar(); }, [cargar, recargarKey]);

  // Acciones del admin; cada una recarga los datos al terminar.
  const llamar = useCallback(async (rpc, args) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return { success: false, error: "Sesión no iniciada" };
    const { data, error: err } = await supabase.rpc(rpc, { p_session_token: tok, ...args });
    const out = parseRpcJsonObject(data) || {};
    if (err || out.success === false) return { success: false, error: out.error || err?.message || "No se pudo" };
    await cargar();
    return { success: true, ...out };
  }, [cargar]);

  const marcarVentaEspecial = useCallback((pedidoId, marcar = true) => llamar("admin_marcar_venta_extraordinaria", {
    p_pedido_id: Number(pedidoId), p_marcar: marcar,
    p_motivo: marcar ? "Pedido especial marcado desde el Dashboard" : null,
  }), [llamar]);

  const marcarProductoEspecial = useCallback((productoId, marcar = true) => llamar("admin_marcar_producto_especial", {
    p_producto_id: Number(productoId), p_marcar: marcar,
    p_motivo: marcar ? "Se pide por paciente (marcado desde el Dashboard)" : null,
  }), [llamar]);

  const clasificarRetiro = useCallback((salidaId, categoria) => llamar("admin_clasificar_retiro", {
    p_salida_id: Number(salidaId), p_categoria: categoria,
  }), [llamar]);

  return { finanzas, error, loading, recargar: cargar, marcarVentaEspecial, marcarProductoEspecial, clasificarRetiro };
}
