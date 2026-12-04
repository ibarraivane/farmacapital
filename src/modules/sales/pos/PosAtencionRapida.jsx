import { $ } from "../../../utils";
import { pesoPublico } from "../../../utils/pesoPublico";
import { etiquetaCortaAtencion } from "../../../lib/servicioSalud";

/**
 * Acceso rápido de atención en la pestaña Venta.
 * Botones grandes: se usan con prisa y a veces con guantes.
 */
export default function PosAtencionRapida({ servicios, onAdd, C }) {
  const lista = servicios || [];
  if (!lista.length) return null;
  return (
    <div
      data-testid="pos-atencion"
      style={{
        display: "flex",
        gap: 8,
        flexWrap: "nowrap",
        overflowX: "auto",
        alignItems: "center",
        marginBottom: 12,
      }}
    >
      <span style={{ fontSize: 13, fontWeight: 800, color: C.textMid, marginRight: 2, flexShrink: 0 }}>Atención</span>
      {lista.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onAdd(p)}
          style={{
            flexShrink: 0,
            height: 40,
            padding: "0 14px",
            borderRadius: 9999,
            border: "1px solid #e2e8f0",
            background: "#ffffff",
            color: "#334155",
            fontWeight: 600,
            fontSize: 14,
            cursor: "pointer",
            fontFamily: "inherit",
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            whiteSpace: "nowrap",
          }}
        >
          {etiquetaCortaAtencion(p)}
          <span style={{ color: C.teal, fontWeight: 700 }}>{$(pesoPublico(p.precio))}</span>
        </button>
      ))}
    </div>
  );
}
