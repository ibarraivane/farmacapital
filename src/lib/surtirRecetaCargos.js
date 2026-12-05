/**
 * Al surtir una receta en POS, anexar procedimientos pendientes de la misma cita.
 */

export function cargosProcedimientoPendientes(cargos) {
  return (Array.isArray(cargos) ? cargos : []).filter(
    (g) => g && String(g.estado || "") === "pendiente" && (g.tipo == null || g.tipo === "procedimiento")
  );
}

/** Busca la fila de «citas por cobrar» que corresponde a la receta (cita_id o teléfono). */
export function encontrarCitaCargosParaReceta(citasCargos, rxRow) {
  if (!rxRow) return null;
  const list = Array.isArray(citasCargos) ? citasCargos : [];
  if (rxRow.cita_id != null && rxRow.cita_id !== "") {
    const hit = list.find((c) => String(c.cita_id) === String(rxRow.cita_id));
    if (hit) return hit;
  }
  const tel = String(rxRow.paciente_telefono || "").replace(/\D/g, "");
  if (tel.length < 10) return null;
  const ult10 = tel.slice(-10);
  return (
    list.find((c) => {
      const ct = String(c.telefono || "").replace(/\D/g, "");
      return ct.length >= 10 && ct.endsWith(ult10);
    }) || null
  );
}

export function totalCargos(cargos) {
  return cargosProcedimientoPendientes(cargos).reduce((s, g) => s + (Number(g.precio) || 0), 0);
}

/**
 * Procedimientos pendientes ligados a una receta en cola (para avisar el total al paciente).
 * @returns {{ cargos: object[], total: number }}
 */
export function procedimientosPendientesDeReceta(citasCargos, rxRow) {
  const fila = encontrarCitaCargosParaReceta(citasCargos, rxRow);
  if (!fila) return { cargos: [], total: 0 };
  const cargos = cargosProcedimientoPendientes(
    (fila.cargos || []).map((g) => ({
      ...g,
      estado: g.estado || "pendiente",
      tipo: g.tipo || "procedimiento",
    }))
  );
  return { cargos, total: totalCargos(cargos) };
}
