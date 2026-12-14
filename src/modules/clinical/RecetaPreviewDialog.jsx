import { useEffect } from "react";
import { C, INK } from "./fichaTema";

/**
 * Vista previa de la receta (la misma hoja que se imprime) antes de mandarla a la Brother.
 */
export default function RecetaPreviewDialog({ html, onClose, onImprimir, imprimiendo = false, folio = "" }) {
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
        data-testid="receta-preview"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#fff",
          borderRadius: 16,
          width: "min(760px, 100%)",
          height: "min(96dvh, 980px)",
          maxHeight: "96vh",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 16px 48px rgba(0,0,0,.28)",
          overflow: "hidden",
        }}
      >
        <div style={{ padding: "14px 16px 10px", borderBottom: `1px solid ${C.border}` }}>
          <div id="receta-preview-titulo" style={{ fontSize: 18, fontWeight: 800, color: INK }}>
            Revisar receta
          </div>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: C.textMid, lineHeight: 1.4 }}>
            Léela aquí en grande. En la impresora sale en hoja carta, con este mismo texto, y también queda en farmacia.
          </p>
          {folio ? (
            <div style={{ marginTop: 8, fontSize: 13, fontWeight: 800, color: "#02A158" }}>Folio {folio} · en farmacia</div>
          ) : null}
        </div>
        <iframe
          title="Vista previa de la receta"
          srcDoc={html}
          style={{ flex: 1, width: "100%", border: 0, background: "#fff", minHeight: 240 }}
        />
        <div
          style={{
            display: "flex",
            gap: 8,
            justifyContent: "flex-end",
            flexWrap: "wrap",
            padding: 12,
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
            {imprimiendo ? "Imprimiendo…" : "Imprimir"}
          </button>
        </div>
      </div>
    </div>
  );
}
