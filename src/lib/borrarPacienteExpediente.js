import { supabase } from "../supabase";

export const CONFIRMACION_BORRAR_EXPEDIENTE = "ELIMINAR EXPEDIENTE";
export const BUCKET_EXPEDIENTE_CLINICO = "expediente-clinico";

/**
 * Borra expediente clínico + paciente (admin). Limpia Storage si el RPC devuelve paths.
 * @returns {Promise<{success:boolean, mensaje?:string, error?:string, modo?:string}>}
 */
export async function borrarPacienteConExpediente({ sessionToken, clienteId, confirmacion }) {
  const tok = sessionToken || "";
  const id = Number(clienteId);
  if (!tok || !id) return { success: false, error: "Sesión o paciente inválido." };
  if (String(confirmacion || "").trim().toUpperCase() !== CONFIRMACION_BORRAR_EXPEDIENTE) {
    return { success: false, error: `Escribe exactamente ${CONFIRMACION_BORRAR_EXPEDIENTE} para confirmar.` };
  }

  const { data: resp, error } = await supabase.rpc("admin_eliminar_paciente_con_expediente", {
    p_session_token: tok,
    p_cliente_id: id,
    p_confirmacion: CONFIRMACION_BORRAR_EXPEDIENTE,
  });
  if (error) return { success: false, error: error.message || String(error) };
  if (!resp?.success) return { success: false, error: resp?.error || "No se pudo eliminar" };

  const paths = Array.isArray(resp.storage_paths)
    ? resp.storage_paths.filter(Boolean)
    : [];
  if (paths.length) {
    try {
      await supabase.storage.from(BUCKET_EXPEDIENTE_CLINICO).remove(paths);
    } catch {
      /* el registro clínico ya se borró */
    }
  }

  return {
    success: true,
    modo: resp.modo,
    mensaje: resp.mensaje || "Paciente y expediente eliminados.",
    citas: resp.citas,
    recetas: resp.recetas,
    documentos: resp.documentos,
  };
}

export function pedirConfirmacionBorradoExpediente(nombre) {
  const ok = window.confirm(
    `¿Borrar a ${nombre || "este paciente"} y TODO su expediente clínico?\n\n` +
      "Se eliminan citas, recetas, ficha y documentos anexos.\n" +
      "Las compras en caja se conservan (el cliente se oculta si las tiene).\n\n" +
      "Esta acción no se puede deshacer."
  );
  if (!ok) return null;
  const typed = window.prompt(
    `Para confirmar, escribe exactamente:\n${CONFIRMACION_BORRAR_EXPEDIENTE}`
  );
  return typed;
}
