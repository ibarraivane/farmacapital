import { abrirDocumentos } from "./documentosNavegacion";

/** Sutura, curación compleja, inyección IV y, cuando existan, drenaje o uña. */
export function procedimientoPideConsentimiento(nombre) {
  const n = String(nombre || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return /sutura|curacion compleja|inyeccion iv|absceso|una encarnada|retiro de una/.test(n);
}

/** Solo avisa del consentimiento informado. El aviso de privacidad ya no se pide (Iván, 14-dic-2026). */
export default function AvisosDocumento({ cita, cargos }) {
  const citaId = cita?.id;
  const nombres = (cargos || [])
    .filter((g) => g.tipo === "procedimiento" && g.estado !== "cancelado")
    .map((g) => g.nombre)
    .filter(procedimientoPideConsentimiento);
  if (!citaId || nombres.length === 0) return null;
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
    </div>
  );
}
