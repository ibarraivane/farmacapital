/** Borrador de receta libre en sessionStorage (sobrevive al cambiar de módulo). */

export const CLAVE_BORRADOR_RECETA_LIBRE = "farmacapital_receta_libre_borrador";

const pacienteVacio = () => ({
  nombre: "",
  telefono: "",
  edad: "",
  sexo: "",
  peso: "",
  alergias: "",
});

export function borradorVacio() {
  return {
    paciente: pacienteVacio(),
    diagnostico: "",
    indicGen: "",
    medsRows: [],
    medicoId: "",
    firmaDataUrl: "",
    editUid: null,
  };
}

export function leerBorradorRecetaLibre() {
  try {
    const raw = sessionStorage.getItem(CLAVE_BORRADOR_RECETA_LIBRE);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    return {
      ...borradorVacio(),
      ...p,
      paciente: { ...pacienteVacio(), ...(p.paciente || {}) },
      medsRows: Array.isArray(p.medsRows) ? p.medsRows : [],
    };
  } catch {
    return null;
  }
}

export function guardarBorradorRecetaLibre(estado) {
  try {
    sessionStorage.setItem(
      CLAVE_BORRADOR_RECETA_LIBRE,
      JSON.stringify({
        paciente: estado.paciente || pacienteVacio(),
        diagnostico: estado.diagnostico || "",
        indicGen: estado.indicGen || "",
        medsRows: Array.isArray(estado.medsRows) ? estado.medsRows : [],
        medicoId: estado.medicoId || "",
        firmaDataUrl: estado.firmaDataUrl || "",
        editUid: estado.editUid || null,
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function borrarBorradorRecetaLibre() {
  try {
    sessionStorage.removeItem(CLAVE_BORRADOR_RECETA_LIBRE);
  } catch {
    /* noop */
  }
}

/** Resumen corto de un renglón ya confirmado. */
export function resumenFilaMedicamento(row) {
  const nombre = String(row?.medicamento || "").trim() || "Sin nombre";
  const partes = [row?.dosis, row?.frecuencia, row?.duracion]
    .map((x) => String(x || "").trim())
    .filter(Boolean);
  return { nombre, detalle: partes.join(" · ") || "Sin posología" };
}

export function filaListaParaConfirmar(row) {
  return Boolean(String(row?.medicamento || "").trim());
}
