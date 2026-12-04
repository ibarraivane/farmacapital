// Burbuja roja de Recibir en el menú: cuántos tickets esperan mercancía.
// Usa el mismo criterio que la cola de Recibir (`pedidoEsperaEntrada`), para que
// el número del menú coincida con los botones que ven dentro del módulo.
import { pedidoEsperaEntrada } from "./recepcionScan";

export const EVENTO_RECIBIR_ACTUALIZADO = "farmacapital:recibir-actualizado";

function unwrap(raw) {
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

export function contarTicketsRecibirPendientes(raw) {
  const lista = unwrap(raw);
  if (!Array.isArray(lista)) return 0;
  return lista.filter(pedidoEsperaEntrada).length;
}

/** Avisa al menú que la cola de Recibir cambió, sin esperar al refresco de 60 s. */
export function avisarRecibirActualizado() {
  if (typeof window === "undefined" || typeof window.dispatchEvent !== "function") return;
  window.dispatchEvent(new Event(EVENTO_RECIBIR_ACTUALIZADO));
}
