import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { C_LIGHT } from "./constants";
import { supabase } from "./supabase";
import { Btn, Inp, showToast } from "./ui";
import { setAliasBusqueda } from "./lib/busqueda/normalizar";

const C = C_LIGHT;

const TIPOS = [
  { id: "sinonimo", label: "Sinónimo (también busca…)" },
  { id: "abreviatura", label: "Abreviatura (se reemplaza)" },
  { id: "errata", label: "Errata (se reemplaza)" },
];

const selectStyle = {
  background: "#ffffff",
  color: C.text,
  WebkitTextFillColor: C.text,
  caretColor: C.text,
  colorScheme: "light",
  border: `1px solid ${C.border}`,
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 16,
  minHeight: 42,
};

const celda = { padding: "8px 10px", borderBottom: `1px solid ${C.border}`, verticalAlign: "middle" };
const cabecera = { ...celda, textAlign: "left", fontSize: 12, color: C.textMid, background: C.cardDark };

function sessionTok() {
  return sessionStorage.getItem("farmacapital_session_token");
}

function mensajeError(error) {
  const m = String(error?.message || error || "");
  if (/does not exist|schema cache|PGRST202/i.test(m)) {
    return "Falta aplicar sql/patch_busqueda_unificada_20261204.sql en Supabase.";
  }
  return m || "No se pudo completar";
}

const VACIO = { id: null, termino: "", apunta_a: "", tipo: "sinonimo", activo: true };

