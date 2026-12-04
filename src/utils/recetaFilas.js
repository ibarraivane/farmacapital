/** Renglones de la receta (UI ↔ JSON de medicamentos_prescritos / recetas_consultorio.medicamentos). */
import { cantidadASurtir } from "./recetaPosologia";

export function uidFila() {
  const c = typeof window !== "undefined" ? window.crypto : undefined;
  return c?.randomUUID?.() || `m_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

const txt = (v) => (v != null ? String(v) : "");
const numOrNull = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export function normalizarFila(m, uid = uidFila) {
  return {
    _uid: uid(),
    producto_id: m.producto_id != null ? Number(m.producto_id) : null,
    medicamento: String(m.medicamento || m.nombre || "").trim(),
    principio_activo: txt(m.principio_activo),
    marca: txt(m.marca),
    forma_farmaceutica: txt(m.forma_farmaceutica),
    concentracion: txt(m.concentracion),
    contenido: txt(m.contenido),
    precio: numOrNull(m.precio),
    caducidad_proxima: m.caducidad_proxima || null,
    cantidad: Math.max(1, Number(m.cantidad) || 1),
    cantidad_editada: m.cantidad_editada === true,
    dosis: txt(m.dosis),
    via: txt(m.via),
    frecuencia: txt(m.frecuencia),
    duracion: txt(m.duracion),
    indicaciones: txt(m.indicaciones),
    frase: txt(m.frase),
    frase_editada: m.frase_editada === true,
    alergia_confirmada: m.alergia_confirmada === true,
    surtido: m.surtido === "farmacapital" || m.surtido === "externa" ? m.surtido : "pendiente",
    stock_snapshot: m.stock_snapshot != null ? Number(m.stock_snapshot) : m.stock != null ? Number(m.stock) : null,
  };
}

/** Normaliza medicamentos_prescritos (JSON, texto legacy o array) a filas de UI. */
export function parseMedsPrescritos(mp, uid = uidFila) {
  if (!mp) return [];
  if (Array.isArray(mp)) {
    return mp.map((m) => normalizarFila(m, uid)).filter((m) => m.medicamento || m.producto_id);
  }
  if (typeof mp === "string") {
    const t = mp.trim();
    if (t.startsWith("[")) {
      try {
        const arr = JSON.parse(t);
        if (Array.isArray(arr)) return parseMedsPrescritos(arr, uid);
      } catch {
        /* texto legacy */
      }
    }
    return mp
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => normalizarFila({ medicamento: line }, uid));
  }
  return [];
}

export function serializeMeds(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map(({ _uid, ...rest }) => ({
      producto_id: rest.producto_id != null ? Number(rest.producto_id) : null,
      medicamento: String(rest.medicamento || "").trim(),
      principio_activo: txt(rest.principio_activo),
      marca: txt(rest.marca),
      forma_farmaceutica: txt(rest.forma_farmaceutica),
      concentracion: txt(rest.concentracion),
      contenido: txt(rest.contenido),
      precio: numOrNull(rest.precio),
      caducidad_proxima: rest.caducidad_proxima || null,
      cantidad: Math.max(1, Number(rest.cantidad) || 1),
      cantidad_editada: rest.cantidad_editada === true,
      dosis: txt(rest.dosis),
      via: txt(rest.via),
      frecuencia: txt(rest.frecuencia),
      duracion: txt(rest.duracion),
      indicaciones: txt(rest.indicaciones),
      frase: txt(rest.frase),
      frase_editada: rest.frase_editada === true,
      alergia_confirmada: rest.alergia_confirmada === true,
      surtido: rest.surtido === "farmacapital" || rest.surtido === "externa" ? rest.surtido : "pendiente",
      stock_snapshot: rest.stock_snapshot != null ? Number(rest.stock_snapshot) : null,
    }))
    .filter((m) => m.medicamento || m.producto_id);
}

/** Renglón nuevo desde una tarjeta del buscador (resultado de empleado_buscar_medicamento_receta). */
export function filaDesdeProducto(prod, { alergiaConfirmada = false, uid = uidFila } = {}) {
  return normalizarFila(
    {
      producto_id: prod.id,
      medicamento: prod.nombre,
      principio_activo: prod.principio_activo,
      marca: prod.marca,
      forma_farmaceutica: prod.forma_farmaceutica,
      concentracion: prod.concentracion,
      contenido: prod.contenido,
      precio: prod.precio,
      caducidad_proxima: prod.caducidad_proxima,
      cantidad: 1,
      alergia_confirmada: alergiaConfirmada,
      stock_snapshot: prod.existencia,
    },
    uid
  );
}

export function filaLibre(uid = uidFila) {
  return normalizarFila({ medicamento: "" }, uid);
}

/**
 * Parche de la fila tras cambiar posología: recalcula la cantidad a surtir si la doctora no la tocó.
 */
export function parcheCantidadAuto(fila, cambio) {
  const nueva = { ...fila, ...cambio };
  if (nueva.cantidad_editada) return cambio;
  const auto = cantidadASurtir(nueva);
  return auto != null && auto !== fila.cantidad ? { ...cambio, cantidad: auto } : cambio;
}

import { fraseIndicacion } from "./recetaPosologia";

/** Frase vigente del renglón: la que escribió la doctora o la generada por vía. */
export function fraseFila(fila) {
  if (fila?.frase_editada && String(fila.frase || "").trim()) return String(fila.frase).trim();
  return fraseIndicacion(fila || {});
}
