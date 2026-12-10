import { mergeFarmaciaConfig } from "../constants/farmaciaFiscal";
import { formatFolioPOS } from "./orderReceiptWhatsApp";
import { openThermalPrintWindow } from "./printTicket";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

function money(n) {
  return `$${parseFloat(n || 0).toFixed(2)}`;
}

function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function pick(...vals) {
  for (const v of vals) {
    if (v != null && v !== "") return v;
  }
  return null;
}

function asItems(list) {
  if (!Array.isArray(list)) return [];
  return list.map((it) => {
    const cantidad = num(pick(it.cantidad, it.qty, 1)) || 1;
    const monto = num(pick(it.monto, it.importe, it.subtotal, it.total));
    const precio = num(pick(it.precio_unitario, it.precioUnitario, it.precio));
    return {
      nombre: pick(it.nombre, it.producto_nombre, it.productoNombre, "Producto") || "Producto",
      cantidad,
      monto: monto || (precio * cantidad),
    };
  });
}

function splitItems(src) {
  const explicitDev = asItems(pick(src.devueltos, src.items_devueltos, src.itemsDevueltos) || []);
  const explicitEnt = asItems(pick(src.entregados, src.items_entregados, src.itemsEntregados) || []);
  if (explicitDev.length || explicitEnt.length) {
    return { devueltos: explicitDev, entregados: explicitEnt };
  }
  const mixed = Array.isArray(src.devolucion_items) ? src.devolucion_items : [];
  return {
    devueltos: asItems(mixed.filter((x) => x.es_entrada !== true && x.esEntrada !== true)),
    entregados: asItems(mixed.filter((x) => x.es_entrada === true || x.esEntrada === true)),
  };
}

/** Normaliza payload de empleado_devolucion_ticket (snake/camel). */
export function normalizarDevolucionTicket(src = {}) {
  const ventaRaw = src.venta_original || src.ventaOriginal || {};
  const clienteRaw = src.cliente || src.clientes || {};
  const montosRaw = src.montos || {};
  const estado = String(pick(src.estado, "") || "").toLowerCase();
  const created = pick(src.created_at, src.createdAt, src.fecha, Date.now());
  const ventaId = pick(ventaRaw.id, ventaRaw.pedido_id, ventaRaw.pedidoId, src.pedido_id, src.pedidoId);
  const ventaFecha = pick(ventaRaw.fecha, ventaRaw.created_at, ventaRaw.createdAt);
  const tel = pick(clienteRaw.telefono_ult4, clienteRaw.telefonoUlt4, clienteRaw.telefono);
  const telUlt4 = tel ? String(tel).replace(/\D/g, "").slice(-4) : "";
  const { devueltos, entregados } = splitItems(src);

  return {
    folio: pick(src.folio, src.id != null ? `DEV-${String(src.id).padStart(6, "0")}` : null, "DEV") || "DEV",
    created_at: created,
    estado,
    pendiente: estado === "pendiente",
    venta_original: {
      id: ventaId,
      folio: pick(ventaRaw.folio, ventaId != null ? formatFolioPOS(ventaId) : null),
      fecha: ventaFecha,
      vendedor: pick(ventaRaw.vendedor, ventaRaw.atendido_por_nombre, ventaRaw.atendidoPorNombre),
    },
    cliente: {
      nombre: pick(clienteRaw.nombre, "Cliente") || "Cliente",
      telefono_ult4: telUlt4,
    },
    atendio_nombre: pick(src.atendio_nombre, src.atendioNombre, src.atendido_por_nombre, "") || "",
    aprobo_nombre: pick(src.aprobo_nombre, src.aproboNombre, src.aprobado_por_nombre, "") || "",
    motivo: pick(src.motivo, "") || "",
    devueltos,
    entregados,
    montos: {
      efectivo_entregado: num(pick(
        montosRaw.efectivo_entregado, montosRaw.efectivoEntregado,
        src.monto_efectivo, src.montoEfectivo,
      )),
      credito_otorgado: num(pick(
        montosRaw.credito_otorgado, montosRaw.creditoOtorgado,
        src.monto_credito, src.montoCredito,
      )),
      diferencia_efectivo: num(pick(
        montosRaw.diferencia_efectivo, montosRaw.diferenciaEfectivo,
      )),
      diferencia_tarjeta: num(pick(
        montosRaw.diferencia_tarjeta, montosRaw.diferenciaTarjeta,
      )),
      credito_usado: num(pick(
        montosRaw.credito_usado, montosRaw.creditoUsado,
      )),
      total_devuelto: num(pick(
        montosRaw.total_devuelto, montosRaw.totalDevuelto,
        src.total_devuelto, src.totalDevuelto,
      )),
    },
  };
}

