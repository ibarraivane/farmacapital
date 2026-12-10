import { useEffect, useState } from "react";
import { C_LIGHT, BRAND } from "../../constants";
import { supabase } from "../../supabase";
import { Modal, showToast } from "../../ui";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import {
  CATEGORIAS_SALIDA_GASTO,
  TIPOS_AJUSTE,
  efectoAjuste,
  etiquetaAjuste,
  etiquetaTipoSalida,
  tipoAjuste,
  validarAjuste,
} from "../../lib/cajaSalidas";

const C = C_LIGHT;
const fmt = (n) => {
  const x = Number(n || 0);
  return `${x < 0 ? "−" : x > 0 ? "+" : ""}$${Math.abs(x).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
const inp = {
  width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 8,
  border: `1px solid ${C.border}`, fontSize: 13, fontWeight: 600, background: "#fff", color: C.text,
};
const lbl = { display: "flex", flexDirection: "column", gap: 4, fontSize: 11, fontWeight: 700, color: C.textMid };

function token() {
  try { return sessionStorage.getItem("farmacapital_session_token"); } catch { return null; }
}

const VACIO = { tipo: "pago_proveedor", sentido: "", monto: "", descripcion: "", categoria: "insumos" };

/**
 * Ajustes al corte (admin/gerente). El corte que hizo la vendedora no se
 * modifica: se agregan ajustes y se ve la diferencia registrada → ajustada.
 */
export default function AjustesCorteModal({ corte, onClose, onCambio }) {
  const [form, setForm] = useState(VACIO);
  const [ajustes, setAjustes] = useState([]);
  const [ajustada, setAjustada] = useState(0);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!corte) return;
    setForm(VACIO);
    setAjustes(Array.isArray(corte.ajustes) ? corte.ajustes : []);
    setAjustada(Number(corte.diferencia_ajustada ?? corte.diferencia) || 0);
  }, [corte]);

  if (!corte) return null;
  const registrada = Number(corte.diferencia) || 0;
  const tipo = tipoAjuste(form.tipo);
  const efecto = efectoAjuste(form.tipo, form.sentido, form.monto);
  const quedaria = efecto == null ? null : Math.round((ajustada + efecto) * 100) / 100;

  const aplicar = (out) => {
    setAjustes(Array.isArray(out.ajustes) ? out.ajustes : []);
    setAjustada(Number(out.diferencia_ajustada) || 0);
    if (typeof onCambio === "function") onCambio();
  };

  const guardar = async () => {
    const err = validarAjuste(form);
    if (err) { showToast(err, "warning"); return; }
    const tok = token();
    if (!tok) return;
    setGuardando(true);
    const { data, error } = await supabase.rpc("admin_ajustar_corte", {
      p_session_token: tok,
      p_corte_id: corte.id,
      p_ajuste: {
        tipo: form.tipo,
        sentido: tipo?.sentidos ? form.sentido : null,
        monto: Number(String(form.monto).replace(",", ".")),
        descripcion: form.descripcion.trim(),
        categoria: form.tipo === "gasto" ? form.categoria : null,
      },
    });
    setGuardando(false);
    const out = parseRpcJsonObject(data);
    if (error || !out.success) {
      showToast(out.error || error?.message || "No se guardó el ajuste", "error");
      return;
    }
    showToast(Math.abs(Number(out.diferencia_ajustada)) < 0.5 ? "Ajuste guardado: el corte ya cuadra." : "Ajuste guardado.", "success");
    setForm(VACIO);
    aplicar(out);
  };

  const quitar = async (a) => {
    const tok = token();
    if (!tok) return;
    const { data, error } = await supabase.rpc("admin_anular_ajuste_corte", { p_session_token: tok, p_ajuste_id: a.id });
    const out = parseRpcJsonObject(data);
    if (error || !out.success) { showToast(out.error || error?.message || "No se pudo quitar", "error"); return; }
    showToast("Ajuste quitado", "success");
    aplicar(out);
  };

  const colorDif = (d) => (Math.abs(d) < 0.5 ? C.green : d > 0 ? C.amber : C.red);

  return (
    <Modal open={Boolean(corte)} onClose={onClose} title={`Ajustar corte · ${corte.cajero || ""} ${corte.turno || ""}`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: "min(480px, 88vw)" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
          <span>Diferencia registrada <strong style={{ color: colorDif(registrada) }}>{fmt(registrada)}</strong></span>
          <span style={{ color: C.textDim }}>→</span>
          <span>ajustada <strong style={{ color: colorDif(ajustada), fontSize: 15 }}>{fmt(ajustada)}</strong></span>
        </div>

        {Array.isArray(corte.salidas) && corte.salidas.length ? (
          <div style={{ fontSize: 11.5, color: C.textMid }}>
            Ya descontadas en el corte: {corte.salidas.map((s) => `${etiquetaTipoSalida(s.tipo)} ${s.proveedor || s.concepto || ""} $${Number(s.monto).toFixed(2)}`).join(" · ")}
          </div>
        ) : null}

        {ajustes.length ? (
          <div style={{ border: `1px solid ${C.border}`, borderRadius: 9 }}>
            {ajustes.map((a) => (
              <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "7px 10px", borderBottom: `1px solid ${C.border}`, fontSize: 12 }}>
                <span style={{ flex: 1 }}>
                  <strong>{etiquetaAjuste(a)}</strong> · {a.descripcion}
                  <span style={{ color: C.textDim }}> · {a.registro || ""}</span>
                </span>
                <strong style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(a.efecto)}</strong>
                <button type="button" aria-label={`Quitar ajuste ${a.descripcion}`} onClick={() => quitar(a)}
                  style={{ border: `1px solid ${C.red}40`, background: "#fff", color: C.red, borderRadius: 6, fontSize: 11, fontWeight: 700, padding: "3px 7px", cursor: "pointer" }}>
                  Quitar
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,200px),1fr))", gap: 10 }}>
          <label style={{ ...lbl, gridColumn: "1 / -1" }}>
            ¿QUÉ PASÓ?
            <select aria-label="Qué pasó" value={form.tipo} onChange={(e) => setForm((f) => ({ ...f, tipo: e.target.value, sentido: "" }))} style={inp}>
              {TIPOS_AJUSTE.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          {tipo?.sentidos ? (
            <label style={{ ...lbl, gridColumn: "1 / -1" }}>
              ¿CÓMO FUE?
              <select aria-label="Cómo fue" value={form.sentido} onChange={(e) => setForm((f) => ({ ...f, sentido: e.target.value }))} style={inp}>
                <option value="">Elige…</option>
                {tipo.sentidos.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
          ) : null}
          <label style={lbl}>
            MONTO
            <input aria-label="Monto del ajuste" type="number" min={0} step="0.01" value={form.monto}
              onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))} placeholder="0.00" style={inp} />
          </label>
          {form.tipo === "gasto" ? (
            <label style={lbl}>
              TIPO DE GASTO
              <select aria-label="Tipo de gasto" value={form.categoria} onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))} style={inp}>
                {CATEGORIAS_SALIDA_GASTO.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          ) : null}
          <label style={{ ...lbl, gridColumn: "1 / -1" }}>
            DESCRIPCIÓN
            <input aria-label="Descripción" value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              placeholder={form.tipo === "pago_proveedor" ? "Pago a Tenorio con efectivo del cajón" : "Qué pasó"} style={inp} />
          </label>
        </div>

        {quedaria != null ? (
          <div style={{ fontSize: 12, color: C.textMid }}>
            Con este ajuste la diferencia queda en <strong style={{ color: colorDif(quedaria) }}>{fmt(quedaria)}</strong>.
          </div>
        ) : null}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose}
            style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.textMid, fontWeight: 700, cursor: "pointer" }}>
            Cerrar
          </button>
          <button type="button" onClick={guardar} disabled={guardando}
            style={{ padding: "10px 18px", borderRadius: 8, border: 0, background: BRAND.primary, color: "#fff", fontWeight: 800, cursor: "pointer" }}>
            {guardando ? "Guardando…" : "Agregar ajuste"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
