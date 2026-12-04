/** Chips de indicaciones rápidas y «Repetir receta». */

export const INDICACIONES_RAPIDAS = {
  frecuencia: ["c/6 h", "c/8 h", "c/12 h", "c/24 h", "dosis única", "si hay dolor"],
  duracion: ["3 días", "5 días", "7 días", "10 días", "14 días", "tratamiento continuo"],
  indicaciones: ["con alimentos", "en ayunas", "con abundante agua", "antes de dormir", "no suspender"],
};

/** Aplica o quita un chip. En «indicaciones» se acumulan; en los demás reemplaza. */
export function aplicarChip(row, campo, valor) {
  const actual = String(row?.[campo] || "").trim();
  if (campo === "indicaciones") {
    const partes = actual ? actual.split(/\s*[;,]\s*/).filter(Boolean) : [];
    const i = partes.findIndex((p) => p.toLowerCase() === valor.toLowerCase());
    if (i >= 0) partes.splice(i, 1);
    else partes.push(valor);
    return { [campo]: partes.join(", ") };
  }
  return { [campo]: actual.toLowerCase() === valor.toLowerCase() ? "" : valor };
}

export function chipActivo(row, campo, valor) {
  const actual = String(row?.[campo] || "").trim().toLowerCase();
  if (campo === "indicaciones") {
    return actual
      .split(/\s*[;,]\s*/)
      .filter(Boolean)
      .includes(valor.toLowerCase());
  }
  return actual === valor.toLowerCase();
}

/**
 * Filas de UI desde una receta anterior. Productos controlados no se repiten.
 * La existencia se vuelve a consultar al agregarlos; aquí queda en pendiente.
 */
export function filasDesdeReceta(medicamentos, uid) {
  return (Array.isArray(medicamentos) ? medicamentos : [])
    .map((m) => ({
      _uid: uid(),
      producto_id: m.producto_id != null ? Number(m.producto_id) : null,
      medicamento: String(m.medicamento || m.nombre || "").trim(),
      cantidad: Math.max(1, Number(m.cantidad) || 1),
      dosis: m.dosis != null ? String(m.dosis) : "",
      via: m.via != null ? String(m.via) : "",
      frecuencia: m.frecuencia != null ? String(m.frecuencia) : "",
      duracion: m.duracion != null ? String(m.duracion) : "",
      indicaciones: m.indicaciones != null ? String(m.indicaciones) : "",
      surtido: "pendiente",
      stock_snapshot: null,
    }))
    .filter((m) => m.medicamento || m.producto_id);
}
