import React from "react";

const fila = {
  display: "flex",
  flexWrap: "nowrap",
  gap: 6,
  overflowX: "auto",
  WebkitOverflowScrolling: "touch",
  paddingBottom: 2,
  scrollbarWidth: "none",
};

export default function FiltroPresentacionChips({
  opciones,
  forma,
  dosis,
  onForma,
  onDosis,
  C,
}) {
  const formas = opciones?.formas || [];
  const dosisOpts = opciones?.dosis || [];
  const mostrarForma = formas.length > 1;
  // Las dosis no se abren hasta elegir forma. Si solo hay una forma, no hace falta ese paso.
  const mostrarDosis = dosisOpts.length > 1 && (Boolean(forma) || formas.length <= 1);
  if (!mostrarForma && !mostrarDosis) return null;

  const chip = (activo) => ({
    flex: "none",
    whiteSpace: "nowrap",
    border: `1.5px solid ${activo ? (C.blue || C.primary || "#1d4ed8") : (C.border || "#e2e8f0")}`,
    background: activo ? (C.blueDim || "#eff6ff") : (C.card || "#fff"),
    color: activo ? (C.blue || "#1d4ed8") : (C.text || "#0f172a"),
    borderRadius: 999,
    padding: "6px 10px",
    fontSize: 12,
    fontWeight: 800,
    cursor: "pointer",
    fontFamily: "inherit",
  });

  const elegirForma = (id) => {
    onForma(id);
    if (dosis) onDosis("");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, margin: "8px 0 4px", minWidth: 0 }}>
      {mostrarForma && (
        <div style={fila} role="group" aria-label="Forma">
          <button type="button" style={chip(!forma)} onClick={() => elegirForma("")}>Todas</button>
          {formas.map((f) => (
            <button
              key={f.id}
              type="button"
              style={chip(forma === f.id)}
              aria-pressed={forma === f.id}
              onClick={() => elegirForma(forma === f.id ? "" : f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}
      {mostrarDosis && (
        <div style={fila} role="group" aria-label="Dosis">
          <button type="button" style={chip(!dosis)} onClick={() => onDosis("")}>Cualquier dosis</button>
          {dosisOpts.map((d) => (
            <button
              key={d.id}
              type="button"
              style={chip(dosis === d.id)}
              aria-pressed={dosis === d.id}
              onClick={() => onDosis(dosis === d.id ? "" : d.id)}
            >
              {d.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
