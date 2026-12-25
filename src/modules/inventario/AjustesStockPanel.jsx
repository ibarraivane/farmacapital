import React, { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { C_LIGHT } from "../../constants";

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
}

export default function AjustesStockPanel() {
  const C = C_LIGHT;
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState({});
  const [ocupado, setOcupado] = useState(null);

  const cargar = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      setError("Sesión expirada.");
      setFilas([]);
      return;
    }
    const { data, error: err } = await supabase.rpc("admin_listar_ajustes_stock", { p_session_token: tok });
    if (err) {
      setError(err.message?.includes("admin_listar_ajustes_stock")
        ? "Falta correr sql/patch_ajustes_stock_pos_20261222.sql en Supabase."
        : (err.message || "No se pudieron cargar los ajustes."));
      setFilas([]);
      return;
    }
    setError("");
    setFilas(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const resolver = async (fila, accion) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    const corr = edit[fila.id] || {};
    setOcupado(fila.id);
    const { error: err } = await supabase.rpc("admin_resolver_ajuste_stock", {
      p_session_token: tok,
      p_id: fila.id,
      p_accion: accion,
      p_cajas: accion === "aprobar" ? num(corr.cajas ?? fila.cajas_contadas) : null,
      p_unidades: accion === "aprobar" ? num(corr.unidades ?? fila.unidades_contadas) : null,
      p_blisters: accion === "aprobar" ? num(corr.blisters ?? fila.blisters_contados) : null,
      p_nota: null,
    });
    setOcupado(null);
    if (err) {
      setError(err.message || "No se pudo resolver.");
      return;
    }
    await cargar();
  };

  if (filas == null) {
    return <div style={{ padding: 20, color: C.textMid }}>Cargando ajustes de stock…</div>;
  }

  return (
    <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <h2 style={{ margin: 0, fontSize: 18, color: C.text }}>Ajustes de stock</h2>
        <p style={{ margin: "6px 0 0", color: C.textMid, fontSize: 13, lineHeight: 1.45 }}>
          Conteos que mandó el mostrador. El inventario no cambia hasta que apruebes.
        </p>
      </div>
      {error ? <div style={{ color: C.red, fontWeight: 700, fontSize: 13 }}>{error}</div> : null}
      {filas.length === 0 && !error ? (
        <div style={{ color: C.textMid, fontSize: 14 }}>No hay conteos pendientes.</div>
      ) : null}
      {filas.map((f) => {
        const corr = edit[f.id] || {
          cajas: f.cajas_contadas,
          unidades: f.unidades_contadas,
          blisters: f.blisters_contados,
        };
        return (
          <section key={f.id} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 14 }}>
            <div style={{ fontWeight: 900, color: C.text }}>{f.nombre}</div>
            <div style={{ fontSize: 12, color: C.textMid, marginTop: 2 }}>
              {f.sku || "—"} · pidió {f.solicitado_por_nombre}
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: C.text, lineHeight: 1.5 }}>
              Sistema: {f.cajas_sistema} cajas
              {f.venta_unidad ? ` · ${f.unidades_sistema} pzas · ${f.blisters_sistema} blisters` : ""}
              <br />
              Contó: {f.cajas_contadas} cajas
              {f.venta_unidad ? ` · ${f.unidades_contadas} pzas · ${f.blisters_contados} blisters` : ""}
              {f.motivo ? <><br />Motivo: {f.motivo}</> : null}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
              <label style={{ fontSize: 12, fontWeight: 700 }}>
                Cajas
                <input
                  className="farmacapital-field-input"
                  type="number"
                  min="0"
                  value={corr.cajas}
                  onChange={(e) => setEdit((prev) => ({ ...prev, [f.id]: { ...corr, cajas: e.target.value } }))}
                  style={campo()}
                />
              </label>
              {f.venta_unidad ? (
                <>
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Piezas
                    <input
                      className="farmacapital-field-input"
                      type="number"
                      min="0"
                      value={corr.unidades}
                      onChange={(e) => setEdit((prev) => ({ ...prev, [f.id]: { ...corr, unidades: e.target.value } }))}
                      style={campo()}
                    />
                  </label>
                  <label style={{ fontSize: 12, fontWeight: 700 }}>
                    Blisters
                    <input
                      className="farmacapital-field-input"
                      type="number"
                      min="0"
                      value={corr.blisters}
                      onChange={(e) => setEdit((prev) => ({ ...prev, [f.id]: { ...corr, blisters: e.target.value } }))}
                      style={campo()}
                    />
                  </label>
                </>
              ) : null}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
              <button type="button" disabled={ocupado === f.id} onClick={() => resolver(f, "aprobar")} style={boton(C.green || "#15803d")}>
                Aprobar
              </button>
              <button type="button" disabled={ocupado === f.id} onClick={() => resolver(f, "rechazar")} style={boton(C.red || "#b91c1c")}>
                Rechazar
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function campo() {
  return {
    display: "block",
    width: 88,
    marginTop: 4,
    padding: "6px 8px",
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    color: "#0f172a",
    colorScheme: "light",
    WebkitTextFillColor: "#0f172a",
    caretColor: "#0f172a",
  };
}

function boton(bg) {
  return {
    minHeight: 40,
    padding: "0 14px",
    border: 0,
    borderRadius: 10,
    background: bg,
    color: "#fff",
    fontWeight: 800,
    cursor: "pointer",
  };
}
