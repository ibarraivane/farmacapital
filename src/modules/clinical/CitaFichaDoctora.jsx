import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { supabase } from "../../supabase";
import { C_LIGHT, BRAND } from "../../constants";
import { $ } from "../../utils";
import { Btn, Modal, Box, Tag, Inp, showToast } from "../../ui";
import { citaPagoOk } from "../../utils/consultaConstants";
import { renglonesConAlergiaSinConfirmar, evaluarAlergiaMedicamento } from "../../utils/alergiaAlerta";
import { SEGUIMIENTO_OPCIONES, fechaSeguimiento, etiquetaSeguimiento } from "../../utils/seguimientoCita";
import {
  validarRecetaMx,
  buildRecetaHtml,
  imprimirRecetaDirecto,
} from "../../utils/recetaPrint";
import { MSG_CONTROLADO, esControlado } from "../../utils/recetaBuscador";
import { parseMedsPrescritos, serializeMeds, uidFila as uid, filaDesdeProducto, filaLibre } from "../../utils/recetaFilas";
import { formatTelefonoMx } from "../../utils/telefonoMx";
import BuscadorMedicamentoPanel from "./BuscadorMedicamentoPanel";
import RecetaFilaCard from "./RecetaFilaCard";
import ProcedimientosBlock from "./ProcedimientosBlock";
import FichaPantalla from "./FichaPantalla";
import FirmaPad from "./FirmaPad";
import { filasDesdeReceta } from "../../utils/indicacionesRapidas";
import PacienteResumen from "./PacienteResumen";
import { CLAVE_REPETIR_RECETA } from "./patients/expedienteNavegacion";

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
export function CitaFichaModal({ cita, open, onClose, prodList, procsList, onSaved, readOnly = false, closeLabel, pantalla = false }) {
  const [vit, setVit] = useState(emptyVitals);
  const [exp, setExp] = useState(emptyExp);
  const [diagnostico, setDx] = useState("");
  const [notas, setNotas] = useState("");
  const [medsRows, setMedsRows] = useState([]);
  const [buscadorOpen, setBuscadorOpen] = useState(false);
  const [indicGen, setIndicGen] = useState("");
  const [catalogLive, setCatalogLive] = useState(() => new Map());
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
    setIndicGen(ej.indicaciones_generales ?? "");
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

  const registrarExistencias = useCallback((arr) => {
    setCatalogLive((prev) => {
      const m = new Map(prev);
      for (const it of arr) m.set(Number(it.id), { id: it.id, stock: it.existencia });
      return m;
    });
  }, []);

  const agregarDesdeBuscador = (prod, { alergiaConfirmada = false } = {}) => {
    if (!prod?.id) return;
    if (esControlado(prod)) {
      showToast(MSG_CONTROLADO, "warning");
      return;
    }
    if (medsRows.some((r) => r.producto_id === prod.id)) {
      showToast("Ese producto ya está en la receta.", "warning");
      return;
    }
    setMedsRows((rows) => [...rows, filaDesdeProducto(prod, { alergiaConfirmada })]);
    setBuscadorOpen(false);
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
    const rojas = renglonesConAlergiaSinConfirmar(exp.alergias, agregar).length;
    if (rojas) showToast(`${rojas} renglón(es) con alerta de alergia: revísalos y confirma o quítalos.`, "warning");
    const avisos = [];
    if (controlados) avisos.push(`${controlados} controlado(s) omitido(s): ${MSG_CONTROLADO.toLowerCase()}`);
    if (libres) avisos.push(`${libres} ya no está(n) en farmacia`);
    showToast(
      `Receta repetida (${agregar.length} renglón/es). Revisa dosis y existencia.${avisos.length ? " " + avisos.join(" · ") : ""}`,
      avisos.length ? "warning" : "success"
    );
  };

  const agregarLineaLibre = () => {
    setMedsRows((rows) => [...rows, filaLibre()]);
    setBuscadorOpen(false);
  };

  const pesoTexto = String(vit.peso || "").replace(/\s*kg\s*$/i, "").trim();

  const recetaOptsActuales = (folio) => ({
    folio,
    cita: citaLocal || cita,
    medico: medicoSel || {},
    medicamentos: serializeMeds(medsRows),
    diagnostico,
    notas,
    alergias: exp.alergias,
    pacienteExtra: { edad: exp.edad, sexo: exp.sexo, peso: pesoTexto },
    indicacionesGenerales: indicGen,
    firmaModo,
    firmaDataUrl,
    seguimiento: etiquetaSeguimiento(seguimientoDias, fechaSeguimiento(seguimientoDias, (citaLocal || cita)?.fecha)),
  });

  const recetaValida = () => {
    const v = validarRecetaMx({
      medico: medicoSel,
      medicamentos: serializeMeds(medsRows),
      diagnostico,
      firmaModo,
      firmaDataUrl,
    });
    if (!v.ok) {
      showToast(v.errores[0], "warning");
      return false;
    }
    const sinConfirmar = renglonesConAlergiaSinConfirmar(exp.alergias, medsRows);
    if (sinConfirmar.length) {
      showToast(
        `Alerta de alergia sin confirmar en ${sinConfirmar.map((f) => f.medicamento).join(", ")}. Pulsa «Recetar de todos modos» en el renglón o quítalo.`,
        "warning"
      );
      return false;
    }
    return true;
  };

  /** Emite (o re-emite) la receta de esta cita: misma cita = mismo folio. */
  const emitirReceta = async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok || !citaLocal?.id) throw new Error("Sesión expirada.");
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
        paciente_peso: pesoTexto,
        diagnostico: diagnostico.trim(),
        notas: notas.trim(),
        alergias_snapshot: exp.alergias,
        medicamentos: serializeMeds(medsRows),
        indicaciones_generales: indicGen.trim(),
        firma_modo: firmaModo,
        firma_data_url: firmaModo === "digital" ? firmaDataUrl : null,
        seguimiento_dias: seguimientoDias,
        seguimiento_nota: seguimientoNota,
      },
    });
    if (error) throw error;
    if (!resp?.success) throw new Error(resp?.error || "No se pudo emitir");
    const emitida = { id: resp.receta_id, folio: resp.folio };
    setRecetaEmitida(emitida);
    onSaved?.();
    return emitida;
  };

  const imprimirReceta = async () => {
    if (enviandoReceta || !recetaValida()) return;
    setEnviandoReceta(true);
    try {
      let folio;
      try {
        folio = (await emitirReceta()).folio;
      } catch (e) {
        const msg = String(e.message || e);
        if (recetaEmitida?.folio && /ya fue surtida/i.test(msg)) {
          folio = recetaEmitida.folio;
          showToast(`${msg} Se reimprime tal como quedó.`, "warning");
        } else {
          throw e;
        }
      }
      if (!imprimirRecetaDirecto(buildRecetaHtml(recetaOptsActuales(folio)))) {
        showToast("No se pudo abrir la impresión del navegador.", "error");
      }
    } catch (e) {
      const msg = String(e.message || e);
      if (/empleado_emitir_receta|does not exist|404|PGRST/i.test(msg)) {
        showToast("Falta correr sql/patch_consultorio_v2_20261204.sql: sin folio real no se imprime la receta.", "error");
      } else {
        showToast(msg, "error");
      }
    } finally {
      setEnviandoReceta(false);
    }
  };

  const emitirRecetaACaja = async () => {
    if (enviandoReceta || !recetaValida()) return;
    setEnviandoReceta(true);
    try {
      const { folio } = await emitirReceta();
      showToast(`Receta ${folio} enviada a mostrador. La vendedora imprime en la Brother y surte.`, "success");
    } catch (e) {
      const msg = String(e.message || e);
      if (/empleado_emitir_receta|does not exist|404|PGRST/i.test(msg)) {
        showToast("Falta correr sql/patch_consultorio_v2_20261204.sql para la cola de mostrador.", "error");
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
          indicaciones_generales: indicGen.trim() || null,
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
    const sinConfirmar = renglonesConAlergiaSinConfirmar(exp.alergias, medsRows);
    if (sinConfirmar.length) {
      showToast(`Alerta de alergia sin confirmar en ${sinConfirmar.map((f) => f.medicamento).join(", ")}. Confirma o quita el renglón.`, "warning");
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
          indicaciones_generales: indicGen.trim() || null,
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

  // «Repetir» desde el expediente completo: deja la receta en sessionStorage y abre esta ficha.
  useEffect(() => {
    if (!open || readOnly || !citaLocal?.id) return undefined;
    let raw = null;
    try {
      raw = sessionStorage.getItem(CLAVE_REPETIR_RECETA);
    } catch {
      return undefined;
    }
    if (!raw) return undefined;
    let pedido = null;
    try {
      pedido = JSON.parse(raw);
    } catch {
      pedido = null;
    }
    if (!pedido || Number(pedido.citaId) !== Number(citaLocal.id)) return undefined;
    const puedeEditarAhora = !readOnly && citaPagoOk(citaLocal);
    const aplicar = () => {
      try {
        sessionStorage.removeItem(CLAVE_REPETIR_RECETA);
      } catch {
        /* noop */
      }
      if (!puedeEditarAhora) {
        showToast("La consulta de hoy aún no está pagada: no se pudo copiar la receta.", "warning");
        return;
      }
      repetirReceta({ medicamentos: pedido.medicamentos });
    };
    if (fichaLista) {
      aplicar();
      return undefined;
    }
    const t = setTimeout(aplicar, 2500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, citaLocal?.id, fichaLista, readOnly]);

  if (!open || !cita) return null;

  const pagoOk = citaPagoOk(citaLocal || cita);
  const puedeEditar = !readOnly && pagoOk;

  const procProps = {
    cargos,
    procsList,
    prodList,
    puedeEditar,
    agregandoProc,
    insumoSel,
    setInsumoSel,
    onAgregarProc: agregarProcedimiento,
    onQuitarProc: quitarProcedimiento,
    onAjustarInsumo: ajustarInsumo,
    onAgregarInsumo: agregarInsumo,
  };

  const buscadorPanel = (
    <BuscadorMedicamentoPanel
      open={buscadorOpen && puedeEditar}
      onClose={() => setBuscadorOpen(false)}
      alergias={exp.alergias}
      idsEnReceta={medsRows.map((r) => r.producto_id).filter((x) => x != null)}
      onResultados={registrarExistencias}
      onElegir={agregarDesdeBuscador}
      onEscribirAMano={agregarLineaLibre}
    />
  );

  if (pantalla) {
    return (
      <FichaPantalla
        ctx={{
          cita: citaLocal || cita,
          readOnly,
          puedeEditar,
          pagoOk,
          vit,
          setVit,
          exp,
          setExp,
          diagnostico,
          setDx,
          notas,
          setNotas,
          indicGen,
          setIndicGen,
          medsRows,
          setMedRow,
          quitarMed,
          agregarLineaLibre,
          abrirBuscador: () => setBuscadorOpen(true),
          repetirReceta,
          citasPrevias,
          recetasPrevias,
          catalogById,
          procProps,
          seguimientoDias,
          setSeguimientoDias,
          seguimientoNota,
          setSeguimientoNota,
          medicos,
          medicoId,
          setMedicoId,
          medicoSel,
          firmaModo,
          setFirmaModo,
          firmaDataUrl,
          setFirmaDataUrl,
          recetaEmitida,
          enviandoReceta,
          imprimirReceta,
          emitirRecetaACaja,
          guardar,
          terminarConsulta,
          guardando,
          onClose,
          buscadorPanel,
        }}
      />
    );
  }

  return (
    <>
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
          <strong style={{ color: C.text }}>{(citaLocal || cita).nombre}</strong> · {formatTelefonoMx((citaLocal || cita).telefono) || "—"} · {(citaLocal || cita).hora}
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
              Busca en el <strong>inventario de FarmaCapital</strong>: el panel agrupa por principio activo y muestra contenido, caducidad y existencia de cada presentación. Si no aparece, usa «No está aquí · escribir a mano». Los controlados no se recetan aquí.
            </div>
          )}
          {puedeEditar && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
              <Btn col={BRAND.primary} onClick={() => setBuscadorOpen(true)}>
                + Agregar medicamento
              </Btn>
              {recetasPrevias.length > 0 && (
                <Btn ol col={C.blue} onClick={() => repetirReceta(recetasPrevias[0])}>
                  Repetir última receta ({recetasPrevias[0].fecha || String(recetasPrevias[0].created_at || "").slice(0, 10)})
                </Btn>
              )}
            </div>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {medsRows.length === 0 && <div style={{ color: C.textDim, fontSize: 11, fontStyle: "italic" }}>Sin medicamentos registrados.</div>}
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
          </div>
          {puedeEditar && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 11, color: C.textMid, fontWeight: 600, marginBottom: 3 }}>Indicaciones generales (opcional, salen al pie de la receta)</div>
              <textarea
                className="farmacapital-field-input"
                value={indicGen}
                onChange={(e) => setIndicGen(e.target.value)}
                rows={2}
                placeholder="Ej. Reposo relativo, abundantes líquidos, acudir a urgencias si hay fiebre mayor a 39 °C"
                style={fieldTextareaStyle}
              />
            </div>
          )}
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
            <ProcedimientosBlock {...procProps} />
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
    {buscadorPanel}
    </>
  );
}
