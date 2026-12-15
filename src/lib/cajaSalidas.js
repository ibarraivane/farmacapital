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

/**
 * ¿Para qué se sacó el dinero? Así el Dashboard separa lo que es compra
 * de mercancía de lo que es dinero para la casa (retiro del dueño).
 */
export const DESTINOS_RETIRO = [
  { id: "compra_mercancia", label: "Para comprar mercancía", ayuda: "Se va a pagar producto fuera de la caja." },
  { id: "deposito_banco", label: "Depósito al banco", ayuda: "Sigue siendo dinero de la farmacia." },
  { id: "personal", label: "Uso personal / de la casa", ayuda: "Gasolina, casa, retiro del dueño. Sale de la ganancia." },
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
  if (f.tipo === "retiro" && !DESTINOS_RETIRO.some((d) => d.id === f.destino)) return "¿Para qué se sacó el dinero?";
  if (f.tipo !== "pago_proveedor" && !String(f.concepto || "").trim()) return "¿En qué se usó el dinero?";
  return null;
}

export function payloadSalida(f) {
  return {
    tipo: f.tipo,
    monto: Math.round(num(f.monto) * 100) / 100,
    proveedor: f.tipo === "pago_proveedor" ? String(f.proveedor || "").trim() : null,
    concepto: String(f.concepto || "").trim() || null,
    categoria: f.tipo === "gasto" ? (f.categoria || "otros") : f.tipo === "retiro" ? (f.destino || null) : null,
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
 * Si ya hubo una salida de caja (POS) del mismo proveedor y monto casi igual
 * (±$1), hay que ligarla — no crear otra. Caso 2026-12-11: Nadro $2090 +
 * $2090.07 → sobrante fantasma de $2090.07 en el corte.
 * Mismo proveedor con otro monto no bloquea (puede ser otro ticket).
 */
export function salidaPreviaSugerida(salidas, proveedor, monto) {
  const lista = Array.isArray(salidas) ? salidas : [];
  const m = Math.round(num(monto) * 100) / 100;
  if (!(m > 0)) return null;
  const cerca = lista
    .filter((s) => mismoProveedor(s.proveedor, proveedor))
    .map((s) => ({ s, d: Math.abs((Number(s.monto) || 0) - m) }))
    .filter((x) => x.d <= 1)
    .sort((a, b) => a.d - b.d || String(b.s.created_at).localeCompare(String(a.s.created_at)));
  return cerca[0]?.s || null;
}
