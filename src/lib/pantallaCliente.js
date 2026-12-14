/**
 * Pantalla del cliente (segundo monitor del mostrador).
 *
 * El POS y la pantalla son dos ventanas del mismo Chrome en la misma computadora.
 * Se hablan con BroadcastChannel (no pasa por internet, sigue sin red). Como respaldo,
 * el último estado también se guarda en localStorage: si la pantalla se abre o se recarga
 * a media venta, lo lee y queda al día.
 *
 * Regla: a la pantalla solo viaja lo que el cliente puede ver en su ticket.
 * Nunca costo, margen, lote, proveedor ni stock.
 */

export const CANAL_PANTALLA = "farmacapital-pantalla-cliente";
export const CLAVE_ESTADO = "farmacapital_pantalla_cliente_estado";
export const CLAVE_EXTRAS = "farmacapital_pantalla_cliente_extras";
export const RUTA_PANTALLA = "/pantalla-cliente";

const centavos = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** "María Guadalupe Pérez" → "María G." (no se muestra el nombre completo en el mostrador). */
export function nombreCortoCliente(nombre) {
  const partes = String(nombre || "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "";
  if (partes.length === 1) return partes[0];
  return `${partes[0]} ${partes[1].charAt(0).toUpperCase()}.`;
}

export function formatoPesos(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0.00";
  const s = Math.abs(v).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${v < 0 ? "−" : ""}$${s}`;
}

function detalleLinea(item, qty) {
  if (item?.esCargo) return "Consultorio médico";
  const unidad = item?.esUnidad ? "pieza" : item?.esBlister ? "blíster" : "";
  const pres = unidad ? (qty === 1 ? `1 ${unidad}` : `${qty} ${unidad === "blíster" ? "blísteres" : "piezas"}`) : "";
  const presentacion = String(item?.presentacion || "").trim();
  const partes = [];
  if (presentacion && !unidad) partes.push(presentacion);
  if (pres) partes.push(pres);
  return partes.join(" · ");
}

/**
 * Foto del carrito que se manda a la pantalla.
 * - cart: líneas del POS
 * - desglose: Map de `desglosarCarritoPromos`
 * - importeLinea(item): importe normal de la línea (el mismo que usa el POS)
 * - total, ahorro, puntos: ya calculados por el POS
 * - cliente: { nombre, puntos } o null
 */
export function snapshotCarrito({ cart, desglose, importeLinea, total, ahorro, puntos, cliente }) {
  const items = [];
  let subtotalNormal = 0;
  for (const item of cart || []) {
    if (!item) continue;
    const qty = item.esCargo ? 1 : Math.max(0, parseInt(item.qty, 10) || 0);
    const normal = centavos(item.esCargo ? Number(item.precio) || 0 : importeLinea(item));
    const d = desglose?.get?.(item.id);
    const conPromo = d && d.paquetes > 0;
    const importe = conPromo ? centavos(d.importe) : normal;
    subtotalNormal += normal;
    items.push({
      key: String(item.id),
      nombre: String(item.nombre || "Producto"),
      detalle: detalleLinea(item, qty),
      cantidad: qty,
      precioUnitario: qty > 0 ? centavos(normal / qty) : 0,
      importe,
      importeNormal: normal,
      promo: conPromo ? { etiqueta: d.etiqueta || "Promoción", ahorro: centavos(d.ahorro) } : null,
      precioEspecial: !conPromo && item.fuentePrecio === "caducidad",
    });
  }
  return {
    tipo: "carrito",
    ts: Date.now(),
    items,
    subtotal: centavos(subtotalNormal),
    ahorro: centavos(ahorro),
    total: centavos(total),
    puntos: Math.max(0, Math.floor(Number(puntos) || 0)),
    cliente: cliente
      ? { nombre: nombreCortoCliente(cliente.nombre), puntos: Math.max(0, Math.floor(Number(cliente.puntos) || 0)) }
      : null,
  };
}

/** Mensaje al terminar el cobro: la pantalla muestra el "gracias" con el cambio. */
export function snapshotVentaTerminada(ticket) {
  const t = ticket || {};
  return {
    tipo: "venta_terminada",
    ts: Date.now(),
    total: centavos(t.total),
    recibido: t.recibido != null ? centavos(t.recibido) : null,
    cambio: t.cambio != null ? centavos(t.cambio) : null,
    ahorro: centavos(t.ahorroPromo),
    puntos: t.cli ? Math.max(0, Math.floor(Number(t.ptsG) || 0)) : 0,
    cliente: t.cli ? { nombre: nombreCortoCliente(t.cli.nombre) } : null,
  };
}

/**
 * Lo que la pantalla muestra cuando no hay venta, y que solo el POS conoce
 * (promos del día con su precio y el precio de la consulta).
 * promosFranja: salida de `promosParaFranja`.
 */
export function snapshotExtras({ promosFranja, precioConsulta, medicoDisponible }) {
  const promos = [];
  for (const f of promosFranja || []) {
    if (!f?.producto || !f.promo || f.sinStock) continue;
    promos.push({
      productoId: String(f.productoId),
      nombre: String(f.producto.nombre || ""),
      presentacion: String(f.producto.presentacion || ""),
      imagen: f.producto.imagen_url || f.producto.imagen_mobile_url || "",
      etiqueta: f.promo.etiqueta || "",
      piezas: f.promo.piezas,
      precioPaquete: centavos(f.promo.precioPaquete),
      precioRegular: centavos(f.promo.precioRegular),
      ahorro: centavos(f.ahorro),
    });
  }
  const precio = Number(precioConsulta);
  return {
    tipo: "extras",
    ts: Date.now(),
    promos,
    consulta: Number.isFinite(precio) && precio > 0
      ? { precio: centavos(precio), disponible: medicoDisponible !== false }
      : null,
  };
}

/** Clave estable para no reenviar lo mismo en cada render del POS. */
export function firmaMensaje(msg) {
  if (!msg) return "";
  const { ts, ...resto } = msg;
  return JSON.stringify(resto);
}

function abrirCanal() {
  try {
    if (typeof window === "undefined" || typeof window.BroadcastChannel !== "function") return null;
    return new window.BroadcastChannel(CANAL_PANTALLA);
  } catch (_) {
    return null;
  }
}

function guardar(clave, msg) {
  try { window.localStorage.setItem(clave, JSON.stringify(msg)); } catch (_) { /* sin storage */ }
}

export function leerGuardado(clave) {
  try {
    const raw = window.localStorage.getItem(clave);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

/**
 * Lado POS. Devuelve { enviar(msg), cerrar() }.
 * Responde a "hola" de una pantalla recién abierta con lo último que mandó.
 */
export function crearEmisorPantalla() {
  const canal = abrirCanal();
  const ultimo = { estado: null, extras: null };
  const responder = (ev) => {
    if (ev?.data?.tipo !== "hola") return;
    try {
      if (ultimo.extras) canal.postMessage(ultimo.extras);
      if (ultimo.estado) canal.postMessage(ultimo.estado);
    } catch (_) { /* noop */ }
  };
  if (canal) canal.addEventListener("message", responder);
  return {
    enviar(msg) {
      if (!msg) return;
      if (msg.tipo === "extras") {
        ultimo.extras = msg;
        guardar(CLAVE_EXTRAS, msg);
      } else {
        ultimo.estado = msg;
        guardar(CLAVE_ESTADO, msg);
      }
      try { canal?.postMessage(msg); } catch (_) { /* noop */ }
    },
    cerrar() {
      try {
        canal?.removeEventListener("message", responder);
        canal?.close();
      } catch (_) { /* noop */ }
    },
  };
}

/**
 * Lado pantalla. onMensaje(msg) recibe carrito, venta_terminada o extras.
 * Escucha el canal y, de respaldo, los cambios de localStorage.
 */
export function escucharPantalla(onMensaje) {
  const canal = abrirCanal();
  const onCanal = (ev) => {
    const m = ev?.data;
    if (m && (m.tipo === "carrito" || m.tipo === "venta_terminada" || m.tipo === "extras")) onMensaje(m);
  };
  const onStorage = (ev) => {
    if (ev.key !== CLAVE_ESTADO && ev.key !== CLAVE_EXTRAS) return;
    try {
      if (ev.newValue) onMensaje(JSON.parse(ev.newValue));
    } catch (_) { /* noop */ }
  };
  if (canal) {
    canal.addEventListener("message", onCanal);
    try { canal.postMessage({ tipo: "hola", ts: Date.now() }); } catch (_) { /* noop */ }
  }
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    try {
      canal?.removeEventListener("message", onCanal);
      canal?.close();
    } catch (_) { /* noop */ }
  };
}

/** Un banner sirve para la pantalla si está activo, vigente hoy y trae imagen o video. */
export function bannerVigenteParaPantalla(b, hoyISO) {
  if (!b || b.activo === false) return false;
  if (!(b.imagen_url || b.video_url)) return false;
  if (b.vigente_desde && hoyISO && String(b.vigente_desde) > hoyISO) return false;
  if (b.vigente_hasta && hoyISO && String(b.vigente_hasta) < hoyISO) return false;
  return true;
}

/**
 * Diapositivas cuando no hay venta.
 * Primero los banners de la zona "pantalla"; si no hay ninguno, los del carrusel de la tienda.
 * Después, una diapositiva por promo del día y una de la consulta.
 */
export function armarDiapositivas({ banners, extras, hoyISO }) {
  const vigentes = (banners || []).filter((b) => bannerVigenteParaPantalla(b, hoyISO));
  const propios = vigentes.filter((b) => b.slot === "pantalla");
  const base = propios.length ? propios : vigentes.filter((b) => b.slot === "hero");
  const out = base
    .slice()
    .sort((a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0))
    .map((b) => ({
      tipo: b.video_url ? "video" : "imagen",
      key: `banner-${b.id}`,
      src: b.video_url || b.imagen_url,
      poster: b.video_url ? b.imagen_url || "" : "",
      titulo: b.titulo || "",
    }));
  for (const p of extras?.promos || []) {
    out.push({ tipo: "promo", key: `promo-${p.productoId}`, promo: p });
  }
  if (extras?.consulta) out.push({ tipo: "consulta", key: "consulta", consulta: extras.consulta });
  return out;
}
