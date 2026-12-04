import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase } from "../../supabase";
import { C_LIGHT, BRAND } from "../../constants";
import { $ } from "../../utils";
import { Btn, Modal, Box, Tag, Inp, showToast } from "../../ui";
import { citaPagoOk } from "../../utils/consultaConstants";
import { alergiasQueCruzan, mensajeAlertaAlergia } from "../../utils/alergiaAlerta";
import { SEGUIMIENTO_OPCIONES, fechaSeguimiento, etiquetaSeguimiento } from "../../utils/seguimientoCita";
import {
  validarRecetaMx,
  buildRecetaHtml,
  openRecetaPrint,
  imprimirRecetaDirecto,
} from "../../utils/recetaPrint";
import { disponibilidadLineaReceta } from "../../utils/recetaDisponibilidad";
import {
  MSG_CONTROLADO,
  agruparPorPrincipio,
  disponibilidadResultado,
  esControlado,
  subtituloResultado,
  textoAlergiaProducto,
} from "../../utils/recetaBuscador";
import { INDICACIONES_RAPIDAS, aplicarChip, chipActivo, filasDesdeReceta } from "../../utils/indicacionesRapidas";
import PacienteResumen from "./PacienteResumen";

const C = C_LIGHT;

const fieldTextareaStyle = {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: 8,
  border: `1px solid ${C.border}`,
  padding: "8px 10px",
  fontSize: 12,
  resize: "vertical",
  background: "#ffffff",
  color: C.text,
  WebkitTextFillColor: C.text,
  colorScheme: "light",
  fontFamily: "var(--fc-body)",
  lineHeight: 1.45,
};