function fmtFechaCorta(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function fmtHora(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function lineasProductos(items) {
  return (items || []).map((it) => `
    <div style="margin-bottom:4px">
      <div class="ticket-product-name">${esc(String(it.nombre || "Producto").slice(0, 28))}</div>
      <div class="product-row">
        <span>${esc(it.cantidad)} x</span>
        <span class="product-total">${money(it.monto)}</span>
      </div>
    </div>`).join("");
}

function lineasMontos(m, telUlt4) {
  const rows = [];
  if (m.efectivo_entregado > 0) {
    rows.push(["Efectivo entregado", money(m.efectivo_entregado)]);
  }
  if (m.credito_otorgado > 0) {
    rows.push([telUlt4 ? `Crédito ••••${telUlt4}` : "Crédito otorgado", money(m.credito_otorgado)]);
  }
  const diffPagada = m.diferencia_efectivo + m.diferencia_tarjeta;
  if (diffPagada > 0) {
    let canal = "Diferencia pagada";
    if (m.diferencia_tarjeta > 0 && m.diferencia_efectivo <= 0) canal = "Diferencia pagada (tarjeta)";
    else if (m.diferencia_efectivo > 0 && m.diferencia_tarjeta <= 0) canal = "Diferencia pagada (efectivo)";
    rows.push([canal, money(diffPagada)]);
  }
  if (m.credito_usado > 0) {
    rows.push(["Crédito usado", money(m.credito_usado)]);
  }
  return rows.map(([l, v]) => `
    <div class="total-line"><div>${esc(l)}</div><div>${esc(v)}</div></div>`).join("");
}

export function devolucionTicketInner(raw, config) {
  const d = normalizarDevolucionTicket(raw);
  const cfg = mergeFarmaciaConfig(config || {});
  const esCambio = (d.entregados || []).length > 0;
  const titulo = esCambio ? "CAMBIO DE PRODUCTO" : "COMPROBANTE DE DEVOLUCIÓN";
  const iconSrc = `${process.env.PUBLIC_URL || ""}/brand/farmacapital-icon.png?v=6`;
  const ventaFolio = d.venta_original.folio
    || (d.venta_original.id != null ? formatFolioPOS(d.venta_original.id) : null)
    || "—";
  const ventaFecha = fmtFechaCorta(d.venta_original.fecha);
  const montosHtml = lineasMontos(d.montos, d.cliente.telefono_ult4);

  return `<div id="farmacapital-ticket" class="ticket">
  <div class="center ticket-logo-wrap">
    <img src="${iconSrc}" alt="" class="ticket-logo-icon" aria-hidden="true"/>
    <div class="ticket-brand-name">FarmaCapital</div>
    <div class="ticket-brand-slogan">"Tu salud primero"</div>
  </div>
  <div class="separator"></div>
  <div class="center ticket-gracias">${esc(titulo)}</div>
  <div class="separator"></div>
  <div class="ticket-block">
    <div>Sucursal: ${esc(cfg.nombre_farmacia)}</div>
    <div>Dirección: ${esc(cfg.direccion_farmacia)}</div>
    <div>RFC: ${esc(cfg.rfc)}</div>
    ${cfg.telefono_farmacia ? `<div>Tel: ${esc(cfg.telefono_farmacia_display || cfg.telefono_farmacia)}</div>` : ""}
  </div>
  <div class="separator"></div>
  <div class="ticket-block">
    <div>Folio:  ${esc(d.folio)}</div>
    <div>Fecha:  ${esc(fmtFechaCorta(d.created_at))}</div>
    <div>Hora:   ${esc(fmtHora(d.created_at))}</div>
    <div>Venta original: #${esc(ventaFolio)} del ${esc(ventaFecha)}</div>
    ${d.atendio_nombre ? `<div>Atendió: ${esc(d.atendio_nombre)}</div>` : ""}
    ${d.aprobo_nombre ? `<div>Aprobó: ${esc(d.aprobo_nombre)}</div>` : ""}
    ${d.motivo ? `<div>Motivo: ${esc(d.motivo)}</div>` : ""}
  </div>
  <div class="separator"></div>
  <div style="font-size:10px;font-weight:900;margin:4px 0">DEVUELVE</div>
  ${lineasProductos(d.devueltos) || `<div style="font-size:9px;color:#333">Sin productos</div>`}
  ${(d.entregados || []).length ? `
  <div class="separator"></div>
  <div style="font-size:10px;font-weight:900;margin:4px 0">SE LLEVA</div>
  ${lineasProductos(d.entregados)}` : ""}
  ${montosHtml ? `<div class="separator"></div>${montosHtml}` : ""}
  ${d.pendiente ? `
  <div class="separator"></div>
  <div class="center" style="font-size:10px;font-weight:900;line-height:1.35">
    PENDIENTE DE AUTORIZACIÓN — no se entregó dinero ni producto
  </div>` : ""}
  <div class="separator"></div>
  <div class="footer">
    <div style="margin:8px 0;font-size:10px">Recibí conforme: ____________________</div>
    <div class="ticket-gracias">Conserve este comprobante</div>
    <div class="ticket-web">farmacapital.mx</div>
  </div>
</div>`;
}

export function printDevolucionTicket(raw, config) {
  const d = normalizarDevolucionTicket(raw);
  return openThermalPrintWindow(devolucionTicketInner(d, config), d.folio || "Devolución FarmaCapital");
}
