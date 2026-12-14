import { $ } from "../../utils";
import { Inp, Tag } from "../../ui";
import { evaluarAlergiaMedicamento } from "../../utils/alergiaAlerta";
import { disponibilidadLineaReceta } from "../../utils/recetaDisponibilidad";
import { avisoCaducidadVsDuracion, textoContenido } from "../../utils/recetaBuscador";
import { parcheCantidadAuto, fraseFila } from "../../utils/recetaFilas";
import { duracionEnDias } from "../../utils/recetaPosologia";
import { OPCIONES_DOSIS, OPCIONES_DURACION, OPCIONES_FRECUENCIA, OPCIONES_INDICACION, OPCIONES_VIA } from "../../utils/recetaOpciones";
import CampoLista from "./CampoLista";
import { AMBAR, AMBAR_BG, C, INK, ROJO, ROJO_BG } from "./fichaTema";

const etiqueta = { fontSize: 11, color: C.textMid, marginBottom: 3, fontWeight: 600 };

function Campo({ titulo, children, flex = 1, min = 90 }) {
  return (
    <div style={{ flex, minWidth: min }}>
      <div style={etiqueta}>{titulo}</div>
      {children}
    </div>
  );
}

/** Renglón de la receta como tarjeta: medicamento, alerta de alergia, posología y frase editable. */
export default function RecetaFilaCard({ row, alergias, puedeEditar, readOnly, catalogById, onChange, onQuitar }) {
  const alerta = evaluarAlergiaMedicamento(alergias, {
    nombre: row.medicamento,
    principio_activo: row.principio_activo,
  });
  const disp = disponibilidadLineaReceta(row, catalogById);
  const avisoCad = avisoCaducidadVsDuracion(row, duracionEnDias(row.duracion));
  const cambiar = (patch) => onChange(parcheCantidadAuto(row, patch));
  const existencia = row.producto_id ? catalogById?.get?.(Number(row.producto_id))?.stock ?? row.stock_snapshot : null;
  const subtitulo = [
    row.marca,
    row.contenido ? textoContenido(row) : row.producto_id ? "Contenido sin capturar" : "",
    row.precio != null ? $(row.precio) : "",
    existencia != null ? `Existencia ${existencia}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const sinContenido = row.producto_id && !row.contenido;

  return (
    <div style={{ padding: 12, borderRadius: 10, border: `1px solid ${C.border}`, background: "#ffffff" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          {row.producto_id ? (
            <div style={{ fontSize: 15, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{row.medicamento}</div>
          ) : (
            <Inp
              value={row.medicamento}
              onChange={(e) => onChange({ medicamento: e.target.value })}
              disabled={!puedeEditar}
              placeholder="Nombre del medicamento"
            />
          )}
          {subtitulo && (
            <div style={{ fontSize: 12, color: sinContenido ? AMBAR : C.textMid, marginTop: 2 }}>{subtitulo}</div>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
            <Tag col={disp.col} sm>
              {disp.label}
            </Tag>
          </div>
        </div>
        {puedeEditar && (
          <button
            type="button"
            aria-label="Quitar medicamento"
            onClick={onQuitar}
            style={{ border: "none", background: "transparent", color: ROJO, cursor: "pointer", fontSize: 18, minWidth: 44, minHeight: 44 }}
          >
            ✕
          </button>
        )}
      </div>

      {alerta.nivel === "roja" && (
        <div style={{ marginTop: 8, padding: 10, borderRadius: 8, background: ROJO_BG, border: `2px solid ${ROJO}` }}>
          <div style={{ color: ROJO, fontSize: 12, fontWeight: 800 }}>{alerta.mensaje}</div>
          {row.alergia_confirmada ? (
            <div style={{ marginTop: 4, fontSize: 11, color: ROJO, fontWeight: 700 }}>Confirmada por la doctora: se receta de todos modos.</div>
          ) : (
            puedeEditar && (
              <button
                type="button"
                onClick={() => onChange({ alergia_confirmada: true })}
                style={{ marginTop: 8, minHeight: 44, padding: "0 16px", borderRadius: 8, border: "none", background: ROJO, color: "#fff", fontWeight: 800, cursor: "pointer" }}
              >
                Recetar de todos modos
              </button>
            )
          )}
        </div>
      )}
      {alerta.nivel === "precaucion" && (
        <div style={{ marginTop: 8, padding: 10, borderRadius: 8, background: AMBAR_BG, border: `1px solid ${AMBAR}`, color: AMBAR, fontSize: 12, fontWeight: 700 }}>
          {alerta.mensaje}
        </div>
      )}
      {avisoCad && (
        <div style={{ marginTop: 8, padding: 8, borderRadius: 8, background: AMBAR_BG, border: `1px solid ${AMBAR}`, color: AMBAR, fontSize: 12, fontWeight: 700 }}>
          {avisoCad}
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        <Campo titulo="Dosis" min={140}>
          <CampoLista ariaLabel="Dosis" value={row.dosis} onChange={(v) => cambiar({ dosis: v })} opciones={OPCIONES_DOSIS} disabled={!puedeEditar} placeholder="Elige dosis" />
        </Campo>
        <Campo titulo="Vía" min={140}>
          <CampoLista ariaLabel="Vía" value={row.via} onChange={(v) => cambiar({ via: v })} opciones={OPCIONES_VIA} disabled={!puedeEditar} placeholder="Elige vía" />
        </Campo>
        <Campo titulo="Cada cuánto" min={150}>
          <CampoLista ariaLabel="Cada cuánto" value={row.frecuencia} onChange={(v) => cambiar({ frecuencia: v })} opciones={OPCIONES_FRECUENCIA} disabled={!puedeEditar} placeholder="Elige" permiteOtro placeholderOtro="Ej. cada 10 horas" />
        </Campo>
        <Campo titulo="Duración" min={150}>
          <CampoLista ariaLabel="Duración" value={row.duracion} onChange={(v) => cambiar({ duracion: v })} opciones={OPCIONES_DURACION} disabled={!puedeEditar} placeholder="Elige" permiteOtro placeholderOtro="Ej. 4 días" />
        </Campo>
        <Campo titulo="Cajas" flex={0} min={96}>
          <Inp
            type="number"
            inputMode="numeric"
            value={String(row.cantidad)}
            onChange={(e) => onChange({ cantidad: Math.max(1, parseInt(e.target.value, 10) || 1), cantidad_editada: true })}
            disabled={!puedeEditar}
            style={{ width: 96 }}
          />
        </Campo>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
        <Campo titulo="Indicaciones" flex={2} min={180}>
          <CampoLista ariaLabel="Indicaciones" value={row.indicaciones} onChange={(v) => cambiar({ indicaciones: v })} opciones={OPCIONES_INDICACION} disabled={!puedeEditar} placeholder="Elige" permiteOtro placeholderOtro="Escríbela" />
        </Campo>
      </div>

      <div style={{ marginTop: 8 }}>
        <div style={{ ...etiqueta, display: "flex", justifyContent: "space-between" }}>
          <span>Frase para el paciente (se imprime en la receta)</span>
          {row.frase_editada && puedeEditar && (
            <button
              type="button"
              onClick={() => onChange({ frase: "", frase_editada: false })}
              style={{ border: "none", background: "transparent", color: INK, fontSize: 11, fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}
            >
              Restablecer
            </button>
          )}
        </div>
        <textarea
          className="farmacapital-field-input"
          value={fraseFila(row)}
          onChange={(e) => onChange({ frase: e.target.value, frase_editada: true })}
          disabled={!puedeEditar}
          rows={2}
          style={{
            width: "100%",
            boxSizing: "border-box",
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            padding: "10px 12px",
            fontSize: 14,
            lineHeight: 1.4,
            resize: "vertical",
            background: "#ffffff",
            color: C.text,
            WebkitTextFillColor: C.text,
            caretColor: C.text,
            colorScheme: "light",
            fontFamily: "var(--fc-body)",
          }}
        />
      </div>
    </div>
  );
}
