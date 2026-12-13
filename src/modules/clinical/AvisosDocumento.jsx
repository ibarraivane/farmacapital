import { useState } from "react";
import { abrirDocumentos } from "./documentosNavegacion";

/** Sutura, curación compleja, inyección IV y, cuando existan, drenaje o uña. */
export function procedimientoPideConsentimiento(nombre) {
  const n = String(nombre || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return /sutura|curacion compleja|inyeccion iv|absceso|una encarnada|retiro de una/.test(n);
}

export default function AvisosDocumento({ cita, cargos, avisoFirmado }) {
  const citaId = cita?.id;
  const llave = citaId ? `fc_aviso_doc_${citaId}` : "";
  const [oculto, setOculto] = useState(() => (llave ? sessionStorage.getItem(llave) === "1" : false));
  const nombres = (cargos || [])
    .filter((g) => g.tipo === "procedimiento" && g.estado !== "cancelado")
    .map((g) => g.nombre)
    .filter(procedimientoPideConsentimiento);
  if (!citaId) return null;
  const abrir = (clave) => abrirDocumentos({ citaId, clienteId: cita.cliente_id, clave });
  return (
    <div style={{ display: "grid", gap: 8, marginBottom: 8 }}>
      {nombres.length > 0 && (
        <div style={{ background: "#fff7ed", border: "1px solid #fdba74", borderRadius: 10, padding: "8px 10px", fontSize: 12, color: "#9a3412" }}>
          {nombres[0]} lleva carta de consentimiento. No bloquea la consulta.
          <button type="button" onClick={() => abrir("consentimiento_informado")} style={{ marginLeft: 8, border: "none", background: "#9a3412", color: "#fff", borderRadius: 8, padding: "6px 10px", fontWeight: 700, cursor: "pointer" }}>
            Consentimiento informado
          </button>
        </div>
      )}
      {!avisoFirmado && !oculto && (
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
