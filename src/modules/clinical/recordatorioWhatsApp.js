import { ultimos10 } from "../../utils/telefonoMx";

/** «viernes 15 de enero» */
export function fechaRecordatorio(iso) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return String(iso || "");
  // «viernes, 15 de enero» → «viernes 15 de enero»
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
}

function primerNombre(nombre) {
  const p = String(nombre || "").trim().split(/\s+/)[0] || "";
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "";
}

/**
 * Texto del recordatorio. Sin diagnóstico ni datos clínicos: va por WhatsApp.
 * Si el teléfono es de contacto (niño con el número de mamá o papá), se escribe a quien lo acompaña.
 */
export function mensajeRecordatorio(r) {
  const nombre = primerNombre(r?.nombre);
  const fecha = fechaRecordatorio(r?.fecha);
  const hora = r?.hora ? ` a las ${String(r.hora).slice(0, 5)}` : "";
  if (r?.es_contacto) {
    const de = nombre ? ` de ${nombre}` : "";
    if (r?.tipo === "seguimiento") {
      return `Hola, el médico indicó una consulta de seguimiento${de} alrededor del ${fecha}. ¿Qué día y hora les acomodan para agendarla? Responda este mensaje y se la apartamos.`;
    }
    return `Hola, le recordamos la cita${de} con el médico el ${fecha}${hora}. Si no pueden asistir, responda este mensaje para cambiarla. ¡Los esperamos!`;
  }
  const hola = nombre ? `Hola ${nombre}` : "Hola";
  if (r?.tipo === "seguimiento") {
    return `${hola}, el médico te indicó una consulta de seguimiento alrededor del ${fecha}. ¿Qué día y hora te acomodan para agendarla? Responde este mensaje y te la apartamos.`;
  }
  return `${hola}, te recordamos tu cita con el médico el ${fecha}${hora}. Si no puedes asistir, responde este mensaje para cambiarla. ¡Te esperamos!`;
}

/** Enlace de WhatsApp con el mensaje listo. null si el teléfono no tiene 10 dígitos. */
export function enlaceWhatsApp(r) {
  const d = ultimos10(r?.telefono);
  if (d.length !== 10) return null;
  return `https://wa.me/52${d}?text=${encodeURIComponent(mensajeRecordatorio(r))}`;
}
