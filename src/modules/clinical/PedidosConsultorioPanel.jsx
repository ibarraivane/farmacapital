import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { getSessionToken } from "../../utils";
import { showToast } from "../../ui";
import { C_LIGHT, BRAND } from "../../constants";
import { fieldStyleInsumo } from "../../lib/insumosConsultorio";
import { rolEsAdmin } from "../../utils/permissions";

function mensajeRpc(err, data) {
  const m = err?.message || data?.error || "";
  if (/consultorio_|does not exist|schema cache/i.test(m)) {
    return "Falta correr sql/patch_inventario_consultorio_20261214.sql en Supabase.";
  }
  return m || "No se pudo completar.";
}

export default function PedidosConsultorioPanel({ usuario, onCambio }) {
  const C = C_LIGHT;
  const field = fieldStyleInsumo();
  const esAdmin = rolEsAdmin(usuario?.rol);
  const [estado, setEstado] = useState("pendiente");
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [cantidades, setCantidades] = useState({});
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    const tok = getSessionToken();
    if (!tok) {
      setError("Sesión vencida. Vuelve a entrar.");
      setCargando(false);
      return;
    }
    setCargando(true);
    const { data, error: err } = await supabase.rpc("empleado_listar_pedidos_consultorio", {
      p_session_token: tok,
      p_estado: estado,
    });
    setCargando(false);
    if (err || data?.success === false) {
      setError(mensajeRpc(err, data));
      setPedidos([]);
      return;
    }
    setError("");
    const lista = data?.pedidos || [];
    setPedidos(lista);
    const next = {};
    for (const p of lista) {
      for (const it of p.items || []) {
        const ya = Number(it.cantidad_surtida) || 0;
        const pedida = Number(it.cantidad_pedida) || 0;
        next[`${p.id}-${it.insumo_id}`] = String(Math.max(0, Math.round((pedida - ya) * 100) / 100));
      }
    }
    setCantidades(next);
  }, [estado]);

  useEffect(() => { cargar(); }, [cargar]);

  const surtir = async (pedido, items) => {
    const tok = getSessionToken();
    setOcupado(pedido.id);
    const { data, error: err } = await supabase.rpc("empleado_surtir_pedido_consultorio", {
      p_session_token: tok,
      p_pedido_id: pedido.id,
      p_items: items,
    });
    setOcupado(null);
    if (err || data?.success === false) {
      showToast(mensajeRpc(err, data), "error");
      return;
    }
    const sins = (data.items || []).filter((x) => x.resultado === "sin_existencia");
    if (sins.length) {
      showToast(`${sins.length} renglón${sins.length === 1 ? "" : "es"} sin existencia en el anaquel. No se descontó.`, "warning");
    } else {
      showToast("Pedido surtido. El gasto quedó en insumos del consultorio.", "success");
    }
    cargar();
    onCambio?.();
  };

  return (
    <div style={{ padding: "16px 16px 32px", maxWidth: 920, margin: "0 auto" }}>
      <h2 style={{ margin: "0 0 4px", color: C.text, fontSize: 18, fontWeight: 800 }}>Pedidos del consultorio</h2>
      <p style={{ margin: "0 0 12px", color: C.textMid, fontSize: 13 }}>
        Lo que el médico pidió. Si hay en el anaquel, se sube y deja de venderse. Si no hay, el renglón queda sin existencia.
      </p>
      <div style={{ display: "flex", gap: 6, marginBottom: 14, flexWrap: "wrap" }}>
        {[["pendiente", "Pendientes"], ["surtido", "Surtidos"], ["recibido", "Recibidos"]].map(([id, label]) => (
          <button key={id} type="button" onClick={() => setEstado(id)} style={{
            padding: "7px 12px", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 12,
            border: `1px solid ${estado === id ? BRAND.primary : C.border}`,
            background: estado === id ? "#eef1fb" : "#fff", color: estado === id ? BRAND.primary : C.textMid,
          }}>{label}</button>
        ))}
      </div>
      {cargando && <div style={{ color: C.textMid, fontSize: 13 }}>Cargando pedidos…</div>}
      {!cargando && error && <div style={{ color: C.red, fontSize: 13 }}>{error}</div>}
      {!cargando && !error && pedidos.length === 0 && (
        <div style={{ color: C.textMid, fontSize: 13, padding: "18px 0" }}>No hay pedidos {estado === "pendiente" ? "pendientes" : `en estado ${estado}`}.</div>
      )}
      {pedidos.map((p) => (
        <article key={p.id} style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 14, marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            <strong style={{ color: C.text }}>Pedido #{p.id}</strong>
            <span style={{ color: C.textMid, fontSize: 12 }}>{p.solicitado_por || "Consultorio"} · {p.estado}</span>
          </div>
          {(p.items || []).map((it) => {
            const key = `${p.id}-${it.insumo_id}`;
            return (
              <div key={it.id || key} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "8px 0", borderTop: `1px solid ${C.border}` }}>
                <div style={{ flex: "1 1 180px" }}>
                  <div style={{ fontWeight: 700, color: C.text, fontSize: 13 }}>{it.nombre}</div>
                  <div style={{ fontSize: 11, color: C.textMid }}>
                    Pedido {it.cantidad_pedida} {it.unidad}
                    {it.cantidad_surtida != null ? ` · surtido ${it.cantidad_surtida}` : ""}
                    {it.compra_directa ? " · Compra directa" : it.producto_nombre ? ` · ${it.producto_nombre}` : ""}
                  </div>
                  {it.sin_existencia && <div style={{ fontSize: 11, fontWeight: 800, color: C.red }}>Sin existencia</div>}
                  {it.compra_directa && esAdmin && <div style={{ fontSize: 11, color: C.amber }}>Comprar en Insumos del consultorio</div>}
                </div>
                {estado === "pendiente" && !it.compra_directa && it.cantidad_surtida == null && (
                  <input
                    className="farmacapital-field-input"
                    inputMode="decimal"
                    value={cantidades[key] ?? ""}
                    onChange={(e) => setCantidades((s) => ({ ...s, [key]: e.target.value }))}
                    style={{ ...field, width: 88 }}
                    aria-label={`Cantidad a subir de ${it.nombre}`}
                  />
                )}
              </div>
            );
          })}
          {estado === "pendiente" && (
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <button type="button" disabled={ocupado === p.id} onClick={() => {
                const items = (p.items || []).filter((it) => !it.compra_directa && it.cantidad_surtida == null).map((it) => ({
                  insumo_id: it.insumo_id,
                  cantidad: Number(String(cantidades[`${p.id}-${it.insumo_id}`] ?? "").replace(",", ".")) || 0,
                })).filter((it) => it.cantidad > 0);
                if (!items.length) { showToast("Indica cuánto sube de cada renglón.", "warning"); return; }
                surtir(p, items);
              }} style={{
                padding: "8px 14px", borderRadius: 8, border: "none", cursor: "pointer",
                background: BRAND.primary, color: "#fff", fontWeight: 700, fontSize: 12,
              }}>{ocupado === p.id ? "Subiendo…" : "Surtir"}</button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}

export async function contarPedidosConsultorioPendientes() {
  const tok = getSessionToken();
  if (!tok) return 0;
  const { data, error } = await supabase.rpc("empleado_listar_pedidos_consultorio", {
    p_session_token: tok,
    p_estado: "pendiente",
  });
  if (error || data?.success === false) return 0;
  return (data?.pedidos || []).length;
}
