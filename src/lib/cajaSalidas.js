/**
 * Salidas de efectivo del cajón y ajustes al corte.
 * Espejo de la lógica del servidor (patch_caja_salidas_ajustes_corte_20261210.sql):
 * el servidor manda; aquí sólo se valida y se explica en pantalla.
 */

export const TIPOS_SALIDA = [
  { id: "pago_proveedor", label: "Pago a proveedor", ayuda: "Nadro, Fanasa, Tenorio… pagado con dinero del cajón." },
  { id: "gasto", label: "Gasto", ayuda: "Garrafón, papel, mandado… Cuenta como gasto de la farmacia." },
  { id: "retiro", label: "Retiro", ayuda: "Dinero que se saca del cajón (dueño, depósito al banco)." },
];

export const CATEGORIAS_SALIDA_GASTO = [
  { id: "insumos", label: "Insumos (papel, bolsas, limpieza)" },
  { id: "mantenimiento", label: "Mantenimiento / reparación" },
  { id: "servicios", label: "Servicios" },
  { id: "publicidad", label: "Publicidad" },
  { id: "otros", label: "Otro" },
];

export const FORMAS_PAGO_TICKET = [
  { id: "efectivo_caja", label: "Efectivo de la caja, ahora", ayuda: "Sale del cajón en este momento." },
  { id: "salida_previa", label: "Ya se pagó con efectivo de la caja", ayuda: "Se registró antes como salida en el POS." },
  { id: "transferencia", label: "Transferencia", ayuda: "No sale del cajón." },
  { id: "tarjeta", label: "Tarjeta", ayuda: "No sale del cajón." },
  { id: "credito", label: "A crédito (se paga después)", ayuda: "No sale del cajón." },
];

export const TIPOS_AJUSTE = [
  { id: "pago_proveedor", label: "Pago a proveedor no registrado", explica: "faltante" },
  { id: "gasto", label: "Gasto pagado con la caja", explica: "faltante" },
  { id: "retiro", label: "Retiro de efectivo", explica: "faltante" },
  { id: "venta_no_registrada", label: "Venta no registrada", explica: "sobrante" },
  {
    id: "metodo_equivocado",
    label: "Cobro con método equivocado",
    sentidos: [
      { id: "era_tarjeta", label: "Se registró en efectivo pero pagaron con tarjeta" },
      { id: "era_efectivo", label: "Se registró con tarjeta pero pagaron en efectivo" },
    ],
  },
  {
    id: "corregir_conteo",
    label: "Corregir el conteo",
    sentidos: [
      { id: "faltaba_contar", label: "Había más dinero del que se contó" },
      { id: "se_conto_de_mas", label: "Se contó de más" },
    ],
  },
];

export function tipoAjuste(id) {
  return TIPOS_AJUSTE.find((t) => t.id === id) || null;
}

export function etiquetaTipoSalida(id) {
  return (TIPOS_SALIDA.find((t) => t.id === id) || {}).label || id || "Salida";
}

export function etiquetaAjuste(a) {
  const t = tipoAjuste(a?.tipo);
  if (!t) return a?.tipo || "Ajuste";
  if (t.sentidos && a?.sentido) {
    const s = t.sentidos.find((x) => x.id === a.sentido);
    if (s) return `${t.label}: ${s.label.toLowerCase()}`;
  }
  return t.label;
}

function num(v) {
  const x = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(x) ? x : NaN;
}

/** Efecto del ajuste sobre la diferencia (declarado − esperado). */
export function efectoAjuste(tipo, sentido, monto) {
  const m = Math.round(num(monto) * 100) / 100;
  if (!(m > 0)) return null;
  if (["pago_proveedor", "gasto", "retiro"].includes(tipo)) return m;
  if (tipo === "venta_no_registrada") return -m;
  if (tipo === "metodo_equivocado") return sentido === "era_tarjeta" ? m : sentido === "era_efectivo" ? -m : null;
  if (tipo === "corregir_conteo") return sentido === "faltaba_contar" ? m : sentido === "se_conto_de_mas" ? -m : null;
  return null;
}

export function validarSalida(f) {
  const m = num(f?.monto);
  if (!(m > 0)) return "Escribe el monto.";
  if (m > 50000) return "Monto demasiado alto para una salida de caja.";
  if (f.tipo === "pago_proveedor" && !String(f.proveedor || "").trim()) return "¿A qué proveedor se le pagó?";
  if (f.tipo === "pago_proveedor" && !String(f.concepto || "").trim()) {
    return "Anota el número de factura (folio). Pueden ir dos pagos al mismo proveedor; no dos del mismo folio.";
  }
  if (f.tipo !== "pago_proveedor" && !String(f.concepto || "").trim()) return "¿En qué se usó el dinero?";
  return null;
}

export function payloadSalida(f) {
  return {
    tipo: f.tipo,
    monto: Math.round(num(f.monto) * 100) / 100,
    proveedor: f.tipo === "pago_proveedor" ? String(f.proveedor || "").trim() : null,
    concepto: String(f.concepto || "").trim() || null,
    categoria: f.tipo === "gasto" ? (f.categoria || "otros") : null,
  };
}

