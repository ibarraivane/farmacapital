/**
 * Reglas de pantalla del inventario del consultorio.
 * El servidor aplica el conteo, el FEFO y el gasto; aquí solo se calcula
 * lo que el médico ve antes de guardar (cantidad a pedir, semáforo, uso).
 */

export const CATEGORIAS_INSUMO = [
  { id: "proteccion", label: "Protección" },
  { id: "exploracion", label: "Exploración" },
  { id: "curacion", label: "Antisepsia y curación" },
  { id: "inyeccion", label: "Inyección y anestesia" },
  { id: "glucosa", label: "Glucosa" },
  { id: "limpieza", label: "Higiene y limpieza" },
  { id: "rpbi", label: "RPBI" },
  { id: "papeleria", label: "Papelería" },
  { id: "botiquin", label: "Botiquín de urgencias" },
];

export const FRACCIONES_CONTENEDOR = [
  { valor: 0, label: "0" },
  { valor: 0.25, label: "¼" },
  { valor: 0.5, label: "½" },
  { valor: 0.75, label: "¾" },
  { valor: 1, label: "1" },
  { valor: 2, label: "2" },
  { valor: 3, label: "3" },
];

const ETIQUETA_TIPO = {
  entrada_farmacia: "Traspaso desde farmacia",
  compra: "Compra directa",
  inicial: "Existencia inicial",
  uso: "Consumo del conteo",
  uso_procedimiento: "Procedimiento",
  abri_uno: "Abrí uno",
  merma: "Merma",
  caducado: "Caducado",
  devolucion_farmacia: "Devolución a farmacia",
  ajuste: "Ajuste",
};

export function round2(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.round(x * 100) / 100;
}

export function etiquetaCategoria(id) {
  return CATEGORIAS_INSUMO.find((c) => c.id === id)?.label || id || "Otros";
}

export function etiquetaMovimiento(tipo) {
  return ETIQUETA_TIPO[tipo] || tipo || "Movimiento";
}

/** Verde, amarillo (en o bajo el mínimo) o rojo (cero). */
export function semaforoInsumo(existencia, minimo) {
  const ex = Number(existencia) || 0;
  if (ex <= 0) return "rojo";
  if (ex <= (Number(minimo) || 0)) return "amarillo";
  return "verde";
}

/**
 * Cantidad sugerida al pedir.
 * Con máximo: máximo − existencia. Sin máximo: 2 × mínimo − existencia.
 * Botiquín (existencia fija): solo reponer hasta el mínimo.
 */
export function cantidadSugerida({ existencia, minimo, maximo, existenciaFija }) {
  const ex = Number(existencia) || 0;
  const min = Number(minimo) || 0;
  if (existenciaFija) return Math.max(0, round2(min - ex));
  if (maximo != null && maximo !== "" && Number.isFinite(Number(maximo))) {
    return Math.max(0, round2(Number(maximo) - ex));
  }
  return Math.max(0, round2(2 * min - ex));
}

/** Uso de la semana = esperado − contado. 2 y ½ → 1.5 */
export function usoDeConteo(esperado, contado) {
  return round2((Number(esperado) || 0) - (Number(contado) || 0));
}

/**
 * Solo insumos que están en una plantilla de procedimiento.
 * Se marca si el consumo de la semana supera lo que explican los
 * procedimientos más el promedio de uso. No bloquea el conteo.
 */
export function marcarRevisar({ enPlantilla, uso, usoProcedimientos, promedio }) {
  if (!enPlantilla) return false;
  const explicado = (Number(usoProcedimientos) || 0) + (Number(promedio) || 0);
  return (Number(uso) || 0) > explicado + 0.001;
}

export function botiquinIncompleto(insumo) {
  if (!insumo?.existencia_fija) return false;
  return (Number(insumo.existencia) || 0) < (Number(insumo.minimo) || 0);
}

export function caducaDentroDe(insumo, diasAviso, hoy = new Date()) {
  if (!insumo?.caducidad_proxima) return false;
  const fin = new Date(`${String(insumo.caducidad_proxima).slice(0, 10)}T12:00:00`);
  if (Number.isNaN(fin.getTime())) return false;
  const base = new Date(hoy);
  base.setHours(12, 0, 0, 0);
  const dias = Math.round((fin.getTime() - base.getTime()) / 86400000);
  return dias <= (Number(diasAviso) || 60);
}

/** Plantilla de procedimiento: conserva insumo_id y producto_id. */
export function filasPlantilla(raw) {
  let t = raw;
  if (typeof t === "string") {
    try { t = JSON.parse(t || "[]"); } catch { return []; }
  }
  if (!Array.isArray(t)) return [];
  return t.map((x) => {
    const cantidad = Math.max(1, parseInt(x?.cantidad, 10) || 1);
    if (x?.insumo_id != null && x.insumo_id !== "") {
      const insumo_id = Number(x.insumo_id);
      if (!insumo_id) return null;
      return { insumo_id, cantidad };
    }
    const producto_id = Number(x?.producto_id);
    if (!producto_id) return null;
    return { producto_id, cantidad };
  }).filter(Boolean);
}

export function agruparPorCategoria(insumos) {
  const map = new Map(CATEGORIAS_INSUMO.map((c) => [c.id, []]));
  const otros = [];
  for (const row of insumos || []) {
    if (map.has(row.categoria)) map.get(row.categoria).push(row);
    else otros.push(row);
  }
  const grupos = CATEGORIAS_INSUMO
    .map((c) => ({ ...c, items: map.get(c.id) || [] }))
    .filter((c) => c.items.length > 0);
  if (otros.length) grupos.push({ id: "otros", label: "Otros", items: otros });
  return grupos;
}

export function fieldStyleInsumo() {
  return {
    width: "100%",
    padding: "8px 11px",
    borderRadius: 7,
    border: "1px solid #e2e8f0",
    background: "#ffffff",
    color: "#0f172a",
    WebkitTextFillColor: "#0f172a",
    caretColor: "#0f172a",
    colorScheme: "light",
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "inherit",
  };
}
