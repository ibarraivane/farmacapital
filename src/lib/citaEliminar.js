import { supabase } from "../supabase";
import { showToast } from "../ui";

export function puedeEliminarCitas(usuario) {
  return ["admin", "gerente"].includes(usuario?.rol);
}

/**
 * Borra una cita/consulta (solo admin o gerente). Pide el motivo; el
 * servidor guarda una copia en la bitácora. Devuelve true si se borró.
 */
export async function eliminarCitaAdmin(cita) {
  if (!cita?.id) return false;
  const motivo = window.prompt(
    `¿Borrar la cita de ${cita.nombre || "paciente"} (${cita.fecha || ""} ${cita.hora || ""})?\n`
      + "Se borra por completo (queda copia en la bitácora). Escribe el motivo:",
    "Cita de prueba",
  );
  if (motivo == null) return false;
  if (!motivo.trim()) {
    showToast("Escribe el motivo para borrarla.", "warning");
    return false;
  }
  const tok = sessionStorage.getItem("farmacapital_session_token");
  if (!tok) {
    showToast("Sesión expirada", "error");
    return false;
  }
  const { data, error } = await supabase.rpc("admin_eliminar_cita", {
    p_session_token: tok,
    p_cita_id: cita.id,
    p_motivo: motivo.trim(),
  });
  if (error || data?.success === false) {
    showToast(data?.error || error?.message || "No se pudo borrar", "error");
    return false;
  }
  showToast("Cita borrada.", "success");
  return true;
}
