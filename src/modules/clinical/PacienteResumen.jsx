import { C_LIGHT } from "../../constants";
import { Box, Tag } from "../../ui";

const C = C_LIGHT;

const titulo = {
  color: C.textDim,
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: 0.5,
  marginBottom: 8,
};

function parseObj(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw === "string" && raw.trim().startsWith("{")) {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }
  return {};
}

function parseMeds(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string" && raw.trim().startsWith("[")) {
    try {
      const a = JSON.parse(raw);
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  }
  return [];
}

export function resumenVitales(sv) {
  const v = parseObj(sv);
  return [
    v.ta && `TA ${v.ta}`,
    v.fc && `FC ${v.fc}`,
    v.temp && `${v.temp}°C`,
    v.sat && `SpO₂ ${v.sat}%`,
    v.peso && `${v.peso} kg`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Recetas emitidas antes (más reciente primero). `onRepetir(receta)` es opcional. */
export function RecetasAnteriores({ recetas, onRepetir }) {
  if (!recetas?.length) return null;
  return (
    <Box style={{ padding: 14, marginBottom: 12 }}>
      <div style={titulo}>RECETAS ANTERIORES ({recetas.length})</div>
      <div style={{ display: "grid", gap: 8, maxHeight: 260, overflowY: "auto" }}>
        {recetas.map((r) => {
          const meds = parseMeds(r.medicamentos);
          return (
            <div key={r.id || r.folio} style={{ padding: 10, border: `1px solid ${C.border}`, borderRadius: 8, background: C.bg }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
                  {r.fecha || String(r.created_at || "").slice(0, 10)}
                  {r.folio ? <span style={{ color: C.textMid, fontWeight: 500 }}> · {r.folio}</span> : null}
                </div>
                {onRepetir && (
                  <button
                    type="button"
                    onClick={() => onRepetir(r)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: `1px solid ${C.blue}`,
                      background: C.blueDim,
                      color: C.blue,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Repetir receta
                  </button>
                )}
              </div>
              {r.diagnostico ? <div style={{ fontSize: 11, color: C.textMid, marginTop: 4 }}>Dx: {r.diagnostico}</div> : null}
              <div style={{ fontSize: 11, color: C.text, marginTop: 4, lineHeight: 1.45 }}>
                {meds.length
                  ? meds.map((m) => String(m.medicamento || m.nombre || "").trim()).filter(Boolean).join(" · ")
                  : "Sin medicamentos"}
              </div>
            </div>
          );
        })}
      </div>
    </Box>
  );
}

/**
 * Cabecera clínica compacta de la ficha: consultas anteriores (con signos) y recetas previas.
 */
export default function PacienteResumen({ citas, recetas, citaActualId, onRepetir }) {
  const previas = (Array.isArray(citas) ? citas : [])
    .filter((c) => c.id !== citaActualId && c.estado !== "cancelada" && c.estado !== "no_asistio")
    .slice(0, 5);

  return (
    <>
      {previas.length > 0 && (
        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={titulo}>CONSULTAS ANTERIORES ({previas.length})</div>
          <div style={{ display: "grid", gap: 8, maxHeight: 220, overflowY: "auto" }}>
            {previas.map((c) => {
              const vit = resumenVitales(c.signos_vitales);
              return (
                <div key={c.id} style={{ padding: 10, border: `1px solid ${C.border}`, borderRadius: 8, background: C.bg }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <strong style={{ fontSize: 12, color: C.text }}>{c.fecha}</strong>
                    <Tag col={c.estado === "completada" ? C.green : C.textDim} sm>
                      {c.estado}
                    </Tag>
                  </div>
                  {c.diagnostico ? <div style={{ fontSize: 11, color: C.textMid, marginTop: 4 }}>Dx: {c.diagnostico}</div> : null}
                  {vit ? <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>{vit}</div> : null}
                </div>
              );
            })}
          </div>
        </Box>
      )}
      <RecetasAnteriores recetas={recetas} onRepetir={onRepetir} />
    </>
  );
}
