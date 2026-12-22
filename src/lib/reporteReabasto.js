/**
 * Reporte de agotados / stock bajo y a qué surtidor pedir (mejor precio).
 *
 * Destino = la opción más barata entre listas B2B (Levic, Exprezo…)
 * y la última compra con nombre (El Surtidor, Farma City, Equilibrio…).
 */

import { esServicio } from "./servicioSalud";
import { opcionesTiendaCompra, fmtPrecioRef } from "./preciosReferencia";
import { normalizeProveedorCompra, parseCostoTicket, proveedorCompraVisible } from "./ultimaCompra";
import { claveSustancia, clasificarRelacionProducto } from "../utils/equivalentesPos";

export const STOCK_MIN_DEFAULT = 5;
export const NIVELES_PEDIDO = ["AGOTADO", "CRÍTICO", "BAJO"];
export const ORDEN_URGENCIA = { AGOTADO: 0, CRÍTICO: 1, BAJO: 2, PRONTO: 3 };

const FUENTE_POR_SURTIDOR = {
  Levic: "levic",
  Exprezo: "exprezo",
  Nadro: "nadro",
  Marzam: "marzam",
  Farmalive: "farmalive",
  Scorpion: "scorpion",
  "El Surtidor": "surtidor:el_surtidor",
  "Farma City": "farmacity",
  Equilibrio: "surtidor:equilibrio",
  "Bodega F-42": "surtidor:bodega_f42",
  IFC: "surtidor:ifc",
  "Farma MX": "surtidor:farma_mx",
  "Farma Mayoreo": "surtidor:farma_mayoreo",
};

export function stockDe(p) {
  const cajas = Number(p?.stock_peps ?? p?.stock) || 0;
  if (cajas > 0) return cajas;
  // Caja ya abierta: hay piezas o blisters → no es “agotado” (0).
  // Devolvemos 1 (= hay mercancía), no las 40 tabletas como si fueran 40 cajas.
  if ((Number(p?.stock_unidades) || 0) > 0) return 1;
  if ((Number(p?.stock_blisters) || 0) > 0) return 1;
  return 0;
}

