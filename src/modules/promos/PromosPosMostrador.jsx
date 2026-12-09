import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../../supabase";
import { C_LIGHT } from "../../constants";
import { showToast } from "../../ui";
import { hoyISOMexico, addDaysISO } from "../../lib/fecha";
import { pesoPublico } from "../../utils/pesoPublico";

const BRAND = { primary: "#0D1B2A", secondary: "#1E3ABA", accent: "#16a34a", gradient: "linear-gradient(135deg,#0D1B2A,#1E3ABA)" };

const fmt = (n) =>
  `$${parseFloat(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const DIAS = [
  { val: 1, label: "Lunes" },
  { val: 2, label: "Martes" },
  { val: 3, label: "Miércoles" },
  { val: 4, label: "Jueves" },
  { val: 5, label: "Viernes" },
  { val: 6, label: "Sábado" },
  { val: 7, label: "Domingo" },
];

const TIPOS_POS = [
  { val: "precio_fijo", label: "N por $X" },
  { val: "nxm", label: "NxM" },
  { val: "segunda_pct", label: "2da al %" },
];

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "9px 12px",
  borderRadius: 8,
  border: "1px solid #e2e8f0",
  background: "#ffffff",
  color: "#0f172a",
  fontSize: 13,
  outline: "none",
  colorScheme: "light",
  WebkitTextFillColor: "#0f172a",
  caretColor: "#0f172a",
};

const labelS = { color: "#64748b", fontSize: 11, fontWeight: 700, display: "block", marginBottom: 4 };

/** Próximo miércoles (ISO 3), o hoy si ya es miércoles. */
export function proximoMiercolesISO(hoy = hoyISOMexico()) {
  const [y, m, d] = String(hoy).slice(0, 10).split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const js = utc.getUTCDay(); // 0=dom
  const iso = js === 0 ? 7 : js;
  const add = (3 - iso + 7) % 7;
  return addDaysISO(hoy, add);
}

function previewPaquete({ tipo, piezas, valor, precioLista }) {
  const lista = pesoPublico(precioLista);
  const p = parseInt(piezas, 10) || 0;
  const v = parseFloat(valor);
  if (!(lista > 0) || p < 2 || !(v > 0)) return null;
  let paquete;
  if (tipo === "precio_fijo") paquete = v;
  else if (tipo === "nxm") paquete = lista * v;
  else if (tipo === "segunda_pct") paquete = lista + pesoPublico(lista * (100 - v) / 100);
  else return null;
  paquete = Math.round(paquete * 100) / 100;
  const unit = Math.round((paquete / p) * 100) / 100;
  if (Math.round(unit * p * 100) / 100 !== paquete) return { error: `No se reparte exacto en ${p} piezas` };
  return { paquete, regular: lista * p, unit };
}

function PromoPosModal({ initial, productos, onClose, onSaved }) {
  const C = C_LIGHT;
  const empty = {
    producto_id: "",
    tipo: "precio_fijo",
    piezas: "2",
    valor: "",
    dia_semana: "3",
    fecha_inicio: proximoMiercolesISO(),
    fecha_fin: "",
    max_paquetes_por_ticket: "1",
    activa: true,
    notas: "",
  };
  const [form, setForm] = useState(() => {
    if (!initial) return empty;
    return {
      producto_id: String(initial.producto_id || ""),
      tipo: initial.tipo || "precio_fijo",
      piezas: String(initial.piezas || 2),
      valor: String(initial.valor ?? ""),
      dia_semana: String(initial.dia_semana || 3),
      fecha_inicio: initial.fecha_inicio || proximoMiercolesISO(),
      fecha_fin: initial.fecha_fin || "",
      max_paquetes_por_ticket: String(initial.max_paquetes_por_ticket || 1),
      activa: initial.activa !== false,
      notas: initial.notas || "",
    };
  });
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const prodSel = productos.find((p) => String(p.id) === String(form.producto_id));
  const filtrados = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return productos.slice(0, 40);
    return productos.filter((p) => String(p.nombre || "").toLowerCase().includes(s) || String(p.id).includes(s)).slice(0, 40);
  }, [productos, q]);

  const piezasEf = form.tipo === "segunda_pct" ? 2 : parseInt(form.piezas, 10) || 2;
  const prev = previewPaquete({
    tipo: form.tipo,
    piezas: piezasEf,
    valor: form.valor,
    precioLista: prodSel?.precio,
  });
  const costoPaq = (parseFloat(prodSel?.costo) || 0) * piezasEf;
  const margen =
    prev && !prev.error && prev.paquete > 0
      ? Math.round(((prev.paquete - costoPaq) / prev.paquete) * 1000) / 10
      : null;

  const guardar = async () => {
    if (!form.producto_id || !form.tipo || form.valor === "") {
      setError("Completa producto, tipo y valor.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const payload = {
        producto_id: Number(form.producto_id),
        tipo: form.tipo,
        piezas: piezasEf,
        valor: parseFloat(form.valor),
        dia_semana: parseInt(form.dia_semana, 10) || 3,
        fecha_inicio: form.fecha_inicio || null,
        fecha_fin: form.fecha_fin || null,
        max_paquetes_por_ticket: parseInt(form.max_paquetes_por_ticket, 10) || 1,
        activa: !!form.activa,
        notas: form.notas?.trim() || null,
      };
      const { data, error: rpcErr } = await supabase.rpc("admin_upsert_promo_pos", {
        p_session_token: tok,
        p_id: initial?.id || null,
        p_payload: payload,
      });
      if (rpcErr) throw rpcErr;
      const margenSrv = data?.margen_pct;
      showToast(
        margenSrv != null
          ? `Guardada · margen ${margenSrv}%`
          : "Promoción de mostrador guardada",
        "success"
      );
      onSaved();
    } catch (e) {
      setError(e?.message || String(e));
    }
    setSaving(false);
  };

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", backdropFilter: "blur(4px)", zIndex: 500, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div style={{ background: C.card, borderRadius: 14, width: "min(560px,95vw)", maxHeight: "90vh", overflowY: "auto", padding: 28, boxShadow: "0 20px 60px rgba(15,45,110,.15)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h3 style={{ margin: 0, color: C.text, fontSize: 16, fontWeight: 800 }}>
            {initial ? "Editar" : "Nueva"} promo de mostrador
          </h3>
          <button type="button" onClick={onClose} style={{ background: "none", border: "none", color: C.textMid, fontSize: 22, cursor: "pointer" }}>✕</button>
        </div>

        <div style={{ marginBottom: 12 }}>
          <label style={labelS}>PRODUCTO *</label>
          <input
            style={fieldStyle}
            className="farmacapital-field-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre o id…"
          />
          <div style={{ maxHeight: 140, overflowY: "auto", border: `1px solid ${C.border}`, borderRadius: 8, marginTop: 6 }}>
            {filtrados.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { set("producto_id", String(p.id)); setQ(p.nombre); }}
                style={{
                  display: "block", width: "100%", textAlign: "left", padding: "8px 10px",
                  border: "none", borderBottom: `1px solid ${C.border}`,
                  background: String(form.producto_id) === String(p.id) ? "#eff6ff" : "#fff",
                  cursor: "pointer", fontSize: 12, color: C.text,
                }}
              >
                <strong>{p.nombre}</strong>
                <span style={{ color: C.textMid }}> · {fmt(pesoPublico(p.precio))} · costo {fmt(p.costo)} · id {p.id}</span>
              </button>
            ))}
            {!filtrados.length && <div style={{ padding: 10, color: C.textDim, fontSize: 12 }}>Sin coincidencias</div>}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
          <div>
            <label style={labelS}>TIPO *</label>
            <select
              style={fieldStyle}
              className="farmacapital-field-select"
              value={form.tipo}
              onChange={(e) => {
                const t = e.target.value;
                set("tipo", t);
                if (t === "segunda_pct") set("piezas", "2");
              }}
            >
              {TIPOS_POS.map((t) => <option key={t.val} value={t.val}>{t.label}</option>)}
            </select>
          </div>
          {form.tipo === "precio_fijo" && (
            <>
              <div>
                <label style={labelS}>PIEZAS (2–6)</label>
                <input style={fieldStyle} className="farmacapital-field-input" type="number" min="2" max="6" value={form.piezas} onChange={(e) => set("piezas", e.target.value)} />
              </div>
              <div>
                <label style={labelS}>PRECIO DEL PAQUETE ($)</label>
                <input style={fieldStyle} className="farmacapital-field-input" type="number" min="0" step="0.01" value={form.valor} onChange={(e) => set("valor", e.target.value)} />
              </div>
            </>
          )}
          {form.tipo === "nxm" && (
            <>
              <div>
                <label style={labelS}>LLEVA (N)</label>
                <input style={fieldStyle} className="farmacapital-field-input" type="number" min="2" max="6" value={form.piezas} onChange={(e) => set("piezas", e.target.value)} />
              </div>
              <div>
                <label style={labelS}>PAGA (M)</label>
                <input style={fieldStyle} className="farmacapital-field-input" type="number" min="1" value={form.valor} onChange={(e) => set("valor", e.target.value)} />
              </div>
            </>
          )}
          {form.tipo === "segunda_pct" && (
            <div>
              <label style={labelS}>% DESCUENTO 2DA</label>
              <input style={fieldStyle} className="farmacapital-field-input" type="number" min="1" max="99" value={form.valor} onChange={(e) => set("valor", e.target.value)} placeholder="50" />
            </div>
          )}
          <div>
            <label style={labelS}>DÍA</label>
            <select style={fieldStyle} className="farmacapital-field-select" value={form.dia_semana} onChange={(e) => set("dia_semana", e.target.value)}>
              {DIAS.map((d) => <option key={d.val} value={d.val}>{d.label}</option>)}
            </select>
          </div>
          <div>
            <label style={labelS}>DESDE</label>
            <input style={fieldStyle} className="farmacapital-field-input" type="date" value={form.fecha_inicio} onChange={(e) => set("fecha_inicio", e.target.value)} />
          </div>
          <div>
            <label style={labelS}>HASTA (vacío = indefinido)</label>
            <input style={fieldStyle} className="farmacapital-field-input" type="date" value={form.fecha_fin} onChange={(e) => set("fecha_fin", e.target.value)} />
          </div>
          <div>
            <label style={labelS}>TOPE POR TICKET</label>
            <input style={fieldStyle} className="farmacapital-field-input" type="number" min="1" max="10" value={form.max_paquetes_por_ticket} onChange={(e) => set("max_paquetes_por_ticket", e.target.value)} />
          </div>
          <div style={{ gridColumn: "1/-1" }}>
            <label style={labelS}>NOTAS</label>
            <input style={fieldStyle} className="farmacapital-field-input" value={form.notas} onChange={(e) => set("notas", e.target.value)} placeholder="Cuaderno: …" />
          </div>
          <div style={{ gridColumn: "1/-1", display: "flex", alignItems: "center", gap: 10 }}>
            <input type="checkbox" id="promo_pos_activa" checked={form.activa} onChange={(e) => set("activa", e.target.checked)} style={{ width: 16, height: 16, cursor: "pointer" }} />
            <label htmlFor="promo_pos_activa" style={{ ...labelS, marginBottom: 0, cursor: "pointer" }}>ACTIVA</label>
          </div>
        </div>

        {prodSel && (
          <div style={{
            background: prev?.error || (margen != null && margen < 0) ? C.redDim : C.greenDim,
            border: `1px solid ${(prev?.error || (margen != null && margen < 0) ? C.red : C.green)}30`,
            borderRadius: 8, padding: "10px 12px", marginBottom: 12, fontSize: 13,
          }}>
            {prev?.error ? (
              <span style={{ color: C.red, fontWeight: 700 }}>{prev.error}</span>
            ) : prev ? (
              <span style={{ color: C.text, fontWeight: 700 }}>
                Normal {fmt(prev.regular)} → Promo {fmt(prev.paquete)}
                {margen != null && <> · margen {margen}%</>}
                {costoPaq > 0 && <> · costo {fmt(costoPaq)}</>}
              </span>
            ) : (
              <span style={{ color: C.textMid }}>Completa el valor para ver la vista previa</span>
            )}
          </div>
        )}

        {error && (
          <div style={{ background: C.redDim, border: `1px solid ${C.red}30`, borderRadius: 8, padding: "10px 12px", marginBottom: 12, color: C.red, fontSize: 13 }}>
            {error}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button type="button" onClick={onClose} style={{ padding: "9px 20px", borderRadius: 8, border: `1px solid ${C.border}`, background: "transparent", color: C.textMid, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            Cancelar
          </button>
          <button type="button" onClick={guardar} disabled={saving} style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: BRAND.gradient, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
            {saving ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PromosPosMostrador({ productos }) {
  const C = C_LIGHT;
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);

  const fetchList = useCallback(async () => {
    setLoading(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { data, error } = await supabase.rpc("admin_listar_promos_pos", { p_session_token: tok });
    if (error) {
      showToast("Error cargando promos de mostrador: " + error.message, "error");
      setPromos([]);
    } else {
      setPromos(Array.isArray(data) ? data : []);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchList(); }, [fetchList]);

  const toggle = async (p) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { error } = await supabase.rpc("admin_toggle_promo_pos", {
      p_session_token: tok,
      p_id: p.id,
      p_activa: !p.activa,
    });
    if (error) { showToast("Error: " + error.message, "error"); return; }
    fetchList();
  };

  const diaLabel = (n) => DIAS.find((d) => d.val === Number(n))?.label || n;

  const margenPct = (p) => {
    const paq = parseFloat(p.precio_paquete);
    const costo = parseFloat(p.costo_paquete);
    if (!(paq > 0)) return null;
    return Math.round(((paq - costo) / paq) * 1000) / 10;
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 12 }}>
        <div style={{ flex: "1 1 auto", minWidth: 0, color: C.textMid, fontSize: 12 }}>
          Solo cajas en el POS · no aparecen en la tienda en línea · 1 paquete por ticket por defecto
        </div>
        <button
          type="button"
          onClick={() => setModal("new")}
          style={{ padding: "9px 20px", borderRadius: 8, border: "none", background: BRAND.gradient, color: "#fff", fontWeight: 700, fontSize: 13, cursor: "pointer", flexShrink: 0 }}
        >
          Nueva promo de mostrador
        </button>
      </div>

      {loading ? (
        <div style={{ color: C.textMid, textAlign: "center", padding: 40 }}>Cargando…</div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {!promos.length && (
            <div style={{ color: C.textMid, textAlign: "center", padding: 40, background: C.card, borderRadius: 12, border: `1px solid ${C.border}` }}>
              Sin promos de mostrador. Crea la del miércoles o córrela en SQL.
            </div>
          )}
          {promos.map((p) => {
            const m = margenPct(p);
            return (
              <div
                key={p.id}
                style={{
                  background: C.card,
                  border: `1px solid ${p.aplica_hoy ? C.green : C.border}`,
                  borderRadius: 12,
                  padding: 16,
                  display: "flex",
                  gap: 16,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 800, color: C.text, fontSize: 14 }}>{p.producto}</span>
                    <span style={{ padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700, background: C.blue + "18", color: C.blue }}>{p.etiqueta}</span>
                    {p.aplica_hoy && (
                      <span style={{ padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700, background: C.greenDim, color: C.green }}>Aplica hoy</span>
                    )}
                    {!p.activa && (
                      <span style={{ padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700, background: C.cardDark, color: C.textMid }}>Pausada</span>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, color: C.textDim }}>
                    <span>
                      {fmt(p.precio_regular)} → <strong style={{ color: C.green }}>{fmt(p.precio_paquete)}</strong>
                      {m != null && <> · margen {m}%</>}
                    </span>
                    <span>{diaLabel(p.dia_semana)}</span>
                    <span>Desde {p.fecha_inicio}{p.fecha_fin ? ` · hasta ${p.fecha_fin}` : ""}</span>
                    <span>Usos {p.usos || 0} · ahorro acum. {fmt(p.ahorro_total)}</span>
                    <span>Stock {p.stock ?? "—"}</span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => setModal(p)}
                    style={{ padding: "6px 12px", borderRadius: 7, border: `1px solid ${C.amber}30`, background: "#fef3c7", color: C.amber, cursor: "pointer", fontSize: 12, fontWeight: 700 }}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => toggle(p)}
                    style={{
                      padding: "6px 12px", borderRadius: 7,
                      border: `1px solid ${p.activa ? C.red : C.green}30`,
                      background: p.activa ? C.redDim : C.greenDim,
                      color: p.activa ? C.red : C.green,
                      cursor: "pointer", fontSize: 12, fontWeight: 700,
                    }}
                  >
                    {p.activa ? "Pausar" : "Activar"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modal && (
        <PromoPosModal
          initial={modal === "new" ? null : modal}
          productos={productos}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); fetchList(); }}
        />
      )}
    </div>
  );
}