export default function SinonimosBusquedaModule() {
  const [filas, setFilas] = useState([]);
  const [sinResultado, setSinResultado] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [nuevo, setNuevo] = useState(VACIO);
  const [filtro, setFiltro] = useState("");
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const tok = sessionTok();
    if (!tok) return;
    setCargando(true);
    const [lista, vacias] = await Promise.all([
      supabase.rpc("admin_listar_busqueda_alias", { p_session_token: tok }),
      supabase.rpc("admin_listar_busquedas_sin_resultado", { p_session_token: tok, p_dias: 30, p_limite: 40 }),
    ]);
    setCargando(false);
    if (lista.error) {
      showToast(mensajeError(lista.error), "error");
      return;
    }
    const rows = Array.isArray(lista.data) ? lista.data : [];
    setFilas(rows);
    setAliasBusqueda(rows);
    setSinResultado(!vacias.error && Array.isArray(vacias.data) ? vacias.data : []);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const guardar = async (fila) => {
    const tok = sessionTok();
    if (!tok) return false;
    setGuardando(true);
    const { error } = await supabase.rpc("admin_guardar_busqueda_alias", {
      p_session_token: tok,
      p_id: fila.id ?? null,
      p_termino: fila.termino,
      p_apunta_a: fila.apunta_a,
      p_tipo: fila.tipo,
      p_activo: fila.activo !== false,
    });
    setGuardando(false);
    if (error) {
      showToast(mensajeError(error), "error");
      return false;
    }
    await cargar();
    return true;
  };

  const agregar = async () => {
    if (!nuevo.termino.trim() || !nuevo.apunta_a.trim()) {
      showToast("Escribe el término y a qué apunta", "error");
      return;
    }
    if (await guardar(nuevo)) {
      setNuevo(VACIO);
      showToast("Guardado", "success");
    }
  };

  const eliminar = async (fila) => {
    if (!window.confirm(`¿Quitar «${fila.termino}» → «${fila.apunta_a}»?`)) return;
    const tok = sessionTok();
    const { error } = await supabase.rpc("admin_eliminar_busqueda_alias", { p_session_token: tok, p_id: fila.id });
    if (error) {
      showToast(mensajeError(error), "error");
      return;
    }
    await cargar();
  };

  const editarLocal = (id, cambio) =>
    setFilas((prev) => prev.map((f) => (f.id === id ? { ...f, ...cambio, _sucio: true } : f)));

  const visibles = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    if (!q) return filas;
    return filas.filter((f) => `${f.termino} ${f.apunta_a}`.toLowerCase().includes(q));
  }, [filas, filtro]);

  return (
    <div style={{ padding: 16, maxWidth: 980, margin: "0 auto", color: C.text }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>Sinónimos de búsqueda</h2>
          <p style={{ margin: "4px 0 0", color: C.textMid, fontSize: 14 }}>
            Lo que dice el cliente y lo que dice el catálogo. Aplica al buscador del POS, Cotizaciones, Devoluciones y Lo que buscan.
          </p>
        </div>
        <Btn sm ol onClick={cargar} disabled={cargando}>
          <RefreshCw size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
          Recargar
        </Btn>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 10,
          margin: "16px 0",
          padding: 12,
          background: C.card,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
        }}
      >
        <Inp
          value={nuevo.termino}
          onChange={(e) => setNuevo((n) => ({ ...n, termino: e.target.value }))}
          placeholder="Término o frase: curita, agua oxigenada"
        />
        <Inp
          value={nuevo.apunta_a}
          onChange={(e) => setNuevo((n) => ({ ...n, apunta_a: e.target.value }))}
          placeholder="Apunta a: aposito"
        />
        <select
          className="farmacapital-field-select"
          style={selectStyle}
          value={nuevo.tipo}
          onChange={(e) => setNuevo((n) => ({ ...n, tipo: e.target.value }))}
        >
          {TIPOS.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </select>
        <Btn onClick={agregar} disabled={guardando}>
          <Plus size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} />
          Agregar
        </Btn>
      </div>

      <Inp value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar la lista…" />

      <div style={{ overflowX: "auto", marginTop: 10, background: C.card, border: `1px solid ${C.border}`, borderRadius: 12 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
          <thead>
            <tr>
              <th style={cabecera}>Término</th>
              <th style={cabecera}>Apunta a</th>
              <th style={cabecera}>Tipo</th>
              <th style={cabecera}>Activo</th>
              <th style={cabecera} />
            </tr>
          </thead>
          <tbody>
            {visibles.map((f) => (
              <tr key={f.id}>
                <td style={celda}>
                  <Inp value={f.termino} onChange={(e) => editarLocal(f.id, { termino: e.target.value })} />
                </td>
                <td style={celda}>
                  <Inp value={f.apunta_a} onChange={(e) => editarLocal(f.id, { apunta_a: e.target.value })} />
                </td>
                <td style={celda}>
                  <select
                    className="farmacapital-field-select"
                    style={selectStyle}
                    value={f.tipo}
                    onChange={(e) => editarLocal(f.id, { tipo: e.target.value })}
                  >
                    {TIPOS.map((t) => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </td>
                <td style={celda}>
                  <input
                    type="checkbox"
                    checked={f.activo !== false}
                    onChange={(e) => editarLocal(f.id, { activo: e.target.checked })}
                    style={{ width: 20, height: 20, colorScheme: "light" }}
                    aria-label={`Activo: ${f.termino}`}
                  />
                </td>
                <td style={{ ...celda, whiteSpace: "nowrap" }}>
                  <Btn sm disabled={!f._sucio || guardando} onClick={() => guardar(f)}>Guardar</Btn>{" "}
                  <Btn sm ol col={C.red} onClick={() => eliminar(f)}>
                    <Trash2 size={14} />
                  </Btn>
                </td>
              </tr>
            ))}
            {!visibles.length && (
              <tr>
                <td colSpan={5} style={{ ...celda, color: C.textMid }}>
                  {cargando ? "Cargando…" : "Sin sinónimos."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h3 style={{ margin: "24px 0 4px", fontSize: 17 }}>Búsquedas sin resultado (últimos 30 días)</h3>
      <p style={{ margin: "0 0 8px", color: C.textMid, fontSize: 13 }}>
        Lo que se buscó y no apareció nada. Si es una forma de decirle a algo que sí tienes, agrégala arriba.
      </p>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12 }}>
        {sinResultado.length === 0 ? (
          <div style={{ padding: 12, color: C.textMid }}>Nada por ahora.</div>
        ) : (
          sinResultado.map((r) => (
            <div
              key={r.termino}
              style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 12px", borderBottom: `1px solid ${C.border}` }}
            >
              <button
                type="button"
                onClick={() => setNuevo((n) => ({ ...n, termino: r.termino }))}
                style={{ background: "none", border: 0, padding: 0, color: C.blue, cursor: "pointer", fontSize: 14, textAlign: "left" }}
              >
                {r.termino}
              </button>
              <span style={{ color: C.textMid, fontSize: 13 }}>{r.veces} {r.veces === 1 ? "vez" : "veces"}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
