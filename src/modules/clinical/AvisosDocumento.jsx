import { useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { abrirDocumentos } from "./documentosNavegacion";

/** Sutura, curación compleja, inyección IV y, cuando existan, drenaje o uña. */
export function procedimientoPideConsentimiento(nombre) {
  const n = String(nombre || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return /sutura|curacion compleja|inyeccion iv|absceso|una encarnada|retiro de una/.test(n);
}

/** Claves de los formatos activos. Un aviso solo sale si su formato está activo. */
let activasCache = null;
function useFormatosActivos() {
  const [claves, setClaves] = useState(activasCache);
  useEffect(() => {
    if (activasCache) return undefined;
    let vivo = true;
    (async () => {
      const t = sessionStorage.getItem("farmacapital_session_token");
      const { data, error } = await supabase.rpc("doctora_listar_plantillas_activas", { p_session_token: t });
      if (!vivo || error || !Array.isArray(data)) return;
      activasCache = new Set(data.map((p) => p.clave));
      setClaves(activasCache);
    })();
    return () => { vivo = false; };
  }, []);
  return claves;
}

export default function AvisosDocumento({ cita, cargos, avisoFirmado }) {
  const activas = useFormatosActivos();
  const citaId = cita?.id;
  const llave = citaId ? `fc_aviso_doc_${citaId}` : "";
  const [oculto, setOculto] = useState(() => (llave ? sessionStorage.getItem(llave) === "1" : false));
  const nombres = (cargos || [])
    .filter((g) => g.tipo === "procedimiento" && g.estado !== "cancelado")
    .map((g) => g.nombre)
    .filter(procedimientoPideConsentimiento);
  if (!citaId || !activas) return null;
  const pideConsentimiento = nombres.length > 0 && activas.has("consentimiento_informado");
  const pideAviso = !avisoFirmado && !oculto && activas.has("aviso_privacidad");
  if (!pideConsentimiento && !pideAviso) return null;
  const abrir = (clave) => abrirDocumentos({ citaId, clienteId: cita.cliente_id, clave });
  return (
    <div style={{ display: "grid", gap: 8, marginBottom: 8 }}>
      {pideConsentimiento && (
        <div style={{ background: "#fff7ed", border: "1px solid #fdba74", borderRadius: 10, padding: "8px 10px", fontSize: 12, color: "#9a3412" }}>
          {nombres[0]} lleva carta de consentimiento. No bloquea la consulta.
          <button type="button" onClick={() => abrir("consentimiento_informado")} style={{ marginLeft: 8, border: "none", background: "#9a3412", color: "#fff", borderRadius: 8, padding: "6px 10px", fontWeight: 700, cursor: "pointer" }}>
            Consentimiento informado
          </button>
        </div>
      )}
      {pideAviso && (
        <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 10, padding: "8px 10px", fontSize: 12, color: "#334155" }}>
          Este paciente no tiene aviso de privacidad firmado.
          <button type="button" onClick={() => abrir("aviso_privacidad")} style={{ marginLeft: 8, border: "none", background: "#0f172a", color: "#fff", borderRadius: 8, padding: "6px 10px", fontWeight: 700, cursor: "pointer" }}>
            Aviso de privacidad
          </button>
          <button
            type="button"
            onClick={() => {
              if (llave) sessionStorage.setItem(llave, "1");
              setOculto(true);
            }}
            style={{ marginLeft: 8, border: "none", background: "transparent", color: "#64748b", cursor: "pointer", fontWeight: 600 }}
          >
            Ahora no
          </button>
        </div>
      )}
    </div>
  );
}