export function validarAjuste(f) {
  const t = tipoAjuste(f?.tipo);
  if (!t) return "Elige qué pasó.";
  if (t.sentidos && !t.sentidos.some((s) => s.id === f.sentido)) return "Elige cómo fue.";
  if (!(num(f.monto) > 0)) return "Escribe el monto.";
  if (!String(f.descripcion || "").trim()) return "Explica brevemente qué pasó.";
  return null;
}

/** Diferencia registrada → ajustada, para pintar en el historial. */
export function resumenDiferencia(corte) {
  const dif = Number(corte?.diferencia) || 0;
  const ajustada = corte?.diferencia_ajustada != null ? Number(corte.diferencia_ajustada) : dif;
  const ajustes = Array.isArray(corte?.ajustes) ? corte.ajustes.length : 0;
  const tieneAjustes = ajustes > 0 && Math.abs(ajustada - dif) >= 0.005;
  return {
    registrada: dif,
    ajustada: Math.round(ajustada * 100) / 100,
    tieneAjustes,
    cuadra: Math.abs(ajustada) < 0.5,
    ajustes,
  };
}

function normProveedor(s) {
  return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function mismoProveedor(a, b) {
  const pa = normProveedor(a);
  const pb = normProveedor(b);
  if (!pa || !pb) return false;
  const ta = pa.split(/\s+/)[0];
  const tb = pb.split(/\s+/)[0];
  return pa.includes(tb) || pb.includes(ta);
}

/**
 * Salidas previas que pueden corresponder a un ticket: mismo proveedor
 * (sin acentos / mayúsculas) primero, luego el resto.
 */
export function salidasParaTicket(salidas, proveedor) {
  const lista = Array.isArray(salidas) ? [...salidas] : [];
  return lista.sort((a, b) => {
    const ma = mismoProveedor(a.proveedor, proveedor) ? 0 : 1;
    const mb = mismoProveedor(b.proveedor, proveedor) ? 0 : 1;
    return ma - mb || String(b.created_at).localeCompare(String(a.created_at));
  });
}

/**
 * Folios / números de factura en un texto (concepto POS o folio de Recibir).
 * Ej. "6093298897", "Pago ticket · 6093298897", "S344146", "OTRA-FACTURA-99".
 */
export function extraerFolios(texto) {
  const t = String(texto || "").toUpperCase();
  const out = new Set();
  for (const m of t.match(/[A-Z0-9][A-Z0-9-]{4,}/g) || []) {
    if (!/\d/.test(m)) continue;
    const limpio = m.replace(/^-+|-+$/g, "");
    if (limpio.length >= 5) out.add(limpio);
  }
  return [...out];
}

/** Misma factura si el folio aparece en el otro texto (no basta el proveedor). */
export function mismoFolioFactura(a, b) {
  const ta = String(a || "").toUpperCase().trim();
  const tb = String(b || "").toUpperCase().trim();
  if (!ta || !tb) return false;
  if (ta === tb) return true;
  // Folio completo contenido en el otro texto (ej. ticket vs «Pago ticket · FOLIO»).
  if (tb.length >= 5 && ta.includes(tb)) return true;
  if (ta.length >= 5 && tb.includes(ta)) return true;
  const fa = extraerFolios(a);
  const fb = extraerFolios(b);
  if (!fa.length || !fb.length) return false;
  return fa.some((x) => fb.includes(x));
}

/**
 * Salida previa a ligar: misma factura (folio), no solo el mismo proveedor.
 * Dos tickets Nadro distintos están bien; el mismo folio dos veces inventa
 * sobrante (caso 2026-12-11: 6093298897 → $2090 + $2090.07).
 *
 * `opts` = { proveedor, folio, monto } o firma vieja (proveedor, monto).
 */
export function salidaPreviaSugerida(salidas, proveedorOrOpts, montoMaybe) {
  const opts = proveedorOrOpts && typeof proveedorOrOpts === "object" && !Array.isArray(proveedorOrOpts)
    ? proveedorOrOpts
    : { proveedor: proveedorOrOpts, monto: montoMaybe };
  const lista = Array.isArray(salidas) ? salidas : [];
  const folioTicket = String(opts.folio || "").trim();
  if (!folioTicket) return null;

  const porFolio = lista
    .filter((s) => mismoFolioFactura(s.concepto, folioTicket) || mismoFolioFactura(s.concepto, `Pago ticket · ${folioTicket}`))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  if (porFolio[0]) return porFolio[0];

  // Sin folio en la salida: mismo proveedor + monto ±$1 y el folio del ticket
  // no aporta match → no inventamos duplicado. Solo proveedor no basta.
  return null;
}

/** ¿Esta nota/folio ya se usó en otra salida de pago a proveedor? */
export function salidaConMismoFolio(salidas, concepto, exceptoId = null) {
  const folio = String(concepto || "").trim();
  if (!folio || !extraerFolios(folio).length) return null;
  const lista = Array.isArray(salidas) ? salidas : [];
  return lista.find((s) => s.id !== exceptoId && mismoFolioFactura(s.concepto, folio)) || null;
}
