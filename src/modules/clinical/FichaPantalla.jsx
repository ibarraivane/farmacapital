import { useEffect, useMemo, useState } from "react";
import { Inp, showToast } from "../../ui";
import { abrirExpedienteEnPestana } from "./patients/expedienteNavegacion";
import { SEGUIMIENTO_OPCIONES, fechaSeguimiento, etiquetaSeguimiento } from "../../utils/seguimientoCita";
import { formatTelefonoMx } from "../../utils/telefonoMx";
import { MAX_MEDS_HOJA, paginarMedicamentos } from "../../utils/recetaPrint";
import { parseMedsPrescritos, serializeMeds } from "../../utils/recetaFilas";
import FirmaPad from "./FirmaPad";
import SelectorMedico from "./SelectorMedico";
import { medicoTieneFirmaRegistrada } from "../../utils/firmaMedico";
import ProcedimientosBlock from "./ProcedimientosBlock";
import RecetaFilaCard from "./RecetaFilaCard";
import { resumenVitales } from "./PacienteResumen";
import { AMBAR, C, INK, JADE, ROJO } from "./fichaTema";
import CampoLista from "./CampoLista";
import { OPCIONES_EDAD, OPCIONES_PESO, OPCIONES_SEXO, edadParaLista, pesoParaLista, sexoParaLista } from "../../utils/recetaOpciones";

const ANCHO_3_COLUMNAS = 1280;
const ANCHO_APILADO = 900;

const areaTexto = {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: 8,
  border: `1px solid ${C.border}`,
  padding: "10px 12px",
  fontSize: 15,
  lineHeight: 1.4,
  resize: "vertical",
  background: "#ffffff",
  color: C.text,
  WebkitTextFillColor: C.text,
  caretColor: C.text,
  colorScheme: "light",
  fontFamily: "var(--fc-body)",
  minHeight: 44,
};

