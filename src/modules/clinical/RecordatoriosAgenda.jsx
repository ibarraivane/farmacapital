import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";
import { C_LIGHT } from "../../constants";
import { formatTelefonoMx } from "../../utils/telefonoMx";
import { horariosDisponiblesCita } from "../../utils/citasAgenda";
import { hoyISOMexico } from "../../lib/fecha";
import { enlaceWhatsApp, fechaRecordatorio, mensajeRecordatorio } from "./recordatorioWhatsApp";

const C = C_LIGHT;

function tok() {
  return sessionStorage.getItem("farmacapital_session_token");
}

function faltaSql(error) {
  const m = `${error?.message || ""} ${error?.code || ""}`;
  return /does not exist|no existe|42883|PGRST202/i.test(m);
}

function cuando(dias) {
  const n = Number(dias);
  if (n === 0) return "hoy";
  if (n === 1) return "mañana";
  if (n === -1) return "ayer";
  if (n < 0) return `hace ${-n} días`;
  return `en ${n} días`;
}

function horaCorta(iso) {
  try {
    return new Date(iso).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

const btn = (fondo, texto, borde) => ({
  border: borde ? `1px solid ${borde}` : "none",
  background: fondo,
  color: texto,
  borderRadius: 8,
  padding: "7px 10px",
  fontWeight: 700,
  fontSize: 12,
  cursor: "pointer",
  textDecoration: "none",
  display: "inline-block",
});

/** Copia el texto al portapapeles. Si el navegador no deja, usa un área de texto temporal. */
export async function copiarTexto(texto) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    /* sigue con el respaldo */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = texto;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function Fila({ r, onAvisado, onAgendar }) {
  const [agendando, setAgendando] = useState(false);
  const [fecha, setFecha] = useState(() => (String(r.fecha) < hoyISOMexico() ? hoyISOMexico() : String(r.fecha).slice(0, 10)));
  const [hora, setHora] = useState("");
  const [guardando, setGuardando] = useState(false);
  const wa = enlaceWhatsApp(r);
  const mensaje = mensajeRecordatorio(r);
  const [verMensaje, setVerMensaje] = useState(false);
  const copiar = async () => {
    const ok = await copiarTexto(mensaje);
    if (ok) showToast(`Mensaje copiado. Pégalo en el WhatsApp de ${formatTelefonoMx(r.telefono)}.`, "success");
    else { setVerMensaje(true); showToast("No se pudo copiar solo. Selecciona el texto y cópialo.", "warning"); }
  };
  const horas = horariosDisponiblesCita(fecha);
  const urgente = r.tipo === "cita" || Number(r.dias_faltan) <= 7;

  const guardar = async () => {
    if (!hora) { showToast("Elige la hora.", "warning"); return; }
    setGuardando(true);
    const ok = await onAgendar(r, fecha, hora);
    setGuardando(false);
    if (ok) setAgendando(false);
  };

  return (
    <div
      data-testid={`recordatorio-${r.tipo}-${r.cita_id}`}
      style={{ background: "#fff", border: `1px solid ${urgente && !r.recordado_at ? "#fcd34d" : C.border}`, borderRadius: 10, padding: 10, display: "grid", gap: 8 }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14, color: C.text }}>{r.nombre}</div>
          <div style={{ fontSize: 12, color: C.textMid }}>
            {r.tipo === "seguimiento" ? "Seguimiento indicado para el " : "Cita el "}
            {fechaRecordatorio(r.fecha)}
            {r.hora ? ` a las ${String(r.hora).slice(0, 5)}` : ""} · {cuando(r.dias_faltan)} · {formatTelefonoMx(r.telefono)}
          </div>
          {r.motivo ? <div style={{ fontSize: 12, color: C.textMid }}>{r.motivo}</div> : null}
          {r.recordado_at ? <div style={{ fontSize: 12, color: "#047857", fontWeight: 700 }}>Avisado {horaCorta(r.recordado_at)}</div> : null}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "flex-start" }}>
          {r.tipo === "seguimiento" && (
            <button type="button" style={btn("#0f172a", "#fff")} onClick={() => setAgendando((x) => !x)}>Agendar cita</button>
          )}
          <button type="button" style={btn("#16a34a", "#fff")} onClick={copiar}>Copiar mensaje</button>
          <button type="button" style={btn("#fff", C.text, C.border)} onClick={() => setVerMensaje((x) => !x)}>
            {verMensaje ? "Ocultar mensaje" : "Ver mensaje"}
          </button>
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" style={btn("#fff", "#16a34a", "#16a34a")}>Abrir en WhatsApp</a>
          )}
          {!r.recordado_at && (
            <button type="button" style={btn("#fff", C.text, C.border)} onClick={() => onAvisado(r)}>Ya se le avisó</button>
          )}
        </div>
      </div>
      {verMensaje && (
        <textarea
          readOnly
          aria-label="Mensaje para el paciente"
          value={mensaje}
          onFocus={(e) => e.target.select()}
          style={{ width: "100%", boxSizing: "border-box", minHeight: 70, fontSize: 14, padding: 8, borderRadius: 8, border: `1px solid ${C.border}`, background: "#f8fafc", color: C.text, fontFamily: "inherit" }}
        />
      )}
      {agendando && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", background: "#f8fafc", borderRadius: 8, padding: 8 }}>
          <label style={{ fontSize: 12, color: C.textMid, display: "grid", gap: 4 }}>
            Fecha
            <input
              type="date"
              aria-label="Fecha del seguimiento"
              value={fecha}
              min={hoyISOMexico()}
              onChange={(e) => { setFecha(e.target.value); setHora(""); }}
              style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.text, colorScheme: "light" }}
            />
          </label>
          <label style={{ fontSize: 12, color: C.textMid, display: "grid", gap: 4 }}>
            Hora
            <select
              aria-label="Hora del seguimiento"
              value={hora}
              onChange={(e) => setHora(e.target.value)}
              style={{ padding: "7px 8px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.text, colorScheme: "light" }}
            >
              <option value="">{horas.length ? "Elegir…" : "Sin horario ese día"}</option>
              {horas.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </label>
          <button type="button" style={btn("#047857", "#fff")} onClick={guardar} disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar cita"}
          </button>
          <div style={{ fontSize: 11, color: C.textMid, flexBasis: "100%" }}>Se cobra cuando llegue a la consulta, no por adelantado.</div>
        </div>
      )}
    </div>
  );
}

