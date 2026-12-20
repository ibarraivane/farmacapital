import { urlImagenPublicaTienda } from "./imagenCompetencia.js";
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
 * El teléfono de puntos no se muestra. El número de una recarga sí: el cliente
 * lo confirma en el mostrador antes de que se mande el tiempo aire.
 */

export const CANAL_PANTALLA = "farmacapital-pantalla-cliente";
export const CLAVE_ESTADO = "farmacapital_pantalla_cliente_estado";
export const CLAVE_EXTRAS = "farmacapital_pantalla_cliente_extras";
export const RUTA_PANTALLA = "/pantalla-cliente";

/**
 * Consultorio en la pantalla del cliente (anuncio «Consulta médica», procedimientos
 * y franja verde/ámbar/gris). false = apagado (médico renunció). Pon true para volver.
 */
export const MOSTRAR_CONSULTORIO = false;

/**
 * Música de fondo de la pantalla del cliente (y la campanita del «gracias»).
 * false = apagada. Pon true para volver a encenderla.
 * Con la bandera en false, ?musica=1 la enciende solo en esa ventana.
 * Con la bandera en true, ?musica=0 la apaga solo en esa ventana.
 */
export const MUSICA_PANTALLA = false;

/** ¿Suena la música en esta carga de /pantalla-cliente? */
export function musicaPantallaActiva(search = "") {
  let param = null;
  try {
    const q = String(search || "");
    param = new URLSearchParams(q.startsWith("?") ? q.slice(1) : q).get("musica");
  } catch (_) {
    param = null;
  }
  if (MUSICA_PANTALLA) return param !== "0";
  return param === "1";
}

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
const PACKSHOT_VIEJO = /\/productos\/\d+\/(desktop|mobile)\.(jpe?g|png|webp)(\?|#|$)/i;

/**
 * Foto del producto que sí vale la pena enseñar en la pantalla: la elegida en la ficha
 * (revisada en las auditorías de fotos), nunca la de otra farmacia ni el packshot automático
 * del alta. Sin foto buena regresa "" y la pantalla no muestra nada en su lugar.
 */
export function fotoBuenaProducto(item) {
  if (!item || item.esCargo) return "";
  for (const u of [item.imagen_url, item.imagen_mobile_url]) {
    const url = String(u || "").trim();
    if (url && /^https:\/\//i.test(url) && !PACKSHOT_VIEJO.test(url) && urlImagenPublicaTienda(url)) return url;
  }
  return "";
}

export function snapshotCarrito({ cart, desglose, importeLinea, total, ahorro, puntos, cliente, pago }) {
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
      imagen: fotoBuenaProducto(item),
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
      ? { nombre: nombreCortoCliente(cliente.nombre), puntos: Math.max(0, Math.floor(Number(cliente.puntos) || 0)), registrado: clienteRegistrado(cliente) }
      : null,
    pago: resumenPago(pago, total),
  };
}

const METODOS = { efectivo: "Efectivo", tarjeta: "Tarjeta", mixto: "Efectivo y tarjeta", transferencia: "Transferencia", credito: "Crédito" };
/** Cómo se presenta cada método del POS en la pantalla (las terminales cuentan como tarjeta, SPEI como transferencia). */
const TIPO_PAGO = {
  efectivo: "efectivo",
  tarjeta: "tarjeta", mercadopago: "tarjeta", bbva_terminal: "tarjeta",
  spei: "transferencia", spei_mp: "transferencia", transferencia: "transferencia",
  mixto: "mixto", credito: "credito",
};

/**
 * Lo que la vendedora va capturando al cobrar: método y, en efectivo, con cuánto paga.
 * pago: { metodo, recibido, aCobrar } — recibido puede venir vacío mientras teclea.
 */
export function resumenPago(pago, total) {
  if (!pago || !pago.metodo) return null;
  const metodo = String(pago.metodo);
  const aCobrar = centavos(pago.aCobrar != null ? pago.aCobrar : total);
  const tipo = TIPO_PAGO[metodo] || "otro";
  const out = { metodo, tipo, etiqueta: METODOS[metodo] || METODOS[tipo] || "", aCobrar, recibido: null, cambio: null, falta: null };
  if (tipo === "mixto" && pago.parteEfectivo != null && Number.isFinite(Number(pago.parteEfectivo))) {
    out.parteEfectivo = centavos(Math.min(Number(pago.parteEfectivo), aCobrar));
    out.parteTarjeta = centavos(Math.max(0, aCobrar - out.parteEfectivo));
  }
  const rec = Number(pago.recibido);
  if ((metodo === "efectivo" || metodo === "mixto") && Number.isFinite(rec) && rec > 0) {
    out.recibido = centavos(rec);
    // En mixto el efectivo cubre solo su parte; el cambio lo calcula el POS.
    const base = metodo === "mixto" && pago.parteEfectivo != null ? centavos(pago.parteEfectivo) : aCobrar;
    if (rec >= base) out.cambio = centavos(rec - base);
    else out.falta = centavos(base - rec);
  }
  return out;
}

/**
 * Solo un cliente registrado con teléfono acumula puntos en pantalla.
 * El teléfono nunca se manda a la pantalla: solo este sí/no.
 */
export function clienteRegistrado(cli) {
  return Boolean(cli) && String(cli.telefono || "").replace(/\D/g, "").length >= 10;
}

const METODOS_SERVICIO = { efectivo: "Efectivo", tarjeta: "Tarjeta", mixto: "Efectivo y tarjeta" };

/** Recarga de celular (Telcel, Movistar, AT&T, Unefon). La tarjeta de movilidad no es un teléfono. */
export function esRecargaCelular(servicio) {
  if (String(servicio?.id || servicio?.servicioId || "") === "movilidad-cdmx") return false;
  if (/movilidad/i.test(String(servicio?.proveedor || ""))) return false;
  return String(servicio?.categoria || "").toLowerCase() === "recarga";
}

/** 10 dígitos del celular; si vienen con 52, se quedan los últimos 10. */
export function digitosRecargaCelular(referencia) {
  const d = String(referencia || "").replace(/\D/g, "");
  return d.length > 10 ? d.slice(-10) : d;
}

/** Las dos capturas coinciden solo si ambas tienen 10 dígitos iguales. */
export function telefonosRecargaCoinciden(primero, segundo) {
  const a = digitosRecargaCelular(primero);
  const b = digitosRecargaCelular(segundo);
  return a.length === 10 && a === b;
}

/** Teléfono MX mientras se teclea: «55», «55 1234», «55 1234 5678». */
export function formatoTelefonoRecarga(referencia) {
  const d = String(referencia || "").replace(/\D/g, "");
  const diez = d.length > 10 ? d.slice(-10) : d;
  if (!diez) return "";
  if (diez.length <= 2) return diez;
  if (diez.length <= 6) return `${diez.slice(0, 2)} ${diez.slice(2)}`;
  return `${diez.slice(0, 2)} ${diez.slice(2, 6)} ${diez.slice(6)}`;
}

export function formatoReferenciaPantalla(referencia, servicio) {
  const raw = String(referencia || "").trim();
  if (!raw) return "";
  if (esRecargaCelular(servicio)) return formatoTelefonoRecarga(raw) || raw;
  return raw;
}

export function preguntaConfirmacionServicio(servicio) {
  if (esRecargaCelular(servicio)) return "Revisa tu número";
  if (String(servicio?.id || servicio?.servicioId || "") === "movilidad-cdmx" || /movilidad/i.test(String(servicio?.proveedor || ""))) {
    return "Revisa tu tarjeta";
  }
  return "Revisa tu referencia";
}

export function tituloServicioPantalla(servicio) {
  return String(servicio?.categoria || "").toLowerCase() === "recarga" ? "Tu recarga" : "Tu pago";
}

/**
 * Recarga o pago de servicio que el POS está capturando.
 * El número va a la pantalla para que el cliente lo confirme en el mostrador.
 * No viajan notas, saldo MP ni utilidad.
 */
export function snapshotServicio({ servicio, referencia, monto, comision, total, metodo, confirmado }) {
  const s = servicio || {};
  const montoN = centavos(monto);
  const recargo = Math.max(0, centavos(comision));
  const totalN = Number.isFinite(Number(total)) ? centavos(total) : centavos(montoN + recargo);
  const metodoN = String(metodo || "").toLowerCase();
  const celular = esRecargaCelular(s);
  const numeroConfirmado = Boolean(confirmado);
  return {
    tipo: "servicio",
    ts: Date.now(),
    servicioId: String(s.id || s.servicioId || ""),
    categoria: String(s.categoria || ""),
    proveedor: String(s.proveedor || "Servicio"),
    recargaCelular: celular,
    referencia: String(referencia || "").trim(),
    referenciaFmt: formatoReferenciaPantalla(referencia, s),
    pregunta: celular && numeroConfirmado ? "Número confirmado" : preguntaConfirmacionServicio(s),
    titulo: tituloServicioPantalla(s),
    confirmado: numeroConfirmado,
    monto: montoN > 0 ? montoN : 0,
    recargo,
    total: totalN > 0 ? totalN : 0,
    metodo: metodoN,
    etiquetaPago: METODOS_SERVICIO[metodoN] || "",
  };
}

/** Recarga o servicio ya cobrado: la pantalla deja el número a la vista unos segundos. */
export function snapshotServicioTerminado(src, { atendio } = {}) {
  const base = snapshotServicio({
    servicio: {
      id: src?.servicioId || src?.id,
      categoria: src?.categoria,
      proveedor: src?.proveedor,
    },
    referencia: src?.referencia,
    monto: src?.montoServicio ?? src?.monto_servicio ?? src?.monto,
    comision: src?.comision,
    total: src?.total ?? src?.total_cobrado,
    metodo: src?.metodoPago ?? src?.metodo_pago ?? src?.metodo,
    confirmado: true,
  });
  return {
    ...base,
    tipo: "servicio_terminado",
    ts: Date.now(),
    atendio: String(atendio || "").trim().split(/\s+/).slice(0, 2).join(" ").slice(0, 24),
    folio: String(src?.folio || ""),
  };
}

/** Mensaje al terminar el cobro: la pantalla muestra el "gracias" con el cambio. */
export function snapshotVentaTerminada(ticket, { atendio } = {}) {
  const t = ticket || {};
  const registrado = clienteRegistrado(t.cli);
  return {
    tipo: "venta_terminada",
    ts: Date.now(),
    atendio: String(atendio || "").trim().split(/\s+/).slice(0, 2).join(" ").slice(0, 24),
    total: centavos(t.total),
    recibido: t.recibido != null ? centavos(t.recibido) : null,
    cambio: t.cambio != null ? centavos(t.cambio) : null,
    ahorro: centavos(t.ahorroPromo),
    puntos: registrado ? Math.max(0, Math.floor(Number(t.ptsG) || 0)) : 0,
    cliente: t.cli ? { nombre: nombreCortoCliente(t.cli.nombre), registrado } : null,
  };
}

/**
 * Lo que la pantalla muestra cuando no hay venta, y que solo el POS conoce
 * (promos del día con su precio y el precio de la consulta).
 * promosFranja: salida de `promosParaFranja`.
 */
function promosParaPantalla(franja) {
  const promos = [];
  for (const f of franja || []) {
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
      anunciar: f.promo.anunciar !== false,
    });
  }
  return promos;
}