function normCampoCompra(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Mismo nombre en pantalla, aunque el precio y el SKU cambien. */
export function claveNombreVisible(p) {
  return normCampoCompra(p?.nombre);
}

/**
 * Lo que se compra junto: mismo nombre, misma presentación, misma dosis y misma forma.
 * Otra presentación o otra dosis es otro hueco de anaquel, aunque el nombre se vea igual.
 */
export function claveIdentidadCompra(p) {
  return [
    claveNombreVisible(p),
    normCampoCompra(p?.presentacion),
    normCampoCompra(p?.concentracion),
    normCampoCompra(p?.forma_farmaceutica),
  ].join("\u0001");
}

/**
 * Suma el stock de cada producto igual. No cuenta vitrina bajo pedido ni inactivos.
 * principalId = el código con más piezas (si empatan, el id menor): ese es el que se pide.
 */
export function stockVisiblePorIdentidad(productos) {
  const map = new Map();
  for (const p of productos || []) {
    if (p?.activo === false || p?.bajo_pedido === true || esServicio(p)) continue;
    if (!claveNombreVisible(p)) continue;
    const key = claveIdentidadCompra(p);
    const s = Math.max(0, stockDe(p));
    const g = map.get(key);
    if (!g) {
      map.set(key, { total: s, principalId: p.id, principalStock: s, n: 1 });
      continue;
    }
    g.total += s;
    g.n += 1;
    const mejor = s > g.principalStock
      || (s === g.principalStock && String(p.id) < String(g.principalId));
    if (mejor) {
      g.principalStock = s;
      g.principalId = p.id;
    }
  }
  return map;
}

/** Otro código de la misma presentación ya entra al pedido. Este no se vuelve a comprar. */
export function esCodigoRepetido(p, stockPorIdentidad) {
  if (!stockPorIdentidad) return false;
  const g = stockPorIdentidad.get(claveIdentidadCompra(p));
  if (!g || g.n < 2) return false;
  return String(g.principalId) !== String(p.id);
}

/** Piezas que hay de esa presentación, sumando los códigos repetidos. */
export function stockParaComprar(p, stockPorIdentidad) {
  if (!stockPorIdentidad) return stockDe(p);
  const g = stockPorIdentidad.get(claveIdentidadCompra(p));
  return g ? g.total : stockDe(p);
}

export function stockMinimoEfectivo(p) {
  return Number(p?.stock_minimo) > 0 ? Number(p.stock_minimo) : STOCK_MIN_DEFAULT;
}

/** Filas del dashboard / badge: vitrina bajo pedido no es hueco de anaquel. */
export function filasAlertaStockAnaquel(rows) {
  return (Array.isArray(rows) ? rows : []).filter((p) => p?.bajo_pedido !== true && !esServicio(p));
}

/** Índice sustancia → productos con piezas (activos, no bajo pedido, no servicio). */
export function indiceSustanciaConStock(productos, stockPorIdentidad) {
  const map = new Map();
  for (const p of productos || []) {
    if (p?.activo === false || p?.bajo_pedido === true || esServicio(p)) continue;
    const k = claveSustancia(p);
    if (!k) continue;
    const piezas = stockParaComprar(p, stockPorIdentidad);
    if (piezas <= 0) continue;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push({ p, piezas });
  }
  return map;
}

export function coberturaAgotado(p, indice) {
  const k = claveSustancia(p);
  const cands = (k && indice.get(k)) || [];
  const sust = cands
    .filter((c) => String(c.p.id) !== String(p.id))
    .map((c) => ({ id: c.p.id, nombre: c.p.nombre, piezas: c.piezas, relacion: clasificarRelacionProducto(c.p, p) }))
    .filter((c) => c.relacion !== "ninguna")
    .sort((a, b) => (a.relacion === "otra_forma") - (b.relacion === "otra_forma") || b.piezas - a.piezas);
  // Otra caja (C/14 vs C/30) u otra dosis no tapan el hueco: el cliente pide esa presentación.
  const exactos = sust.filter((s) => s.relacion === "misma_configuracion");
  return {
    nivel: exactos.length ? "cubierto" : sust.length ? "otra_dosis" : "sin_sustituto",
    sustitutos: sust.slice(0, 4),
    piezasEquivalentes: exactos.reduce((a, s) => a + s.piezas, 0),
  };
}

/**
 * senal = [tuvo_lote, ventas_90d, ultima_venta] de empleado_senales_compra.
 * Devuelve: "comprar" | "cubierto" | "nunca_surtido" | "no_resurtir" | null (no está agotado)
 */
export function estadoAgotado(p, { stockPorIdentidad, indice, senal } = {}) {
  if (p?.activo === false || p?.bajo_pedido === true || esServicio(p)) return null;
  if (esCodigoRepetido(p, stockPorIdentidad)) return null;
  if (stockParaComprar(p, stockPorIdentidad) > 0) return null;
  if (p.no_resurtir) return "no_resurtir";
  const [tuvoLote, v90] = senal || [false, 0];
  if (!tuvoLote && !(v90 > 0)) return "nunca_surtido";
  // Si este SKU se vendió, el hueco sigue en Agotados: el equivalente no reemplaza
  // lo que el cliente pidió (Ardosons en 0 aunque haya Veratrin).
  const vendido = (Number(v90) || 0) > 0;
  if (!p.siempre_tener && !vendido && coberturaAgotado(p, indice).nivel === "cubierto") return "cubierto";
  return "comprar";
}

/**
 * opts.senales: Map|object id → [tuvo_lote, ventas_90d, ultima_venta]
 * opts.indice: índice sustancia (si falta se arma aquí).
 * Si no hay senales, se asume [true, 1] (mejor mostrar de más).
 */
export function nivelStockUrgencia(p, stockPorIdentidad, opts = {}) {
  // Bajo pedido no es hueco de anaquel: nunca entra a agotados / stock bajo / pedir.
  if (p?.bajo_pedido === true || esServicio(p)) return null;
  // Mismo nombre con otra dosis o presentación se juzga solo. El código repetido no.
  if (esCodigoRepetido(p, stockPorIdentidad)) return null;
  if (p?.no_resurtir) return null;
  const min = stockMinimoEfectivo(p);
  const stock = stockParaComprar(p, stockPorIdentidad);
  const pct = min > 0 ? stock / min : 0;
  if (stock === 0) {
    const indice = opts.indice || indiceSustanciaConStock([], stockPorIdentidad);
    const senales = opts.senales;
    let senal = [true, 1];
    if (senales) {
      const raw = typeof senales.get === "function" ? senales.get(String(p.id)) ?? senales.get(p.id) : senales[p.id] ?? senales[String(p.id)];
      senal = raw || [true, 1];
    }
    const est = estadoAgotado(p, { stockPorIdentidad, indice, senal });
    return est === "comprar" ? "AGOTADO" : null;
  }
  if (pct <= 0.5) return "CRÍTICO";
  if (pct <= 1) return "BAJO";
  if (pct <= 1.5) return "PRONTO";
  return null;
}

export function estiloUrgencia(nivel, C) {
  if (nivel === "AGOTADO") return { nivel, col: C.red, bg: C.redDim, icon: "🚨" };
  if (nivel === "CRÍTICO") return { nivel, col: C.red, bg: C.redDim, icon: "🔴" };
  if (nivel === "BAJO") return { nivel, col: C.amber, bg: C.amberDim, icon: "🟡" };
  if (nivel === "PRONTO") return { nivel, col: "#0891b2", bg: "#cffafe", icon: "🔵" };
  return { nivel: "OK", col: C.textMid, bg: C.cardDark, icon: "·" };
}

export function cantidadSugerida(p, stockOverride) {
  const min = stockMinimoEfectivo(p);
  const stock = stockOverride == null ? stockDe(p) : Number(stockOverride) || 0;
  const base = Math.max(min * 3 - stock, 0);
  return Math.max(base, 1);
}

export function idFuenteSurtidor(nombre) {
  const n = normalizeProveedorCompra(nombre);
  if (!n) return null;
  if (FUENTE_POR_SURTIDOR[n]) return FUENTE_POR_SURTIDOR[n];
  return `surtidor:${n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
}

/** Lista B2B y ticket Cityfarma son la misma tienda física. */
export const DESTINO_COMPRA_CANONICO = {
  "surtidor:farma_city": "farmacity",
};

export function destCanonicoCompra(fuenteId) {
  return DESTINO_COMPRA_CANONICO[fuenteId] || fuenteId;
}

export function esFamiliaSurtidor(fuenteId) {
  const id = destCanonicoCompra(fuenteId);
  return id === "farmacity" || String(id || "").startsWith("surtidor:");
}

function labelDestinoCompra(fuenteId, fallback) {
  const id = destCanonicoCompra(fuenteId);
  if (id === "farmacity") return "Farma City";
  return fallback || id;
}

export function opcionesPedidoProducto(refsMap, meta = {}) {
  const byFuente = new Map();
  for (const t of opcionesTiendaCompra(refsMap)) {
    const fuente = destCanonicoCompra(t.fuente);
    const row = {
      ...t,
      fuente,
      label: labelDestinoCompra(fuente, t.label),
    };
    const prev = byFuente.get(fuente);
    if (!prev || row.precio < prev.precio) byFuente.set(fuente, row);
  }

  const quien = proveedorCompraVisible(meta.proveedor || meta.nombre_fuente);
  const precio = parseCostoTicket(meta.precio ?? meta.costo);
  if (quien && precio) {
    const fuente = destCanonicoCompra(idFuenteSurtidor(quien));
    const existing = byFuente.get(fuente);
    if (existing) {
      if (precio < existing.precio - 0.005) existing.precio = precio;
    } else {
      byFuente.set(fuente, {
        fuente,
        label: labelDestinoCompra(fuente, quien),
        precio,
        esSurtidorTicket: true,
      });
    }
  }
  return [...byFuente.values()]
    .filter((t) => t?.fuente && Number(t.precio) > 0)
    .sort((a, b) => a.precio - b.precio);
}

export function calcMejorTiendaPedido(refsMap, meta = {}) {
  const opciones = opcionesPedidoProducto(refsMap, meta);
  if (!opciones.length) return null;
  return { ...opciones[0], opciones };
}

export function metaCompraDeProducto(p, refsMap = {}) {
  return {
    proveedor: refsMap?.ultima_compra?.nombre_fuente || p?.proveedor || "",
    precio: refsMap?.ultima_compra?.precio ?? p?.costo,
  };
}

export function optsUrgenciaDesdeProductos(productos, stockPorIdentidad, senales) {
  const stockMap = stockPorIdentidad || stockVisiblePorIdentidad(productos);
  return {
    stockPorIdentidad: stockMap,
    indice: indiceSustanciaConStock(productos, stockMap),
    senales: senales || null,
  };
}

export function clasificarAlertas(productos, senales) {
  const buckets = { AGOTADO: [], CRÍTICO: [], BAJO: [], PRONTO: [] };
  const stockPorIdentidad = stockVisiblePorIdentidad(productos);
  const opts = optsUrgenciaDesdeProductos(productos, stockPorIdentidad, senales);
  for (const p of productos || []) {
    const nivel = nivelStockUrgencia(p, stockPorIdentidad, opts);
    if (!nivel) continue;
    buckets[nivel].push(p);
  }
  return {
    agotados: buckets.AGOTADO,
    criticos: buckets.CRÍTICO,
    bajo: buckets.BAJO,
    pronto: buckets.PRONTO,
    paraPedir: [...buckets.AGOTADO, ...buckets.CRÍTICO, ...buckets.BAJO],
  };
}

export function filaReporteDe(p, stockPorIdentidad, opts = {}) {
  const tienda = p.mejorTienda;
  const stock = stockParaComprar(p, stockPorIdentidad);
  const cob = coberturaAgotado(p, opts.indice || new Map());
  return {
    id: p.id,
    nombre: p.nombre || "",
    sku: p.sku || "",
    codigo_barras: p.codigo_barras || "",
    stock,
    stock_minimo: stockMinimoEfectivo(p),
    sugerido: cantidadSugerida(p, stock),
    urgencia: nivelStockUrgencia(p, stockPorIdentidad, opts),
    surtidor: tienda?.label || "",
    surtidorId: tienda?.fuente || "",
    precio: tienda?.precio ?? null,
    alternativas: (tienda?.opciones || [])
      .slice(1)
      .map((o) => `${o.label} ${fmtPrecioRef(o.precio)}`)
      .join(" · "),
    equivalente: cob.sustitutos
      .filter((s) => s.relacion === "misma_configuracion")
      .slice(0, 2)
      .map((s) => `${s.nombre} (${s.piezas})`)
      .join(" · "),
    producto: p,
  };
}

export function filasReporte(productos, senales) {
  const stockPorIdentidad = stockVisiblePorIdentidad(productos);
  const opts = optsUrgenciaDesdeProductos(productos, stockPorIdentidad, senales);
  return (productos || [])
    .map((p) => ({ p, nivel: nivelStockUrgencia(p, stockPorIdentidad, opts) }))
    .filter((x) => x.nivel)
    .map(({ p, nivel }) => ({ ...filaReporteDe(p, stockPorIdentidad, opts), urgencia: nivel }))
    .sort((a, b) => {
      const d = (ORDEN_URGENCIA[a.urgencia] ?? 9) - (ORDEN_URGENCIA[b.urgencia] ?? 9);
      if (d) return d;
      const sa = (a.surtidor || "\uFFFF").localeCompare(b.surtidor || "\uFFFF", "es");
      if (sa) return sa;
      return String(a.nombre).localeCompare(String(b.nombre), "es");
    });
}

/** Filas de agotados cubiertos por equivalente (para hoja Excel aparte). */
export function filasCubiertosEquivalente(productos, senales) {
  const stockPorIdentidad = stockVisiblePorIdentidad(productos);
  const indice = indiceSustanciaConStock(productos, stockPorIdentidad);
  const out = [];
  for (const p of productos || []) {
    const senalRaw = senales
      ? (typeof senales.get === "function" ? senales.get(String(p.id)) ?? senales.get(p.id) : senales[p.id] ?? senales[String(p.id)])
      : [true, 1];
    const senal = senalRaw || [true, 1];
    if (estadoAgotado(p, { stockPorIdentidad, indice, senal }) !== "cubierto") continue;
    const cob = coberturaAgotado(p, indice);
    out.push({
      id: p.id,
      nombre: p.nombre || "",
      sku: p.sku || "",
      codigo_barras: p.codigo_barras || "",
      stock: 0,
      stock_minimo: stockMinimoEfectivo(p),
      sugerido: 0,
      urgencia: "CUBIERTO",
      surtidor: "",
      surtidorId: "",
      precio: null,
      alternativas: "",
      equivalente: cob.sustitutos
        .filter((s) => s.relacion === "misma_configuracion")
        .map((s) => `${s.nombre} (${s.piezas})`)
        .join(" · "),
      producto: p,
    });
  }
  return out.sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
}

export function agruparFilasPorSurtidor(filas) {
  const m = new Map();
  for (const f of filas || []) {
    const key = f.surtidorId || "_sin";
    const label = f.surtidor || "Sin coincidencia de tienda";
    if (!m.has(key)) m.set(key, { id: key, label, filas: [] });
    m.get(key).filas.push(f);
  }
  return [...m.values()].sort((a, b) => {
    if (a.id === "_sin") return 1;
    if (b.id === "_sin") return -1;
    return b.filas.length - a.filas.length;
  });
}

const HEADERS_REPORTE = [
  "Urgencia",
  "Producto",
  "SKU",
  "Código de barras",
  "Stock",
  "Mínimo",
  "Pedir",
  "Surtidor",
  "Mejor precio",
  "Otras opciones",
];

const HEADERS_CUBIERTOS = [
  "Producto",
  "SKU",
  "Código de barras",
  "Equivalente con piezas",
];

function filaAoa(f) {
  return [
    f.urgencia,
    f.nombre,
    f.sku,
    f.codigo_barras,
    f.stock,
    f.stock_minimo,
    f.sugerido,
    f.surtidor || "Sin coincidencia",
    f.precio != null ? Number(Number(f.precio).toFixed(2)) : "",
    f.alternativas,
  ];
}

export function buildReporteReabastoSheets(filas, cubiertos = []) {
  const agotados = (filas || []).filter((f) => f.urgencia === "AGOTADO");
  const bajo = (filas || []).filter((f) => f.urgencia === "CRÍTICO" || f.urgencia === "BAJO");
  const pronto = (filas || []).filter((f) => f.urgencia === "PRONTO");
  const paraPedir = (filas || []).filter((f) => NIVELES_PEDIDO.includes(f.urgencia));
  const grupos = agruparFilasPorSurtidor(paraPedir);

  const resumen = [
    ["Reporte de reabasto — FarmaCapital"],
    ["Cada producto se asigna al surtidor con el mejor precio (listas + última compra)."],
    [],
    ["Urgencia", "Productos"],
    ["Agotados (stock 0)", agotados.length],
    ["Críticos / bajo (≤ mínimo)", bajo.length],
    ["Pronto (cerca del mínimo)", pronto.length],
    ["Cubiertos por equivalente", (cubiertos || []).length],
    [],
    ["Surtidor", "Líneas a pedir", "Total estimado"],
    ...grupos.map((g) => [
      g.label,
      g.filas.length,
      Number(g.filas.reduce((a, f) => a + (Number(f.precio) || 0) * f.sugerido, 0).toFixed(2)),
    ]),
  ];

  return {
    Resumen: resumen,
    Agotados: [HEADERS_REPORTE, ...agotados.map(filaAoa)],
    "Stock bajo": [HEADERS_REPORTE, ...bajo.map(filaAoa)],
    "Por surtidor": [HEADERS_REPORTE, ...grupos.flatMap((g) => g.filas.map(filaAoa))],
    "Cubiertos por equivalente": [
      HEADERS_CUBIERTOS,
      ...(cubiertos || []).map((f) => [f.nombre, f.sku, f.codigo_barras, f.equivalente || ""]),
    ],
  };
}

export function itemsParaPedir(productos, { incluirPronto = false, senales } = {}) {
  const stockPorIdentidad = stockVisiblePorIdentidad(productos);
  const opts = optsUrgenciaDesdeProductos(productos, stockPorIdentidad, senales);
  return (productos || [])
    .filter((p) => {
      const n = nivelStockUrgencia(p, stockPorIdentidad, opts);
      if (!n) return false;
      if (incluirPronto) return true;
      return NIVELES_PEDIDO.includes(n);
    })
    .map((p) => ({ producto: p, cantidad: cantidadSugerida(p, stockParaComprar(p, stockPorIdentidad)) }));
}
