import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../../supabase";
import { INK, JADE, ROJO, AMBAR, AMBAR_BG, ROJO_BG } from "../fichaTema";
import { formatTelefonoMx } from "../../../utils/telefonoMx";
import { tokensAlergia } from "../../../utils/alergiaAlerta";
import { buildRecetaHtml, imprimirRecetaDirecto, openRecetaPrint, recetaOptsDesdeFila } from "../../../utils/recetaPrint";
import { buildResumenExpedienteHtml } from "../../../utils/expedienteResumenPrint";
import {
  FILTROS_HISTORIAL,
  PAGINA_HISTORIAL,
  armarHistorial,
  chipsSignos,
  edadPaciente,
  fechaLarga,
  filtrarHistorial,
  familiasQueAvisan,
  hoyMexico,
  indicadores,
  insigniaEstado,
  medicamentosEnUso,
  mediosDeReceta,
  nombreMedicamento,
  pacienteDesde,
  parseArr,
  parseObj,
  resumenSignos,
  serieSignos,
  sexoPaciente,
  tallaEImc,
  textoClinico,
  visibles,
} from "../../../lib/expedienteClinico";
import { GraficaPeso, GraficaTA } from "./ExpedienteGraficas";
import ExpedienteDocumentos from "./ExpedienteDocumentos";
import { CLAVE_REPETIR_RECETA } from "./expedienteNavegacion";
import {
  borrarPacienteConExpediente,
  pedirConfirmacionBorradoExpediente,
} from "../../../lib/borrarPacienteExpediente";


const PANEL = "#f4f6f9";
const BORDE = "#e2e8f0";
const TEXTO = "#0f172a";
const GRIS = "#475569";
const GRIS_SUAVE = "#64748b";
const TIPOS_SANGRE = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const campo = {
  width: "100%",
  minHeight: 44,
  boxSizing: "border-box",
  padding: "8px 10px",
  borderRadius: 8,
  border: `1px solid ${BORDE}`,
  background: "#ffffff",
  color: TEXTO,
  colorScheme: "light",
  WebkitTextFillColor: TEXTO,
  caretColor: TEXTO,
  fontSize: 14,
  fontFamily: "inherit",
};

const btnBase = {
  minHeight: 44,
  padding: "0 16px",
  borderRadius: 10,
  fontWeight: 700,
  fontSize: 14,
  cursor: "pointer",
  fontFamily: "inherit",
};

const btnHeader = { ...btnBase, border: "1px solid #ffffff66", background: "transparent", color: "#fff" };
const btnLinea = { ...btnBase, border: `1px solid ${INK}`, background: "#fff", color: INK };

function useAncho() {
  const [w, setW] = useState(() => (typeof window === "undefined" ? 1440 : window.innerWidth));
  useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return w;
}

function Sin({ children = "Sin registrar" }) {
  return <span style={{ color: GRIS_SUAVE, fontStyle: "italic" }}>{children}</span>;
}

function Seccion({ titulo, derecha, children, style }) {
  return (
    <section style={{ background: "#fff", border: `1px solid ${BORDE}`, borderRadius: 12, padding: 14, ...style }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
        <h2 style={{ margin: 0, color: INK, fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase" }}>{titulo}</h2>
        {derecha}
      </div>
      {children}
    </section>
  );
}

function Dato({ etiqueta, children }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 11, color: GRIS, fontWeight: 600 }}>{etiqueta}</div>
      <div style={{ fontSize: 14, color: TEXTO, fontWeight: 600, overflowWrap: "anywhere" }}>{children}</div>
    </div>
  );
}

function Indicador({ titulo, valor, detalle }) {
  return (
    <div style={{ background: "#fff", border: `1px solid ${BORDE}`, borderRadius: 12, padding: "10px 14px", minWidth: 0 }}>
      <div style={{ fontSize: 11, color: GRIS, fontWeight: 700, letterSpacing: 0.4, textTransform: "uppercase" }}>{titulo}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color: TEXTO, lineHeight: 1.2, overflowWrap: "anywhere" }}>{valor}</div>
      <div style={{ fontSize: 12, color: GRIS, overflowWrap: "anywhere" }}>{detalle}</div>
    </div>
  );
}

