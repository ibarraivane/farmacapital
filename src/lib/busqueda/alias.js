import { setAliasBusqueda } from "./normalizar";

/**
 * Carga busqueda_alias (RPC empleado_listar_busqueda_alias) y la aplica al
 * buscador del front. Si el SQL de la fase 2 aún no está aplicado, el buscador
 * sigue con sus reglas internas: nunca debe tumbar la carga del catálogo, pero el
 * fallo se registra en consola (un STABLE mal puesto dio 405 y pasó meses callado).
 */
export async function cargarAliasBusqueda(supabase, sessionToken) {
  if (!sessionToken || !supabase) return null;
  try {
    const { data, error } = await supabase.rpc("empleado_listar_busqueda_alias", {
      p_session_token: sessionToken,
    });
    if (error || !Array.isArray(data)) {
      console.error("[buscador] No se pudieron cargar los sinónimos (empleado_listar_busqueda_alias):", error || "respuesta inesperada");
      return null;
    }
    setAliasBusqueda(data);
    return data;
  } catch (e) {
    console.error("[buscador] No se pudieron cargar los sinónimos:", e);
    return null;
  }
}