const tituloSeccion = { color: INK, fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase", marginBottom: 8 };
const etiquetaCampo = { color: C.textMid, fontSize: 11, fontWeight: 600, marginBottom: 3 };

function useAnchoVentana() {
  const [w, setW] = useState(() => (typeof window === "undefined" ? 1440 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

function formatoCronometro(seg) {
  const t = Math.max(0, Math.floor(seg));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function Cronometro({ cita }) {
  const [inicio] = useState(() => {
    const t = cita?.confirmada_inicio_at ? Date.parse(cita.confirmada_inicio_at) : NaN;
    return Number.isFinite(t) ? t : Date.now();
  });
  const [ahora, setAhora] = useState(Date.now());
  const terminada = Boolean(cita?.consulta_fin_at);
  useEffect(() => {
    if (terminada) return undefined;
    const h = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(h);
  }, [terminada]);
  const seg = terminada && cita?.duracion_consulta_segundos != null ? Number(cita.duracion_consulta_segundos) : (ahora - inicio) / 1000;
  return (
    <span aria-label="Duración de la consulta" style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700, fontSize: 15, color: "#fff", minWidth: 62, textAlign: "right" }}>
      ⏱ {formatoCronometro(seg)}
    </span>
  );
}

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

const VITALES = [
  ["ta", "TA", "120/80"],
  ["fc", "FC lpm", ""],
  ["temp", "Temp °C", ""],
  ["sat", "SpO₂ %", ""],
  ["peso", "Peso kg", ""],
  ["talla", "Talla cm", ""],
];

function numero(v) {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function flecha(actual, previo, campo) {
  if (campo === "ta") return "";
  const a = numero(actual);
  const p = numero(previo);
  if (a == null || p == null) return "";
  if (a > p) return "↑";
  if (a < p) return "↓";
  return "=";
}

function ColumnaExpediente({ ctx, previa }) {
  const { exp, setExp, vit, puedeEditar, citasPrevias, cita, repetirReceta } = ctx;
  const vPrev = parseObj(previa?.signos_vitales);
  const anteriores = citasPrevias.filter((c) => c.id !== cita?.id);

  return (
    <div style={{ padding: 16, display: "grid", gap: 18, alignContent: "start" }}>
      <button
        type="button"
        onClick={() =>
          abrirExpedienteEnPestana({ cliente_id: cita?.cliente_id, telefono: cita?.telefono, nombre: cita?.nombre }).catch((e) =>
            showToast(`No se pudo abrir el expediente: ${e?.message || e}`, "error")
          )
        }
        style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: `1px solid ${INK}`, background: "#fff", color: INK, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "var(--fc-body)" }}
      >
        Ver expediente completo ↗
      </button>
      <section>
        <div style={tituloSeccion}>Antecedentes</div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>
          <div>
            <div style={etiquetaCampo}>Edad</div>
            <CampoLista ariaLabel="Edad" value={edadParaLista(exp.edad)} onChange={(v) => setExp((x) => ({ ...x, edad: v }))} opciones={OPCIONES_EDAD} disabled={!puedeEditar} placeholder="Elige edad" />
          </div>
          <div>
            <div style={etiquetaCampo}>Sexo</div>
            <CampoLista ariaLabel="Sexo" value={sexoParaLista(exp.sexo)} onChange={(v) => setExp((x) => ({ ...x, sexo: v }))} opciones={OPCIONES_SEXO} disabled={!puedeEditar} placeholder="Elige" />
          </div>
        </div>
        <div style={{ ...etiquetaCampo, color: ROJO, fontWeight: 800 }}>Alergias</div>
        <textarea
          className="farmacapital-field-input"
          value={exp.alergias}
          onChange={(e) => setExp((x) => ({ ...x, alergias: e.target.value }))}
          disabled={!puedeEditar}
          rows={2}
          placeholder="Ej. Penicilina, AINEs, látex…"
          style={areaTexto}
        />
        <div style={{ ...etiquetaCampo, marginTop: 8 }}>Antecedentes</div>
        <textarea
          className="farmacapital-field-input"
          value={exp.antecedentes}
          onChange={(e) => setExp((x) => ({ ...x, antecedentes: e.target.value }))}
          disabled={!puedeEditar}
          rows={3}
          style={areaTexto}
        />
      </section>

      <section>
        <div style={tituloSeccion}>Signos de hoy vs. consulta anterior</div>
        {!previa && <div style={{ fontSize: 12, color: C.textMid }}>Sin consulta anterior con signos registrados.</div>}
        {previa && (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ color: C.textMid, fontSize: 11, textAlign: "left" }}>
                <th style={{ padding: "2px 0" }} />
                <th style={{ padding: "2px 4px" }}>Antes</th>
                <th style={{ padding: "2px 4px" }}>Hoy</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {VITALES.map(([k, lab]) => (
                <tr key={k} style={{ borderTop: `1px solid ${C.border}` }}>
                  <td style={{ padding: "6px 0", color: C.textMid }}>{lab}</td>
                  <td style={{ padding: "6px 4px" }}>{vPrev[k] || "—"}</td>
                  <td style={{ padding: "6px 4px", fontWeight: 700, color: INK }}>{vit[k] || "—"}</td>
                  <td style={{ padding: "6px 0", fontWeight: 800, color: INK }}>{flecha(vit[k], vPrev[k], k)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {previa && <div style={{ fontSize: 11, color: C.textMid, marginTop: 4 }}>Consulta del {previa.fecha}</div>}
      </section>

      <section>
        <div style={tituloSeccion}>Consultas anteriores</div>
        {anteriores.length === 0 && <div style={{ fontSize: 12, color: C.textMid }}>Primera consulta en el sistema.</div>}
        <div style={{ display: "grid", gap: 8 }}>
          {anteriores.slice(0, 8).map((c) => {
            const meds = serializeMeds(parseMedsPrescritos(c.medicamentos_prescritos));
            const resumen = resumenVitales(c.signos_vitales);
            return (
              <div key={c.id} style={{ border: `1px solid ${C.border}`, borderRadius: 10, padding: 10, background: "#fff" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: INK }}>{c.fecha}</div>
                {c.diagnostico && <div style={{ fontSize: 12, color: C.text, marginTop: 2 }}>{c.diagnostico}</div>}
                {resumen && <div style={{ fontSize: 11, color: C.textMid, marginTop: 2 }}>{resumen}</div>}
                {meds.length > 0 && (
                  <div style={{ fontSize: 11, color: C.textMid, marginTop: 2 }}>
                    {meds.map((m) => m.medicamento).join(" · ")}
                  </div>
                )}
                {meds.length > 0 && puedeEditar && (
                  <button
                    type="button"
                    onClick={() => repetirReceta({ medicamentos: meds })}
                    style={{ marginTop: 6, minHeight: 40, padding: "0 12px", borderRadius: 8, border: `1px solid ${INK}`, background: "#fff", color: INK, fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                  >
                    Repetir receta
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ColumnaNota({ ctx }) {
  const { vit, setVit, puedeEditar, cita, diagnostico, setDx, notas, setNotas, procProps, seguimientoDias, setSeguimientoDias, seguimientoNota, setSeguimientoNota } = ctx;
  return (
    <div style={{ padding: 16, display: "grid", gap: 20, alignContent: "start" }}>
      <section>
        <div style={tituloSeccion}>Signos vitales de hoy</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 8 }}>
          {VITALES.map(([k, lab, ph]) => (
            <div key={k} style={{ minWidth: 0 }}>
              <div style={etiquetaCampo}>{lab}</div>
              {k === "peso" ? (
                <CampoLista ariaLabel="Peso" value={pesoParaLista(vit.peso)} onChange={(v) => setVit((x) => ({ ...x, peso: v }))} opciones={OPCIONES_PESO} disabled={!puedeEditar} placeholder="Elige" />
              ) : (
                <Inp value={vit[k]} onChange={(e) => setVit((v) => ({ ...v, [k]: e.target.value }))} disabled={!puedeEditar} placeholder={ph} style={{ padding: "8px 8px" }} />
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <div style={tituloSeccion}>Motivo y exploración</div>
        {cita?.motivo && (
          <div style={{ fontSize: 13, color: C.textMid, marginBottom: 6 }}>
            Motivo de la cita: <strong style={{ color: C.text }}>{cita.motivo}</strong>
          </div>
        )}
        <textarea
          className="farmacapital-field-input"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          disabled={!puedeEditar}
          rows={5}
          placeholder="Motivo, padecimiento actual, exploración física…"
          style={areaTexto}
        />
      </section>

      <section>
        <div style={tituloSeccion}>Diagnóstico</div>
        <textarea
          className="farmacapital-field-input"
          value={diagnostico}
          onChange={(e) => setDx(e.target.value)}
          disabled={!puedeEditar}
          rows={2}
          placeholder="Diagnóstico o impresión clínica"
          style={areaTexto}
        />
      </section>

      <section>
        <div style={tituloSeccion}>Procedimientos</div>
        <ProcedimientosBlock {...procProps} />
      </section>

      <section>
        <div style={tituloSeccion}>Próxima cita sugerida</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          {SEGUIMIENTO_OPCIONES.map((o) => {
            const on = seguimientoDias === o.dias;
            return (
              <button
                key={o.dias}
                type="button"
                disabled={!puedeEditar}
                onClick={() => setSeguimientoDias(on ? null : o.dias)}
                style={{ minHeight: 40, padding: "0 14px", borderRadius: 20, border: `1px solid ${on ? INK : C.border}`, background: on ? INK : "#fff", color: on ? "#fff" : C.textMid, fontSize: 12, fontWeight: 700, cursor: puedeEditar ? "pointer" : "default" }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
        {seguimientoDias ? (
          <div style={{ fontSize: 12, color: INK, fontWeight: 700, marginBottom: 8 }}>
            {etiquetaSeguimiento(seguimientoDias, fechaSeguimiento(seguimientoDias, cita?.fecha))}
          </div>
        ) : null}
        <Inp value={seguimientoNota} onChange={(e) => setSeguimientoNota(e.target.value)} disabled={!puedeEditar} placeholder="Nota (ej. control de TA, revalorar antibiótico)" />
      </section>
    </div>
  );
}

function ColumnaReceta({ ctx }) {
  const {
    puedeEditar, readOnly, medsRows, exp, catalogById, setMedRow, quitarMed, limpiarReceta, abrirBuscador, repetirReceta, recetasPrevias,
    indicGen, setIndicGen, medicos, medicoId, setMedicoId, medicoSel, perfilDoctor, firmaModo, setFirmaModo, firmaDataUrl, setFirmaDataUrl,
    recetaEmitida, enviandoReceta, revisarReceta, imprimirReceta,
  } = ctx;
  const hojas = paginarMedicamentos(medsRows).length || 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: 16, display: "grid", gap: 12, alignContent: "start" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ ...tituloSeccion, marginBottom: 0, flex: 1 }}>Receta · {medsRows.length} medicamento{medsRows.length === 1 ? "" : "s"}</div>
        </div>
        {puedeEditar && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={abrirBuscador}
              style={{ flex: 1, minHeight: 52, minWidth: 200, borderRadius: 10, border: "none", background: INK, color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer" }}
            >
              + Agregar medicamento
            </button>
            {recetasPrevias.length > 0 && (
              <button
                type="button"
                onClick={() => repetirReceta(recetasPrevias[0])}
                style={{ minHeight: 52, padding: "0 14px", borderRadius: 10, border: `1px solid ${INK}`, background: "#fff", color: INK, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
              >
                Repetir última receta
              </button>
            )}
            {limpiarReceta && (
              <button
                type="button"
                onClick={limpiarReceta}
                style={{ minHeight: 52, padding: "0 14px", borderRadius: 10, border: `1px solid ${C.border}`, background: "#fff", color: C.textMid, fontWeight: 700, fontSize: 13, cursor: "pointer" }}
              >
                Limpiar
              </button>
            )}
          </div>
        )}
        <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.4 }}>Se puede sugerir que lo compren en la farmacia. No es obligatorio.</div>
        {medsRows.length === 0 && (
          <div style={{ color: C.textMid, fontSize: 13, fontStyle: "italic", padding: "8px 0" }}>Aún no hay medicamentos en la receta.</div>
        )}
        {medsRows.map((row) => (
          <RecetaFilaCard
            key={row._uid}
            row={row}
            alergias={exp.alergias}
            puedeEditar={puedeEditar}
            readOnly={readOnly}
            catalogById={catalogById}
            onChange={(patch) => setMedRow(row._uid, patch)}
            onQuitar={() => quitarMed(row._uid)}
          />
        ))}
        {hojas > 1 && (
          <div style={{ fontSize: 12, color: AMBAR, fontWeight: 700 }}>
            Más de {MAX_MEDS_HOJA} medicamentos: se imprime en {hojas} hojas con el mismo folio.
          </div>
        )}

        <section>
          <div style={etiquetaCampo}>Indicaciones generales (opcional, salen al pie de la receta)</div>
          <textarea
            className="farmacapital-field-input"
            value={indicGen}
            onChange={(e) => setIndicGen(e.target.value)}
            disabled={!puedeEditar}
            rows={2}
            placeholder="Ej. Reposo relativo, abundantes líquidos, acudir a urgencias si hay fiebre mayor a 39 °C"
            style={areaTexto}
          />
        </section>

        {puedeEditar && (
          <section>
            <div style={etiquetaCampo}>Médico que prescribe</div>
            <SelectorMedico
              fijo={perfilDoctor}
              medicos={medicos}
              value={medicoId}
              onChange={setMedicoId}
              style={{ border: `1px solid ${C.border}`, color: C.text, WebkitTextFillColor: C.text }}
            />
            {medicoSel && !String(medicoSel.cedula || "").trim() && !perfilDoctor && (
              <div style={{ fontSize: 12, color: ROJO, fontWeight: 700, marginTop: 4 }}>Este médico no tiene cédula. El administrador la captura en Consultorio → Médicos.</div>
            )}
            <div style={{ fontSize: 12, color: C.textMid, margin: "8px 0 6px" }}>Firma digital (obligatoria)</div>
            <FirmaPad
              value={firmaDataUrl}
              onChange={setFirmaDataUrl}
              disabled={!puedeEditar}
              registrada={medicoTieneFirmaRegistrada(medicoSel)}
            />
          </section>
        )}
      </div>

      <div style={{ borderTop: `1px solid ${C.border}`, padding: 12, background: "#fff" }}>
        {recetaEmitida?.folio && (
          <div style={{ fontSize: 12, fontWeight: 800, color: JADE, marginBottom: 8 }}>Folio {recetaEmitida.folio} · en mostrador</div>
        )}
        {puedeEditar ? (
          <>
            {ctx.avisosDocumento}
            <div style={{ display: "flex", gap: 8 }}>
              {ctx.onDocumentos && (
                <button
                  type="button"
                  onClick={ctx.onDocumentos}
                  style={{ flex: 1, minHeight: 48, borderRadius: 10, border: `1px solid ${C.border}`, background: "#fff", color: INK, fontWeight: 800, fontSize: 14, cursor: "pointer" }}
                >
                  Documentos
                </button>
              )}
              <button
                type="button"
                onClick={revisarReceta || imprimirReceta}
                disabled={enviandoReceta}
                style={{ flex: 2, minHeight: 48, borderRadius: 10, border: "none", background: INK, color: "#fff", fontWeight: 800, fontSize: 14, cursor: enviandoReceta ? "wait" : "pointer" }}
              >
                Revisar
              </button>
            </div>
            <p style={{ margin: "8px 0 0", fontSize: 11, color: C.textMid, lineHeight: 1.4 }}>
              Abre la receta para revisarla. Al imprimir también queda en farmacia para surtir.
            </p>
          </>
        ) : (
          <div style={{ fontSize: 12, color: C.textMid }}>La receta no se puede modificar en esta vista.</div>
        )}
      </div>
    </div>
  );
}

/**
 * Ficha A: pantalla completa (sin modal) con tres columnas: expediente · nota · receta.
 * Cada columna tiene su propio scroll; el buscador de medicamentos vive en su panel aparte para que nada brinque al escribir.
 */
export default function FichaPantalla({ ctx }) {
  const ancho = useAnchoVentana();
  const tres = ancho >= ANCHO_3_COLUMNAS;
  const apilado = ancho < ANCHO_APILADO;
  const [expedienteAbierto, setExpedienteAbierto] = useState(false);
  const { cita, exp, readOnly, pagoOk, guardar, terminarConsulta, guardando, onClose, puedeEditar, citasPrevias } = ctx;

  const previa = useMemo(
    () => citasPrevias.find((c) => c.id !== cita?.id && Object.keys(parseObj(c.signos_vitales)).some((k) => parseObj(c.signos_vitales)[k])) || null,
    [citasPrevias, cita?.id]
  );

  const alergia = String(exp.alergias || "").trim();
  const meta = [
    exp.edad ? `${exp.edad} años` : "",
    exp.sexo,
    formatTelefonoMx(cita?.telefono),
    cita?.hora,
    pagoOk ? "Pagada" : "Pendiente de pago",
  ]
    .filter(Boolean)
    .join(" · ");

  const colScroll = { minHeight: 0, overflowY: "auto", height: "100%", background: "#f4f6f9" };

  const columnas = tres
    ? "300px minmax(0, 1fr) 480px"
    : apilado
      ? "minmax(0, 1fr)"
      : "minmax(0, 1fr) minmax(380px, 460px)";

  return (
    <div
      role="main"
      aria-label="Ficha de consulta"
      style={{ position: "fixed", inset: 0, zIndex: 1500, display: "flex", flexDirection: "column", background: "#f4f6f9", fontFamily: "var(--fc-body)" }}
    >
      <header style={{ background: INK, color: "#fff", padding: "10px 16px", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", minHeight: 64, boxSizing: "border-box" }}>
        <button
          type="button"
          onClick={onClose}
          style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid #ffffff66", background: "transparent", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
        >
          ← Agenda
        </button>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.15 }}>{cita?.nombre}</div>
          <div style={{ fontSize: 12, color: "#cdd8ea" }}>{meta}</div>
        </div>
        {alergia && (
          <span style={{ background: ROJO, color: "#fff", fontWeight: 800, fontSize: 12, padding: "6px 12px", borderRadius: 16, maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={alergia}>
            ALERGIA: {alergia}
          </span>
        )}
        <div style={{ flex: 1 }} />
        {!tres && (
          <button
            type="button"
            onClick={() => setExpedienteAbierto(true)}
            style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "1px solid #ffffff66", background: "transparent", color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
          >
            Expediente
          </button>
        )}
        <Cronometro cita={cita} />
        {puedeEditar && (
          <>
            <button
              type="button"
              onClick={guardar}
              disabled={guardando}
              style={{ minHeight: 44, padding: "0 18px", borderRadius: 10, border: "1px solid #ffffff99", background: "transparent", color: "#fff", fontWeight: 800, fontSize: 14, cursor: guardando ? "wait" : "pointer" }}
            >
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              onClick={terminarConsulta}
              disabled={guardando}
              style={{ minHeight: 44, padding: "0 18px", borderRadius: 10, border: "none", background: JADE, color: "#fff", fontWeight: 800, fontSize: 14, cursor: guardando ? "wait" : "pointer" }}
            >
              Terminar consulta
            </button>
          </>
        )}
      </header>

      {!readOnly && !pagoOk && (
        <div style={{ background: "#fff7e6", borderBottom: `1px solid ${AMBAR}`, color: AMBAR, fontSize: 13, fontWeight: 700, padding: "8px 16px" }}>
          Pendiente de pago en caja. La ficha se podrá llenar cuando el paciente pague la consulta.
        </div>
      )}
      {readOnly && (
        <div style={{ background: C.blueDim, color: C.blue, fontSize: 13, fontWeight: 700, padding: "8px 16px" }}>
          Solo lectura: expediente / historial.
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: columnas, gridTemplateRows: apilado ? "auto" : "minmax(0, 1fr)", overflowY: apilado ? "auto" : "hidden" }}>
        {tres && (
          <div style={{ ...colScroll, borderRight: `1px solid ${C.border}` }}>
            <ColumnaExpediente ctx={ctx} previa={previa} />
          </div>
        )}
        <div style={{ ...colScroll, height: apilado ? "auto" : "100%" }}>
          <ColumnaNota ctx={ctx} />
        </div>
        <div style={{ minHeight: 0, height: apilado ? "auto" : "100%", background: "#fff", borderLeft: `1px solid ${C.border}`, display: "flex", flexDirection: "column" }}>
          <ColumnaReceta ctx={ctx} />
        </div>
      </div>

      {!tres && expedienteAbierto && (
        <div
          style={{ position: "absolute", inset: 0, zIndex: 20, background: "rgba(0,21,52,0.45)", display: "flex" }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setExpedienteAbierto(false);
          }}
        >
          <aside style={{ width: "min(340px, 92vw)", height: "100%", background: "#f4f6f9", display: "flex", flexDirection: "column", boxShadow: "6px 0 24px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 16px", background: INK, color: "#fff" }}>
              <strong>Expediente</strong>
              <button
                type="button"
                onClick={() => setExpedienteAbierto(false)}
                style={{ minHeight: 40, padding: "0 12px", borderRadius: 8, border: "1px solid #ffffff66", background: "transparent", color: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                Cerrar
              </button>
            </div>
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
              <ColumnaExpediente ctx={ctx} previa={previa} />
            </div>
          </aside>
        </div>
      )}

      {ctx.buscadorPanel}
    </div>
  );
}
