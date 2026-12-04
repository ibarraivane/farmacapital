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

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

function claveGrupo(item) {
  const g = String(item?.grupo || "").trim();
  if (g) return g.toLowerCase();
  const p = String(item?.principio_activo || "").trim();
  return p ? p.toLowerCase() : "";
}

function esTodoMayusculas(t) {
  return t === t.toUpperCase() && t !== t.toLowerCase();
}

/** «AMOXICILINA / ÁCIDO CLAVULÁNICO» → «Amoxicilina / ácido clavulánico». */
export function oracionCapitalizada(t) {
  const s = String(t || "").trim().toLowerCase();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Primera forma bien escrita del grupo (con acentos, no toda en mayúsculas), en oración. */
export function etiquetaGrupo(items) {
  const nombres = (Array.isArray(items) ? items : [])
    .map((it) => String(it?.principio_activo || "").trim())
    .filter(Boolean);
  if (!nombres.length) return SIN_PRINCIPIO;
  const conAcento = nombres.find((n) => /[áéíóúñü]/i.test(n) && !esTodoMayusculas(n));
  const mixta = nombres.find((n) => !esTodoMayusculas(n));
  const elegida = conAcento || mixta || nombres.find((n) => /[áéíóúñü]/i.test(n)) || nombres[0];
  return oracionCapitalizada(elegida);
}

function parseFechaIso(iso) {
  const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

export function fechaCaducidadCorta(iso) {
  const f = parseFechaIso(iso);
  if (!f) return "";
  return `${MESES_CORTOS[f.m - 1]} ${f.y}`;
}

export function fechaCaducidadLarga(iso) {
  const f = parseFechaIso(iso);
  if (!f) return "";
  return `${f.d} ${MESES_CORTOS[f.m - 1]} ${f.y}`;
}

export const DIAS_USAR_PRIMERO = 180;

/**
 * Etiqueta de caducidad de la tarjeta (§2.3).
 * @returns {{ tipo: "usar_primero"|"normal"|"sin_fecha", texto: string, etiqueta: string|null }}
 */
export function etiquetaCaducidad(item) {
  const iso = item?.caducidad_proxima;
  const dias = item?.dias_para_vencer;
  if (!iso) return { tipo: "sin_fecha", texto: "Sin fecha de caducidad", etiqueta: null };
  const n = Number(dias);
  if (Number.isFinite(n) && n <= DIAS_USAR_PRIMERO) {
    const cuando = n <= 0 ? "vence hoy" : n === 1 ? "en 1 día" : `en ${n} días`;
    return { tipo: "usar_primero", texto: `Vence ${fechaCaducidadLarga(iso)} · ${cuando}`, etiqueta: "USAR PRIMERO" };
  }
  return { tipo: "normal", texto: `Vence ${fechaCaducidadCorta(iso)}`, etiqueta: null };
}

export function textoContenido(item) {
  const c = String(item?.contenido || "").trim();
  return c || "Contenido sin capturar";
}

/** «Concentración · forma» de la tarjeta. */
export function lineaConcentracionForma(item) {
  return [item?.concentracion, item?.forma_farmaceutica]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(" · ");
}

/**
 * @returns {{ clave: string, principio: string, items: object[], presentaciones: number, vencenPronto: number, formas: string[] }[]}
 * Respeta el orden del servidor (grupos por relevancia; dentro de cada grupo, por caducidad). «Otros productos» al final.
 */
export function agruparPorPrincipio(items) {
  const grupos = new Map();
  const orden = [];
  for (const it of Array.isArray(items) ? items : []) {
    const k = claveGrupo(it);
    if (!grupos.has(k)) {
      grupos.set(k, { clave: k, items: [] });
      orden.push(k);
    }
    grupos.get(k).items.push(it);
  }
  const lista = orden.map((k) => {
    const g = grupos.get(k);
    const hayNuevo = g.items.some((it) => it?.grupo != null);
    const items2 = hayNuevo
      ? g.items
      : g.items
          .map((it, i) => ({ it, i }))
          .sort((a, b) => {
            const ha = disponibilidadResultado(a.it).hay ? 0 : 1;
            const hb = disponibilidadResultado(b.it).hay ? 0 : 1;
            return ha - hb || a.i - b.i;
          })
          .map((x) => x.it);
    const formas = [];
    for (const it of items2) {
      const f = String(it?.forma_farmaceutica || "").trim();
      if (f && !formas.some((x) => x.toLowerCase() === f.toLowerCase())) formas.push(f);
    }
    return {
      clave: k,
      principio: k ? etiquetaGrupo(items2) : SIN_PRINCIPIO,
      items: items2,
      presentaciones: items2.length,
      vencenPronto: items2.filter((it) => etiquetaCaducidad(it).tipo === "usar_primero").length,
      formas,
    };
  });
  const sinPrincipio = lista.filter((g) => g.principio === SIN_PRINCIPIO);
  const conPrincipio = lista.filter((g) => g.principio !== SIN_PRINCIPIO);
  return [...conPrincipio, ...sinPrincipio];
}

/**
 * Aviso §2.4: el lote que se surtiría vence antes de terminar el tratamiento (+7 días de margen).
 * Es una advertencia, no un bloqueo.
 * @param {{caducidad_proxima?:string}} item
 * @param {number|null} duracionDias
 * @param {Date} [hoy]
 * @returns {string} mensaje o ""
 */
export function avisoCaducidadVsDuracion(item, duracionDias, hoy = new Date()) {
  const iso = item?.caducidad_proxima;
  const dias = Number(duracionDias);
  const f = parseFechaIso(iso);
  if (!f || !Number.isFinite(dias) || dias <= 0) return "";
  const cad = Date.UTC(f.y, f.m - 1, f.d);
  const base = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const limite = base + (dias + 7) * 86400000;
  if (cad >= limite) return "";
  const dm = `${f.d} ${MESES_CORTOS[f.m - 1]}`;
  return `Este lote vence el ${dm}, antes de terminar el tratamiento. Elige otra presentación.`;
}

export function subtituloResultado(item) {
  return [item?.concentracion, item?.forma_farmaceutica, item?.presentacion, item?.marca]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(" · ");
}
