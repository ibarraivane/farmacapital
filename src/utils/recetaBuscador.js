/**
 * Buscador de medicamentos de la receta (resultado de empleado_buscar_medicamento_receta).
 * Agrupa por principio activo y marca disponibilidad con la existencia real de anaquel.
 */
import { disponibilidadDeStock } from "./recetaDisponibilidad";

export const MSG_CONTROLADO = "Requiere receta especial con código de barras";
/**
 * Grupo de fichas sin `principio_activo` (ni `grupo` del servidor).
 * Es válido: vendas, gasas y material de curación no llevan principio.
 * El principio activo no es obligatorio para recetar.
 */
export const SIN_PRINCIPIO = "Materiales y sin principio";

export function esControlado(item) {
  return item?.controlado === true;
}

/** Compara nombre/marca vs clave de grupo sin acentos. */
export function normClaveBusqueda(t) {
  return String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Si la ficha no trae principio/grupo, intenta unirse a un grupo ya presente
 * cuando el nombre (o marca) contiene esa clave — fichas incompletas que sí son
 * del mismo medicamento.
 */
export function claveGrupoSugerida(item, clavesConPrincipio) {
  const propia = (() => {
    const g = String(item?.grupo || "").trim();
    if (g) return g.toLowerCase();
    const p = String(item?.principio_activo || "").trim();
    return p ? p.toLowerCase() : "";
  })();
  if (propia) return propia;
  const haystack = normClaveBusqueda([item?.nombre, item?.marca, item?.presentacion].filter(Boolean).join(" "));
  if (!haystack) return "";
  let best = "";
  for (const k of clavesConPrincipio || []) {
    const ck = normClaveBusqueda(k);
    if (!ck || ck.length < 4) continue;
    if (haystack.includes(ck) && ck.length >= best.length) best = String(k).toLowerCase();
  }
  return best;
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

const RE_DOSIS =
  /\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|gr|g|ml|l|ui|meq|%)(?:\s*\/\s*\d*(?:[.,]\d+)?\s*(?:mg|mcg|gr|g|ml|dl|l))?(?![a-záéíóúñ])/gi;

/**
 * «Albendazol 200 mg» → «Albendazol». La dosis va en la tarjeta, no en el título del grupo
 * (el servidor ya agrupa sin dosis con fn_grupo_principio_activo).
 */
export function quitarDosis(t) {
  const original = String(t || "").trim();
  const s = original
    .replace(RE_DOSIS, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/[\s,;./+-]+$/, "")
    .trim();
  return s || original;
}

/** Principio activo sin dosis y en oración, para la etiqueta de una tarjeta de alternativa. */
export function etiquetaPrincipio(item) {
  const p = quitarDosis(item?.principio_activo);
  return p ? oracionCapitalizada(p) : "";
}

/** Primera forma bien escrita del grupo (con acentos, no toda en mayúsculas), en oración. */
export function etiquetaGrupo(items) {
  const nombres = (Array.isArray(items) ? items : [])
    .map((it) => quitarDosis(it?.principio_activo))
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
/** La línea quieta del buscador, antes de escribir. Más corto que el sello de la tarjeta. */
export const DIAS_LINEA_POR_CADUCAR = 90;

const FORMAS_LINEA_CADUCAR = /tableta|capsul|jarabe|soluci|suspens|gota|ampoll|pastilla|supositorio|ovulo|inhal/;
const NO_ES_MEDICAMENTO = /desodor|antitranspir|talco|shampoo|champ[uú]|leche|pasta dental|bebida|cera capilar|agua micelar/;

export function mesCaducidadCorto(iso) {
  const f = parseFechaIso(iso);
  return f ? MESES_CORTOS[f.m - 1] : "";
}

export function nombreCortoPorCaducar(item) {
  let s = String(item?.nombre || item?.marca || "").trim();
  s = s.replace(/\s+c\/\d+.*$/i, "").replace(/\s+\d+(?:[.,]\d+)?\s*ml\b.*$/i, "").replace(/\s{2,}/g, " ").trim();
  if (s.length > 28) s = `${s.slice(0, 26).trim()}…`;
  return s;
}

function cabeEnLineaPorCaducar(item) {
  const blob = [item?.nombre, item?.marca, item?.forma_farmaceutica, item?.principio_activo].join(" ").toLowerCase();
  if (NO_ES_MEDICAMENTO.test(blob)) return false;
  if (item?.requiere_receta || item?.controlado) return true;
  return FORMAS_LINEA_CADUCAR.test(String(item?.forma_farmaceutica || "").toLowerCase());
}

/** Todos los medicamentos con existencia que vencen dentro de 90 días. */
export function sugerenciasPorCaducar(items, { dias = DIAS_LINEA_POR_CADUCAR } = {}) {
  const vistos = new Set();
  const lista = (Array.isArray(items) ? items : [])
    .filter((it) => {
      const n = Number(it?.dias_para_vencer);
      const ex = Number(it?.existencia ?? it?.existencia_vigente ?? 0);
      return ex > 0 && Number.isFinite(n) && n >= 0 && n <= dias && it?.caducidad_proxima && cabeEnLineaPorCaducar(it);
    })
    .sort((a, b) => Number(a.dias_para_vencer) - Number(b.dias_para_vencer) || Number(a.id) - Number(b.id));
  const out = [];
  for (const it of lista) {
    if (vistos.has(it.id)) continue;
    vistos.add(it.id);
    out.push({ ...it, etiqueta: nombreCortoPorCaducar(it), mes: mesCaducidadCorto(it.caducidad_proxima) });
  }
  return out;
}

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
 * @returns {{ clave: string, principio: string, items: object[], presentaciones: number, vencenPronto: number, formas: string[], sinPrincipioCatalogo?: boolean }[]}
 * Respeta el orden del servidor. Los sin principio que coinciden por nombre se
 * pegan al grupo existente; el resto (venda, gasa, etc.) queda al final como
 * «Materiales y sin principio» — recetar sin principio activo está permitido.
 */
export function agruparPorPrincipio(items) {
  const listaIn = Array.isArray(items) ? items : [];
  const clavesConPrincipio = [];
  for (const it of listaIn) {
    const k = claveGrupo(it);
    if (k && !clavesConPrincipio.includes(k)) clavesConPrincipio.push(k);
  }
  const grupos = new Map();
  const orden = [];
  for (const it of listaIn) {
    let k = claveGrupo(it);
    if (!k) k = claveGrupoSugerida(it, clavesConPrincipio);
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
    const sinPrincipioCatalogo = !k;
    return {
      clave: k,
      principio: sinPrincipioCatalogo ? SIN_PRINCIPIO : etiquetaGrupo(items2),
      items: items2,
      presentaciones: items2.length,
      vencenPronto: items2.filter((it) => etiquetaCaducidad(it).tipo === "usar_primero").length,
      formas,
      sinPrincipioCatalogo,
    };
  });
  const sinPrincipio = lista.filter((g) => g.sinPrincipioCatalogo);
  const conPrincipio = lista.filter((g) => !g.sinPrincipioCatalogo);
  return [...conPrincipio, ...sinPrincipio];
}

export const NOTA_MISMA_CLASE =
  "No es el mismo medicamento: la dosis y las indicaciones cambian. La elección es del médico.";
export const NOTA_COMBINADOS = "Vienen combinados con otro principio activo.";

/**
 * Secciones de alternativas bajo el grupo elegido (empleado_alternativas_medicamento_receta).
 * @param {{ clase?: {atc:string,nombre:string}|null, combinados?: object[], misma_clase?: object[] }} data
 * @param {{ principio?: string, excluirIds?: (number|string)[] }} [opts]
 * @returns {{ tipo: "combinado"|"misma_clase", titulo: string, clase: string|null, nota: string, items: object[] }[]}
 */
export function seccionesAlternativas(data, { principio = "", excluirIds = [] } = {}) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const fuera = new Set((excluirIds || []).map(Number));
  const limpia = (arr) =>
    (Array.isArray(arr) ? arr : []).filter((it) => it && it.id != null && !fuera.has(Number(it.id)));
  const nombre = String(principio || "").trim();
  const enTexto = nombre && !esTodoMayusculas(nombre) ? nombre.charAt(0).toLowerCase() + nombre.slice(1) : nombre.toLowerCase();
  const out = [];
  const combinados = limpia(data.combinados);
  if (combinados.length) {
    out.push({
      tipo: "combinado",
      titulo: enTexto ? `También contienen ${enTexto}` : "También lo contienen",
      clase: null,
      nota: NOTA_COMBINADOS,
      items: combinados,
    });
  }
  const clase = data.clase && String(data.clase.nombre || "").trim() ? String(data.clase.nombre).trim() : null;
  const misma = clase ? limpia(data.misma_clase) : [];
  if (misma.length) {
    out.push({
      tipo: "misma_clase",
      titulo: "Otras opciones de la misma clase",
      clase,
      nota: NOTA_MISMA_CLASE,
      items: misma,
    });
  }
  return out;
}

/** El grupo elegido no tiene existencia, pero alguna alternativa sí. */
export function hayAlternativaConExistencia(itemsGrupo, secciones) {
  const sinExistencia = (Array.isArray(itemsGrupo) ? itemsGrupo : []).every((it) => !(Number(it?.existencia) > 0));
  if (!sinExistencia) return false;
  return (secciones || []).some((s) => s.items.some((it) => Number(it?.existencia) > 0));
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
