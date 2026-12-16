import { supabase } from "../supabase";

/**
 * Marca la receta como impresa en la base (`impresa_at`, estado «impresa»).
 * La doctora ya imprime en el consultorio; si no se marca, el mostrador la ve
 * «Por imprimir en Brother» y sale una segunda hoja.
 * No bloquea: si falla, solo avisa en consola.
 */
export async function marcarRecetaImpresa(recetaId) {
  if (!recetaId) return false;
  const tok = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("farmacapital_session_token") : null;
  if (!tok) return false;
  try {
    const { data, error } = await supabase.rpc("empleado_marcar_receta_impresa", {
      p_session_token: tok,
      p_receta_id: recetaId,
    });
    if (error) throw error;
    return data?.success !== false;
  } catch (e) {
    console.warn("[receta] marcar impresa:", e);
    return false;
  }
}
