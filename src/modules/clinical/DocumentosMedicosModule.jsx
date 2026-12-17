import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { Inp, showToast } from "../../ui";
import { C_LIGHT } from "../../constants";
import { htmlDocumento, imprimirDocumento } from "../../utils/documentoPrint";
import { sumarDiasInclusive, validarEmision, variableDesconocida } from "../../utils/documentoVariables";
import { leerContextoDocumentos, limpiarContextoDocumentos } from "./documentosNavegacion";
import { idMedicoParaCuenta, perfilDoctora } from "../../utils/firmaMedico";
import SelectorMedico from "./SelectorMedico";

const SQL = "sql/patch_documentos_medicos_2026-12-13.sql";

/** Para qué sirve cada formato, en una línea (la lista de «Nuevo documento»). */
const PARA_QUE = {
  certificado_salud: "Para escuela, trabajo o deporte.",
  justificante: "Faltas a la escuela o al trabajo por enfermedad.",
  constancia_asistencia: "Que el paciente vino a consulta hoy.",
  consentimiento_informado: "El paciente firma antes de un procedimiento.",
  hoja_referencia: "Enviar al paciente a urgencias, hospital o especialista.",
  solicitud_estudios: "Pedir laboratorio, rayos X o ultrasonido.",
  resumen_clinico: "Resumen del expediente cuando el paciente lo pide.",
  negativa: "El paciente no acepta lo que se le indicó.",
  aviso_privacidad: "El paciente autoriza el uso de sus datos de salud.",
};

/** Cuánto cuesta, dicho claro: con precio, incluido en la consulta o sin costo. */
function costoDocumento(p) {
  if (Number(p?.precio) > 0) return `Se cobra $${Number(p.precio)}`;
  if (p?.requiere_consulta) return "Incluido en la consulta";
  return "Sin costo";
}
const SIGNOS = [
  ["ta", "Tensión"],
  ["fc", "FC"],
  ["fr", "FR"],
  ["temp", "Temp"],
  ["sat", "Sat O₂"],
  ["peso", "Peso"],
  ["talla", "Talla"],
];
const VARIABLES = [
  "paciente.nombre", "paciente.edad", "paciente.sexo", "medico.nombre", "medico.cedula",
  "consultorio.domicilio", "consultorio.telefono", "fecha", "hora", "folio",
  "cita.diagnostico", "cita.tratamiento", "campo.diagnostico",
];

function tok() {
  return sessionStorage.getItem("farmacapital_session_token");
}

function hoyIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function faltaSql(error) {
  const m = `${error?.message || ""} ${error?.code || ""}`;
  return /does not exist|no existe|42883|PGRST202/i.test(m);
}

function bloquesDe(p) {
  const b = p?.bloques;
  if (Array.isArray(b)) return b;
  if (typeof b === "string") {
    try {
      const j = JSON.parse(b);
      return Array.isArray(j) ? j : [];
    } catch {
      return [];
    }
  }
  return [];
}

function valoresIniciales(plantilla, ctx) {
  const out = {};
  const sug = ctx?.sugeridos || {};
  for (const b of bloquesDe(plantilla)) {
    for (const c of b.campos || []) {
      const s = sug[c.clave];
      if (s != null && s !== "") out[c.clave] = s;
      else if (c.valor_inicial != null && c.valor_inicial !== "") out[c.clave] = c.valor_inicial;
      else out[c.clave] = c.tipo === "varias" ? [] : "";
    }
  }
  for (const [k] of SIGNOS) {
    if (sug[k]) out[k] = sug[k];
  }
  if (plantilla?.clave === "justificante" && !out.desde) out.desde = hoyIso();
  if (plantilla?.clave === "resumen_clinico" && !out.periodo_hasta) out.periodo_hasta = hoyIso();
  return out;
}

