import { useEffect, useMemo, useState } from "react";
import { C_LIGHT, BRAND } from "../../constants";
import { supabase } from "../../supabase";
import { Modal, showToast } from "../../ui";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import { FORMAS_PAGO_TICKET, salidasParaTicket } from "../../lib/cajaSalidas";

const C = C_LIGHT;
const fmt = (n) => `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function token() {
  try { return sessionStorage.getItem("farmacapital_session_token"); } catch { return null; }
}

/**
 * Al cerrar un ticket en Recibir: «¿Cómo se pagó?». Si fue con efectivo del
 * cajón queda la salida de caja y el corte cuadra.
 * `ticket` = { id, proveedor, total }
 */
export default function PagoTicketModal({ ticket, onClose }) {
  const [metodo, setMetodo] = useState(null);
  const [monto, setMonto] = useState("");
  const [salidaId, setSalidaId] = useState(null);
  const [previas, setPrevias] = useState([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!ticket) return;
    setMetodo(null);
    setSalidaId(null);
    setMonto(ticket.total ? String(ticket.total) : "");
    const tok = token();
    if (!tok) return;
    supabase.rpc("empleado_salidas_caja", { p_session_token: tok }).then(({ data }) => {
      const out = parseRpcJsonObject(data);
      setPrevias(Array.isArray(out?.sin_ticket) ? out.sin_ticket : []);
    });
  }, [ticket]);

  const ordenadas = useMemo(() => salidasParaTicket(previas, ticket?.proveedor), [previas, ticket]);

  const guardar = async () => {
    if (!metodo) { showToast("Elige cómo se pagó.", "warning"); return; }
    if (metodo === "salida_previa" && !salidaId) { showToast("Elige la salida con la que se pagó.", "warning"); return; }
    const tok = token();
    if (!tok) return;
    setGuardando(true);
    const { data, error } = await supabase.rpc("recepcion_registrar_pago", {
      p_session_token: tok,
      p_recepcion_id: ticket.id,
      p_metodo: metodo,
      p_monto: metodo === "efectivo_caja" ? Number(String(monto).replace(",", ".")) || null : null,
      p_salida_id: metodo === "salida_previa" ? salidaId : null,
    });
    setGuardando(false);
    const out = parseRpcJsonObject(data);
    if (error || !out.success) {
      showToast(out.error || error?.message || "No se guardó el pago", "error");
      return;
    }
    showToast(metodo === "efectivo_caja"
      ? `Salida de caja registrada (${fmt(out.salida?.monto)}). El corte ya la descuenta.`
      : "Forma de pago guardada.", "success");
    onClose?.();
  };

  return (
    <Modal open={Boolean(ticket)} onClose={onClose} title="¿Cómo se pagó este ticket?" closeOnBackdrop={false}>
      {ticket ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: "min(420px, 86vw)" }}>
          <div style={{ fontSize: 13, color: C.text }}>
            <strong>{ticket.proveedor || "Proveedor"}</strong>{ticket.total ? ` · ${fmt(ticket.total)}` : ""}
          </div>
          {FORMAS_PAGO_TICKET.filter((f) => f.id !== "salida_previa" || ordenadas.length).map((f) => (
            <label key={f.id} style={{
              display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 11px", borderRadius: 9, cursor: "pointer",
              border: `1.5px solid ${metodo === f.id ? BRAND.primary : C.border}`,
              background: metodo === f.id ? `${BRAND.primary}0d` : "#fff",
            }}>
              <input type="radio" name="pago-ticket" checked={metodo === f.id} onChange={() => setMetodo(f.id)} style={{ marginTop: 3 }} />
              <span>
                <span style={{ display: "block", fontWeight: 800, fontSize: 13, color: C.text }}>{f.label}</span>
                <span style={{ fontSize: 11.5, color: C.textMid }}>{f.ayuda}</span>
              </span>
            </label>
          ))}

          {metodo === "efectivo_caja" ? (
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 11, fontWeight: 700, color: C.textMid }}>
              ¿CUÁNTO SALIÓ DEL CAJÓN?
              <input aria-label="Monto pagado" type="number" min={0} step="0.01" value={monto} onChange={(e) => setMonto(e.target.value)}
                style={{ padding: "9px 11px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 15, fontWeight: 700 }} />
            </label>
          ) : null}

          {metodo === "salida_previa" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {ordenadas.map((s) => (
                <label key={s.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, cursor: "pointer" }}>
                  <input type="radio" name="salida-previa" checked={salidaId === s.id} onChange={() => setSalidaId(s.id)} />
                  <span>{s.proveedor || "Proveedor"} · <strong>{fmt(s.monto)}</strong>
                    <span style={{ color: C.textDim }}> · {new Date(s.created_at).toLocaleString("es-MX", { weekday: "short", hour: "2-digit", minute: "2-digit" })} · {s.registro || ""}</span>
                  </span>
                </label>
              ))}
            </div>
          ) : null}

          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" onClick={onClose} disabled={guardando}
              style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.textMid, fontWeight: 700, cursor: "pointer" }}>
              Lo veo después
            </button>
            <button type="button" onClick={guardar} disabled={guardando || !metodo}
              style={{ padding: "10px 18px", borderRadius: 8, border: 0, background: BRAND.primary, color: "#fff", fontWeight: 800, cursor: "pointer", opacity: metodo ? 1 : 0.5 }}>
              {guardando ? "Guardando…" : "Guardar"}
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
