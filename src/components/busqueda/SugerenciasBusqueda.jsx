import React, { useEffect, useRef, useState } from "react";
import { C_LIGHT as C } from "../../constants";
import { buildVocabularioDesdeFilas } from "../../lib/busqueda/sugerir";

const BRAND = { primary: "#0D1B2A" };

const SKINS = {
  inventario: {
    background: "rgba(15,45,110,.08)",
    border: "rgba(15,45,110,.25)",
    fontSize: 12,
    labelWeight: 800,
  },
  tienda: {
    background: `${BRAND.primary}12`,
    border: `${BRAND.primary}35`,
    fontSize: 13,
    labelWeight: 700,
  },
};

function normalizarToken(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ñ/g, "n");
}

/** Resalta en negrita los tokens que cambiaron respecto a la consulta escrita. */
export function consultaConCorreccionesResaltadas(consultaOriginal, consulta) {
  const orig = String(consultaOriginal || "").trim().split(/\s+/).filter(Boolean);
  const sug = String(consulta || "").trim().split(/\s+/).filter(Boolean);
  return sug.map((tok, i) => {
    const o = orig[i] ?? "";
    const cambio = o && normalizarToken(tok) !== normalizarToken(o);
    // eslint-disable-next-line react/no-array-index-key
    return <React.Fragment key={`${i}-${tok}`}>{i > 0 ? " " : null}{cambio ? <strong>{tok}</strong> : tok}</React.Fragment>;
  });
}

/**
 * @param {{
 *   sugerencias: { consulta: string, conteo?: number }[],
 *   consultaOriginal: string,
 *   onElegir: (consulta: string) => void,
 *   primeraRef?: React.Ref<HTMLButtonElement>,
 *   variante?: "inventario" | "tienda",
 *   style?: React.CSSProperties,
 * }} props
 */
export default function SugerenciasBusqueda({
  sugerencias,
  consultaOriginal,
  onElegir,
  primeraRef,
  variante = "tienda",
  style,
}) {
  if (!sugerencias?.length) return null;
  const skin = SKINS[variante] || SKINS.tienda;
  return (
    <div
      style={{
        marginBottom: 14,
        padding: "10px 12px",
        borderRadius: 10,
        background: skin.background,
        border: `1px solid ${skin.border}`,
        fontSize: skin.fontSize,
        color: C.text,
        lineHeight: 1.5,
        ...style,
      }}
    >
      <div style={{ fontWeight: skin.labelWeight, color: BRAND.primary, marginBottom: 8 }}>
        ¿Quisiste decir?
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {sugerencias.map((s, i) => (
          <button
            key={s.consulta}
            type="button"
            ref={i === 0 ? primeraRef : undefined}
            onClick={() => onElegir(s.consulta)}
            style={{
              display: "block",
              width: "100%",
              minHeight: 40,
              textAlign: "left",
              padding: "8px 10px",
              borderRadius: 8,
              border: `1px solid ${skin.border}`,
              background: "#ffffff",
              color: BRAND.primary,
              cursor: "pointer",
              fontSize: "inherit",
              fontFamily: "var(--fc-body)",
              lineHeight: 1.35,
            }}
          >
            <span style={{ fontWeight: 600 }}>
              {consultaConCorreccionesResaltadas(consultaOriginal, s.consulta)}
            </span>
            {typeof s.conteo === "number" ? (
              <span style={{ color: C.textMid, fontWeight: 500 }}> ({s.conteo})</span>
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}

let vocabSesionCache = null;
let vocabSesionPromise = null;

/** Vocabulario RPC para pantallas sin catálogo en memoria (una carga por sesión de pestaña). */
export async function cargarVocabularioBusquedaRpc(supabase) {
  if (vocabSesionCache) return vocabSesionCache;
  if (vocabSesionPromise) return vocabSesionPromise;
  vocabSesionPromise = (async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return null;
    const { data, error } = await supabase.rpc("empleado_listar_vocabulario_busqueda", {
      p_session_token: tok,
    });
    if (error) {
      console.warn("[busqueda] empleado_listar_vocabulario_busqueda:", error.message);
      return null;
    }
    const filas = Array.isArray(data) ? data : [];
    const vocab = buildVocabularioDesdeFilas(filas);
    vocabSesionCache = vocab;
    return vocab;
  })();
  return vocabSesionPromise;
}

/** Hook: vocabulario de sugerencias vía RPC (una carga por pestaña). */
export function useVocabularioBusquedaRpc(supabase) {
  const ref = useRef(vocabSesionCache);
  const [listo, setListo] = useState(Boolean(vocabSesionCache));
  useEffect(() => {
    if (ref.current) {
      setListo(true);
      return;
    }
    void cargarVocabularioBusquedaRpc(supabase).then((v) => {
      if (v) {
        ref.current = v;
        setListo(true);
      }
    });
  }, [supabase]);
  return { ref: ref, listo };
}