function variablesDeVista(form, medicos) {
  const med = medicos.find((m) => String(m.id) === String(form.medicoId));
  const base = form.ctx || {};
  return {
    folio: "Vista previa",
    fecha: base.fecha || "",
    hora: base.hora || "",
    paciente: base.paciente || {},
    medico: med
      ? { nombre: med.nombre || "", cedula: med.cedula || "", especialidad: med.especialidad || "", institucion: med.institucion || "" }
      : (base.medico || {}),
    consultorio: base.consultorio || { nombre: "Consultorio Médico", domicilio: "", telefono: "" },
    cita: base.cita || {},
  };
}

const campo = {
  width: "100%",
  boxSizing: "border-box",
  background: "#fff",
  color: "#0f172a",
  colorScheme: "light",
  border: "1px solid #e2e8f0",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: 16,
  fontFamily: "inherit",
};

function Campo({ c, valor, onChange, disabled }) {
  const v = valor ?? (c.tipo === "varias" ? [] : "");
  if (c.tipo === "texto_largo") {
    return <textarea className="farmacapital-field-input" style={{ ...campo, minHeight: 72 }} value={v} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
  }
  if (c.tipo === "opcion") {
    return (
      <select className="farmacapital-field-input farmacapital-field-select" style={campo} value={v} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        <option value="">Elige…</option>
        {(c.opciones || []).map((o) => {
          const val = typeof o === "string" ? o : o.valor;
          const et = typeof o === "string" ? o : o.etiqueta;
          return <option key={val} value={val}>{et}</option>;
        })}
      </select>
    );
  }
  if (c.tipo === "varias") {
    const arr = Array.isArray(v) ? v : [];
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {(c.opciones || []).map((o) => {
          const val = typeof o === "string" ? o : o.valor;
          const et = typeof o === "string" ? o : o.etiqueta;
          const on = arr.includes(val);
          return (
            <label key={val} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14, background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: "6px 8px" }}>
              <input type="checkbox" checked={on} disabled={disabled} onChange={() => onChange(on ? arr.filter((x) => x !== val) : [...arr, val])} />
              {et}
            </label>
          );
        })}
      </div>
    );
  }
  if (c.tipo === "si_no") {
    return (
      <div style={{ display: "flex", gap: 12 }}>
        {[["si", "Sí"], ["no", "No"]].map(([val, et]) => (
          <label key={val} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 15 }}>
            <input type="radio" name={c.clave} checked={v === val} disabled={disabled} onChange={() => onChange(val)} />
            {et}
          </label>
        ))}
      </div>
    );
  }
  return (
    <Inp
      value={v}
      disabled={disabled}
      type={c.tipo === "numero" ? "number" : c.tipo === "fecha" ? "date" : "text"}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export default function DocumentosMedicosModule({ usuario }) {
  const C = C_LIGHT;
  const esAdmin = usuario?.rol === "admin" || usuario?.rol === "gerente";
  const [tab, setTab] = useState("emitidos");
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState("");
  const [plantillas, setPlantillas] = useState([]);
  const [docs, setDocs] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [q, setQ] = useState("");
  const qRef = useRef("");
  const [form, setForm] = useState(null);
  const [elige, setElige] = useState(false);
  // Visita de la que vino la doctora con el botón «Documentos». Se conserva al elegir un formato de la lista.
  const [visita, setVisita] = useState(null);
  const [preview, setPreview] = useState("");
  const [emitiendo, setEmitiendo] = useState(false);
  const [editor, setEditor] = useState(null);
  const [motivoAnula, setMotivoAnula] = useState({});

  const cargar = useCallback(async () => {
    const t = tok();
    if (!t) {
      setAviso("La sesión expiró. Vuelve a entrar.");
      setCargando(false);
      return;
    }
    setCargando(true);
    const [pl, dl, med] = await Promise.all([
      supabase.rpc("doctora_listar_plantillas_activas", { p_session_token: t }),
      supabase.rpc("doctora_listar_documentos", { p_session_token: t, p_desde: null, p_hasta: null, p_tipo: null, p_q: qRef.current || null, p_cliente_id: null }),
      supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: t }),
    ]);
    if (faltaSql(pl.error) || faltaSql(dl.error)) {
      setAviso(`Falta correr ${SQL} en Supabase. El menú ya está; los formatos aparecen en cuanto corras ese archivo.`);
      setPlantillas([]);
      setDocs([]);
    } else {
      if (pl.error) setAviso(pl.error.message);
      else setAviso("");
      setPlantillas(Array.isArray(pl.data) ? pl.data : []);
      setDocs(Array.isArray(dl.data) ? dl.data : []);
    }
    setMedicos(Array.isArray(med.data) ? med.data : []);
    setCargando(false);
    return Array.isArray(pl.data) ? pl.data : [];
  }, []);

  const abrirDesdeConsulta = useCallback(async (lista) => {
    const nav = leerContextoDocumentos();
    if (!nav || (!nav.citaId && !nav.clave && !nav.clienteId)) return;
    limpiarContextoDocumentos();
    const t = tok();
    const { data, error } = await supabase.rpc("doctora_contexto_documento", {
      p_session_token: t,
      p_cita_id: nav.citaId,
      p_cliente_id: nav.clienteId,
    });
    if (error) {
      if (faltaSql(error)) setAviso(`Falta correr ${SQL} en Supabase.`);
      return;
    }
    const base = Array.isArray(lista) ? lista : [];
    setVisita({
      citaId: data?.cita_id || nav.citaId || null,
      clienteId: data?.cliente_id || nav.clienteId || null,
      paciente: data?.paciente?.nombre || "",
    });
    const plantilla = nav.clave ? base.find((p) => p.clave === nav.clave) : null;
    if (!plantilla) {
      if (nav.clave) showToast("Ese formato está desactivado. Elige otro de la lista.", "warning");
      setElige(true);
      setForm(null);
      return;
    }
    setElige(false);
    setTab("emitidos");
    setForm({
      plantilla,
      valores: valoresIniciales(plantilla, data),
      medicoId: data?.medico_id ? String(data.medico_id) : "",
      clienteId: data?.cliente_id || nav.clienteId || null,
      citaId: data?.cita_id || nav.citaId || null,
      ctx: data,
    });
  }, []);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const lista = await cargar();
      if (vivo) await abrirDesdeConsulta(lista);
    })();
    const on = () => { cargar().then((lista) => abrirDesdeConsulta(lista)); };
    window.addEventListener("farmacapital-documentos", on);
    return () => { vivo = false; window.removeEventListener("farmacapital-documentos", on); };
  }, [cargar, abrirDesdeConsulta]);

  useEffect(() => {
    if (!perfilDoctora(usuario)) return;
    const id = idMedicoParaCuenta(medicos, usuario, "");
    if (!id) return;
    setForm((f) => (f && String(f.medicoId || "") !== id ? { ...f, medicoId: id } : f));
  }, [usuario, medicos, form?.medicoId]);

  useEffect(() => {
    if (form?.plantilla?.clave !== "justificante") return;
    const hasta = sumarDiasInclusive(form.valores.desde, form.valores.dias);
    if (hasta && hasta !== form.valores.hasta) {
      setForm((f) => ({ ...f, valores: { ...f.valores, hasta } }));
    }
  }, [form?.plantilla?.clave, form?.valores?.desde, form?.valores?.dias, form?.valores?.hasta]);

  const setValor = (clave, valor) => setForm((f) => ({ ...f, valores: { ...f.valores, [clave]: valor } }));

  const empezar = async (p) => {
    const t = tok();
    const { data, error } = await supabase.rpc("doctora_contexto_documento", {
      p_session_token: t, p_cita_id: visita?.citaId || null, p_cliente_id: visita?.clienteId || null,
    });
    if (error && faltaSql(error)) {
      setAviso(`Falta correr ${SQL} en Supabase.`);
      return;
    }
    setElige(false);
    setPreview("");
    setForm({
      plantilla: p,
      valores: valoresIniciales(p, data),
      medicoId: data?.medico_id ? String(data.medico_id) : "",
      clienteId: data?.cliente_id || visita?.clienteId || null,
      citaId: data?.cita_id || visita?.citaId || null,
      ctx: data || null,
    });
  };

  const docHtml = (extra) => htmlDocumento({
    titulo: form.plantilla.titulo_impreso,
    folio: extra?.folio || "Vista previa",
    compacto: form.plantilla.clave === "certificado_salud",
    bloques: extra?.bloques || bloquesDe(form.plantilla),
    valores: extra?.valores || form.valores,
    variables: extra?.variables || variablesDeVista(form, medicos),
  });

  const emitir = async () => {
    if (!form) return;
    const msg = validarEmision(form.plantilla.clave, form.valores);
    if (msg) { showToast(msg, "warning"); return; }
    if (form.plantilla.requiere_consulta && !form.citaId) {
      showToast("Esta constancia se emite desde la consulta del paciente.", "warning");
      return;
    }
    if (!form.medicoId) { showToast("Elige al médico que firma.", "warning"); return; }
    setEmitiendo(true);
    const { data, error } = await supabase.rpc("doctora_emitir_documento", {
      p_session_token: tok(),
      p_plantilla_id: form.plantilla.id,
      p_cliente_id: form.clienteId,
      p_cita_id: form.citaId,
      p_valores: { ...form.valores, medico_id: form.medicoId },
    });
    setEmitiendo(false);
    if (error) { showToast(error.message, "warning"); return; }
    const got = await supabase.rpc("doctora_obtener_documento", { p_session_token: tok(), p_id: data.documento_id });
    if (got.error || !got.data) {
      showToast(`Se emitió el folio ${data.folio}, pero no se pudo imprimir. Usa «Reimprimir» en la lista.`, "warning");
    } else {
      imprimirDocumento({
        titulo: got.data.titulo_impreso,
        folio: got.data.folio,
        compacto: got.data.clave === "certificado_salud",
        bloques: bloquesDe(got.data),
        valores: got.data.valores || {},
        variables: got.data.variables || {},
      });
      showToast(`Folio ${data.folio}`, "ok");
    }
    setForm(null);
    setPreview("");
    cargar();
  };

  const reimprimir = async (id) => {
    const { data, error } = await supabase.rpc("doctora_obtener_documento", { p_session_token: tok(), p_id: id });
    if (error) { showToast(error.message, "warning"); return; }
    imprimirDocumento({
      titulo: data.titulo_impreso,
      folio: data.folio,
      compacto: data.clave === "certificado_salud",
      bloques: bloquesDe(data),
      valores: data.valores || {},
      variables: data.variables || {},
    });
  };

  const anular = async (id) => {
    const motivo = (motivoAnula[id] || "").trim();
    const { error } = await supabase.rpc("admin_anular_documento", { p_session_token: tok(), p_id: id, p_motivo: motivo });
    if (error) { showToast(error.message, "warning"); return; }
    showToast("Documento anulado", "ok");
    cargar();
  };

  const traerConsultas = async () => {
    const { data, error } = await supabase.rpc("doctora_consultas_periodo", {
      p_session_token: tok(),
      p_cliente_id: form.clienteId,
      p_desde: form.valores.periodo_desde || null,
      p_hasta: form.valores.periodo_hasta || null,
    });
    if (error) { showToast(error.message, "warning"); return; }
    setValor("padecimiento", data?.texto || "");
    if (!data?.texto) showToast("No hay consultas en ese periodo.", "info");
  };

  const guardarPlantilla = async () => {
    const mala = variableDesconocida(editor.bloques);
    if (mala) { showToast(`Variable desconocida: ${mala}`, "warning"); return; }
    const { error } = await supabase.rpc("admin_guardar_plantilla_documento", {
      p_session_token: tok(),
      p_id: editor.id,
      p_datos: {
        nombre: editor.nombre,
        titulo_impreso: editor.titulo_impreso,
        bloques: editor.bloques,
        activo: editor.activo,
        requiere_consulta: editor.requiere_consulta,
        procedimiento_id: editor.procedimiento_id || null,
        orden: editor.orden,
      },
    });
    if (error) { showToast(error.message, "warning"); return; }
    showToast("Plantilla guardada. La versión subió y los documentos ya emitidos no cambian.", "ok");
    setEditor(null);
    cargar();
  };

  const duplicar = async () => {
    const mala = variableDesconocida(editor.bloques);
    if (mala) { showToast(`Variable desconocida: ${mala}`, "warning"); return; }
    const { error } = await supabase.rpc("admin_guardar_plantilla_documento", {
      p_session_token: tok(),
      p_id: null,
      p_datos: {
        clave: editor.nuevaClave,
        prefijo_folio: editor.nuevoPrefijo,
        nombre: editor.nuevoNombre || editor.nombre,
        titulo_impreso: editor.titulo_impreso,
        bloques: editor.bloques,
        activo: true,
        requiere_consulta: editor.requiere_consulta,
        orden: Number(editor.orden || 0) + 1,
      },
    });
    if (error) { showToast(error.message, "warning"); return; }
    showToast("Plantilla duplicada", "ok");
    setEditor(null);
    cargar();
  };

  const tabs = useMemo(() => ["emitidos", "blanco", ...(esAdmin ? ["plantillas"] : [])], [esAdmin]);

  return (
    <div style={{ padding: 16, maxWidth: 980, margin: "0 auto", color: C.text }}>
      <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Documentos médicos</h1>
      <p style={{ margin: "0 0 12px", color: C.textMid, fontSize: 14 }}>
        Certificados, constancias y cartas del consultorio. Lo ya emitido se reimprime igual, aunque después edites el formato.
      </p>
      {aviso && (
        <div style={{ background: "#fffbeb", border: "1px solid #fcd34d", borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14 }}>
          {aviso}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        {tabs.map((id) => (
          <button key={id} type="button" onClick={() => { setTab(id); setForm(null); setElige(false); setPreview(""); if (id !== "emitidos") setVisita(null); }} style={{ border: "none", borderRadius: 8, padding: "8px 12px", fontWeight: 700, cursor: "pointer", background: tab === id ? "#0f172a" : "#e2e8f0", color: tab === id ? "#fff" : "#0f172a" }}>
            {id === "emitidos" ? "Emitidos" : id === "blanco" ? "Formatos en blanco" : "Plantillas"}
          </button>
        ))}
      </div>

      {tab === "emitidos" && !form && (
        <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            <button type="button" onClick={() => setElige(true)} style={{ background: "#1E3ABA", color: "#fff", border: "none", borderRadius: 8, padding: "10px 14px", fontWeight: 800, cursor: "pointer" }}>Nuevo documento</button>
            <Inp value={q} onChange={(e) => setQ(e.target.value)} placeholder="Folio o paciente" />
            <button type="button" onClick={() => { qRef.current = q.trim(); cargar(); }} style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>Buscar</button>
          </div>
          {visita?.citaId && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 10, padding: "8px 12px", marginBottom: 12, fontSize: 13 }}>
              <span>Documentos para la consulta de <strong>{visita.paciente || "este paciente"}</strong>.</span>
              <button type="button" onClick={() => setVisita(null)} style={{ border: "none", background: "transparent", color: "#1E3ABA", cursor: "pointer", fontSize: 13 }}>Quitar</button>
            </div>
          )}
          {elige && (
            <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
              {plantillas.length === 0 && !cargando && <p>No hay formatos activos.</p>}
              {plantillas.map((p) => (
                <button key={p.id} type="button" onClick={() => empezar(p)} style={{ textAlign: "left", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, cursor: "pointer" }}>
                  <strong>{p.nombre}</strong>
                  <div style={{ fontSize: 13, color: C.textMid, marginTop: 2 }}>{PARA_QUE[p.clave] || p.titulo_impreso || ""}</div>
                  <div style={{ fontSize: 12, color: Number(p.precio) > 0 ? "#1E3ABA" : C.textMid, fontWeight: 700, marginTop: 4 }}>{costoDocumento(p)}</div>
                </button>
              ))}
            </div>
          )}
          {cargando && <p>Cargando documentos…</p>}
          {!cargando && docs.length === 0 && !aviso && <p>Todavía no hay documentos emitidos.</p>}
          <div style={{ display: "grid", gap: 8 }}>
            {docs.map((d) => (
              <div key={d.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <strong>{d.folio}</strong> · {d.nombre}
                    <div style={{ fontSize: 13, color: C.textMid }}>{d.paciente || "Sin paciente"} · {d.fecha}{d.anulado_at ? ` · Anulado: ${d.motivo_anulacion || ""}` : ""}</div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button type="button" onClick={() => reimprimir(d.id)} style={{ border: "none", background: "#0f172a", color: "#fff", borderRadius: 8, padding: "8px 10px", cursor: "pointer", fontWeight: 700 }}>Reimprimir</button>
                  </div>
                </div>
                {esAdmin && !d.anulado_at && (
                  <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                    <Inp value={motivoAnula[d.id] || ""} onChange={(e) => setMotivoAnula((m) => ({ ...m, [d.id]: e.target.value }))} placeholder="Motivo de anulación" />
                    <button type="button" onClick={() => anular(d.id)} style={{ border: "1px solid #fecaca", background: "#fff", color: "#b91c1c", borderRadius: 8, padding: "8px 10px", cursor: "pointer" }}>Anular</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {tab === "emitidos" && form && (
        <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 14 }}>
          <button type="button" onClick={() => { setForm(null); setPreview(""); }} style={{ border: "none", background: "transparent", color: "#1E3ABA", cursor: "pointer", marginBottom: 8 }}>← Volver</button>
          <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>{form.plantilla.titulo_impreso}</h2>
          {form.plantilla.precio ? <p style={{ margin: "0 0 8px", fontSize: 13 }}>Al emitir se carga ${form.plantilla.precio} en la visita, una sola vez.</p> : null}
          {form.plantilla.requiere_consulta && !form.citaId && (
            <p style={{ color: "#b45309" }}>Esta constancia requiere una consulta. Ábrela con el botón Documentos, dentro de la visita.</p>
          )}
          <label style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Médico que firma</label>
          <SelectorMedico
            fijo={perfilDoctora(usuario)}
            medicos={medicos}
            value={form.medicoId}
            onChange={(id) => setForm((f) => ({ ...f, medicoId: id }))}
            style={{ ...campo, marginBottom: 12 }}
          />
          {bloquesDe(form.plantilla).map((b, i) => (
            <div key={i} style={{ marginBottom: 10 }}>
              {b.titulo && <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 6 }}>{b.titulo}</div>}
              {b.tipo === "signos_vitales" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {SIGNOS.map(([k, et]) => (
                    <label key={k} style={{ fontSize: 12 }}>{et}<Inp value={form.valores[k] || ""} onChange={(e) => setValor(k, e.target.value)} /></label>
                  ))}
                </div>
              )}
              {(b.campos || []).map((c) => (
                <label key={c.clave} style={{ display: "block", marginBottom: 8, fontSize: 13 }}>
                  {c.etiqueta}{c.obligatorio ? " *" : ""}
                  <Campo c={c} valor={form.valores[c.clave]} onChange={(v) => setValor(c.clave, v)} />
                </label>
              ))}
            </div>
          ))}
          {form.plantilla.clave === "justificante" && Number(form.valores.dias) > 7 && (
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <input type="checkbox" checked={form.valores.confirmar_dias === "si"} onChange={(e) => setValor("confirmar_dias", e.target.checked ? "si" : "")} />
              Confirmo un reposo de más de 7 días. No sustituye incapacidad del IMSS o del ISSSTE.
            </label>
          )}
          {form.plantilla.clave === "resumen_clinico" && (
            <button type="button" onClick={traerConsultas} style={{ marginBottom: 10, border: "1px solid #e2e8f0", background: "#fff", borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>Traer consultas del periodo</button>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={() => setPreview(docHtml())} style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 8, padding: "10px 12px", cursor: "pointer", fontWeight: 700 }}>Vista previa</button>
            <button type="button" onClick={emitir} disabled={emitiendo} style={{ border: "none", background: "#0f172a", color: "#fff", borderRadius: 8, padding: "10px 12px", cursor: "pointer", fontWeight: 800 }}>{emitiendo ? "Emitiendo…" : "Emitir e imprimir"}</button>
          </div>
          {preview && <iframe title="Vista previa del documento" sandbox="" srcDoc={preview} style={{ width: "100%", height: 520, marginTop: 12, border: "1px solid #e2e8f0", background: "#fff" }} />}
        </div>
      )}

      {tab === "blanco" && (
        <div style={{ display: "grid", gap: 8 }}>
          {plantillas.map((p) => (
            <div key={p.id} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div><strong>{p.nombre}</strong><div style={{ fontSize: 12, color: C.textMid }}>Sin folio, sin cargo y sin guardar en el expediente.</div></div>
              <button type="button" onClick={() => imprimirDocumento({
                titulo: p.titulo_impreso,
                folio: "Formato en blanco",
                compacto: p.clave === "certificado_salud",
                bloques: bloquesDe(p),
                valores: {},
                variables: { folio: "Formato en blanco", fecha: "", hora: "", paciente: {}, medico: {}, cita: {}, consultorio: { nombre: "Consultorio Médico", domicilio: "", telefono: "" } },
              })} style={{ border: "none", background: "#0f172a", color: "#fff", borderRadius: 8, padding: "8px 12px", cursor: "pointer", fontWeight: 700 }}>Imprimir en blanco</button>
            </div>
          ))}
          {plantillas.length === 0 && !cargando && <p>No hay formatos para imprimir en blanco.</p>}
        </div>
      )}

      {tab === "plantillas" && esAdmin && <EditorPlantillas aviso={setAviso} onGuardado={cargar} editor={editor} setEditor={setEditor} guardarPlantilla={guardarPlantilla} duplicar={duplicar} />}
    </div>
  );
}

function EditorPlantillas({ aviso, onGuardado, editor, setEditor, guardarPlantilla, duplicar }) {
  const [lista, setLista] = useState([]);
  const [cargando, setCargando] = useState(true);
  useEffect(() => {
    if (editor) return undefined;
    let vivo = true;
    (async () => {
      const { data, error } = await supabase.rpc("admin_listar_plantillas_documento", { p_session_token: tok() });
      if (!vivo) return;
      if (error) aviso(faltaSql(error) ? `Falta correr ${SQL} en Supabase.` : error.message);
      setLista(Array.isArray(data) ? data : []);
      setCargando(false);
    })();
    return () => { vivo = false; };
  }, [aviso, editor]);

  if (cargando) return <p>Cargando plantillas…</p>;
  if (!editor) {
    return (
      <div style={{ display: "grid", gap: 8 }}>
        {lista.map((p) => (
          <button key={p.id} type="button" onClick={() => setEditor({ ...p, bloques: bloquesDe(p), nuevaClave: "", nuevoPrefijo: "", nuevoNombre: "" })} style={{ textAlign: "left", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, padding: 12, cursor: "pointer" }}>
            <strong>{p.nombre}</strong> · v{p.version} {p.activo ? "" : "· inactiva"}
            <div style={{ fontSize: 12, color: "#64748b" }}>{p.titulo_impreso} · folio {p.prefijo_folio}</div>
          </button>
        ))}
      </div>
    );
  }

  const setBloque = (i, next) => setEditor((ed) => ({ ...ed, bloques: ed.bloques.map((b, idx) => (idx === i ? next : b)) }));

  return (
    <div style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: 14 }}>
      <button type="button" onClick={() => setEditor(null)} style={{ border: "none", background: "transparent", color: "#1E3ABA", cursor: "pointer" }}>← Plantillas</button>
      <label style={{ display: "block", marginTop: 8, fontSize: 13 }}>Nombre<Inp value={editor.nombre || ""} onChange={(e) => setEditor({ ...editor, nombre: e.target.value })} /></label>
      <label style={{ display: "block", marginTop: 8, fontSize: 13 }}>Título impreso<Inp value={editor.titulo_impreso || ""} onChange={(e) => setEditor({ ...editor, titulo_impreso: e.target.value })} /></label>
      <label style={{ display: "flex", gap: 8, marginTop: 8 }}><input type="checkbox" checked={!!editor.activo} onChange={(e) => setEditor({ ...editor, activo: e.target.checked })} /> Activa</label>
      <label style={{ display: "flex", gap: 8, margin: "8px 0" }}><input type="checkbox" checked={!!editor.requiere_consulta} onChange={(e) => setEditor({ ...editor, requiere_consulta: e.target.checked })} /> Requiere consulta</label>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>Insertar variable: {VARIABLES.map((v) => <code key={v} style={{ marginRight: 6 }}>{`{{${v}}}`}</code>)}</div>
      {editor.bloques.map((b, i) => (
        <div key={i} style={{ marginBottom: 10 }}>
          {(b.tipo === "parrafo" || b.tipo === "leyenda") && (
            <textarea className="farmacapital-field-input" style={{ ...campo, minHeight: 80 }} value={b.texto || ""} onChange={(e) => setBloque(i, { ...b, texto: e.target.value })} />
          )}
          {b.tipo === "campos" && (
            <div>
              {(b.campos || []).map((c, j) => (
                <div key={j} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 6, marginBottom: 6 }}>
                  <Inp value={c.etiqueta || ""} onChange={(e) => {
                    const campos = b.campos.map((x, idx) => (idx === j ? { ...x, etiqueta: e.target.value } : x));
                    setBloque(i, { ...b, campos });
                  }} />
                  <Inp value={c.clave || ""} onChange={(e) => {
                    const campos = b.campos.map((x, idx) => (idx === j ? { ...x, clave: e.target.value } : x));
                    setBloque(i, { ...b, campos });
                  }} />
                  <button type="button" onClick={() => setBloque(i, { ...b, campos: b.campos.filter((_, idx) => idx !== j) })} style={{ border: "none", background: "transparent", color: "#b91c1c", cursor: "pointer" }}>Quitar</button>
                </div>
              ))}
              <button type="button" onClick={() => setBloque(i, { ...b, campos: [...(b.campos || []), { clave: `campo_${(b.campos || []).length + 1}`, etiqueta: "Nuevo campo", tipo: "texto", obligatorio: false }] })} style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 8, padding: "6px 10px", cursor: "pointer" }}>Agregar campo</button>
            </div>
          )}
        </div>
      ))}
      <button type="button" onClick={guardarPlantilla} style={{ marginTop: 8, border: "none", background: "#0f172a", color: "#fff", borderRadius: 8, padding: "10px 12px", fontWeight: 800, cursor: "pointer" }}>Guardar</button>
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid #e2e8f0" }}>
        <div style={{ fontWeight: 800, marginBottom: 6 }}>Historial</div>
        {(editor.versiones || []).map((v) => (
          <div key={v.version} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
            <span>Versión {v.version}</span>
            <button type="button" onClick={async () => {
              const { error } = await supabase.rpc("admin_restaurar_version_plantilla", { p_session_token: tok(), p_id: editor.id, p_version: v.version });
              if (error) showToast(error.message, "warning");
              else { showToast("Versión restaurada", "ok"); setEditor(null); onGuardado(); }
            }} style={{ border: "none", background: "transparent", color: "#1E3ABA", cursor: "pointer" }}>Restaurar</button>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}>
        <div style={{ fontWeight: 800, marginBottom: 6 }}>Duplicar</div>
        <div style={{ display: "grid", gap: 6 }}>
          <Inp value={editor.nuevaClave || ""} onChange={(e) => setEditor({ ...editor, nuevaClave: e.target.value })} placeholder="clave_nueva" />
          <Inp value={editor.nuevoPrefijo || ""} onChange={(e) => setEditor({ ...editor, nuevoPrefijo: e.target.value })} placeholder="Prefijo, ej. XX" />
          <Inp value={editor.nuevoNombre || ""} onChange={(e) => setEditor({ ...editor, nuevoNombre: e.target.value })} placeholder="Nombre de la copia" />
          <button type="button" onClick={duplicar} style={{ border: "1px solid #e2e8f0", background: "#fff", borderRadius: 8, padding: "8px 12px", cursor: "pointer" }}>Duplicar</button>
        </div>
      </div>
    </div>
  );
}
