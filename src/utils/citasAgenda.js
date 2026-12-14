import { citaEstaPagada } from "./consultaConstants";
import { festivoMedico } from "./corteMedico";
import { hoyISOMexico, TZ_FARMACIA } from "../lib/fecha";

const pad2 = (n) => String(n).padStart(2, "0");

/** Suma días a una fecha YYYY-MM-DD (zona local). */
export function addDaysSv(sv, deltaDays) {
  if (!sv || typeof sv !== "string") return sv;
  const [y, m, d] = sv.split("-").map((x) => parseInt(x, 10));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return sv;
  const dt = new Date(y, m - 1, d + deltaDays);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

/** Etiqueta legible para agenda (es-MX). */
export function formatFechaAgendaLargaEs(sv) {
  try {
    const [y, m, d] = sv.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("es-MX", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return sv;
  }
}

/** Inicios cada 30 min, el último antes de `hastaExclusivo` (HH:MM). */
function slotsMediaHora(desde, hastaExclusivo) {
  const [h1, m1] = desde.split(":").map(Number);
  const [h2, m2] = hastaExclusivo.split(":").map(Number);
  const start = h1 * 60 + m1;
  const end = h2 * 60 + m2;
  const out = [];
  for (let t = start; t < end; t += 30) {
    out.push(`${pad2(Math.floor(t / 60))}:${pad2(t % 60)}`);
  }
  return out;
}

/**
 * Horario del médico, no el de la farmacia.
 * Lunes a viernes está de 15:00 a 22:30: la última cita empieza a las 22:00.
 * Sábado está de 08:00 a 15:00: la última cita empieza a las 14:30.
 * Domingo cerrado.
 */
export const HORARIOS_CITA_SEMANA = slotsMediaHora("15:00", "22:30");
export const HORARIOS_CITA_SABADO = slotsMediaHora("08:00", "15:00");

/** Rejilla de lunes a viernes. La vista de un día usa `rejillaHorariosCita`. */
export const TODOS_HORARIOS_CITA = HORARIOS_CITA_SEMANA;

/** Día de la semana 0=dom … 6=sáb para un YYYY-MM-DD civil. */
export function dowFromYmd(ymd) {
  const [y, m, d] = String(ymd || "").slice(0, 10).split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

/** Hora actual en America/Mexico_City → { hh, mm }. */
export function horaActualMexico(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ_FARMACIA,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const hh = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const mm = Number(parts.find((p) => p.type === "minute")?.value || 0);
  return { hh, mm };
}

/** Normaliza "09:00:00" / "9:00" → "09:00". */
export function normalizarHoraCita(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return "";
  return `${pad2(Number(m[1]))}:${m[2]}`;
}

/** Rejilla completa del día (incluye horas ya pasadas). Domingo: vacía. */
export function rejillaHorariosCita(fecha) {
  const dow = dowFromYmd(fecha);
  if (dow == null || dow === 0) return [];
  if (festivoMedico(fecha)) return [];
  if (dow === 6) return HORARIOS_CITA_SABADO;
  return HORARIOS_CITA_SEMANA;
}

/**
 * Slots que todavía se pueden agendar:
 * - Domingo: cerrado
 * - Sábado: 08:00–14:30 (el médico se va a las 15:00)
 * - L–V: 15:00–22:00 (el médico se va a las 22:30)
 * - Hoy: solo futuros (reloj México)
 * @param {string} fecha YYYY-MM-DD
 */
export function horariosDisponiblesCita(fecha) {
  if (!fecha) return [];
  const hoy = hoyISOMexico();
  if (fecha < hoy) return [];

  const base = rejillaHorariosCita(fecha);
  if (!base.length) return [];
  if (fecha > hoy) return base;

  const { hh, mm } = horaActualMexico();
  return base.filter((h) => {
    const [H, M] = h.split(":").map(Number);
    return H > hh || (H === hh && M > mm);
  });
}

/** Texto de ayuda cuando no hay slots. */
export function motivoSinHorariosCita(fecha) {
  if (!fecha) return "Elige una fecha para ver horarios.";
  const hoy = hoyISOMexico();
  if (fecha < hoy) return "Esa fecha ya pasó. Elige otro día.";
  if (dowFromYmd(fecha) === 0) {
    return "Domingo el consultorio está cerrado. Elige lunes a sábado.";
  }
  const festivo = festivoMedico(fecha);
  if (festivo) {
    return `${festivo.nombre}: el médico no pasa consulta. La farmacia sí abre.`;
  }
  if (fecha === hoy && horariosDisponiblesCita(fecha).length === 0) {
    return "Hoy ya no queda horario con el médico. Atiende lunes a viernes de 15:00 a 22:30 y sábado de 08:00 a 15:00.";
  }
  return "No hay horarios disponibles. Elige otra fecha.";
}

/**
 * Una sola cita por horario (un consultorio).
 * Caja/agenda pueden anular si sigue sin pagar y no está en consulta ni atendida.
 */
export function puedeCancelarCitaCaja(cita) {
  if (!cita) return false;
  const est = String(cita.estado || "").toLowerCase();
  if (est === "cancelada" || est === "no_asistio" || est === "completada" || est === "en_consulta") return false;
  if (citaEstaPagada(cita)) return false;
  return true;
}

function inicioCitaLocal(cita) {
  if (!cita?.fecha || cita.hora == null || cita.hora === "") return null;
  const fecha = String(cita.fecha).slice(0, 10);
  const parts = fecha.split("-").map(Number);
  if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const [hh, mm] = String(cita.hora).split(":").map((x) => parseInt(x, 10));
  return new Date(
    parts[0],
    parts[1] - 1,
    parts[2],
    Number.isFinite(hh) ? hh : 0,
    Number.isFinite(mm) ? mm : 0,
    0,
    0
  );
}

/** Ya pasó la hora de inicio + tolerancia y no pagó: no-show. Incluye citas de días anteriores. */
export function esCitaNoShow(cita, toleranceMin = 10, nowMs = Date.now()) {
  if (!puedeCancelarCitaCaja(cita)) return false;
  const start = inicioCitaLocal(cita);
  if (!start) return false;
  const deadline = start.getTime() + toleranceMin * 60 * 1000;
  return nowMs > deadline;
}

/** @deprecated Usar esCitaNoShow. Conservado porque POS lo importaba. */
export function puedeCancelarCitaNoShow(cita, toleranceMin = 10) {
  return esCitaNoShow(cita, toleranceMin);
}
