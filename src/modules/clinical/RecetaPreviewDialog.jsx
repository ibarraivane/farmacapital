import { useCallback, useEffect, useRef } from "react";
import { C, INK } from "./fichaTema";

/**
 * Vista previa de la receta (la misma hoja que se imprime) antes de mandarla a la Brother.
 */
/** Ajusta el zoom del iframe para que una hoja carta completa (con firma) quepa en pantalla. */
function ajustarHoja(iframe) {
  const doc = iframe?.contentDocument;
  const hoja = doc?.querySelector(".hoja");
  if (!doc || !hoja) return;
  doc.documentElement.style.zoom = "1";
  const margen = 32; // padding del body en pantalla (16 px arriba y abajo)
  const ancho = hoja.offsetWidth + margen;
  const alto = hoja.offsetHeight + margen;
  const escala = Math.min(iframe.clientWidth / ancho, iframe.clientHeight / alto, 1);
  if (escala > 0) doc.documentElement.style.zoom = String(Math.floor(escala * 1000) / 1000);
}

export default function RecetaPreviewDialog({
  html,
  onClose,
  onImprimir,
  imprimiendo = false,
  folio = "",
  titulo = "Revisar receta",
  descripcion = "Así va a salir en la hoja carta. Al imprimir también queda en farmacia para que la surtan.",
  textoImprimir = "Imprimir",
  textoImprimiendo = "Imprimiendo…",
  testId = "receta-preview",
  pieFolio = "en farmacia",
}) {
  const frameRef = useRef(null);
  const ajustar = useCallback(() => ajustarHoja(frameRef.current), []);

  useEffect(() => {
    if (!html) return undefined;
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [html, ajustar]);

  useEffect(() => {
    if (!html || imprimiendo) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [html, imprimiendo, onClose]);

  if (!html) return null;

  return (
    <div
      role="presentation"
      onClick={imprimiendo ? undefined : onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2200,
        background: "rgba(0, 21, 52, 0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "max(12px, env(safe-area-inset-top, 0px)) 12px max(12px, env(safe-area-inset-bottom, 0px))",
        boxSizing: "border-box",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="receta-preview-titulo"
        data-testid={testId}
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          borderRadius: 16,
          width: "min(900px, 100%)",
          height: "96dvh",
          maxHeight: "96vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 16px 48px rgba(0,0,0,.28)",
          overflow: "hidden",
        }}
      >
        <div style={{ padding: "10px 16px 8px", borderBottom: `1px solid ${C.border}` }}>
          <div id="receta-preview-titulo" style={{ fontSize: 18, fontWeight: 800, color: INK }}>
            {titulo}
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: C.textMid, lineHeight: 1.4 }}>
            {descripcion}
          </p>
          {folio ? (
            <div style={{ marginTop: 8, fontSize: 13, fontWeight: 800, color: "#02A158" }}>Folio {folio}{pieFolio ? ` · ${pieFolio}` : ""}</div>
          ) : null}
        </div>
        <iframe
          title={titulo === "Revisar receta" ? "Vista previa de la receta" : `Vista previa: ${titulo}`}
          ref={frameRef}
          srcDoc={html}
          onLoad={ajustar}
          style={{ flex: 1, width: "100%", border: 0, background: "#fff", minHeight: 240 }}
        />
        <div
          style={{
            display: "flex",
            gap: 8,
            justifyContent: "flex-end",
            flexWrap: "wrap",
            padding: "8px 12px",
            borderTop: `1px solid ${C.border}`,
            background: "#fff",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            disabled={imprimiendo}
            style={{
              minHeight: 48,
              padding: "0 16px",
              borderRadius: 10,
              border: `1px solid ${C.border}`,
              background: "#fff",
              color: INK,
              fontWeight: 700,
              fontSize: 15,
              cursor: imprimiendo ? "wait" : "pointer",
            }}
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={onImprimir}
            disabled={imprimiendo}
            style={{
              minHeight: 48,
              padding: "0 18px",
              borderRadius: 10,
              border: "none",
              background: INK,
              color: "#fff",
              fontWeight: 800,
              fontSize: 15,
              cursor: imprimiendo ? "wait" : "pointer",
            }}
          >
            {imprimiendo ? textoImprimiendo : textoImprimir}
          </button>
        </div>
      </div>
    </div>
  );
}
