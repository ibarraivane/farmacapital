import { useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { getSessionToken } from "../../utils";
import { C_LIGHT } from "../../constants";

/** Recordatorio el día del conteo, hasta que el médico lo cierre. */
export default function ConteoConsultorioAviso({ onIr }) {
  const [aviso, setAviso] = useState(null);
  const C = C_LIGHT;

  useEffect(() => {
    const tok = getSessionToken();
    if (!tok) return undefined;
    let vivo = true;
    supabase.rpc("consultorio_listar_insumos", { p_session_token: tok }).then(({ data }) => {
      if (!vivo || !data?.conteo_pendiente) return;
      setAviso(data.hora_conteo || "15:00");
    });
    return () => { vivo = false; };
  }, []);

  if (!aviso) return null;
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "center",
      margin: "0 0 14px", padding: "10px 14px", borderRadius: 10,
      background: "#fef3c7", border: "1px solid #f59e0b55", color: "#0f172a",
    }}>
      <div style={{ fontSize: 13, fontWeight: 700 }}>
        Hoy toca contar los insumos del consultorio{aviso ? ` (a las ${aviso})` : ""}.
      </div>
      <button type="button" onClick={onIr} style={{
        padding: "8px 14px", borderRadius: 8, border: "none", cursor: "pointer",
        background: C.blue, color: "#fff", fontWeight: 700, fontSize: 12,
      }}>
        Contar ahora
      </button>
    </div>
  );
}
