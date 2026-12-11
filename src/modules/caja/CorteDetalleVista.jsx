import { useCallback, useEffect, useState } from "react";
import { C_LIGHT } from "../../constants";
import { supabase } from "../../supabase";
import { ConfirmDialog, showToast } from "../../ui";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import TransaccionesTab from "../../TransaccionesTab";
import AjustesCorteModal from "./AjustesCorteModal";
import { etiquetaTipoSalida, etiquetaAjuste } from "../../lib/cajaSalidas";
import { comparativoCorte, etiquetaVentana, rangoDeCorte, resumenDetalleCorte } from "../../lib/corteDetalle";

const C = C_LIGHT;
const money = (n) => `$${Math.abs(Number(n) || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const signo = (n) => {
  const x = Number(n) || 0;
  if (Math.abs(x) < 0.005) return "$0.00";
  return `${x > 0 ? "+" : "−"}${money(x)}`;
};
const colorDif = (n) => (Math.abs(Number(n) || 0) < 0.5 ? C.green : Number(n) > 0 ? C.blue : C.red);
const hora = (s) => (s ? new Date(s).toLocaleTimeString("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" }) : "");

function token() {
  try { return sessionStorage.getItem("farmacapital_session_token"); } catch { return null; }
}

const card = { background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 };
const btn = { padding: "8px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.text, cursor: "pointer", fontSize: 12, fontWeight: 700 };

/**
 * Entrar a un corte: todas las ventas, recargas, salidas y devoluciones de
 * ese turno, con las mismas herramientas de Transacciones para corregirlas.
 * Cada corrección vuelve a calcular el corte (el conteo de la vendedora no
 * se toca; queda en bitácora el antes y el después).
 */
export default function CorteDetalleVista({ corteId, usuario, onVolver }) {
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [recalculando, setRecalculando] = useState(false);
  const [ajustando, setAjustando] = useState(false);
  const [confirm, setConfirm] = useState({ open: false });

  const cargar = useCallback(async () => {
    const tok = token();
    if (!tok) { setError("Sesión expirada. Inicia sesión de nuevo."); setCargando(false); return null; }
    const { data, error: err } = await supabase.rpc("admin_corte_detalle", { p_session_token: tok, p_corte_id: corteId });
    const out = parseRpcJsonObject(data);
    if (err || !out?.success) {
      setError(err?.message || out?.error || "No se pudo abrir el corte");
      setCargando(false);
      return null;
    }
    setError("");
    setDetalle(out);
    setCargando(false);
    return out;
  }, [corteId]);

  useEffect(() => { setCargando(true); cargar(); }, [cargar]);

  const recalcular = useCallback(async ({ silencioso = false } = {}) => {
    const tok = token();
    if (!tok) return;
    setRecalculando(true);
    const { data, error: err } = await supabase.rpc("admin_recalcular_corte", { p_session_token: tok, p_corte_id: corteId });
    setRecalculando(false);
    const out = parseRpcJsonObject(data);
    if (err || !out?.success) {
      showToast("No se pudo recalcular el corte: " + (err?.message || out?.error || ""), "error");
      return;
    }
    if (out.cambio) {
      showToast(`Corte #${corteId} recalculado · diferencia ${signo(out.diferencia_ajustada)}`, "success");
    } else if (!silencioso) {
      showToast("El corte ya estaba al día.", "info");
    }
    await cargar();
  }, [corteId, cargar]);

  /** Tras corregir una venta/recarga en la tabla: recalcula solo. */
  const trasCambioVenta = useCallback(() => { recalcular({ silencioso: true }); }, [recalcular]);

  const showConfirm = (titulo, mensaje, onConfirm, danger = false) => setConfirm({ open: true, titulo, mensaje, onConfirm, danger });

  const anularSalida = (s) => {
    showConfirm(
      "Anular salida",
      `¿Anular «${s.proveedor || s.concepto || etiquetaTipoSalida(s.tipo)}» por ${money(s.monto)}? El corte se recalcula: si era un duplicado, el sobrante fantasma desaparece.`,
      async () => {
        const motivo = window.prompt("Motivo (opcional):", "") ?? "";
        const { data, error: err } = await supabase.rpc("admin_anular_salida_caja", { p_session_token: token(), p_id: s.id, p_motivo: motivo || null });
        const out = parseRpcJsonObject(data);
        if (err || out?.success === false) {
          showToast("No se pudo anular: " + (err?.message || out?.error || ""), "error");
          return;
        }
        showToast("Salida anulada.", "info");
        recalcular({ silencioso: true });
      },
      true,
    );
  };

  const rango = rangoDeCorte(detalle);
  const res = detalle ? resumenDetalleCorte(detalle) : null;
  const c = detalle?.corte || {};

  return (
    <div data-testid="corte-detalle" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button type="button" onClick={onVolver} style={btn}>← Volver al historial</button>
        <div style={{ fontWeight: 800, fontSize: 18, color: C.text }}>
          Corte #{corteId}
          {c.cajero ? <span style={{ fontWeight: 600, color: C.textMid }}> · {c.cajero}</span> : null}
        </div>
        {detalle?.ventana ? (
          <span style={{ fontSize: 12, color: C.textMid }}>{etiquetaVentana(detalle.ventana)}{c.turno ? ` · turno ${c.turno}` : ""}</span>
        ) : null}
      </div>

      {cargando ? <div style={{ color: C.textMid, fontSize: 13 }}>Abriendo el corte…</div> : null}
      {error ? <div style={{ ...card, color: C.red, fontWeight: 700 }}>{error}</div> : null}

      {detalle && res ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
            <div style={card}>
              <div style={{ fontSize: 11, fontWeight: 800, color: C.textMid, textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Diferencia del corte</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
                <div>Contó en el cajón: <strong>{money(res.contado)}</strong> <span style={{ color: C.textMid }}>(fondo {money(res.fondo)})</span></div>
                <div>Al hacer el corte: <strong style={{ color: colorDif(res.registrada) }}>{signo(res.registrada)}</strong></div>
                {Math.abs(res.ajustada - res.registrada) >= 0.005 ? (
                  <div>Con ajustes: <strong style={{ color: colorDif(res.ajustada) }}>{signo(res.ajustada)}</strong></div>
                ) : null}
                {res.cambio ? (
                  <div style={{ padding: "8px 10px", borderRadius: 8, background: "#fff7ed", border: "1px solid #fed7aa" }}>
                    Con las ventas como están hoy: <strong style={{ color: colorDif(res.recalculada) }}>{signo(res.recalculada)}</strong>
                    <div style={{ fontSize: 11, color: C.textMid, marginTop: 2 }}>Se corrigió algo de este turno después del corte.</div>
                  </div>
                ) : (
                  <div style={{ color: res.cuadra ? C.green : C.textMid, fontWeight: 700 }}>{res.cuadra ? "✓ Cuadra" : "El corte está al día con las ventas."}</div>
                )}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                {res.cambio ? (
                  <button type="button" onClick={() => recalcular()} disabled={recalculando} style={{ ...btn, background: C.blue, color: "#fff", borderColor: C.blue }}>
                    {recalculando ? "Recalculando…" : "Recalcular corte"}
                  </button>
                ) : null}
                <button type="button" onClick={() => setAjustando(true)} style={{ ...btn, borderColor: C.blue, color: C.blue }}>Ajustes al corte</button>
              </div>
            </div>

            <div style={card}>
              <div style={{ fontSize: 11, fontWeight: 800, color: C.textMid, textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 8 }}>Lo que registró el sistema</div>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ color: C.textMid, textAlign: "right" }}>
                    <th style={{ textAlign: "left", fontWeight: 700, paddingBottom: 4 }} />
                    <th style={{ fontWeight: 700, paddingBottom: 4 }}>En el corte</th>
                    <th style={{ fontWeight: 700, paddingBottom: 4 }}>Hoy</th>
                  </tr>
                </thead>
                <tbody>
                  {comparativoCorte(detalle).map((f) => (
                    <tr key={f.id} style={{ borderTop: `1px solid ${C.border}` }}>
                      <td style={{ padding: "5px 0" }}>{f.label}</td>
                      <td style={{ textAlign: "right" }}>{money(f.guardado)}</td>
                      <td style={{ textAlign: "right", fontWeight: f.cambia ? 800 : 400, color: f.cambia ? "#c2410c" : C.text }}>{money(f.ahora)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {(detalle.salidas || []).length || (detalle.ajustes || []).length || (detalle.devoluciones || []).length ? (
            <div style={card}>
              {(detalle.salidas || []).length ? (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Salidas de efectivo del turno</div>
                  {detalle.salidas.map((s) => (
                    <div key={s.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12, padding: "4px 0", borderTop: `1px solid ${C.border}` }}>
                      <span style={{ color: C.textMid, minWidth: 56 }}>{hora(s.created_at)}</span>
                      <span style={{ flex: 1 }}>{etiquetaTipoSalida(s.tipo)} · {s.proveedor || s.concepto || ""}{s.registro ? <span style={{ color: C.textMid }}> · {s.registro}</span> : null}</span>
                      <strong>{money(s.monto)}</strong>
                      <button type="button" onClick={() => anularSalida(s)} style={{ ...btn, padding: "3px 8px", fontSize: 11, color: C.red, borderColor: "#fecaca" }}>Anular</button>
                    </div>
                  ))}
                </div>
              ) : null}
              {(detalle.ajustes || []).length ? (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Ajustes al corte</div>
                  {detalle.ajustes.map((a) => (
                    <div key={a.id} style={{ display: "flex", gap: 8, fontSize: 12, padding: "4px 0", borderTop: `1px solid ${C.border}` }}>
                      <span style={{ flex: 1 }}>{etiquetaAjuste(a)}{a.descripcion ? ` · ${a.descripcion}` : ""}</span>
                      <strong>{signo(a.efecto)}</strong>
                    </div>
                  ))}
                  <div style={{ fontSize: 11, color: C.textMid, marginTop: 4 }}>
                    Si corriges aquí la venta (por ejemplo, el método de pago), quita el ajuste que se puso por lo mismo para no contarlo dos veces.
                  </div>
                </div>
              ) : null}
              {(detalle.devoluciones || []).length ? (
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Devoluciones del turno</div>
                  {detalle.devoluciones.map((d) => (
                    <div key={d.id} style={{ display: "flex", gap: 8, fontSize: 12, padding: "4px 0", borderTop: `1px solid ${C.border}` }}>
                      <span style={{ color: C.textMid, minWidth: 56 }}>{hora(d.created_at)}</span>
                      <span style={{ flex: 1 }}>Pedido #{d.pedido_id}{d.motivo ? ` · ${d.motivo}` : ""}</span>
                      <strong>{Number(d.efectivo) > 0 ? `−${money(d.efectivo)} efectivo` : ""}</strong>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <div style={card}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>Ventas y recargas de este turno</div>
            <div style={{ fontSize: 12, color: C.textMid, marginBottom: 12, lineHeight: 1.45 }}>
              Usa ✏️ para cambiar método de pago, estado, vendedor o notas; también puedes cancelar o eliminar.
              Cada cambio vuelve a calcular este corte en automático.
            </div>
            {rango ? (
              <TransaccionesTab usuario={usuario} showConfirm={showConfirm} rangoFijo={rango} onCambio={trasCambioVenta} />
            ) : null}
          </div>
        </>
      ) : null}

      <AjustesCorteModal
        corte={ajustando && detalle ? { ...detalle.corte, ajustes: detalle.ajustes, salidas: detalle.salidas } : null}
        onClose={() => setAjustando(false)}
        onCambio={cargar}
      />
      <ConfirmDialog
        open={confirm.open}
        titulo={confirm.titulo}
        mensaje={confirm.mensaje}
        danger={confirm.danger}
        onConfirm={() => { confirm.onConfirm?.(); setConfirm((p) => ({ ...p, open: false })); }}
        onCancel={() => setConfirm((p) => ({ ...p, open: false }))}
      />
    </div>
  );
}
