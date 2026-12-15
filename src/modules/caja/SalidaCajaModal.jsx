import { useCallback, useEffect, useState } from "react";
import { C_LIGHT, BRAND } from "../../constants";
import { supabase } from "../../supabase";
import { Modal, showToast } from "../../ui";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import {
  CATEGORIAS_SALIDA_GASTO,
  DESTINOS_RETIRO,
  TIPOS_SALIDA,
  etiquetaTipoSalida,
  payloadSalida,
  validarSalida,
} from "../../lib/cajaSalidas";

const C = C_LIGHT;
const fmt = (n) => `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const inp = {
  width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 8,
  border: `1px solid ${C.border}`, fontSize: 14, fontWeight: 600, background: "#fff", color: C.text,
};
const lbl = { display: "flex", flexDirection: "column", gap: 4, fontSize: 11, fontWeight: 700, color: C.textMid };

function token() {
  try { return sessionStorage.getItem("farmacapital_session_token"); } catch { return null; }
}

const VACIO = { tipo: "pago_proveedor", monto: "", proveedor: "", concepto: "", categoria: "insumos", destino: "" };

/**
 * «Salida de efectivo» del POS: cuando se paga a un proveedor, se compra
 * algo o se saca dinero del cajón. El corte la resta del efectivo esperado.
 */
export default function SalidaCajaModal({ open, onClose, onGuardada }) {
  const [form, setForm] = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const [turno, setTurno] = useState(null);

  const cargar = useCallback(async () => {
    const tok = token();
    if (!tok) return;
    const { data } = await supabase.rpc("empleado_salidas_caja", { p_session_token: tok });
    const out = parseRpcJsonObject(data);
    if (out.success) setTurno(out);
  }, []);

  useEffect(() => {
    if (!open) return;
    setForm(VACIO);
    cargar();
  }, [open, cargar]);

  const guardar = async () => {
    const err = validarSalida(form);
    if (err) { showToast(err, "warning"); return; }
    const tok = token();
    if (!tok) { showToast("Sesión no iniciada", "error"); return; }
    setGuardando(true);
    const { data, error } = await supabase.rpc("empleado_registrar_salida_caja", {
      p_session_token: tok,
      p_salida: payloadSalida(form),
    });
    setGuardando(false);
    const out = parseRpcJsonObject(data);
    if (error || !out.success) {
      showToast(out.error || error?.message || "No se registró la salida", "error");
      return;
    }
    showToast(`Salida registrada: ${fmt(out.salida?.monto)}. El corte ya la descuenta.`, "success");
    if (typeof onGuardada === "function") onGuardada(out.salida);
    onClose?.();
  };

  const tipo = TIPOS_SALIDA.find((t) => t.id === form.tipo);

  return (
    <Modal open={open} onClose={onClose} title="Salida de efectivo">
      <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: "min(420px, 86vw)" }}>
        <div role="radiogroup" aria-label="Tipo de salida" style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 6 }}>
          {TIPOS_SALIDA.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={form.tipo === t.id}
              onClick={() => setForm((f) => ({ ...f, tipo: t.id }))}
              style={{
                padding: "9px 6px", borderRadius: 8, fontSize: 12.5, fontWeight: 800, cursor: "pointer",
                border: `1.5px solid ${form.tipo === t.id ? BRAND.primary : C.border}`,
                background: form.tipo === t.id ? `${BRAND.primary}14` : "#fff",
                color: form.tipo === t.id ? BRAND.primary : C.textMid,
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div style={{ fontSize: 11.5, color: C.textMid, marginTop: -4 }}>{tipo?.ayuda}</div>

        <label style={lbl}>
          ¿CUÁNTO SALIÓ DEL CAJÓN?
          <input aria-label="Monto" type="number" inputMode="decimal" min={0} step="0.01" value={form.monto}
            onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))} placeholder="0.00" style={{ ...inp, fontSize: 18 }} />
        </label>

        {form.tipo === "pago_proveedor" ? (
          <label style={lbl}>
            PROVEEDOR
            <input aria-label="Proveedor" value={form.proveedor} onChange={(e) => setForm((f) => ({ ...f, proveedor: e.target.value }))}
              placeholder="Nadro, Fanasa, Tenorio…" style={inp} />
          </label>
        ) : null}

        {form.tipo === "gasto" ? (
          <label style={lbl}>
            TIPO DE GASTO
            <select aria-label="Tipo de gasto" value={form.categoria} onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))} style={inp}>
              {CATEGORIAS_SALIDA_GASTO.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
        ) : null}

        {form.tipo === "retiro" ? (
          <label style={lbl}>
            ¿PARA QUÉ SE SACÓ?
            <select aria-label="Para qué se sacó" value={form.destino} onChange={(e) => setForm((f) => ({ ...f, destino: e.target.value }))} style={inp}>
              <option value="">Elige una opción…</option>
              {DESTINOS_RETIRO.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
            {form.destino ? <span style={{ fontWeight: 500, color: C.textDim }}>{(DESTINOS_RETIRO.find((d) => d.id === form.destino) || {}).ayuda}</span> : null}
          </label>
        ) : null}

        <label style={lbl}>
          {form.tipo === "pago_proveedor" ? "NOTA (opcional)" : "¿EN QUÉ SE USÓ?"}
          <input aria-label="Concepto" value={form.concepto} onChange={(e) => setForm((f) => ({ ...f, concepto: e.target.value }))}
            placeholder={form.tipo === "pago_proveedor" ? "Folio o factura" : form.tipo === "retiro" ? "Lo retiró Iván / depósito" : "Garrafón, papel de ticket…"} style={inp} />
        </label>

        {form.tipo === "pago_proveedor" ? (
          <div style={{ fontSize: 11.5, color: C.textMid, background: C.blueDim, borderRadius: 8, padding: "8px 10px", lineHeight: 1.45 }}>
            Queda como salida de este turno. El corte la descuenta. Al recibir la mercancía no hace falta volver a decir cómo se pagó.
          </div>
        ) : null}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose} disabled={guardando}
            style={{ padding: "10px 16px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.textMid, fontWeight: 700, cursor: "pointer" }}>
            Cancelar
          </button>
          <button type="button" onClick={guardar} disabled={guardando}
            style={{ padding: "10px 18px", borderRadius: 8, border: 0, background: BRAND.primary, color: "#fff", fontWeight: 800, cursor: "pointer" }}>
            {guardando ? "Guardando…" : "Registrar salida"}
          </button>
        </div>

        {turno?.salidas?.length ? (
          <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.textMid, marginBottom: 6 }}>
              SALIDAS DE ESTE TURNO · {fmt(turno.total)}
            </div>
            {turno.salidas.map((s) => (
              <div key={s.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12, padding: "3px 0" }}>
                <span style={{ color: C.text }}>
                  {etiquetaTipoSalida(s.tipo)}{s.proveedor ? ` · ${s.proveedor}` : ""}{s.concepto ? ` · ${s.concepto}` : ""}
                  <span style={{ color: C.textDim }}> · {s.registro || ""}</span>
                </span>
                <strong style={{ fontVariantNumeric: "tabular-nums" }}>{fmt(s.monto)}</strong>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