/**
 * proximas: promos del próximo día que tenga (de `empleado_promos_pos_proximas`), ya pasadas por
 * `promosParaFranja`: { fecha: "2026-12-16", esHoy, franja }. La pantalla las anuncia los días sin promo.
 */
export function snapshotExtras({ promosFranja, precioConsulta, medicoDisponible, medico, enConsulta, proximas }) {
  const promos = promosParaPantalla(promosFranja);
  const listaProx = promosParaPantalla(proximas?.franja);
  const precio = Number(precioConsulta);
  return {
    tipo: "extras",
    ts: Date.now(),
    promos,
    consulta: Number.isFinite(precio) && precio > 0
      ? { precio: centavos(precio), disponible: medicoDisponible !== false }
      : null,
    medico: medico && medico.nombre
      ? {
          nombre: String(medico.nombre).trim(),
          especialidad: String(medico.especialidad || "").trim(),
          cedula: String(medico.cedula || "").trim(),
        }
      : null,
    enConsulta: Boolean(enConsulta),
    proximas: proximas?.fecha && listaProx.length
      ? { fecha: String(proximas.fecha).slice(0, 10), esHoy: Boolean(proximas.esHoy), promos: listaProx }
      : null,
  };
}

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-12-16" visto el lunes 14 → "Este miércoles 16 de diciembre"; mismo día → "Hoy"; día siguiente → "Mañana". */
export function cuandoPromos(fechaISO, hoyISO) {
  const f = String(fechaISO || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return "";
  if (f === hoyISO) return "Hoy";
  const [y, m, d] = f.split("-").map(Number);
  const fecha = new Date(Date.UTC(y, m - 1, d, 12));
  const [hy, hm, hd] = String(hoyISO || "").split("-").map(Number);
  const dias = hy ? Math.round((fecha - new Date(Date.UTC(hy, hm - 1, hd, 12))) / 86400000) : null;
  if (dias === 1) return "Mañana";
  const dia = DIAS[fecha.getUTCDay()];
  return `Este ${dia} ${d} de ${MESES[m - 1]}`;
}

/** Tratamiento que se muestra antes del nombre del médico en la pantalla. */
export const TRATAMIENTO_MEDICO = "Dr.";

/** "Andrik Rodrigo Pérez Chávez" → "Dr. Andrik Pérez Chávez" (primer nombre y dos apellidos). */
export function nombreMedicoPantalla(nombre) {
  const partes = String(nombre || "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "";
  const corto = partes.length >= 4 ? [partes[0], ...partes.slice(-2)] : partes;
  return `${TRATAMIENTO_MEDICO} ${corto.join(" ")}`;
}

/**
 * Horario del médico (igual que src/utils/citasAgenda.js): lunes a viernes 15:00–22:30,
 * sábado 08:00–15:00, domingo cerrado. Si cambia allá, cambia aquí.
 */
export const HORARIO_MEDICO = {
  1: ["15:00", "22:30"],
  2: ["15:00", "22:30"],
  3: ["15:00", "22:30"],
  4: ["15:00", "22:30"],
  5: ["15:00", "22:30"],
  6: ["08:00", "15:00"],
};
/** Horario que se anuncia en la pantalla (Iván, 14-dic-2026). La agenda admite citas hasta las 10:00 pm. */
export const HORARIO_MEDICO_TEXTO = [
  { dias: "Lunes a viernes", corto: "Lun–Vie", horas: "3:00 a 10:00 pm" },
  { dias: "Sábado", corto: "Sáb", horas: "8:00 am a 3:00 pm" },
];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const aMin = (hhmm) => {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + (m || 0);
};
const hora12 = (hhmm) => {
  const [h, m] = String(hhmm).split(":").map(Number);
  const suf = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m || 0).padStart(2, "0")} ${suf}`;
};

/** Día (0=dom) y minuto del día en la Ciudad de México. */
export function relojMexico(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value || "Sun";
  const dia = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd);
  const hh = Number(parts.find((p) => p.type === "hour")?.value || 0) % 24;
  const mm = Number(parts.find((p) => p.type === "minute")?.value || 0);
  return { dia: dia < 0 ? 0 : dia, minuto: hh * 60 + mm };
}

/**
 * Estado del médico para el cliente:
 *  - disponible: en horario y sin paciente
 *  - en_consulta: en horario, atendiendo
 *  - fuera: fuera de horario; `regresa` dice cuándo ("hoy a las 3:00 pm", "el lunes a las 3:00 pm")
 */
export function estadoMedico({ dia, minuto }, enConsulta) {
  const hoy = HORARIO_MEDICO[dia];
  if (hoy && minuto >= aMin(hoy[0]) && minuto < aMin(hoy[1])) {
    return enConsulta
      ? { estado: "en_consulta", texto: "Atendiendo a un paciente", detalle: "Pregunta en el mostrador por el siguiente turno." }
      : { estado: "disponible", texto: "Disponible ahora", detalle: "Pregunta aquí en el mostrador." };
  }
  if (hoy && minuto < aMin(hoy[0])) {
    return { estado: "fuera", texto: "Fuera de horario", detalle: `Llega hoy a las ${hora12(hoy[0])}.` };
  }
  for (let k = 1; k <= 7; k++) {
    const d = (dia + k) % 7;
    const h = HORARIO_MEDICO[d];
    if (!h) continue;
    const cuando = k === 1 ? "mañana" : `el ${DIAS[d]}`;
    return { estado: "fuera", texto: "Fuera de horario", detalle: `Regresa ${cuando} a las ${hora12(h[0])}.` };
  }
  return { estado: "fuera", texto: "Fuera de horario", detalle: "" };
}

/** ¿Hay una consulta en curso hoy? (cita iniciada y sin terminar) */
export function hayConsultaEnCurso(citas, hoyISO) {
  return (citas || []).some((c) => {
    if (!c || String(c.fecha || "").slice(0, 10) !== hoyISO) return false;
    const est = String(c.estado || "").toLowerCase();
    if (["completada", "cancelada", "no_asistio"].includes(est)) return false;
    if (est === "en_consulta") return true;
    return Boolean(c.confirmada_inicio_at) && !c.consulta_fin_at;
  });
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
    if (m && (m.tipo === "carrito" || m.tipo === "venta_terminada" || m.tipo === "extras" || m.tipo === "servicio" || m.tipo === "servicio_terminado")) onMensaje(m);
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
 * Lo que rota en la parte grande (izquierda).
 * Primero los banners de la zona "pantalla"; si no hay ninguno, los del carrusel de la tienda.
 * Después, una diapositiva por promo de mostrador del día.
 * (El médico tiene su franja fija abajo; no entra en la rotación.)
 */
export function armarDiapositivas({ banners, extras, hoyISO, conPromos = true, soloPropios = false }) {
  const vigentes = (banners || []).filter((b) => bannerVigenteParaPantalla(b, hoyISO));
  const propios = vigentes.filter((b) => b.slot === "pantalla");
  // En vertical ya hay piezas propias: los banners horizontales de la tienda no se usan de relleno.
  const base = propios.length || soloPropios ? propios : vigentes.filter((b) => b.slot === "hero");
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
  for (const p of conPromos ? extras?.promos || [] : []) {
    out.push({ tipo: "promo", key: `promo-${p.productoId}`, promo: p });
  }
  return out;
}


/**
 * Temporada navideña de la pantalla: del 1 de diciembre al 6 de enero (Reyes), por fecha de México.
 * `forzado` = "navidad" | "normal" (de ?tema=) gana sobre la fecha.
 */
export function esTemporadaNavidad(hoyISO, forzado) {
  if (forzado === "navidad") return true;
  if (forzado === "normal") return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(hoyISO || ""));
  if (!m) return false;
  const mes = Number(m[2]);
  const dia = Number(m[3]);
  return mes === 12 || (mes === 1 && dia <= 6);
}