function uid() {
  const c = typeof window !== "undefined" ? window.crypto : undefined;
  return c?.randomUUID?.() || `m_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

/** Normaliza medicamentos_prescritos (JSON, texto legacy o array) a filas de UI. */
function parseMedsPrescritos(mp) {
  if (!mp) return [];
  if (Array.isArray(mp)) {
    return mp
      .map((m) => ({
        _uid: uid(),
        producto_id: m.producto_id != null ? Number(m.producto_id) : null,
        medicamento: String(m.medicamento || m.nombre || "").trim(),
        cantidad: Math.max(1, Number(m.cantidad) || 1),
        dosis: m.dosis != null ? String(m.dosis) : "",
        via: m.via != null ? String(m.via) : "",
        frecuencia: m.frecuencia != null ? String(m.frecuencia) : "",
        duracion: m.duracion != null ? String(m.duracion) : "",
        indicaciones: m.indicaciones != null ? String(m.indicaciones) : "",
        surtido: m.surtido === "farmacapital" || m.surtido === "externa" ? m.surtido : "pendiente",
        stock_snapshot: m.stock_snapshot != null ? Number(m.stock_snapshot) : (m.stock != null ? Number(m.stock) : null),
      }))
      .filter((m) => m.medicamento || m.producto_id);
  }
  if (typeof mp === "string") {
    const t = mp.trim();
    if (t.startsWith("[")) {
      try {
        const arr = JSON.parse(t);
        if (Array.isArray(arr)) return parseMedsPrescritos(arr);
      } catch {
        /* texto legacy */
      }
    }
    return mp
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ _uid: uid(), producto_id: null, medicamento: line, cantidad: 1, dosis: "", via: "", frecuencia: "", duracion: "", indicaciones: "", surtido: "pendiente" }));
  }
  return [];
}

function serializeMeds(rows) {
  return rows
    .map(({ _uid, ...rest }) => ({
      producto_id: rest.producto_id != null ? Number(rest.producto_id) : null,
      medicamento: String(rest.medicamento || "").trim(),
      cantidad: Math.max(1, Number(rest.cantidad) || 1),
      dosis: rest.dosis != null ? String(rest.dosis) : "",
      via: rest.via != null ? String(rest.via) : "",
      frecuencia: rest.frecuencia != null ? String(rest.frecuencia) : "",
      duracion: rest.duracion != null ? String(rest.duracion) : "",
      indicaciones: rest.indicaciones != null ? String(rest.indicaciones) : "",
      surtido: rest.surtido === "farmacapital" || rest.surtido === "externa" ? rest.surtido : "pendiente",
      stock_snapshot: rest.stock_snapshot != null ? Number(rest.stock_snapshot) : null,
    }))
    .filter((m) => m.medicamento || m.producto_id);
}

function patchConsultaFin(citaRow) {
  const finIso = new Date().toISOString();
  let durSec = null;
  const ini = citaRow?.confirmada_inicio_at;
  if (ini) {
    durSec = Math.max(0, Math.floor((Date.now() - Date.parse(ini)) / 1000));
  }
  return { consulta_fin_at: finIso, duracion_consulta_segundos: durSec };
}

function emptyVitals() {
  return { ta: "", fc: "", temp: "", sat: "", peso: "", talla: "" };
}

function emptyExp() {
  return { alergias: "", antecedentes: "", sexo: "", edad: "", fecha_nacimiento: "" };
}

function FirmaPad({ value, onChange, disabled }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);

  const pos = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    const t = e.touches?.[0];
    const x = (t ? t.clientX : e.clientX) - r.left;
    const y = (t ? t.clientY : e.clientY) - r.top;
    return { x: x * (canvas.width / r.width), y: y * (canvas.height / r.height) };
  };

  const start = (e) => {
    if (disabled) return;
    drawing.current = true;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const move = (e) => {
    if (!drawing.current || disabled) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const data = canvasRef.current?.toDataURL("image/png");
    if (data) onChange?.(data);
  };

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={320}
        height={90}
        onMouseDown={start}
        onMouseMove={move}
        onMouseUp={end}
        onMouseLeave={end}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
        style={{
          width: "100%",
          maxWidth: 320,
          height: 90,
          border: "1px solid #e2e8f0",
          borderRadius: 8,
          background: "#fff",
          touchAction: "none",
          cursor: disabled ? "not-allowed" : "crosshair",
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          const ctx = canvasRef.current?.getContext("2d");
          if (ctx && canvasRef.current) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
          onChange?.("");
        }}
        style={{ marginTop: 6, fontSize: 11, border: "none", background: "transparent", color: "#64748b", cursor: "pointer" }}
      >
        Borrar firma
      </button>
      {value ? <span style={{ fontSize: 10, color: "#16a34a", marginLeft: 8 }}>Firma capturada</span> : null}
    </div>
  );
}

/** Acepta objeto o JSON string (PostgREST a veces devuelve texto). */
function parseJsonObject(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const p = JSON.parse(raw);
      return typeof p === "object" && p !== null ? p : {};
    } catch {
      return {};
    }
  }
  return {};
}

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

function edadDesdeNacimiento(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const hoy = new Date();
  let edad = hoy.getFullYear() - Number(m[1]);
  const antes = hoy.getMonth() + 1 < Number(m[2]) || (hoy.getMonth() + 1 === Number(m[2]) && hoy.getDate() < Number(m[3]));
  if (antes) edad -= 1;
  return edad >= 0 && edad < 130 ? String(edad) : "";
}

/**
 * Ficha clínica por cita: signos vitales, expediente, diagnóstico, medicamentos, receta surtida, procedimientos, consumibles.
 */
export function CitaFichaModal({ cita, open, onClose, prodList, procsList, onSaved, readOnly = false, closeLabel }) {
  const [vit, setVit] = useState(emptyVitals);
  const [exp, setExp] = useState(emptyExp);
  const [diagnostico, setDx] = useState("");
  const [notas, setNotas] = useState("");
  const [medsRows, setMedsRows] = useState([]);
  const [prodBusq, setProdBusq] = useState("");
  const [resultados, setResultados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [catalogLive, setCatalogLive] = useState(() => new Map());
  const [confirmAlergia, setConfirmAlergia] = useState(null);
  const [recetaSurtido, setRecetaSurtido] = useState("pendiente");
  const [procLegacy, setProcLegacy] = useState([]);
  const [cargos, setCargos] = useState([]);
  const [insumoSel, setInsumoSel] = useState({});
  const [agregandoProc, setAgregandoProc] = useState(false);
  const [fichaLista, setFichaLista] = useState(false);
  const [citasPrevias, setCitasPrevias] = useState([]);
  const [recetasPrevias, setRecetasPrevias] = useState([]);
  const [guardando, setGuard] = useState(false);
  const [citaLocal, setCitaLocal] = useState(null);
  const [medicos, setMedicos] = useState([]);
  const [medicoId, setMedicoId] = useState("");
  const [firmaModo, setFirmaModo] = useState("fisica");
  const [firmaDataUrl, setFirmaDataUrl] = useState("");
  const [seguimientoDias, setSeguimientoDias] = useState(null);
  const [seguimientoNota, setSeguimientoNota] = useState("");
  const [alertaAlergia, setAlertaAlergia] = useState("");
  const [recetaEmitida, setRecetaEmitida] = useState(null);
  const [enviandoReceta, setEnviandoReceta] = useState(false);

  const reload = useCallback(async () => {
    if (!cita?.id) return;
    const { data, error } = await supabase
      .from("citas")
      .select("*")
      .eq("id", cita.id)
      .single();
    if (error) {
      console.error(error);
      setCitaLocal(cita);
      return;
    }
    setCitaLocal(data);
    const sv = parseJsonObject(data.signos_vitales);
    setVit({
      ta: sv.ta ?? "",
      fc: sv.fc ?? "",
      temp: sv.temp ?? "",
      sat: sv.sat ?? "",
      peso: sv.peso ?? "",
      talla: sv.talla ?? "",
    });
    const ej = parseJsonObject(data.expediente_json);
    setExp({
      alergias: ej.alergias ?? "",
      antecedentes: ej.antecedentes ?? "",
      sexo: ej.sexo ?? "",
      edad: ej.edad ?? "",
      fecha_nacimiento: ej.fecha_nacimiento ?? "",
    });
    setDx(data.diagnostico || "");
    setNotas(data.notas_medico || "");
    setMedsRows(parseMedsPrescritos(data.medicamentos_prescritos));
    setRecetaSurtido(data.receta_surtido_en || "pendiente");
    setSeguimientoDias(data.seguimiento_dias != null ? Number(data.seguimiento_dias) : null);
    setSeguimientoNota(data.seguimiento_nota || "");
    setRecetaEmitida(data.receta_id ? { id: data.receta_id, folio: data.receta_folio || null } : null);
    const pr = parseJsonArray(data.procedimientos_realizados);
    setProcLegacy(pr.length && typeof pr[0] === "object" ? pr : []);

    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    cargarCargos();
    const { data: f, error: fErr } = await supabase.rpc("medico_obtener_paciente_ficha", {
      p_session_token: tok,
      p_cliente_id: data.cliente_id ?? null,
      p_telefono: data.telefono ?? null,
    });
    if (!fErr && f) {
      setFichaLista(true);
      if (f.existe) {
        setExp((x) => ({
          ...x,
          alergias: f.alergias ?? x.alergias,
          antecedentes: f.antecedentes ?? x.antecedentes,
          sexo: f.sexo ?? x.sexo,
          edad: f.edad != null ? String(f.edad) : x.edad,
          fecha_nacimiento: f.fecha_nacimiento ?? x.fecha_nacimiento,
        }));
      }
    }
    if (data.telefono) {
      const [{ data: cs }, { data: rs }] = await Promise.all([
        supabase.rpc("empleado_listar_citas_expediente_paciente", { p_session_token: tok, p_telefono: data.telefono }),
        supabase.rpc("medico_listar_recetas_paciente", { p_session_token: tok, p_telefono: data.telefono, p_limite: 10 }),
      ]);
      setCitasPrevias(Array.isArray(cs) ? cs : []);
      setRecetasPrevias(Array.isArray(rs) ? rs : []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cita?.id, cita]);

  const cargarCargos = useCallback(async () => {
    if (!cita?.id) return;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    const { data, error } = await supabase.rpc("empleado_listar_cargos_cita", {
      p_session_token: tok,
      p_cita_id: cita.id,
    });
    if (error) {
      console.warn("[ficha] cargos:", error);
      return;
    }
    setCargos(Array.isArray(data) ? data : []);
  }, [cita?.id]);

  useEffect(() => {
    if (open && cita?.id) reload();
  }, [open, cita?.id, reload]);

  useEffect(() => {
    if (!open || readOnly) return;
    const q = prodBusq.trim();
    if (q.length < 2) {
      setResultados([]);
      setBuscando(false);
      return;
    }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    let cancelled = false;
    setBuscando(true);
    const h = setTimeout(async () => {
      const { data, error } = await supabase.rpc("empleado_buscar_medicamento_receta", {
        p_session_token: tok,
        p_q: q,
        p_limit: 30,
      });
      if (cancelled) return;
      if (error) {
        console.error("[ficha] buscar medicamento:", error);
        showToast("No se pudo buscar en el inventario. Reintenta o usa «No disponible en farmacia».", "warning");
        setResultados([]);
      } else {
        const arr = Array.isArray(data) ? data : [];
        setResultados(arr);
        setCatalogLive((prev) => {
          const m = new Map(prev);
          for (const it of arr) m.set(Number(it.id), { id: it.id, stock: it.existencia });
          return m;
        });
      }
      setBuscando(false);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(h);
    };
  }, [prodBusq, open, readOnly]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) return;
      const { data } = await supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: tok });
      if (cancelled) return;
      const list = Array.isArray(data) ? data.filter((m) => m.activo !== false) : [];
      setMedicos(list);
      setMedicoId((prev) => {
        if (prev) return prev;
        const conCedula = list.find((m) => String(m.cedula || "").trim());
        return String((conCedula || list[0])?.id || "");
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [open]);

  const procSel = useMemo(
    () =>
      cargos
        .filter((g) => g.tipo === "procedimiento")
        .map((g) => ({ id: g.procedimiento_id, nombre: g.nombre, precio: g.precio })),
    [cargos]
  );

  const catalogById = catalogLive;
  const grupos = useMemo(() => agruparPorPrincipio(resultados), [resultados]);

  const conToken = () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) throw new Error("Sesión expirada");
    return tok;
  };

  const agregarProcedimiento = async (proc) => {
    if (!citaLocal?.id || agregandoProc) return;
    setAgregandoProc(true);
    try {
      const { data: resp, error } = await supabase.rpc("doctora_agregar_procedimiento_cita", {
        p_session_token: conToken(),
        p_cita_id: citaLocal.id,
        p_procedimiento_id: proc.id,
        p_medico_id: medicoId ? Number(medicoId) : null,
      });
      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo agregar");
      await cargarCargos();
      showToast(`${proc.nombre} agregado: queda por cobrar en mostrador.`, "success");
    } catch (e) {
      showToast(String(e.message || e), "error");
    }
    setAgregandoProc(false);
  };

  const quitarProcedimiento = async (cargo) => {
    try {
      const { error } = await supabase.rpc("doctora_quitar_procedimiento_cita", {
        p_session_token: conToken(),
        p_cargo_id: cargo.id,
      });
      if (error) throw error;
      await cargarCargos();
    } catch (e) {
      showToast(String(e.message || e), "error");
    }
  };

  const ajustarInsumo = async (insumo, cantidad) => {
    try {
      const { error } = await supabase.rpc("doctora_ajustar_insumo_cargo", {
        p_session_token: conToken(),
        p_insumo_id: insumo.id,
        p_cantidad: cantidad,
      });
      if (error) throw error;
      await cargarCargos();
    } catch (e) {
      showToast(String(e.message || e), "error");
    }
  };

  const agregarInsumo = async (cargo) => {
    const pid = Number(insumoSel[cargo.id]);
    if (!pid) return;
    try {
      const { error } = await supabase.rpc("doctora_agregar_insumo_cargo", {
        p_session_token: conToken(),
        p_cargo_id: cargo.id,
        p_producto_id: pid,
        p_cantidad: 1,
      });
      if (error) throw error;
      setInsumoSel((m) => ({ ...m, [cargo.id]: "" }));
      await cargarCargos();
    } catch (e) {
      showToast(String(e.message || e), "error");
    }
  };

  /** Perfil clínico persistente (paciente_ficha) + médico de la cita. No toca clientes.notas. */
  const guardarPerfilYMedico = async (tok) => {
    if (fichaLista) {
      const payload = { alergias: exp.alergias || "", antecedentes: exp.antecedentes || "" };
      if (exp.sexo) payload.sexo = exp.sexo;
      if (exp.fecha_nacimiento) payload.fecha_nacimiento = exp.fecha_nacimiento;
      const { error } = await supabase.rpc("medico_guardar_paciente_ficha", {
        p_session_token: tok,
        p_cliente_id: citaLocal?.cliente_id ?? null,
        p_telefono: citaLocal?.telefono ?? null,
        p_nombre: citaLocal?.nombre ?? null,
        p_payload: payload,
      });
      if (error) console.warn("[ficha] perfil:", error);
    }
    if (medicoId) {
      const { error } = await supabase.rpc("doctora_asignar_medico_cita", {
        p_session_token: tok,
        p_cita_id: citaLocal.id,
        p_medico_id: Number(medicoId),
      });
      if (error) console.warn("[ficha] médico de la cita:", error);
    }
  };

  const medicoSel = medicos.find((m) => String(m.id) === String(medicoId)) || null;

  const avisarAlergia = (nombreMed) => {
    const cruces = alergiasQueCruzan(exp.alergias, nombreMed);
    const msg = mensajeAlertaAlergia(cruces);
    setAlertaAlergia(msg);
    if (msg) showToast(msg, "warning");
    return cruces;
  };

  const agregarMedCatalogo = (prod) => {
    if (!prod?.id) return;
    setMedsRows((rows) => [
      ...rows,
      {
        _uid: uid(),
        producto_id: prod.id,
        medicamento: prod.nombre,
        cantidad: 1,
        dosis: "",
        via: "",
        frecuencia: "",
        duracion: "",
        indicaciones: "",
        surtido: "pendiente",
        stock_snapshot: prod.existencia != null ? Number(prod.existencia) : null,
      },
    ]);
    setProdBusq("");
    setResultados([]);
  };

  const elegirResultado = (prod) => {
    if (esControlado(prod)) {
      showToast(MSG_CONTROLADO, "warning");
      return;
    }
    if (medsRows.some((r) => r.producto_id === prod.id)) {
      showToast("Ese producto ya está en la receta.", "warning");
      return;
    }
    const cruces = alergiasQueCruzan(exp.alergias, textoAlergiaProducto(prod));
    const msg = mensajeAlertaAlergia(cruces);
    if (msg) {
      setConfirmAlergia({ prod, msg });
      return;
    }
    setAlertaAlergia("");
    agregarMedCatalogo(prod);
  };

  const confirmarAlergia = () => {
    if (!confirmAlergia) return;
    setAlertaAlergia(confirmAlergia.msg);
    agregarMedCatalogo(confirmAlergia.prod);
    setConfirmAlergia(null);
  };

  const repetirReceta = async (receta) => {
    const filas = filasDesdeReceta(parseJsonArray(receta?.medicamentos), uid);
    if (!filas.length) {
      showToast("Esa receta no tiene medicamentos.", "warning");
      return;
    }
    let tok;
    try {
      tok = conToken();
    } catch (e) {
      showToast(String(e.message || e), "error");
      return;
    }
    const nuevas = [];
    let controlados = 0;
    let libres = 0;
    for (const f of filas) {
      if (f.producto_id == null) {
        nuevas.push(f);
        continue;
      }
      const { data } = await supabase.rpc("empleado_buscar_medicamento_receta", {
        p_session_token: tok,
        p_q: f.medicamento,
        p_limit: 30,
      });
      const vivo = (Array.isArray(data) ? data : []).find((x) => Number(x.id) === f.producto_id);
      if (!vivo) {
        libres += 1;
        nuevas.push({ ...f, producto_id: null });
        continue;
      }
      if (esControlado(vivo)) {
        controlados += 1;
        continue;
      }
      setCatalogLive((prev) => new Map(prev).set(Number(vivo.id), { id: vivo.id, stock: vivo.existencia }));
      nuevas.push({ ...f, stock_snapshot: vivo.existencia != null ? Number(vivo.existencia) : null });
    }
    const yaEnReceta = new Set(medsRows.map((r) => r.producto_id).filter((x) => x != null));
    const agregar = nuevas.filter((f) => f.producto_id == null || !yaEnReceta.has(f.producto_id));
    setMedsRows((rows) => [...rows, ...agregar]);
    const cruces = agregar.flatMap((f) => alergiasQueCruzan(exp.alergias, f.medicamento));
    if (cruces.length) {
      const msg = mensajeAlertaAlergia([...new Set(cruces)]);
      setAlertaAlergia(msg);
      showToast(msg, "warning");
    }
    const avisos = [];
    if (controlados) avisos.push(`${controlados} controlado(s) omitido(s): ${MSG_CONTROLADO.toLowerCase()}`);
    if (libres) avisos.push(`${libres} ya no está(n) en farmacia`);
    showToast(
      `Receta repetida (${agregar.length} renglón/es). Revisa dosis y existencia.${avisos.length ? " " + avisos.join(" · ") : ""}`,
      avisos.length ? "warning" : "success"
    );
  };

  const agregarLineaLibre = () => {
    setMedsRows((rows) => [...rows, { _uid: uid(), producto_id: null, medicamento: "", cantidad: 1, dosis: "", via: "", frecuencia: "", duracion: "", indicaciones: "", surtido: "pendiente" }]);
  };

  const recetaOptsActuales = (folio) => ({
    folio,
    cita: citaLocal || cita,
    medico: medicoSel || {},
    medicamentos: serializeMeds(medsRows),
    diagnostico,
    notas,
    alergias: exp.alergias,
    pacienteExtra: { edad: exp.edad, sexo: exp.sexo },
    firmaModo,
    firmaDataUrl,
    seguimiento: etiquetaSeguimiento(seguimientoDias, fechaSeguimiento(seguimientoDias, (citaLocal || cita)?.fecha)),
  });

  const imprimirReceta = () => {
    const v = validarRecetaMx({
      medico: medicoSel,
      medicamentos: serializeMeds(medsRows),
      diagnostico,
      firmaModo,
      firmaDataUrl,
    });
    if (!v.ok) {
      showToast(v.errores[0], "warning");
      return;
    }
    const opts = recetaOptsActuales(recetaEmitida?.folio);
    if (!imprimirRecetaDirecto(buildRecetaHtml(opts))) {
      showToast("No se pudo abrir la impresión del navegador.", "error");
    }
  };

  const emitirRecetaACaja = async () => {
    const v = validarRecetaMx({
      medico: medicoSel,
      medicamentos: serializeMeds(medsRows),
      diagnostico,
      firmaModo,
      firmaDataUrl,
    });
    if (!v.ok) {
      showToast(v.errores[0], "warning");
      return;
    }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok || !citaLocal?.id) {
      showToast("Sesión expirada.", "error");
      return;
    }
    setEnviandoReceta(true);
    try {
      const { data: resp, error } = await supabase.rpc("empleado_emitir_receta", {
        p_session_token: tok,
        p_cita_id: citaLocal.id,
        p_payload: {
          medico_id: medicoSel?.id || null,
          medico_nombre: medicoSel?.nombre,
          medico_cedula: medicoSel?.cedula,
          medico_especialidad: medicoSel?.especialidad,
          medico_institucion: medicoSel?.institucion,
          paciente_edad: exp.edad,
          paciente_sexo: exp.sexo,
          diagnostico: diagnostico.trim(),
          notas: notas.trim(),
          alergias_snapshot: exp.alergias,
          medicamentos: serializeMeds(medsRows),
          firma_modo: firmaModo,
          firma_data_url: firmaModo === "digital" ? firmaDataUrl : null,
          seguimiento_dias: seguimientoDias,
          seguimiento_nota: seguimientoNota,
        },
      });
      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo emitir");
      setRecetaEmitida({ id: resp.receta_id, folio: resp.folio });
      showToast(`Receta ${resp.folio} enviada a mostrador. La vendedora imprime en la Brother y surte.`, "success");
      onSaved?.();
    } catch (e) {
      const msg = String(e.message || e);
      if (/empleado_emitir_receta|does not exist|404|PGRST/i.test(msg)) {
        showToast("SQL de recetas pendiente. Vista previa local — corre sql/patch_recetas_doctora_20260902.sql para la cola de caja.", "warning");
        openRecetaPrint(buildRecetaHtml(recetaOptsActuales()));
      } else {
        showToast(msg, "error");
      }
    } finally {
      setEnviandoReceta(false);
    }
  };

  const quitarMed = (_uid) => setMedsRows((rows) => rows.filter((r) => r._uid !== _uid));

  const setMedRow = (_uid, patch) => setMedsRows((rows) => rows.map((r) => (r._uid === _uid ? { ...r, ...patch } : r)));

  const guardar = async () => {
    if (readOnly || !citaLocal?.id) return;
    setGuard(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) throw new Error("Sesión expirada");
      const medsArr = serializeMeds(medsRows);
      await guardarPerfilYMedico(tok);

      const { data: resp, error } = await supabase.rpc("doctora_completar_consulta", {
        p_session_token: tok,
        p_cita_id:       citaLocal.id,
        p_diagnostico:   diagnostico.trim() || null,
        p_medicamentos:  medsArr.length ? medsArr : [],
        p_procedimientos: procSel.length ? procSel : [],
        p_notas_medico:  notas.trim() || null,
        p_alergias:      exp.alergias || null,
        p_antecedentes:  exp.antecedentes || null,
        p_consumibles:   [],
        p_signos_vitales: {
          ta: vit.ta || null,  fc: vit.fc || null,  temp: vit.temp || null,
          sat: vit.sat || null, peso: vit.peso || null, talla: vit.talla || null,
        },
        p_expediente: {
          alergias: exp.alergias || null,
          antecedentes: exp.antecedentes || null,
          sexo: exp.sexo || null,
          edad: exp.edad || null,
          fecha_nacimiento: exp.fecha_nacimiento || null,
        },
        p_receta_surtido: recetaSurtido === "pendiente" ? null : recetaSurtido,
        p_completar:     false,
      });

      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo guardar");

      showToast("Ficha guardada.", "success");
      onSaved?.();
      onClose?.();
    } catch (e) {
      console.error(e);
      alert("No se pudo guardar la ficha: " + (e.message || e));
    }
    setGuard(false);
  };

  /** Cierra la consulta clínicamente: guarda ficha y marca la cita como completada (requiere diagnóstico). */
  const terminarConsulta = async () => {
    if (readOnly || !citaLocal?.id) return;
    if (!diagnostico.trim()) {
      showToast("Indica un diagnóstico antes de terminar la consulta.", "warning");
      return;
    }
    setGuard(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) throw new Error("Sesión expirada");
      const medsArr = serializeMeds(medsRows);
      await guardarPerfilYMedico(tok);

      const { data: resp, error } = await supabase.rpc("doctora_completar_consulta", {
        p_session_token:  tok,
        p_cita_id:        citaLocal.id,
        p_diagnostico:    diagnostico.trim(),
        p_medicamentos:   medsArr.length ? medsArr : [],
        p_procedimientos: procSel.length ? procSel : [],
        p_notas_medico:   notas.trim() || null,
        p_alergias:       exp.alergias || null,
        p_antecedentes:   exp.antecedentes || null,
        p_consumibles:    [],
        p_signos_vitales: {
          ta: vit.ta || null,  fc: vit.fc || null,  temp: vit.temp || null,
          sat: vit.sat || null, peso: vit.peso || null, talla: vit.talla || null,
        },
        p_expediente: {
          alergias: exp.alergias || null,
          antecedentes: exp.antecedentes || null,
          sexo: exp.sexo || null,
          edad: exp.edad || null,
          fecha_nacimiento: exp.fecha_nacimiento || null,
        },
        p_receta_surtido: recetaSurtido === "pendiente" ? null : recetaSurtido,
        p_completar:     true,
      });

      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo terminar");

      if (seguimientoDias) {
        try {
          await supabase.rpc("empleado_guardar_seguimiento_cita", {
            p_session_token: tok,
            p_cita_id: citaLocal.id,
            p_dias: seguimientoDias,
            p_nota: seguimientoNota || null,
          });
        } catch (segErr) {
          console.warn("[ficha] seguimiento:", segErr);
        }
      }

      showToast("Consulta terminada y registrada como concluida.", "success");
      onSaved?.();
      onClose?.();
    } catch (e) {
      console.error(e);
      alert("No se pudo terminar la consulta: " + (e.message || e));
    }
    setGuard(false);
  };

  if (!open || !cita) return null;

  const pagoOk = citaPagoOk(citaLocal || cita);
  const puedeEditar = !readOnly && pagoOk;

  return (
    <Modal open={open} onClose={onClose} title="📋 Ficha clínica" ac={BRAND.primary}>
      <div style={{ maxHeight: "min(78vh, 720px)", overflowY: "auto", paddingRight: 4 }}>
        {!readOnly && !pagoOk && (
          <div style={{ background: C.amberDim, border: `1px solid ${C.amber}40`, borderRadius: 10, padding: 12, marginBottom: 14, color: C.amber, fontSize: 12, fontWeight: 700 }}>
            Pendiente de pago en caja. La ficha completa estará disponible cuando el paciente pague la consulta.
          </div>
        )}
        {readOnly && (
          <div style={{ background: C.blueDim, border: `1px solid ${C.blue}35`, borderRadius: 10, padding: 10, marginBottom: 14, color: C.blue, fontSize: 12, fontWeight: 700 }}>
            Solo lectura — expediente / historial. No se pueden guardar cambios.
            {closeLabel ? " Al cerrar vuelves a las citas de este paciente." : ""}
          </div>
        )}

        <div style={{ color: C.textMid, fontSize: 13, marginBottom: 16 }}>
          <strong style={{ color: C.text }}>{(citaLocal || cita).nombre}</strong> · {(citaLocal || cita).telefono || "—"} · {(citaLocal || cita).hora}
        </div>
        {String(exp.alergias || "").trim() && (
          <div style={{ background: C.redDim, border: `1px solid ${C.red}45`, borderRadius: 10, padding: 10, marginBottom: 14, color: C.red, fontSize: 12, fontWeight: 800 }}>
            Alergias en expediente: {exp.alergias}
          </div>
        )}

        {(citasPrevias.length > 1 || recetasPrevias.length > 0) && (
          <details style={{ marginBottom: 12 }}>
            <summary style={{ cursor: "pointer", fontSize: 12, fontWeight: 700, color: C.blue, marginBottom: 8 }}>
              Historial del paciente · {Math.max(0, citasPrevias.length - 1)} consulta(s) anterior(es) · {recetasPrevias.length} receta(s)
            </summary>
            <PacienteResumen
              citas={citasPrevias}
              recetas={recetasPrevias}
              citaActualId={citaLocal?.id}
              onRepetir={puedeEditar ? repetirReceta : undefined}
            />
          </details>
        )}

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 0.5, marginBottom: 10 }}>
            SIGNOS VITALES
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(120px,1fr))", gap: 8 }}>
            {[
              ["ta", "TA (ej. 120/80)"],
              ["fc", "FC lpm"],
              ["temp", "Temp °C"],
              ["sat", "SpO₂ %"],
              ["peso", "Peso kg"],
              ["talla", "Talla cm"],
            ].map(([k, ph]) => (
              <div key={k}>
                <div style={{ color: C.textMid, fontSize: 10, marginBottom: 3 }}>{ph}</div>
                <Inp value={vit[k]} onChange={(e) => setVit((v) => ({ ...v, [k]: e.target.value }))} disabled={!puedeEditar} style={{ width: "100%" }} />
              </div>
            ))}
          </div>
        </Box>

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 8 }}>EXPEDIENTE</div>
          <div style={{ marginBottom: 8 }}>
            <div style={{ color: C.textMid, fontSize: 10, marginBottom: 3 }}>Edad / sexo</div>
            <div style={{ display: "flex", gap: 8 }}>
              <Inp value={exp.edad} onChange={(e) => setExp((x) => ({ ...x, edad: e.target.value }))} placeholder="Edad" disabled={!puedeEditar} style={{ flex: 1 }} />
              <Inp value={exp.sexo} onChange={(e) => setExp((x) => ({ ...x, sexo: e.target.value }))} placeholder="F / M / NB" disabled={!puedeEditar} style={{ flex: 1 }} />
              <Inp
                type="date"
                value={exp.fecha_nacimiento || ""}
                onChange={(e) => {
                  const fn = e.target.value;
                  setExp((x) => ({ ...x, fecha_nacimiento: fn, edad: edadDesdeNacimiento(fn) || x.edad }));
                }}
                disabled={!puedeEditar}
                style={{ flex: 1.4 }}
              />
            </div>
            <div style={{ color: C.textDim, fontSize: 9, marginTop: 3 }}>Edad · sexo · fecha de nacimiento (opcional). El perfil queda guardado para próximas consultas.</div>
          </div>
          <div style={{ marginBottom: 8 }}>
            <div style={{ color: C.red, fontSize: 10, fontWeight: 700 }}>Alergias</div>
            <textarea
              className="farmacapital-field-input"
              value={exp.alergias}
              onChange={(e) => setExp((x) => ({ ...x, alergias: e.target.value }))}
              disabled={!puedeEditar}
              rows={2}
              placeholder="Ej: Penicilina, AINES, látex…"
              style={fieldTextareaStyle}
            />
            {alertaAlergia && (
              <div style={{ marginTop: 8, padding: 8, background: C.redDim, border: `1px solid ${C.red}40`, borderRadius: 8, color: C.red, fontSize: 11, fontWeight: 700 }}>
                {alertaAlergia}
              </div>
            )}
          </div>
          <div>
            <div style={{ color: C.amber, fontSize: 10, fontWeight: 700 }}>Antecedentes</div>
            <textarea
              className="farmacapital-field-input"
              value={exp.antecedentes}
              onChange={(e) => setExp((x) => ({ ...x, antecedentes: e.target.value }))}
              disabled={!puedeEditar}
              rows={2}
              style={fieldTextareaStyle}
            />
          </div>
        </Box>

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 6 }}>DIAGNÓSTICO</div>
          <textarea
            className="farmacapital-field-input"
            value={diagnostico}
            onChange={(e) => setDx(e.target.value)}
            disabled={!puedeEditar}
            rows={2}
            placeholder="Diagnóstico o impresión clínica"
            style={fieldTextareaStyle}
          />
        </Box>

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 6 }}>RECETA · ¿LO VENDEMOS?</div>
          {!readOnly && (
            <div style={{ color: C.textMid, fontSize: 11, marginBottom: 10, lineHeight: 1.45 }}>
              Busca en el <strong>inventario de FarmaCapital</strong>. Verde = hay en mostrador. Ámbar = lo vendemos pero quedan pocas. Rojo = lo vendemos, hoy sin piezas. Los resultados salen agrupados por principio activo. Si no aparece, usa «No disponible en farmacia»: el paciente lo busca afuera. Los controlados no se recetan aquí.
              En cada renglón pon dosis, cada cuánto y por cuántos días. Al enviar, baja a la vendedora para imprimir en la Brother y surtir.
            </div>
          )}
          {puedeEditar && (
            <div style={{ marginBottom: 12 }}>
              <Inp
                value={prodBusq}
                onChange={(e) => setProdBusq(e.target.value)}
                placeholder="🔍 ¿Lo vendemos? Busca nombre, marca o principio activo…"
                style={{ width: "100%" }}
              />
              {confirmAlergia && (
                <div style={{ marginTop: 8, padding: 10, background: C.redDim, border: `2px solid ${C.red}`, borderRadius: 8 }}>
                  <div style={{ color: C.red, fontSize: 12, fontWeight: 800, marginBottom: 6 }}>
                    ⚠️ {confirmAlergia.msg}
                  </div>
                  <div style={{ color: C.text, fontSize: 12, marginBottom: 8 }}>
                    {confirmAlergia.prod.nombre}
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <Btn col={C.red} onClick={confirmarAlergia}>
                      Recetar de todas formas
                    </Btn>
                    <Btn ol col={C.textMid} onClick={() => setConfirmAlergia(null)}>
                      Cancelar
                    </Btn>
                  </div>
                </div>
              )}
              {prodBusq.trim().length >= 2 && (
                <div
                  style={{
                    marginTop: 6,
                    border: `1px solid ${C.border}`,
                    borderRadius: 8,
                    maxHeight: 340,
                    overflowY: "auto",
                    background: "#ffffff",
                  }}
                >
                  {buscando && resultados.length === 0 && (
                    <div style={{ padding: 10, fontSize: 12, color: C.textMid }}>Buscando…</div>
                  )}
                  {!buscando && resultados.length === 0 && (
                    <div style={{ padding: 10, fontSize: 12, color: C.textMid }}>
                      No disponible en farmacia con ese nombre. Prueba el genérico o usa «No disponible en farmacia» para escribirlo a mano.
                    </div>
                  )}
                  {grupos.map((g) => (
                    <div key={g.principio}>
                      <div
                        style={{
                          padding: "6px 10px",
                          background: C.bg,
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: 0.4,
                          textTransform: "uppercase",
                          color: C.textMid,
                          position: "sticky",
                          top: 0,
                        }}
                      >
                        {g.principio}
                      </div>
                      {g.items.map((it) => {
                        const d = disponibilidadResultado(it);
                        const bloqueado = esControlado(it);
                        const col = d.tone === "green" ? C.green : d.tone === "amber" ? C.amber : d.tone === "red" ? C.red : C.textMid;
                        return (
                          <button
                            key={it.id}
                            type="button"
                            onClick={() => elegirResultado(it)}
                            style={{
                              display: "flex",
                              width: "100%",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 8,
                              textAlign: "left",
                              padding: "8px 10px",
                              border: "none",
                              borderTop: `1px solid ${C.border}`,
                              background: bloqueado ? C.redDim : "#ffffff",
                              cursor: "pointer",
                              opacity: bloqueado ? 0.85 : 1,
                            }}
                          >
                            <span style={{ minWidth: 0 }}>
                              <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: C.text }}>{it.nombre}</span>
                              <span style={{ display: "block", fontSize: 10, color: C.textMid }}>
                                {bloqueado ? MSG_CONTROLADO : subtituloResultado(it) || "—"}
                              </span>
                            </span>
                            <Tag col={bloqueado ? C.red : col} sm>
                              {bloqueado ? "Controlado" : d.short}
                            </Tag>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
              {recetasPrevias.length > 0 && (
                <button
                  type="button"
                  onClick={() => repetirReceta(recetasPrevias[0])}
                  style={{
                    marginTop: 8,
                    marginRight: 8,
                    padding: "6px 12px",
                    borderRadius: 8,
                    border: `1px solid ${C.blue}`,
                    background: C.blueDim,
                    color: C.blue,
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Repetir última receta ({recetasPrevias[0].fecha || String(recetasPrevias[0].created_at || "").slice(0, 10)})
                </button>
              )}
              <button
                type="button"
                onClick={agregarLineaLibre}
                style={{
                  marginTop: 8,
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: `1px dashed ${C.border}`,
                  background: "transparent",
                  color: C.textMid,
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                + No disponible en farmacia (escribir a mano)
              </button>
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {medsRows.length === 0 && <div style={{ color: C.textDim, fontSize: 11, fontStyle: "italic" }}>Sin medicamentos registrados.</div>}
            {medsRows.map((row) => (
              <div
                key={row._uid}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: `1px solid ${C.border}`,
                  background: C.bg,
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 8,
                  alignItems: "start",
                }}
              >
                <div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 6 }}>
                    {row.producto_id ? (
                      <Tag col={C.blue} sm>
                        {row.medicamento}
                      </Tag>
                    ) : (
                      <Inp
                        value={row.medicamento}
                        onChange={(e) => {
                          const nombre = e.target.value;
                          setMedRow(row._uid, { medicamento: nombre });
                          if (nombre.trim().length >= 4) avisarAlergia(nombre);
                        }}
                        disabled={!puedeEditar}
                        placeholder="Nombre del medicamento"
                        style={{ flex: 1, minWidth: 160 }}
                      />
                    )}
                    {(() => {
                      const disp = disponibilidadLineaReceta(row, catalogById);
                      return (
                        <Tag col={disp.col} sm>
                          {disp.label}
                        </Tag>
                      );
                    })()}
                    {!readOnly && row.surtido === "farmacapital" && (
                      <Tag col={C.green} sm>
                        Surtido FarmaCapital
                      </Tag>
                    )}
                    {!readOnly && row.surtido === "externa" && (
                      <Tag col={C.amber} sm>
                        Otra farmacia
                      </Tag>
                    )}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ width: 72 }}>
                      <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Cant.</div>
                      <Inp
                        type="number"
                        min={1}
                        value={String(row.cantidad)}
                        onChange={(e) => setMedRow(row._uid, { cantidad: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                        disabled={!puedeEditar}
                        style={{ width: "100%" }}
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 90 }}>
                      <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Dosis</div>
                      <Inp value={row.dosis} onChange={(e) => setMedRow(row._uid, { dosis: e.target.value })} disabled={!puedeEditar} style={{ width: "100%" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 80 }}>
                      <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Vía</div>
                      <Inp value={row.via || ""} onChange={(e) => setMedRow(row._uid, { via: e.target.value })} disabled={!puedeEditar} placeholder="oral" style={{ width: "100%" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 80 }}>
                      <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Frecuencia</div>
                      <Inp value={row.frecuencia || ""} onChange={(e) => setMedRow(row._uid, { frecuencia: e.target.value })} disabled={!puedeEditar} placeholder="c/8 h" style={{ width: "100%" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 80 }}>
                      <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Duración</div>
                      <Inp value={row.duracion || ""} onChange={(e) => setMedRow(row._uid, { duracion: e.target.value })} disabled={!puedeEditar} placeholder="7 días" style={{ width: "100%" }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 120 }}>
                      <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Indicaciones</div>
                      <Inp value={row.indicaciones} onChange={(e) => setMedRow(row._uid, { indicaciones: e.target.value })} disabled={!puedeEditar} style={{ width: "100%" }} />
                    </div>
                    {!readOnly && (
                      <div style={{ minWidth: 130 }}>
                        <div style={{ fontSize: 9, color: C.textDim, marginBottom: 2 }}>Surtido</div>
                        <select
                          value={row.surtido || "pendiente"}
                          onChange={(e) => setMedRow(row._uid, { surtido: e.target.value })}
                          disabled={!puedeEditar}
                          style={{ width: "100%", padding: "6px 8px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 11 }}
                        >
                          <option value="pendiente">Pendiente</option>
                          <option value="farmacapital">FarmaCapital</option>
                          <option value="externa">Otra farmacia</option>
                        </select>
                      </div>
                    )}
                  </div>
                  {puedeEditar && (
                    <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
                      {[
                        ["frecuencia", "Cada cuánto"],
                        ["duracion", "Cuántos días"],
                        ["indicaciones", "Indicaciones"],
                      ].map(([campo, etiqueta]) => (
                        <div key={campo} style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
                          <span style={{ fontSize: 9, color: C.textDim, width: 70 }}>{etiqueta}</span>
                          {INDICACIONES_RAPIDAS[campo].map((v) => {
                            const on = chipActivo(row, campo, v);
                            return (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setMedRow(row._uid, aplicarChip(row, campo, v))}
                                style={{
                                  padding: "3px 9px",
                                  borderRadius: 14,
                                  border: `1px solid ${on ? BRAND.primary : C.border}`,
                                  background: on ? BRAND.primary + "18" : "#ffffff",
                                  color: on ? BRAND.primary : C.textMid,
                                  fontSize: 10,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                {v}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                {puedeEditar && (
                  <button type="button" onClick={() => quitarMed(row._uid)} style={{ border: "none", background: "transparent", color: C.red, cursor: "pointer", fontSize: 16, padding: 4 }}>
                    ✕
                  </button>
                )}
              </div>
            ))}
          </div>
        </Box>

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 8 }}>ENVIAR A MOSTRADOR</div>
          <p style={{ color: C.textMid, fontSize: 11, lineHeight: 1.45, margin: "0 0 10px" }}>
            Receta carta (consultorio, no ticket de caja). Cédula obligatoria. Al enviar, le llega a la vendedora en POS → Consultas: ella imprime en la Brother y surte lo que sí tenemos.
          </p>
          {puedeEditar && (
            <>
              <div style={{ fontSize: 10, color: C.textMid, marginBottom: 4 }}>Médico en turno</div>
              <select
                value={medicoId}
                onChange={(e) => setMedicoId(e.target.value)}
                style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}`, fontSize: 12, marginBottom: 8 }}
              >
                <option value="">Selecciona médico…</option>
                {medicos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nombre} {m.cedula ? `· Céd. ${m.cedula}` : "· SIN CÉDULA"}
                  </option>
                ))}
              </select>
              {medicoSel && !String(medicoSel.cedula || "").trim() && (
                <div style={{ fontSize: 11, color: C.red, fontWeight: 700, marginBottom: 8 }}>
                  Este médico no tiene cédula. Captúrala en Consultorio → Médicos (admin).
                </div>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
                {[
                  ["fisica", "Firma física en papel (predeterminada)"],
                  ["digital", "Además firma digital (solo copia de expediente)"],
                ].map(([v, lab]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setFirmaModo(v)}
                    style={{
                      padding: "6px 10px",
                      borderRadius: 8,
                      border: `1px solid ${firmaModo === v ? BRAND.primary : C.border}`,
                      background: firmaModo === v ? BRAND.primary + "18" : "transparent",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {lab}
                  </button>
                ))}
              </div>
              {firmaModo === "digital" && <FirmaPad value={firmaDataUrl} onChange={setFirmaDataUrl} disabled={!puedeEditar} />}
              {recetaEmitida?.folio && (
                <div style={{ margin: "8px 0", fontSize: 12, fontWeight: 700, color: C.green }}>
                  En cola de mostrador · folio {recetaEmitida.folio}
                </div>
              )}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                <Btn ol col={C.blue} onClick={imprimirReceta}>
                  Imprimir receta (carta)
                </Btn>
                <Btn col={BRAND.primary} onClick={emitirRecetaACaja} dis={enviandoReceta}>
                  {enviandoReceta ? "Enviando…" : "Enviar a mostrador"}
                </Btn>
              </div>
            </>
          )}
          {readOnly && recetaEmitida?.folio && (
            <div style={{ fontSize: 12, fontWeight: 700, color: C.green }}>Folio {recetaEmitida.folio}</div>
          )}
        </Box>

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 8 }}>SEGUIMIENTO SUGERIDO</div>
          <p style={{ color: C.textMid, fontSize: 11, margin: "0 0 8px", lineHeight: 1.4 }}>
            No agenda sola: anota cuándo conviene volver. Mostrador o el paciente agendan.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
            {SEGUIMIENTO_OPCIONES.map((o) => (
              <button
                key={o.dias}
                type="button"
                disabled={!puedeEditar}
                onClick={() => setSeguimientoDias(seguimientoDias === o.dias ? null : o.dias)}
                style={{
                  padding: "6px 12px",
                  borderRadius: 20,
                  border: `1px solid ${seguimientoDias === o.dias ? BRAND.primary : C.border}`,
                  background: seguimientoDias === o.dias ? BRAND.primary + "18" : "transparent",
                  color: seguimientoDias === o.dias ? BRAND.primary : C.textMid,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: puedeEditar ? "pointer" : "default",
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
          {seguimientoDias ? (
            <div style={{ fontSize: 12, color: C.green, fontWeight: 700, marginBottom: 8 }}>
              {etiquetaSeguimiento(seguimientoDias, fechaSeguimiento(seguimientoDias, (citaLocal || cita)?.fecha))}
            </div>
          ) : null}
          <Inp
            value={seguimientoNota}
            onChange={(e) => setSeguimientoNota(e.target.value)}
            disabled={!puedeEditar}
            placeholder="Nota (ej. control de TA, revalorar antibiótico)"
            style={{ width: "100%" }}
          />
        </Box>

        <Box style={{ padding: 14, marginBottom: 12 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 8 }}>NOTAS DE CONSULTA</div>
          <textarea
            className="farmacapital-field-input"
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            disabled={!puedeEditar}
            rows={3}
            style={fieldTextareaStyle}
          />
        </Box>

        {readOnly && cargos.filter((g) => g.tipo === "procedimiento").length === 0 && procLegacy.length > 0 && (
          <Box style={{ padding: 14, marginBottom: 12 }}>
            <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 10 }}>PROCEDIMIENTOS</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {procLegacy.map((p) => (
                <Tag key={p.id || p.nombre} col={C.blue} sm>
                  {p.nombre}
                </Tag>
              ))}
            </div>
          </Box>
        )}

        {(puedeEditar || cargos.some((g) => g.tipo === "procedimiento")) && (
          <Box style={{ padding: 14, marginBottom: 12 }}>
            <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, marginBottom: 6 }}>PROCEDIMIENTOS</div>
            {puedeEditar && (
              <div style={{ color: C.textMid, fontSize: 11, lineHeight: 1.45, marginBottom: 10 }}>
                Al agregar un procedimiento queda <strong>por cobrar en mostrador</strong> (aparece en el POS cuando busquen al paciente). Los insumos van <strong>incluidos en el precio</strong>: no se cobran aparte y se descuentan del inventario al terminar la consulta.
              </div>
            )}
            {puedeEditar && procsList?.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                {procsList.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={agregandoProc}
                    onClick={() => agregarProcedimiento(p)}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 20,
                      border: `1px solid ${C.border}`,
                      background: "#ffffff",
                      color: C.textMid,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: agregandoProc ? "wait" : "pointer",
                    }}
                  >
                    + {p.nombre} — {$(p.precio)}
                  </button>
                ))}
              </div>
            )}
            <div style={{ display: "grid", gap: 8 }}>
              {cargos
                .filter((g) => g.tipo === "procedimiento")
                .map((g) => {
                  const pendiente = g.estado === "pendiente";
                  return (
                    <div key={g.id} style={{ padding: 10, border: `1px solid ${C.border}`, borderRadius: 8, background: C.bg }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
                          {g.nombre} · {$(g.precio)}
                        </div>
                        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                          <Tag col={pendiente ? C.amber : C.green} sm>
                            {pendiente ? "Por cobrar en mostrador" : "Cobrado"}
                          </Tag>
                          {puedeEditar && pendiente && (
                            <button
                              type="button"
                              onClick={() => quitarProcedimiento(g)}
                              style={{ border: "none", background: "transparent", color: C.red, cursor: "pointer", fontSize: 11, fontWeight: 700 }}
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                      {g.costo_insumos != null && Number(g.costo_insumos) > 0 && (
                        <div style={{ fontSize: 10, color: C.textDim, marginTop: 4 }}>
                          Costo real de insumos {$(g.costo_insumos)}
                          {g.parte_medico != null && !pendiente ? ` · tu parte ${$(g.parte_medico)}` : ""}
                        </div>
                      )}
                      {(g.insumos || []).length > 0 && (
                        <div style={{ marginTop: 6, display: "grid", gap: 4 }}>
                          {g.insumos.map((i) => (
                            <div key={i.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: C.textMid }}>
                              <span>
                                {i.nombre} ×{i.cantidad}
                                {i.descontado ? <span style={{ color: C.green }}> · descontado</span> : null}
                              </span>
                              {puedeEditar && pendiente && !i.descontado && (
                                <span style={{ display: "flex", gap: 4 }}>
                                  <button type="button" onClick={() => ajustarInsumo(i, Number(i.cantidad) - 1)} style={{ padding: "1px 8px", borderRadius: 6, border: `1px solid ${C.border}`, background: "#fff", cursor: "pointer" }}>
                                    −
                                  </button>
                                  <button type="button" onClick={() => ajustarInsumo(i, Number(i.cantidad) + 1)} style={{ padding: "1px 8px", borderRadius: 6, border: `1px solid ${C.border}`, background: "#fff", cursor: "pointer" }}>
                                    +
                                  </button>
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {puedeEditar && pendiente && prodList?.length > 0 && (
                        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                          <select
                            className="farmacapital-field-input farmacapital-field-select"
                            value={insumoSel[g.id] || ""}
                            onChange={(e) => setInsumoSel((m) => ({ ...m, [g.id]: e.target.value }))}
                            style={{
                              flex: 1,
                              padding: "5px 8px",
                              borderRadius: 8,
                              border: `1px solid ${C.border}`,
                              fontSize: 11,
                              background: "#ffffff",
                              color: C.text,
                              WebkitTextFillColor: C.text,
                              colorScheme: "light",
                            }}
                          >
                            <option value="">+ Insumo extra (gasas, jeringas…)</option>
                            {prodList.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nombre}
                              </option>
                            ))}
                          </select>
                          <Btn ol col={C.blue} onClick={() => agregarInsumo(g)} dis={!insumoSel[g.id]}>
                            Agregar
                          </Btn>
                        </div>
                      )}
                    </div>
                  );
                })}
              {cargos.filter((g) => g.tipo === "procedimiento").length === 0 && (
                <div style={{ color: C.textDim, fontSize: 11, fontStyle: "italic" }}>Sin procedimientos en esta consulta.</div>
              )}
            </div>
          </Box>
        )}

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap", marginTop: 8 }}>
          <Btn ol col={C.textMid} onClick={onClose}>
            {closeLabel || "Cerrar"}
          </Btn>
          {puedeEditar && (
            <>
              <Btn ol col={C.blue} onClick={guardar} dis={guardando}>
                {guardando ? "Guardando…" : "Guardar avance"}
              </Btn>
              <Btn col={C.green} onClick={terminarConsulta} dis={guardando}>
                {guardando ? "Guardando…" : "Terminar consulta"}
              </Btn>
            </>
          )}
        </div>
        {puedeEditar && (
          <p style={{ color: C.textDim, fontSize: 10, marginTop: 10, lineHeight: 1.45, textAlign: "right" }}>
            <strong>Terminar consulta</strong> guarda la ficha y marca la visita como concluida; así puedes pasar a la siguiente paciente.
          </p>
        )}
      </div>
    </Modal>
  );
}