function ChipSigno({ chip }) {
  return (
    <span
      data-fuera={chip.fuera ? "true" : "false"}
      style={{
        display: "inline-flex",
        gap: 4,
        alignItems: "center",
        padding: "3px 9px",
        borderRadius: 14,
        fontSize: 12,
        fontWeight: 700,
        background: chip.fuera ? AMBAR_BG : "#eef2f7",
        color: chip.fuera ? AMBAR : TEXTO,
        border: `1px solid ${chip.fuera ? AMBAR : BORDE}`,
      }}
    >
      <span style={{ fontWeight: 600, opacity: 0.8 }}>{chip.etiqueta}</span> {chip.valor}
    </span>
  );
}

function precio(n) {
  const v = Number(n);
  return Number.isFinite(v) ? `$${v.toLocaleString("es-MX", { maximumFractionDigits: 2 })}` : "";
}

function TarjetaConsulta({ item, abierta, onToggle, onVerReceta, onRepetir, puedeRepetir, mostrarReceta, mostrarProcs }) {
  const { cita, recetas, medicamentos, cargos } = item;
  const sv = chipsSignos(cita.signos_vitales);
  const ej = parseObj(cita.expediente_json);
  const nota = String(cita.notas_medico || "").trim();
  const explora = String(ej.exploracion || "").trim();
  const indic = String(ej.indicaciones_generales || "").trim();
  const hayNota = Boolean(nota || explora || indic);
  const dia = String(cita.fecha || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  const meses = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
  const cargosProc = cargos.filter((g) => g.tipo !== "consulta" && g.estado !== "cancelado");

  return (
    <article
      data-testid="tarjeta-consulta"
      style={{ display: "grid", gridTemplateColumns: "84px minmax(0,1fr)", background: "#fff", border: `1px solid ${BORDE}`, borderRadius: 12, overflow: "hidden" }}
    >
      <div style={{ background: PANEL, borderRight: `1px solid ${BORDE}`, padding: "12px 6px", textAlign: "center" }}>
        <div style={{ fontSize: 24, fontWeight: 800, color: INK, lineHeight: 1 }}>{dia ? Number(dia[3]) : "—"}</div>
        <div style={{ fontSize: 12, fontWeight: 700, color: GRIS }}>{dia ? meses[Number(dia[2]) - 1] : ""}</div>
        <div style={{ fontSize: 11, color: GRIS_SUAVE }}>{dia ? dia[1] : ""}</div>
        <div style={{ fontSize: 11, color: GRIS_SUAVE, marginTop: 2 }}>{String(cita.hora || "").slice(0, 5)}</div>
      </div>
      <div style={{ padding: "12px 14px", minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            {cita.motivo ? <div style={{ fontSize: 12, color: GRIS }}>{cita.motivo}</div> : null}
            <div style={{ fontSize: 16, fontWeight: 800, color: TEXTO, overflowWrap: "anywhere" }}>
              {String(cita.diagnostico || "").trim() || <Sin>Sin diagnóstico</Sin>}
            </div>
          </div>
          <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.4, color: INK, background: "#e8eef8", borderRadius: 6, padding: "4px 8px", whiteSpace: "nowrap" }}>
            {insigniaEstado(cita)}
          </span>
        </div>

        {sv.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
            {sv.map((c) => (
              <ChipSigno key={c.clave} chip={c} />
            ))}
          </div>
        )}

        {mostrarReceta && (recetas.length > 0 || medicamentos.length > 0) && (
          <div style={{ marginTop: 10, border: `1px solid ${BORDE}`, borderRadius: 10, padding: "8px 10px" }}>
            <div style={{ fontSize: 11, color: GRIS, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4 }}>
              Receta{recetas.length ? ` · ${recetas.map((r) => r.folio).filter(Boolean).join(", ")}` : ""}
            </div>
            <div style={{ fontSize: 13, color: TEXTO, margin: "4px 0 8px", overflowWrap: "anywhere" }}>
              {medicamentos.map((m) => nombreMedicamento(m)).join(" · ")}
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {recetas.map((r) => (
                <button key={r.id} type="button" style={btnLinea} onClick={() => onVerReceta(r, cita)}>
                  Ver receta
                </button>
              ))}
              {recetas.length > 0 && (
                <button
                  type="button"
                  disabled={!puedeRepetir}
                  title={puedeRepetir ? "Copiar estos medicamentos a la consulta de hoy" : "Se habilita cuando hay una consulta abierta hoy"}
                  style={{ ...btnLinea, opacity: puedeRepetir ? 1 : 0.45, cursor: puedeRepetir ? "pointer" : "not-allowed" }}
                  onClick={() => onRepetir(recetas[0])}
                >
                  Repetir
                </button>
              )}
            </div>
          </div>
        )}

        {mostrarProcs && cargosProc.length > 0 && (
          <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 4 }}>
            {cargosProc.map((g, i) => (
              <li key={`${g.nombre}-${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13, color: TEXTO }}>
                <span style={{ overflowWrap: "anywhere" }}>{g.nombre}</span>
                <span style={{ whiteSpace: "nowrap", color: GRIS }}>
                  {precio(g.precio)} ·{" "}
                  <strong style={{ color: g.estado === "cobrado" ? JADE : AMBAR }}>{g.estado === "cobrado" ? "cobrado" : "pendiente"}</strong>
                </span>
              </li>
            ))}
          </ul>
        )}

        {hayNota && (
          <div style={{ marginTop: 10 }}>
            <button type="button" aria-expanded={abierta} onClick={onToggle} style={{ ...btnLinea, border: "none", background: "transparent", padding: "0 2px", color: "#1E3ABA" }}>
              {abierta ? "Ocultar nota" : "Ver nota completa"}
            </button>
            {abierta && (
              <div data-testid="nota-completa" style={{ marginTop: 4, display: "grid", gap: 8, fontSize: 13, color: TEXTO }}>
                {explora && (
                  <div>
                    <strong>Exploración</strong>
                    <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{explora}</div>
                  </div>
                )}
                {nota && (
                  <div>
                    <strong>Notas</strong>
                    <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{nota}</div>
                  </div>
                )}
                {indic && (
                  <div>
                    <strong>Indicaciones generales</strong>
                    <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{indic}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function PanelSignos({ resumen }) {
  const { ta, peso, otros } = resumen;
  const nota = "La gráfica aparece desde la segunda consulta";
  const fila = (etiqueta, valor, unidad) => (
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "6px 0", borderTop: `1px solid ${BORDE}` }}>
      <span style={{ color: GRIS }}>{etiqueta}</span>
      <strong style={{ color: TEXTO }}>{valor != null ? `${valor}${unidad}` : <Sin>Sin registros</Sin>}</strong>
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Seccion titulo="Presión arterial">
        {ta.ultima ? (
          <>
            <div style={{ fontSize: 28, fontWeight: 800, color: TEXTO, lineHeight: 1.1 }}>
              {ta.ultima.taTexto} <span style={{ fontSize: 13, fontWeight: 600, color: GRIS }}>mmHg</span>
            </div>
            {ta.arriba && <div style={{ fontSize: 12, color: AMBAR, fontWeight: 700 }}>arriba de 120/80</div>}
            {ta.grafica ? (
              <div style={{ marginTop: 8 }}>
                <GraficaTA puntos={ta.puntos} />
                <div style={{ display: "flex", gap: 14, fontSize: 11, color: GRIS, flexWrap: "wrap" }}>
                  <span><b style={{ color: "#1E3ABA" }}>━</b> Sistólica</span>
                  <span><b style={{ color: TEXTO }}>┈</b> Diastólica</span>
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 12, color: GRIS, marginTop: 6 }}>{nota}</div>
            )}
          </>
        ) : (
          <Sin>Sin registros</Sin>
        )}
      </Seccion>

      <Seccion titulo="Peso">
        {peso.ultimo ? (
          <>
            <div style={{ fontSize: 28, fontWeight: 800, color: TEXTO, lineHeight: 1.1 }}>
              {peso.ultimo.peso} <span style={{ fontSize: 13, fontWeight: 600, color: GRIS }}>kg</span>
            </div>
            {peso.cambio != null && (
              <div style={{ fontSize: 12, color: GRIS, fontWeight: 700 }} data-testid="cambio-peso">
                {peso.cambio === 0 ? "Sin cambio desde la primera medición" : `${peso.cambio > 0 ? "+" : "−"}${Math.abs(peso.cambio)} kg desde la primera medición`}
              </div>
            )}
            {peso.grafica ? (
              <div style={{ marginTop: 8 }}>
                <GraficaPeso puntos={peso.puntos} />
              </div>
            ) : (
              <div style={{ fontSize: 12, color: GRIS, marginTop: 6 }}>{nota}</div>
            )}
          </>
        ) : (
          <Sin>Sin registros</Sin>
        )}
      </Seccion>

      <Seccion titulo="Otros signos · último valor">
        {fila("Temperatura", otros.temp, " °C")}
        {fila("SpO₂", otros.sat, " %")}
        {fila("Frecuencia cardiaca", otros.fc, " lpm")}
        {fila("Glucosa", otros.glucosa, " mg/dL")}
      </Seccion>
    </div>
  );
}

function PerfilClinico({ paciente, citas, puntos, onEditar, editando, form, setForm, onGuardar, onCancelar, guardando, errorEdicion }) {
  const alergias = textoClinico(paciente, citas, "alergias");
  const antecedentes = textoClinico(paciente, citas, "antecedentes");
  const avisos = familiasQueAvisan(alergias);
  const { talla, imc } = tallaEImc(puntos);
  const etiqueta = { fontSize: 11, color: GRIS, fontWeight: 600, marginBottom: 3, display: "block" };

  const editar = (
    <button type="button" onClick={onEditar} style={{ ...btnLinea, minHeight: 44, padding: "0 14px" }}>
      Editar
    </button>
  );

  if (editando) {
    return (
      <Seccion titulo="Perfil clínico">
        <div style={{ display: "grid", gap: 10 }}>
          <label>
            <span style={{ ...etiqueta, color: ROJO, fontWeight: 800 }}>Alergias</span>
            <textarea className="farmacapital-field-input" rows={2} value={form.alergias} onChange={(e) => setForm((f) => ({ ...f, alergias: e.target.value }))} style={campo} aria-label="Alergias" />
          </label>
          <label>
            <span style={etiqueta}>Antecedentes</span>
            <textarea className="farmacapital-field-input" rows={3} value={form.antecedentes} onChange={(e) => setForm((f) => ({ ...f, antecedentes: e.target.value }))} style={campo} aria-label="Antecedentes" />
          </label>
          <label>
            <span style={etiqueta}>Fecha de nacimiento</span>
            <input className="farmacapital-field-input" type="date" value={form.fecha_nacimiento} onChange={(e) => setForm((f) => ({ ...f, fecha_nacimiento: e.target.value }))} style={campo} aria-label="Fecha de nacimiento" />
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <label>
              <span style={etiqueta}>Sexo</span>
              <select className="farmacapital-field-input farmacapital-field-select" value={form.sexo} onChange={(e) => setForm((f) => ({ ...f, sexo: e.target.value }))} style={campo} aria-label="Sexo">
                <option value="">—</option>
                <option value="F">F</option>
                <option value="M">M</option>
                {form.sexo && !["F", "M"].includes(form.sexo) && <option value={form.sexo}>{form.sexo}</option>}
              </select>
            </label>
            <label>
              <span style={etiqueta}>Tipo de sangre</span>
              <select className="farmacapital-field-input farmacapital-field-select" value={form.tipo_sangre} onChange={(e) => setForm((f) => ({ ...f, tipo_sangre: e.target.value }))} style={campo} aria-label="Tipo de sangre">
                <option value="">—</option>
                {TIPOS_SANGRE.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
                {form.tipo_sangre && !TIPOS_SANGRE.includes(form.tipo_sangre) && <option value={form.tipo_sangre}>{form.tipo_sangre}</option>}
              </select>
            </label>
          </div>
          {errorEdicion && <div style={{ color: ROJO, fontSize: 13, fontWeight: 700 }}>{errorEdicion}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" disabled={guardando} onClick={onGuardar} style={{ ...btnBase, border: "none", background: JADE, color: "#fff", flex: 1 }}>
              {guardando ? "Guardando…" : "Guardar"}
            </button>
            <button type="button" disabled={guardando} onClick={onCancelar} style={btnLinea}>
              Cancelar
            </button>
          </div>
        </div>
      </Seccion>
    );
  }

  return (
    <Seccion titulo="Perfil clínico" derecha={editar}>
      <div
        data-testid="caja-alergias"
        style={{ background: alergias ? ROJO_BG : "#f1f5f9", border: `1px solid ${alergias ? ROJO : BORDE}`, borderRadius: 10, padding: "10px 12px", marginBottom: 12 }}
      >
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.5, textTransform: "uppercase", color: alergias ? ROJO : GRIS }}>Alergias</div>
        <div style={{ fontSize: 14, fontWeight: 700, color: alergias ? ROJO : GRIS_SUAVE, overflowWrap: "anywhere" }}>
          {alergias || <Sin>Sin registrar</Sin>}
        </div>
        {avisos.map((a) => (
          <div key={a.texto} style={{ fontSize: 12, color: ROJO, marginTop: 4 }}>
            {a.texto}
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 11, color: GRIS, fontWeight: 600 }}>Antecedentes</div>
        <div style={{ fontSize: 14, color: TEXTO, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{antecedentes || <Sin />}</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Dato etiqueta="Nacimiento">{paciente?.fecha_nacimiento ? fechaLarga(paciente.fecha_nacimiento) : <Sin />}</Dato>
        <Dato etiqueta="Tipo de sangre">{paciente?.tipo_sangre || <Sin />}</Dato>
        <Dato etiqueta="Talla">
          {talla != null ? (
            <>
              {talla} cm <span style={{ fontSize: 11, color: GRIS, fontWeight: 500 }}>(última medida)</span>
            </>
          ) : (
            <Sin />
          )}
        </Dato>
        <Dato etiqueta="IMC actual">{imc != null ? imc : <Sin />}</Dato>
      </div>
    </Seccion>
  );
}

function MedicamentosEnUso({ meds }) {
  return (
    <Seccion titulo="Medicamentos en uso">
      {meds.length === 0 ? (
        <div style={{ fontSize: 13 }}>
          <Sin>Ninguno vigente según las recetas</Sin>
        </div>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
          {meds.map((m) => (
            <li key={`${m.nombre}-${m.folio}`} style={{ borderTop: `1px solid ${BORDE}`, paddingTop: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: TEXTO, overflowWrap: "anywhere" }}>{m.nombre}</div>
              {m.frecuencia && <div style={{ fontSize: 12, color: GRIS }}>{m.frecuencia}</div>}
              <div style={{ fontSize: 12, color: GRIS_SUAVE }}>
                {m.continuo ? `Desde ${fechaLarga(m.desde)} · tratamiento continuo` : `Desde ${fechaLarga(m.desde)} · hasta ${fechaLarga(m.hasta)}`}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Seccion>
  );
}

function pildoraAlergia(alergiasTexto) {
  if (tokensAlergia(alergiasTexto).length) return { texto: `ALERGIA: ${alergiasTexto}`, roja: true };
  if (String(alergiasTexto || "").trim()) return { texto: "Sin alergias referidas", roja: false };
  return { texto: "Alergias sin registrar", roja: false };
}

/** Ruta /admin/expediente/:clienteId — expediente clínico en página completa. */
export default function ExpedientePagina({ clienteId, usuario, onVolver, onNavigate }) {
  const ancho = useAncho();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState("todo");
  const [paginas, setPaginas] = useState(1);
  const [abiertas, setAbiertas] = useState(() => new Set());
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState({ alergias: "", antecedentes: "", fecha_nacimiento: "", sexo: "", tipo_sangre: "" });
  const [guardando, setGuardando] = useState(false);
  const [errorEdicion, setErrorEdicion] = useState("");
  const [medicos, setMedicos] = useState([]);
  const [aviso, setAviso] = useState("");
  const [borrando, setBorrando] = useState(false);
  const auditado = useRef(null);
  const esAdmin = String(usuario?.rol || "").toLowerCase() === "admin";

  const token = () => sessionStorage.getItem("farmacapital_session_token") || localStorage.getItem("farmacapital_session_token") || "";

  const cargar = useCallback(
    async (auditar) => {
      const tok = token();
      if (!tok || !clienteId) {
        setError("Sesión expirada. Vuelve a entrar.");
        setCargando(false);
        return;
      }
      const { data: res, error: err } = await supabase.rpc("medico_expediente_completo", {
        p_session_token: tok,
        p_cliente_id: Number(clienteId),
        p_auditar: auditar,
      });
      if (err) {
        setError(err.message || "No se pudo abrir el expediente.");
        setCargando(false);
        return;
      }
      if (!res || res.existe === false) {
        setError("No se encontró ese paciente.");
        setCargando(false);
        return;
      }
      setError("");
      setData(res);
      setCargando(false);
    },
    [clienteId]
  );

  useEffect(() => {
    setCargando(true);
    setData(null);
    setFiltro("todo");
    setPaginas(1);
    setAbiertas(new Set());
    setEditando(false);
    const auditar = auditado.current !== clienteId;
    auditado.current = clienteId;
    cargar(auditar);
  }, [clienteId, cargar]);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const tok = token();
      if (!tok) return;
      const { data: lista } = await supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: tok });
      if (!cancelado) setMedicos(Array.isArray(lista) ? lista.filter((m) => m.activo !== false) : []);
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  const hoy = hoyMexico();
  const paciente = data?.paciente || null;
  const citas = useMemo(() => (Array.isArray(data?.citas) ? data.citas : []), [data]);
  const recetas = useMemo(() => (Array.isArray(data?.recetas) ? data.recetas : []), [data]);
  const historial = useMemo(() => (data ? armarHistorial(data) : []), [data]);
  const filtrado = useMemo(() => filtrarHistorial(historial, filtro), [historial, filtro]);
  const ind = useMemo(() => (data ? indicadores(data, hoy) : null), [data, hoy]);
  const puntos = useMemo(() => serieSignos(citas), [citas]);
  const resumen = useMemo(() => resumenSignos(puntos, citas), [puntos, citas]);
  const enUso = useMemo(() => medicamentosEnUso(recetas, hoy), [recetas, hoy]);

  const alergias = textoClinico(paciente, citas, "alergias");
  const edad = edadPaciente(paciente, citas, hoy);
  const sexo = sexoPaciente(paciente, citas);
  const desde = pacienteDesde(citas);
  const pildora = pildoraAlergia(alergias);
  const citaHoy = data?.cita_hoy || null;

  const medicoImpresion = useMemo(() => {
    const ultima = recetas.find((r) => r.medico_nombre);
    if (ultima) {
      const m = medicos.find((x) => Number(x.id) === Number(ultima.medico_id));
      return { nombre: ultima.medico_nombre, cedula: ultima.medico_cedula || m?.cedula || "", especialidad: ultima.medico_especialidad || "" };
    }
    const m = medicos.find((x) => String(x.cedula || "").trim()) || medicos[0];
    return m ? { nombre: m.nombre, cedula: m.cedula || "", especialidad: m.especialidad || "" } : { nombre: usuario?.nombre || "" };
  }, [recetas, medicos, usuario]);

  const empezarEdicion = () => {
    setForm({
      alergias: textoClinico(paciente, citas, "alergias"),
      antecedentes: textoClinico(paciente, citas, "antecedentes"),
      fecha_nacimiento: paciente?.fecha_nacimiento ? String(paciente.fecha_nacimiento).slice(0, 10) : "",
      sexo: sexoPaciente(paciente, citas) || "",
      tipo_sangre: paciente?.tipo_sangre || "",
    });
    setErrorEdicion("");
    setEditando(true);
  };

  const guardarPerfil = async () => {
    setGuardando(true);
    setErrorEdicion("");
    const { error: err } = await supabase.rpc("medico_guardar_paciente_ficha", {
      p_session_token: token(),
      p_cliente_id: Number(clienteId),
      p_telefono: paciente?.telefono ?? null,
      p_nombre: paciente?.nombre ?? null,
      p_payload: { ...form },
    });
    if (err) {
      setErrorEdicion(err.message || "No se pudo guardar.");
      setGuardando(false);
      return;
    }
    await cargar(false);
    setGuardando(false);
    setEditando(false);
  };

  const imprimirResumen = () => {
    const html = buildResumenExpedienteHtml({
      nombre: paciente?.nombre,
      telefono: paciente?.telefono,
      edad,
      sexo,
      pacienteDesde: desde,
      alergias,
      antecedentes: textoClinico(paciente, citas, "antecedentes"),
      medicamentosEnUso: enUso,
      consultas: historial.slice(0, 5).map(({ cita }) => {
        const ta = chipsSignos(cita.signos_vitales);
        return {
          fecha: cita.fecha,
          diagnostico: cita.diagnostico,
          ta: ta.find((c) => c.clave === "ta")?.valor,
          peso: ta.find((c) => c.clave === "peso")?.valor,
        };
      }),
      medico: medicoImpresion,
      hoy,
    });
    if (!imprimirRecetaDirecto(html)) setAviso("No se pudo abrir la impresión.");
  };

  const borrarPacienteAdmin = async () => {
    const typed = pedirConfirmacionBorradoExpediente(paciente?.nombre);
    if (typed == null) return;
    setBorrando(true);
    setAviso("");
    try {
      const resp = await borrarPacienteConExpediente({
        sessionToken: token(),
        clienteId,
        confirmacion: typed,
      });
      if (!resp.success) {
        setAviso(resp.error || "No se pudo borrar el paciente.");
        return;
      }
      onVolver?.();
    } catch (e) {
      setAviso(e?.message || "No se pudo borrar el paciente.");
    } finally {
      setBorrando(false);
    }
  };

  const verReceta = (receta, cita) => {
    const html = buildRecetaHtml(
      recetaOptsDesdeFila(receta, { motivo: cita?.motivo || "", peso: chipsSignos(cita?.signos_vitales).find((c) => c.clave === "peso")?.valor?.replace(/\s*kg$/, "") })
    );
    openRecetaPrint(html);
  };

  const repetir = (receta) => {
    if (!citaHoy) return;
    const meds = mediosDeReceta(receta);
    if (!meds.length) {
      setAviso("Esa receta no tiene medicamentos.");
      return;
    }
    try {
      sessionStorage.setItem(CLAVE_REPETIR_RECETA, JSON.stringify({ citaId: citaHoy.id, medicamentos: parseArr(receta.medicamentos), folio: receta.folio || "" }));
    } catch {
      setAviso("No se pudo preparar la receta.");
      return;
    }
    onNavigate?.("consulta", { citaId: citaHoy.id });
  };

  const alternar = (id) =>
    setAbiertas((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const colTres = ancho >= 1280;
  const colUna = ancho < 900;
  const columnas = colUna ? "minmax(0,1fr)" : colTres ? "320px minmax(0,1fr) 400px" : "320px minmax(0,1fr)";
  const colScroll = colUna ? {} : { minHeight: 0, overflowY: "auto", height: "100%" };

  const envoltura = { position: "fixed", inset: 0, zIndex: 1500, display: "flex", flexDirection: "column", background: PANEL, fontFamily: "var(--fc-body)", color: TEXTO };

  if (cargando || error || !data) {
    return (
      <div role="main" aria-label="Expediente clínico" style={envoltura}>
        <header style={{ background: INK, color: "#fff", minHeight: 88, padding: "0 20px", display: "flex", alignItems: "center", gap: 14 }}>
          <button type="button" onClick={onVolver} style={btnHeader}>
            ← Expedientes
          </button>
        </header>
        <div style={{ padding: 40, textAlign: "center", color: error ? ROJO : GRIS, fontSize: 16 }}>{error || "Abriendo el expediente…"}</div>
      </div>
    );
  }

  const puedeRepetir = Boolean(citaHoy);
  const mostrarReceta = filtro !== "consultas";
  const mostrarProcs = filtro !== "consultas";
  const lista = visibles(filtrado, paginas, PAGINA_HISTORIAL);
  const faltan = filtrado.length - lista.length;

  const meta = [
    edad != null ? `${edad} años` : "",
    sexo,
    formatTelefonoMx(paciente?.telefono),
    desde ? `Paciente desde ${desde}` : "",
  ].filter(Boolean);

  const signos = (
    <>
      <h2 style={{ margin: "0 0 -4px", color: INK, fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase" }}>Signos en el tiempo</h2>
      <PanelSignos resumen={resumen} />
    </>
  );

  return (
    <div role="main" aria-label="Expediente clínico" style={envoltura}>
      <header
        style={{
          background: INK,
          color: "#fff",
          minHeight: 88,
          height: colUna ? "auto" : 88,
          padding: colUna ? "12px 16px" : "0 20px",
          boxSizing: "border-box",
          display: "flex",
          alignItems: "center",
          gap: 14,
          flexWrap: "wrap",
          flexShrink: 0,
        }}
      >
        <button type="button" onClick={onVolver} style={btnHeader}>
          ← Expedientes
        </button>
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, lineHeight: 1.15, overflowWrap: "anywhere" }}>{paciente?.nombre || "Paciente"}</h1>
          <div style={{ fontSize: 13, color: "#cdd8ea" }}>{meta.join(" · ")}</div>
        </div>
        <span
          data-testid="pildora-alergias"
          title={alergias || undefined}
          style={{
            background: pildora.roja ? ROJO : "#e2e8f0",
            color: pildora.roja ? "#fff" : "#334155",
            fontWeight: 800,
            fontSize: 12,
            padding: "7px 12px",
            borderRadius: 16,
            maxWidth: 360,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {pildora.texto}
        </span>
        <div style={{ flex: 1 }} />
        {esAdmin && (
          <button
            type="button"
            data-testid="borrar-paciente-expediente"
            onClick={borrarPacienteAdmin}
            disabled={borrando}
            style={{ ...btnHeader, border: `1px solid ${ROJO}`, color: "#fecaca", opacity: borrando ? 0.7 : 1 }}
          >
            {borrando ? "Borrando…" : "Borrar paciente"}
          </button>
        )}
        <button type="button" onClick={imprimirResumen} style={btnHeader}>
          Imprimir resumen
        </button>
        {citaHoy && (
          <button
            type="button"
            onClick={() => onNavigate?.("consulta", { citaId: citaHoy.id })}
            style={{ ...btnBase, border: "none", background: JADE, color: "#fff" }}
          >
            Abrir consulta de hoy · {String(citaHoy.hora || "").slice(0, 5)}
          </button>
        )}
      </header>

      {aviso && (
        <div role="status" style={{ background: AMBAR_BG, color: AMBAR, padding: "8px 20px", fontSize: 13, fontWeight: 700 }}>
          {aviso}
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflowY: colUna ? "auto" : "hidden" }}>
        <div
          data-testid="indicadores"
          style={{ display: "grid", gridTemplateColumns: colUna ? "1fr 1fr" : "repeat(4, minmax(0,1fr))", gap: 10, padding: "12px 16px 0", flexShrink: 0 }}
        >
          <Indicador
            titulo="Consultas"
            valor={ind.consultas.total}
            detalle={ind.consultas.desde ? `desde el ${fechaLarga(ind.consultas.desde)}` : "sin consultas"}
          />
          <Indicador
            titulo="Última visita"
            valor={ind.ultima ? fechaLarga(ind.ultima.fecha) : "—"}
            detalle={ind.ultima ? ind.ultima.diagnostico || "sin diagnóstico" : "sin visitas"}
          />
          <Indicador
            titulo="Próximo seguimiento"
            valor={ind.seguimiento ? fechaLarga(ind.seguimiento.fecha) : "—"}
            detalle={
              ind.seguimiento
                ? [ind.seguimiento.nota, ind.seguimiento.sinCita ? "sin cita agendada" : "con cita agendada"].filter(Boolean).join(" · ")
                : "sin seguimiento"
            }
          />
          <Indicador
            titulo="Recetas"
            valor={ind.recetas.total}
            detalle={`${ind.recetas.medicamentos} ${ind.recetas.medicamentos === 1 ? "medicamento" : "medicamentos"}`}
          />
        </div>

        <div style={{ flex: colUna ? "none" : 1, minHeight: 0, display: "grid", gridTemplateColumns: columnas, gap: 12, padding: 16 }}>
          <div style={{ ...colScroll, display: "grid", gap: 12, alignContent: "start" }}>
            <PerfilClinico
              paciente={paciente}
              citas={citas}
              puntos={puntos}
              onEditar={empezarEdicion}
              editando={editando}
              form={form}
              setForm={setForm}
              onGuardar={guardarPerfil}
              onCancelar={() => setEditando(false)}
              guardando={guardando}
              errorEdicion={errorEdicion}
            />
            <MedicamentosEnUso meds={enUso} />
            <ExpedienteDocumentos
              clienteId={clienteId}
              documentos={Array.isArray(data?.documentos) ? data.documentos : []}
              onCambio={() => cargar(false)}
            />
          </div>

          <div style={{ ...colScroll, display: "grid", gap: 12, alignContent: "start" }}>
            <section>
              <div role="tablist" aria-label="Filtrar historial" style={{ display: "inline-flex", border: `1px solid ${BORDE}`, borderRadius: 10, overflow: "hidden", background: "#fff", flexWrap: "wrap" }}>
                {FILTROS_HISTORIAL.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={filtro === f.id}
                    onClick={() => {
                      setFiltro(f.id);
                      setPaginas(1);
                    }}
                    style={{ minHeight: 44, padding: "0 16px", border: "none", background: filtro === f.id ? INK : "transparent", color: filtro === f.id ? "#fff" : TEXTO, fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" }}
                  >
                    {f.etiqueta}
                  </button>
                ))}
              </div>
            </section>

            {lista.length === 0 ? (
              <div style={{ background: "#fff", border: `1px solid ${BORDE}`, borderRadius: 12, padding: 24, textAlign: "center", color: GRIS }}>
                {historial.length === 0 ? "Este paciente aún no tiene consultas registradas." : "Ninguna consulta coincide con este filtro."}
              </div>
            ) : (
              lista.map((item) => (
                <TarjetaConsulta
                  key={item.cita.id}
                  item={item}
                  abierta={abiertas.has(item.cita.id)}
                  onToggle={() => alternar(item.cita.id)}
                  onVerReceta={verReceta}
                  onRepetir={repetir}
                  puedeRepetir={puedeRepetir}
                  mostrarReceta={mostrarReceta}
                  mostrarProcs={mostrarProcs}
                />
              ))
            )}

            {faltan > 0 && (
              <button type="button" onClick={() => setPaginas((p) => p + 1)} style={{ ...btnLinea, justifySelf: "center" }}>
                Ver consultas anteriores ({faltan})
              </button>
            )}

            {!colTres && !colUna && <div style={{ display: "grid", gap: 12 }}>{signos}</div>}
          </div>

          {(colTres || colUna) && (
            <div style={{ ...(colUna ? {} : colScroll), display: "grid", gap: 12, alignContent: "start" }}>
              {signos}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