/**
 * Recordatorios para mostrador: citas de los próximos días y seguimientos que indicó el médico.
 * Se avisa por WhatsApp desde el teléfono de la farmacia y se marca «Ya se le avisó».
 */
export default function RecordatoriosAgenda({ onAgendado }) {
  const [datos, setDatos] = useState(null);
  const [abierto, setAbierto] = useState(true);

  const cargar = useCallback(async () => {
    const { data, error } = await supabase.rpc("empleado_listar_recordatorios", {
      p_session_token: tok(),
      p_dias_cita: 3,
      p_dias_seguimiento: 45,
    });
    if (error) {
      if (!faltaSql(error)) console.warn("[recordatorios]", error);
      setDatos(null);
      return;
    }
    setDatos({
      citas: Array.isArray(data?.citas) ? data.citas : [],
      seguimientos: Array.isArray(data?.seguimientos) ? data.seguimientos : [],
    });
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const avisado = async (r) => {
    const { error } = await supabase.rpc("empleado_marcar_recordatorio", { p_session_token: tok(), p_cita_id: r.cita_id, p_tipo: r.tipo });
    if (error) { showToast(error.message, "warning"); return; }
    cargar();
  };

  const agendar = async (r, fecha, hora) => {
    const { data, error } = await supabase.rpc("empleado_agendar_seguimiento", {
      p_session_token: tok(),
      p_cita_id: r.cita_id,
      p_fecha: fecha,
      p_hora: hora,
    });
    if (error) { showToast(error.message, "warning"); return false; }
    showToast(`Seguimiento de ${r.nombre} agendado el ${fechaRecordatorio(fecha)} a las ${hora}. Se cobra cuando llegue.`, "success");
    await cargar();
    onAgendado?.(data);
    return true;
  };

  if (!datos) return null;
  const total = datos.citas.length + datos.seguimientos.length;
  if (!total) return null;
  const pendientes = [...datos.citas, ...datos.seguimientos].filter((r) => !r.recordado_at).length;

  return (
    <div style={{ marginBottom: 18, border: `1px solid ${C.border}`, borderRadius: 12, background: "#f8fafc", padding: 12 }}>
      <button
        type="button"
        onClick={() => setAbierto((x) => !x)}
        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer", fontWeight: 800, fontSize: 15, color: C.text, display: "flex", gap: 8, alignItems: "center" }}
      >
        Recordatorios a pacientes
        {pendientes > 0 && <span style={{ background: "#f59e0b", color: "#fff", borderRadius: 999, padding: "1px 8px", fontSize: 12 }}>{pendientes} por avisar</span>}
        <span style={{ color: C.textMid, fontWeight: 600, fontSize: 12 }}>{abierto ? "Ocultar" : "Ver"}</span>
      </button>
      {abierto && (
        <div style={{ display: "grid", gap: 14, marginTop: 10 }}>
          {datos.citas.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: C.textMid }}>CITAS DE LOS PRÓXIMOS 3 DÍAS</div>
              {datos.citas.map((r) => <Fila key={`c${r.cita_id}`} r={r} onAvisado={avisado} onAgendar={agendar} />)}
            </div>
          )}
          {datos.seguimientos.length > 0 && (
            <div style={{ display: "grid", gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: C.textMid }}>SEGUIMIENTOS QUE INDICÓ EL MÉDICO (SIN CITA TODAVÍA)</div>
              {datos.seguimientos.map((r) => <Fila key={`s${r.cita_id}`} r={r} onAvisado={avisado} onAgendar={agendar} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
