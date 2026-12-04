/**
 * Buscador de medicamentos de la receta (resultado de empleado_buscar_medicamento_receta).
 * Agrupa por principio activo y marca disponibilidad con la existencia real de anaquel.
 */
import { disponibilidadDeStock } from "./recetaDisponibilidad";

export const MSG_CONTROLADO = "Requiere receta especial con código de barras";
export const SIN_PRINCIPIO = "Otros productos";

export function esControlado(item) {
  return item?.controlado === true;
}

export function textoAlergiaProducto(item) {
  return [item?.nombre, item?.principio_activo].filter(Boolean).join(" ");
}

export function disponibilidadResultado(item) {
  if (item?.bajo_pedido && !(Number(item?.existencia) > 0)) {
    return { tone: "mid", short: "Bajo pedido", hay: false, vendemos: true };
  }
  const d = disponibilidadDeStock(item?.existencia);
  return { tone: d.tone, short: d.hay ? d.short : "Sin stock", hay: d.hay, vendemos: d.vendemos };
}

function claveGrupo(item) {
  const p = String(item?.principio_activo || "").trim();
  return p ? p.toLowerCase() : "";
}

/**
 * @returns {{ principio: string, items: object[] }[]} grupos con principio primero (orden de aparición),
 * «Otros productos» al final; dentro de cada grupo, lo que hay en mostrador va antes.
 */
export function agruparPorPrincipio(items) {
  const grupos = new Map();
  const orden = [];
  for (const it of Array.isArray(items) ? items : []) {
    const k = claveGrupo(it);
    if (!grupos.has(k)) {
      grupos.set(k, {
        principio: k ? String(it.principio_activo).trim() : SIN_PRINCIPIO,
        items: [],
      });
      orden.push(k);
    }
    grupos.get(k).items.push(it);
  }
  const lista = orden.map((k) => grupos.get(k));
  for (const g of lista) {
    g.items = g.items
      .map((it, i) => ({ it, i }))
      .sort((a, b) => {
        const ha = disponibilidadResultado(a.it).hay ? 0 : 1;
        const hb = disponibilidadResultado(b.it).hay ? 0 : 1;
        return ha - hb || a.i - b.i;
      })
      .map((x) => x.it);
  }
  const sinPrincipio = lista.filter((g) => g.principio === SIN_PRINCIPIO);
  const conPrincipio = lista.filter((g) => g.principio !== SIN_PRINCIPIO);
  return [...conPrincipio, ...sinPrincipio];
}

export function subtituloResultado(item) {
  return [item?.concentracion, item?.forma_farmaceutica, item?.presentacion, item?.marca]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(" · ");
}
