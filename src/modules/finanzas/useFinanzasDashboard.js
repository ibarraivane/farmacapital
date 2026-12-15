import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import { hoyISOMexico } from "../../lib/fecha";
import { inicioMes, sumarDias } from "../../lib/finanzasDia";

/**
 * Datos de utilidad, especiales y ritmo para el Dashboard
 * (RPC admin_dashboard_finanzas, solo lectura). Trae desde el día 1 del mes
 * anterior para poder comparar "mismo punto del mes pasado".
 * Si el RPC aún no existe en la base, regresa `finanzas: null` y el
 * Dashboard sigue como antes.
 */
export default function useFinanzasDashboard({ activo = true, recargarKey = 0 } = {}) {
  const [finanzas, setFinanzas] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const cargar = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!activo || !tok) { setFinanzas(null); return; }
    setLoading(true);
    try {
      const hoy = hoyISOMexico();
      const desde = inicioMes(sumarDias(inicioMes(hoy), -1));
      const { data, error: err } = await supabase.rpc("admin_dashboard_finanzas", {
        p_session_token: tok,
        p_desde: desde,
      });
      if (err) throw err;
      const obj = parseRpcJsonObject(data);
      if (!obj || obj.success === false) throw new Error(obj?.error || "Sin datos de finanzas");
      setFinanzas(obj);
      setError(null);
    } catch (e) {
      console.warn("[Dashboard] finanzas:", e?.message || e);
      setFinanzas(null);
      setError(e?.message || String(e));
    } finally {
      setLoading(false);
    }
  }, [activo]);

  useEffect(() => { cargar(); }, [cargar, recargarKey]);

  return { finanzas, error, loading, recargar: cargar };
}
