import React, { useEffect, useState } from "react";
import { supabase } from "../../../supabase";

function Paso({ label, valor, onChange, C }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <span style={{ fontSize: 12, fontWeight: 800, color: C.text }}>{label}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <button
          type="button"
          aria-label={`Menos ${label}`}
          onClick={() => onChange(Math.max(0, valor - 1))}
          style={btn(C)}
        >
          −
        </button>
        <strong style={{ minWidth: 28, textAlign: "center", fontSize: 16, color: C.text }}>{valor}</strong>
        <button
          type="button"
          aria-label={`Más ${label}`}
          onClick={() => onChange(valor + 1)}
          style={btn(C)}
        >
          +
        </button>
      </div>
    </div>
  );
}

function btn(C) {
  return {
    width: 36,
    height: 36,
    borderRadius: 10,
    border: `1px solid ${C.border}`,
    background: "#fff",
    color: C.text,
    fontSize: 20,
    fontWeight: 800,
    cursor: "pointer",
  };
}

export default function PosAjusteStock({ producto, stockCajas, C, onToast }) {
  const vendePieza = Boolean(producto?.venta_unidad);
  const [cajas, setCajas] = useState(Math.max(0, Number(stockCajas) || 0));
  const [unidades, setUnidades] = useState(Math.max(0, Number(producto?.stock_unidades) || 0));
  const [blisters, setBlisters] = useState(Math.max(0, Number(producto?.stock_blisters) || 0));
  const [motivo, setMotivo] = useState("");
  const [pendiente, setPendiente] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    setCajas(Math.max(0, Number(stockCajas) || 0));
    setUnidades(Math.max(0, Number(producto?.stock_unidades) || 0));
    setBlisters(Math.max(0, Number(producto?.stock_blisters) || 0));
    setMotivo("");
    setAbierto(false);
  }, [producto?.id, stockCajas, producto?.stock_unidades, producto?.stock_blisters]);

  useEffect(() => {
    let vivo = true;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok || !producto?.id) {
      setPendiente(null);
      return undefined;
    }
    supabase.rpc("empleado_ajuste_stock_pendiente", {
      p_session_token: tok,
      p_producto_id: producto.id,
    }).then(({ data, error }) => {
      if (!vivo) return;
      if (error) {
        setPendiente(null);
        return;
      }
      const row = Array.isArray(data) ? data[0] : data;
      setPendiente(row?.id ? row : null);
    });
    return () => { vivo = false; };
  }, [producto?.id]);

  if (!producto || producto.tipo === "servicio") return null;

  const enviar = async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      onToast?.("Sesión expirada.", "error");
      return;
    }
    setEnviando(true);
    const { data, error } = await supabase.rpc("empleado_solicitar_ajuste_stock", {
      p_session_token: tok,
      p_producto_id: producto.id,
      p_cajas: cajas,
      p_unidades: vendePieza ? unidades : 0,
      p_blisters: vendePieza ? blisters : 0,
      p_motivo: motivo,
    });
    setEnviando(false);
    if (error) {
      onToast?.(error.message || "No se pudo enviar el conteo.", "error");
      return;
    }
    setPendiente({ id: data, cajas_contadas: cajas, unidades_contadas: unidades, blisters_contados: blisters });
    setAbierto(false);
    onToast?.("Conteo enviado. El stock no cambia hasta que un admin lo apruebe.", "success");
  };

  return (
    <div style={{ marginTop: 10, padding: 10, borderRadius: 12, border: `1px solid ${C.border}`, background: C.bg }}>
      {pendiente ? (
        <div style={{ fontSize: 12, fontWeight: 800, color: C.amber || "#b45309", lineHeight: 1.4 }}>
          Conteo enviado: sistema en espera de aprobación. El stock sigue igual hasta que lo autoricen.
        </div>
      ) : !abierto ? (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          style={{
            border: "none",
            background: "transparent",
            color: C.blue,
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
            padding: 0,
            fontFamily: "inherit",
          }}
        >
          El stock no coincide · contar y enviar
        </button>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.4 }}>
            Cuenta lo que hay en anaquel. Al enviar, un admin lo revisa. Mientras tanto no se puede vender de más.
          </div>
          <Paso label="Cajas cerradas" valor={cajas} onChange={setCajas} C={C} />
          {vendePieza && (
            <>
              <Paso label="Piezas de caja abierta" valor={unidades} onChange={setUnidades} C={C} />
              <Paso label="Blisters sueltos" valor={blisters} onChange={setBlisters} C={C} />
            </>
          )}
          <input
            className="farmacapital-field-input"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Motivo (opcional)"
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: "8px 10px",
              borderRadius: 8,
              border: `1px solid ${C.border}`,
              background: "#ffffff",
              color: "#0f172a",
              colorScheme: "light",
              WebkitTextFillColor: "#0f172a",
              caretColor: "#0f172a",
            }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              disabled={enviando}
              onClick={enviar}
              style={{
                flex: 1,
                minHeight: 40,
                border: 0,
                borderRadius: 10,
                background: C.blue,
                color: "#fff",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {enviando ? "Enviando…" : "Enviar"}
            </button>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              style={{
                minHeight: 40,
                padding: "0 12px",
                borderRadius: 10,
                border: `1px solid ${C.border}`,
                background: "#fff",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
