import { supabase } from "../../../supabase";
import { pageIdToAdminPath } from "../../../shared/adminRoutes";

export const CLAVE_BUSQUEDA_EXPEDIENTES = "farmacapital_expedientes_busq";
/** Receta que el expediente deja para que la Ficha A de hoy la copie al abrirse. */
export const CLAVE_REPETIR_RECETA = "farmacapital_repetir_receta";

function tokenSesion() {
  return sessionStorage.getItem("farmacapital_session_token") || localStorage.getItem("farmacapital_session_token") || "";
}

/**
 * cliente_id del paciente: el que ya trae la fila, o el que resuelve el teléfono (últimos 10 dígitos).
 * Un paciente viejo que solo tiene teléfono se da de alta en clientes en ese momento.
 */
export async function resolverClienteId({ cliente_id: clienteId, telefono, nombre }) {
  const directo = Number(clienteId);
  if (directo > 0) return directo;
  const { data, error } = await supabase.rpc("medico_resolver_cliente_expediente", {
    p_session_token: tokenSesion(),
    p_telefono: telefono ?? null,
    p_nombre: nombre ?? null,
  });
  if (error) throw error;
  const id = Number(data?.cliente_id);
  if (!(id > 0)) throw new Error("No se pudo identificar al paciente (falta teléfono).");
  return id;
}

/** Abre /admin/expediente/:clienteId en otra pestaña (la pestaña se abre ya, dentro del clic). */
export async function abrirExpedienteEnPestana(paciente) {
  const pestana = typeof window !== "undefined" ? window.open("about:blank", "_blank") : null;
  try {
    const id = await resolverClienteId(paciente);
    const url = pageIdToAdminPath("expediente", { clienteId: id });
    if (pestana) pestana.location.href = url;
    else window.open(url, "_blank");
    return id;
  } catch (e) {
    if (pestana) pestana.close();
    throw e;
  }
}
