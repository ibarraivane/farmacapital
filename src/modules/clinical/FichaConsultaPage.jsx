import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { fetchProductosConsumiblesConsultorio } from "../../utils/consumiblesConsultorio";
import { CitaFichaModal } from "./CitaFichaDoctora";
import { C, INK } from "./fichaTema";

/** Ruta /admin/consulta/:citaId — carga la cita y abre la Ficha A en pantalla completa. */
export default function FichaConsultaPage({ citaId, onVolver, usuario = null }) {
  const [cita, setCita] = useState(null);
  const [error, setError] = useState("");
  const [prodList, setProdList] = useState([]);
  const [procsList, setProcsList] = useState([]);

  useEffect(() => {
    let cancel = false;
    (async () => {
      setError("");
      setCita(null);
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok || !citaId) {
        setError("Sesión expirada. Vuelve a entrar.");
        return;
      }
      const { data, error: err } = await supabase.rpc("empleado_obtener_cita_agenda_por_id", {
        p_session_token: tok,
        p_cita_id: citaId,
      });
      if (cancel) return;
      if (err || !data) {
        setError("No se encontró esa consulta.");
        return;
      }
      setCita(data);
      const [consumibles, procRes] = await Promise.all([
        fetchProductosConsumiblesConsultorio(supabase),
        supabase.rpc("empleado_listar_procedimientos_medicos", { p_session_token: tok, p_solo_activos: true }),
      ]);
      if (cancel) return;
      setProdList(consumibles || []);
      setProcsList(Array.isArray(procRes?.data) ? procRes.data : []);
    })();
    return () => {
      cancel = true;
    };
  }, [citaId]);

  const volver = useCallback(() => onVolver?.(), [onVolver]);

  if (error) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: C.text }}>
        <p style={{ fontSize: 16, marginBottom: 16 }}>{error}</p>
        <button
          type="button"
          onClick={volver}
          style={{ minHeight: 44, padding: "0 20px", borderRadius: 10, border: "none", background: INK, color: "#fff", fontWeight: 700, cursor: "pointer" }}
        >
          ← Agenda
        </button>
      </div>
    );
  }
  if (!cita) {
    return <div style={{ padding: 40, textAlign: "center", color: C.textMid }}>Abriendo la consulta…</div>;
  }
  return (
    <CitaFichaModal
      pantalla
      cita={cita}
      open
      onClose={volver}
      usuario={usuario}
      prodList={prodList}
      procsList={procsList}
    />
  );
}
