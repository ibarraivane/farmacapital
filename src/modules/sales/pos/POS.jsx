import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { eliminarCitaAdmin, puedeEliminarCitas } from "../../../lib/citaEliminar";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import TicketPreviewModal from "../../../components/tickets/TicketPreviewModal";
import MercadoPagoModal from "../../../components/MercadoPagoModal";
import BBVATerminalModal from "../../../components/BBVATerminalModal";
import SpeiManualModal from "../../../components/SpeiManualModal";
import SpeiMPModal from "../../../components/SpeiMPModal";
import { supabase } from "../../../supabase";
import PedidosConsultorioPanel, { contarPedidosConsultorioPendientes } from "../../clinical/PedidosConsultorioPanel";
import { C_LIGHT, BRAND } from "../../../constants";
import { $, logAudit, soloDigitosTel, telefonosMxEquivalentes, normalizeForSearch } from "../../../utils";
import { buscarProductos } from "../../../lib/busqueda/buscar";
import { correccionPalabrasBusqueda } from "../../../utils/fuzzySearch";
import { opcionesFiltroPresentacion, productoPasaFiltroPresentacion } from "../../../lib/filtroPresentacion";
import FiltroPresentacionChips from "../../../components/FiltroPresentacionChips";
import PosAjusteStock from "./PosAjusteStock";
import { cargarAliasBusqueda } from "../../../lib/busqueda/alias";
import { etiquetaIntencionMostrador } from "../../../utils/intencionMostrador";
import { filasDeltaAnaquel, mergeCatalogoDelta } from "../../../lib/catalogoDeltaPos";
import { aplicarModoCatalogo } from "../../../lib/catalogoConsulta";
import { findProductExactScan, looksLikeBarcodeInput, looksLikeInternalSku, looksLikeCompleteScanInput, isCompleteBarcodeLength, isAllDigitsInput, normalizeBarcodeRaw, queryCatalogoDesdeInputPos, shouldClearScanMiss, shouldReplaceScanInput, esperaBusquedaPos } from "../../../utils/barcodeProductLookup";
import { posSubtituloProducto, posEtiquetaVariante, tituloPublicoProducto } from "../../../utils/posProductDisplay";
import { grupoEquivalentesDeBusqueda, claveSustancia } from "../../../utils/equivalentesPos";
import TableroEquivalentes, { TableroResultados } from "./TableroEquivalentes";
import { cobroUnidad, modoVentaDeLinea, precioBlisterParaVenta, precioUnidadParaVenta, productoVendeBlister, unidadesAlAbrirCaja } from "../../../utils/precioUnidad";
import {
  cajasAAbrirParaPiezas,
  cajasAAbrirPorError,
  esErrorPiezasSueltas,
  existenciaMostradorPos,
  piezasSueltasDisponibles,
  blistersDisponibles,
  precioMostradorPos,
  productoCajaEsFalsa,
  productoConPvpMostrador,
  productoIdEnErrorStock,
  stockMostradorPos,
} from "../../../utils/productoCajaFalsa";
import { productoEsVendible } from "../../../utils/productoVendible";
import { esServicio, lineaFaltaStock, serviciosAtencionActivos, STOCK_SERVICIO_POS } from "../../../lib/servicioSalud";
import PosAtencionRapida from "./PosAtencionRapida";
import { IconoAnaquel, IconoBlister, IconoBolsa, IconoBuscar, IconoCaja, IconoChevron, IconoPieza, filaIconoBtn } from "../../../components/pos/PosIconos";
import { cobroLinea, pesoPublico } from "../../../utils/pesoPublico";
import { indexarPromosPos, desglosarCarritoPromos, totalesConPromos, cartItemsConPromo, faltanteParaPromo, promosParaFranja, debeRecordarPromos } from "../../../lib/promoPaquetePos";
import { crearEmisorPantalla, snapshotCarrito, snapshotVentaTerminada, snapshotServicioTerminado, snapshotExtras, firmaMensaje, hayConsultaEnCurso, RUTA_PANTALLA } from "../../../lib/pantallaCliente";
import PosPromosHoy from "./PosPromosHoy";
import PrecioOferta from "../../../components/PrecioOferta";
import { precioLineaCajaPos, ordenarLotesFefo, resumenFefoMostrador } from "../../../lib/precioVentaExclusivo";
import { fechaLocalMexico } from "../../../lib/pagoServicio";
import { hoyISOMexico } from "../../../lib/fecha";
import { esCategoriaAntibiotico, esMedicamentoControlado } from "../../../constants/categoriasProducto";
import { isCoarsePointer, unlockInputForTouchKeyboard, lockInputAfterTouchKeyboard, armInputForTouchKeyboard } from "../../../utils/touchKeyboard";
import { setBloqueaReloadApp } from "../../../utils/appUpdate";
import { avisarCatalogoCambio } from "../../../utils/catalogoVivo";
import { useCatalogoVivo } from "../../../hooks/useCatalogoVivo";
import { useHidBarcodeWedge } from "../../../hooks/useHidBarcodeWedge";
import {
  suggestPosProductsLocal,
  posEsOtcConStock,
  describePosProductUseLocal,
  describePosProductUseFallback,
} from "../../../utils/posConocimientoFarmacia";
import { Box, Tag, Btn, Inp, Modal, showToast, SearchDropdown, SkeletonTable } from "../../../ui";
import GaleriaProducto from "../../../components/GaleriaProducto";
import { useProductoImagenes, productoTieneFotoInventario, fotoGuardadaMandaEnTienda } from "../../../hooks/useProductoImagenes";
import {
  CONSULTA_PRECIO_DEFAULT,
  citaPagoPendiente,
  citasPorCobrarEnCaja,
  citaEstaPagada,
  labelCanal,
  labelEstadoPagoCita,
  citaRelevanteParaResumenPOS,
} from "../../../utils/consultaConstants";
import { puedeCancelarCitaCaja, esCitaNoShow } from "../../../utils/citasAgenda";
import { fetchPedidosOnlineMostrador, esErrorColumnaCostoEnvio } from "../../../utils/pedidosTiendaWeb";
import {
  telefonoClientePedido,
  payloadMarcarPedidoListo,
  mensajeErrorSurtirPedido,
  toastsTrasSurtirOk,
} from "../../../lib/surtirPedidoOnline";
import { desgloseCambioMN, sugerenciasPagoCliente } from "../../../utils/cambioCaja";
import { desgloseMixto, mensajeErrorMixto } from "../../../utils/pagoMixto";
import { marcarMedicamentosRecetaFarmaCapitalSurtidos, marcarRecetasConsultorioSurtidas, resolverRecetaMostrador } from "../../../utils/recetaCitaSync";
import { buildRecetaHtml, imprimirRecetaDirecto, recetaOptsDesdeFila } from "../../../utils/recetaPrint";
import { formatTelefonoMx } from "../../../utils/telefonoMx";
import { planSurtirReceta } from "../../../utils/recetaDisponibilidad";
import {
  cargosProcedimientoPendientes,
  encontrarCitaCargosParaReceta,
  procedimientosPendientesDeReceta,
  totalCargos,
} from "../../../lib/surtirRecetaCargos";
import RecetaColaMostrador from "../../../components/receta/RecetaColaMostrador";
import OnboardingTour from "../../../components/OnboardingTour";
import { TOURS } from "../../../utils/tours";
import PagoServiciosPanel, { rpcRegistrarPagoServicio } from "./PagoServiciosPanel";
import SalidaCajaModal from "../../caja/SalidaCajaModal";
import { printServicioTicket } from "../../../utils/servicioTicket";
import AperturaCajaModal from "./AperturaCajaModal";
import { NuevaDevolucionModal } from "../../../DevolucionesModule";
import { esVendedor, fetchSesionCajaAbierta } from "../../../utils/cajaSesion";
import {
  formatFolioOnline,
  notifyOrderReady,
} from "../../../utils/orderReceiptWhatsApp";
import { formatTelefonoDisplay } from "../../../utils/citaWhatsApp";
import { configRowsToMap, mergeFarmaciaConfig, FARMACIA_FISCAL } from "../../../constants/farmaciaFiscal";
import PedidoOnlineCard from "../../../components/PedidoOnlineCard";
import PedidoOnlineHistRow from "../../../components/PedidoOnlineHistRow";
import { despacharEnvioPedido } from "../../../lib/envioDomicilioClient";
import { reenviarTicketCorreoPedido } from "../../../lib/reenviarTicketCorreo";

function mlDePresentacion(producto) {
  const t = `${producto?.presentacion || ""} ${producto?.nombre || ""} ${producto?.concentracion || ""}`;
  const ml = t.match(/(\d+(?:[.,]\d+)?)\s*m(?:l|ls)\b/i);
  if (ml) return parseFloat(String(ml[1]).replace(",", "."));
  const lit = t.match(/(\d+(?:[.,]\d+)?)\s*(?:litros?|l)\b/i);
  if (lit) return parseFloat(String(lit[1]).replace(",", ".")) * 1000;
  return null;
}

function posVariantesDeProducto(productos, item) {
  if (!item) return [];
  // Clave normalizada: "Neomicina + Caolin + Pectina" y "Neomicina / Caolín y
  // Pectina" son lo mismo, y comparar texto crudo partía el grupo en dos.
  const clave = claveSustancia(item);
  if (!clave) return [item];
  const matches = productos.filter((p) => p.activo !== false && claveSustancia(p) === clave);
  const list = matches.length > 1 ? matches : [item];
  // Agua oxigenada / frascos: ordenar por ml para que 100 < 230 < 480 se lea claro.
  return [...list].sort((a, b) => {
    const ma = mlDePresentacion(a);
    const mb = mlDePresentacion(b);
    if (ma != null && mb != null && ma !== mb) return ma - mb;
    const ca = String(a.concentracion || "");
    const cb = String(b.concentracion || "");
    const byConc = ca.localeCompare(cb, "es");
    if (byConc) return byConc;
    return (parseFloat(a.precio) || 0) - (parseFloat(b.precio) || 0);
  });
}

function posFichaLinea(item) {
  const { nombre, detalle } = posEtiquetaVariante(item);
  return { nombre, detalle };
}

/** Anon no puede leer `lotes` por RLS; Inventario ya usa este RPC (security definer). */
async function fetchLotesMapPos(sessionToken) {
  if (!sessionToken) return {};
  const { data, error } = await supabase.rpc("empleado_listar_lotes_inventario", {
    p_session_token: sessionToken,
  });
  if (error || !data) return {};
  const byProducto = {};
  for (const l of Array.isArray(data) ? data : []) {
    const pid = l.producto_id;
    if (!pid) continue;
    if (!byProducto[pid]) byProducto[pid] = [];
    byProducto[pid].push({
      id: l.id,
      numero_lote: l.numero_lote,
      fecha_caducidad: l.fecha_caducidad,
      cantidad_actual: l.cantidad_actual,
      activo: l.activo,
    });
  }
  return byProducto;
}

const POS_PRODUCTOS_PAGE = 500;
/** Campos que el mostrador necesita para buscar (marca/nombre) y cobrar. */
const POS_PRODUCTOS_SELECT = [
  "id", "nombre", "sku", "codigo_barras", "categoria", "stock", "stock_minimo",
  "stock_unidades", "activo", "marca", "presentacion", "principio_activo",
  "forma_farmaceutica", "precio", "precio_unidad", "precio_blister", "venta_unidad", "unidades_por_caja",
  "piezas_por_blister", "stock_blisters",
  "imagen_url", "imagen_mobile_url", "ubicacion_texto", "descripcion", "tipo",
  "denominacion_generica", "denominacion_distintiva", "concentracion",
].join(",");

function firmaLotesPos(p) {
  return (p?.lotes || []).map((l) => `${l.id}:${l.cantidad_actual}:${l.activo}`).join("|");
}

/** Baja 1 del lote FEFO en memoria, igual que abrir_caja_lote. */
function restarUnaCajaLocal(producto, hoy) {
  const lotes = Array.isArray(producto?.lotes) ? producto.lotes : [];
  const primero = ordenarLotesFefo(lotes, hoy)[0];
  if (!primero) return producto;
  const nextLotes = lotes.map((l) => {
    const mismo = primero.id != null && l.id != null
      ? String(l.id) === String(primero.id)
      : l === primero;
    if (!mismo) return l;
    const qty = Math.max(0, (Number(l.cantidad_actual) || 0) - 1);
    return { ...l, cantidad_actual: qty, activo: qty > 0 ? l.activo !== false : false };
  });
  return { ...producto, lotes: nextLotes };
}

function normalizarListaProductosPos(data) {
  if (Array.isArray(data)) return data;
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/** Igual que Inventario: si el RPC enorme falla o viene vacío, pagina la tabla. */
async function fetchProductosPosPaginado() {
  const filas = [];
  for (let desde = 0; ; desde += POS_PRODUCTOS_PAGE) {
    const { data, error } = await aplicarModoCatalogo(
      supabase
        .from("productos")
        .select(POS_PRODUCTOS_SELECT)
        .eq("activo", true),
      "anaquel",
    )
      .order("nombre")
      .order("id")
      .range(desde, desde + POS_PRODUCTOS_PAGE - 1);
    if (error) return { data: null, error };
    filas.push(...(data || []));
    if ((data || []).length < POS_PRODUCTOS_PAGE) break;
  }
  return { data: filas, error: null };
}

/**
 * Catálogo del POS para búsqueda (Huggies, marcas, etc.).
 * El RPC anida lotes y con ~1200 SKU a veces trunca/falla; sin fallback
 * el buscador queda vacío aunque Inventario sí encuentre el producto.
 */
async function fetchProductosCatalogoPos(sessionToken) {
  // El RPC junta todo el catálogo en un JSON (vitrina incluida) y llena la respuesta.
  // El anaquel pagina y los lotes llegan aparte.
  const paginado = await fetchProductosPosPaginado();
  if (!paginado.error && (paginado.data || []).length > 0) return paginado;
  if (sessionToken) {
    const { data, error } = await supabase.rpc("empleado_listar_productos_con_lotes_pos", {
      p_session_token: sessionToken,
    });
    const list = normalizarListaProductosPos(data).filter((p) => p?.bajo_pedido !== true);
    if (!error && list.length > 0) return { data: list, error: null };
    if (error) console.warn("[POS] RPC catálogo:", error.message || error);
  }
  if (paginado.error) return { data: [], error: paginado.error };
  return { data: paginado.data || [], error: null };
}

/**
 * Margen al pedir cambios: solo cubre un commit tardío (updated_at anterior a `ahora`).
 * Corto a propósito: si fuera grande, cada evento volvería a bajar todo lo tocado en esa ventana.
 * Lo que se escape lo recoge el refresco completo periódico.
 */
const CATALOGO_DELTA_MARGEN_MS = 30 * 1000;
/** Refresco completo de seguridad. 30 min: cada 5 min se volvía a bajar el catálogo y se comía el egress del plan gratis. */
const CATALOGO_FULL_CADA_MS = 30 * 60 * 1000;

/**
 * Solo los productos que cambiaron desde `desde` (ISO). Devuelve null si el RPC
 * no existe todavía o falla: quien llama cae al refresco completo de siempre.
 */
async function fetchCatalogoDeltaPos(sessionToken, desde) {
  if (!sessionToken || !desde) return null;
  try {
    const { data, error } = await supabase.rpc("empleado_listar_productos_pos_delta", {
      p_session_token: sessionToken,
      p_desde: desde,
    });
    if (error || !data || typeof data !== "object") return null;
    const productos = Array.isArray(data.productos) ? data.productos : null;
    if (!productos || !data.ahora) return null;
    return { ahora: data.ahora, productos };
  } catch {
    return null;
  }
}

function enrichPosProductosConLotes(prodsRaw, lotesByProducto = {}, hoy = hoyISOMexico()) {
  return (prodsRaw || []).map((p) => {
    const nested = Array.isArray(p.lotes) ? p.lotes : [];
    const extra = lotesByProducto[p.id] || lotesByProducto[String(p.id)] || [];
    const lotes = nested.some((l) => Number(l?.cantidad_actual) > 0) ? nested : (extra.length ? extra : nested);
    // Solo lotes vendibles (FEFO excluye vencidos): la ficha/bloqueo no deben
    // tumbar la venta si hay otro lote fresco del mismo EAN.
    const fefo = ordenarLotesFefo(lotes, hoy);
    const minCad = fefo.reduce((m, l) => {
      const cad = l?.fecha_caducidad ? String(l.fecha_caducidad).slice(0, 10) : null;
      if (!cad) return m;
      return !m || cad < m ? cad : m;
    }, null);
    return { ...p, lotes, min_caducidad_lotes: minCad };
  });
}

function mapEspecialesCaducidad(rows) {
  const map = {};
  for (const r of rows || []) {
    if (r?.lote_id == null) continue;
    map[r.lote_id] = r;
    map[String(r.lote_id)] = r;
  }
  return map;
}

async function fetchEspecialesCaducidadPos(sessionToken) {
  if (!sessionToken) return {};
  const { data, error } = await supabase.rpc("empleado_precios_especiales_caducidad_vigentes", {
    p_session_token: sessionToken,
  });
  if (error || !data) return {};
  return mapEspecialesCaducidad(Array.isArray(data) ? data : []);
}

function precioCajaDesdeProducto(producto, qty, propuestasByLote) {
  // Caja falsa (chupón, pote Jaloma): ficha y carrito cobran el mismo precio de pieza.
  return precioLineaCajaPos(
    productoConPvpMostrador(producto),
    qty,
    propuestasByLote,
    fechaLocalMexico(),
  );
}

const POS_USO_CACHE_KEY = "farmacapital_pos_uso_cache_v2";

function posEsUsoGenericoObsoleto(text) {
  const t = String(text || "").trim().toLowerCase();
  if (!t) return false;
  return (
    t === "producto de venta libre. indica seguir las instrucciones del envase o consultar al químico farmacéutico."
    || t === "producto de venta libre. indica seguir las instrucciones del envase o consultar al quimico farmaceutico."
    || (t.includes("consultar al químico") && t.includes("producto de venta libre") && t.length < 120)
    || (t.includes("consultar al quimico") && t.includes("producto de venta libre") && t.length < 120)
  );
}

function posDescripcionPareceTicket(text) {
  const d = String(text || "").trim();
  if (!d) return false;
  if (/\$|descto|ticket\s|lab\s+pisa|\|\s*lab|\d+\s*ml\s*\|/i.test(d)) return true;
  if (/\d+[.,]\d{2}/.test(d) && d.length > 40) return true;
  return false;
}

function posDescripcionEsUsoValido(item) {
  const d = String(item?.descripcion || "").trim();
  if (!d || posDescripcionPareceTicket(d)) return false;
  const nom = String(item?.nombre || "").trim().toLowerCase();
  if (nom && d.toLowerCase() === nom) return false;
  return true;
}

function posUsoFallback(item) {
  return describePosProductUseFallback(item);
}

function posUsoParaMostrar(item, usoTexto) {
  const t = String(usoTexto || "").trim();
  if (t && !posDescripcionPareceTicket(t) && !posEsUsoGenericoObsoleto(t)) return t;
  return posUsoFallback(item);
}

function readPosUsoCache() {
  try {
    const raw = localStorage.getItem(POS_USO_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writePosUsoCacheEntry(productId, texto) {
  try {
    const prev = readPosUsoCache();
    prev[String(productId)] = texto;
    localStorage.setItem(POS_USO_CACHE_KEY, JSON.stringify(prev));
  } catch {
    /* noop */
  }
}

function posEtiquetaForma(item) {
  const f = String(item?.forma_farmaceutica || "").trim();
  if (f) return f;
  const n = String(item?.nombre || "").toLowerCase();
  if (/\bcaps?\b|cápsula|capsula|\bcap\b/.test(n)) return "Cápsula";
  if (/\bcomp\b|comprimido|tablet/.test(n)) return "Comprimido";
  if (/jarabe|suspensi[oó]n|\bsusp\b/.test(n)) return "Jarabe / suspensión";
  if (/crema|gel|ung[uü]ento|loci[oó]n/.test(n)) return "Uso tópico";
  if (/soluci[oó]n|spray|gotas/.test(n)) return "Solución / gotas";
  return null;
}

function PosProductoFichaPanel({
  item,
  productos,
  onVolver,
  volverTexto = "Volver a los resultados",
  onSelectVariante,
  onAddCaja,
  onAddUnidad,
  onAddBlister,
  onAbrirCaja,
  onAbrirBlister,
  onToast,
  getStockCajasPOS,
  productoSinLotesPEPS,
  enCarrito = 0,
  stockFifo = 0,
  resumenFefo = null,
  usoTexto,
  usoLoading,
  C,
  isMobilePos,
  isNarrow,
  sticky = false,
}) {
  const [fotoAbierta, setFotoAbierta] = useState(false);
  const fotoBtnRef = useRef(null);
  const tieneFotoInventario = productoTieneFotoInventario(item) && !fotoGuardadaMandaEnTienda(item);
  const { imagenes: galeria } = useProductoImagenes(
    tieneFotoInventario ? item?.id : null,
    item?.imagen_url || item?.imagen_mobile_url || "",
  );

  useEffect(() => {
    setFotoAbierta(false);
  }, [item?.id]);

  const cerrarFoto = useCallback(() => {
    setFotoAbierta(false);
    queueMicrotask(() => fotoBtnRef.current?.focus?.());
  }, []);

  const panelShell = {
    marginBottom: 14,
    borderRadius: 16,
    border: `1px solid ${item ? C.blue + "35" : C.border}`,
    background: C.card,
    overflow: "hidden",
    boxShadow: item ? "0 8px 28px rgba(30,58,186,.08)" : "none",
    minHeight: isMobilePos ? 200 : 260,
    ...(sticky ? { position: "sticky", top: 0, zIndex: 25 } : {}),
  };

  if (!item) {
    return (
      <div style={{ ...panelShell, display: "flex", alignItems: "center", justifyContent: "center", padding: "28px 20px" }}>
        <div style={{ textAlign: "center", maxWidth: 420 }}>
          <div style={{ marginBottom: 10, color: C.blue, opacity: 0.72, display: "flex", justifyContent: "center" }}>
            <IconoBuscar size={isMobilePos ? 36 : 44} />
          </div>
          <div style={{ fontWeight: 900, fontSize: isMobilePos ? 16 : 18, color: C.text, marginBottom: 6 }}>
            Busca o escanea un producto
          </div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: C.textMid }}>
            La ficha aparece aquí: foto grande, presentación, forma farmacéutica y para qué se usa normalmente.
            Enter en el buscador muestra todos los resultados.
          </p>
        </div>
      </div>
    );
  }

  const variantes = posVariantesDeProducto(productos, item);
  const servicio = esServicio(item);
  const stockCajas = getStockCajasPOS(item);
  const sinLotes = productoSinLotesPEPS(item);
  const cajaFalsa = productoCajaEsFalsa(item);
  const existencia = existenciaMostradorPos(item, stockCajas);
  const stockVisible = stockMostradorPos(item, stockCajas);
  const precioFicha = precioMostradorPos(item);
  const vendeBlister = productoVendeBlister(item);
  const stockBlisters = Number(item.stock_blisters) || 0;
  const stockPiezas = Number(item.stock_unidades) || 0;
  const agotado = existencia.agotado;
  const etiquetaStock = existencia.texto;
  const sinPrecio = cajaFalsa ? precioFicha <= 0.01 : !productoEsVendible(item);
  const yaEnCarritoMax = !item.venta_unidad && stockFifo > 0 && enCarrito >= stockFifo;
  const usoResuelto = posUsoParaMostrar(item, usoTexto);
  const uso = usoLoading && posEsUsoGenericoObsoleto(usoResuelto)
    ? "Consultando uso con Claude…"
    : usoResuelto;
  const forma = posEtiquetaForma(item);
  const stack = isMobilePos || isNarrow;

  const metaCell = (label, value) => (
    <div style={{ background: C.bg, borderRadius: 10, padding: "10px 12px", minWidth: 0 }}>
      <div style={{ fontSize: 10, fontWeight: 800, color: C.textDim, letterSpacing: 0.4, marginBottom: 4, textTransform: "uppercase" }}>
        {label}
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: value ? C.text : C.textDim, lineHeight: 1.35 }}>
        {value || "—"}
      </div>
    </div>
  );

  return (
    <>
    <div style={panelShell} data-tour="pos-ficha-producto">
      {onVolver && (
        <button
          type="button"
          onClick={onVolver}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            width: "100%",
            padding: stack ? "10px 14px" : "10px 20px",
            border: "none",
            borderBottom: `1px solid ${C.border}`,
            background: C.bg,
            color: C.blue,
            font: "inherit",
            fontSize: 13,
            fontWeight: 800,
            cursor: "pointer",
            textAlign: "left",
          }}
        >
          <span aria-hidden>←</span> {volverTexto}
        </button>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: stack ? "1fr" : "minmax(200px, 34%) 1fr",
          gap: stack ? 14 : 20,
          padding: stack ? 14 : "18px 20px",
          alignItems: stack ? "stretch" : "start",
        }}
      >
        {galeria.length ? (
          <div
            style={{
              position: "relative",
              borderRadius: 14,
              overflow: "hidden",
              background: "#fff",
              border: `1px solid ${C.border}`,
              minHeight: stack ? 180 : 240,
              maxHeight: stack ? 220 : 280,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: stack ? 10 : 14,
              width: "100%",
              boxSizing: "border-box",
            }}
          >
            <GaleriaProducto
              imagenes={galeria}
              alt={tituloPublicoProducto(item)}
              maxAlto={stack ? 200 : 252}
              onImagenClick={() => setFotoAbierta(true)}
              imagenRef={fotoBtnRef}
              mostrarPuntos={false}
            />
          </div>
        ) : (
          <div
            style={{
              borderRadius: 14,
              overflow: "hidden",
              background: "#fff",
              border: `1px solid ${C.border}`,
              minHeight: stack ? 180 : 240,
              maxHeight: stack ? 220 : 280,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: stack ? 10 : 14,
            }}
          >
            <span style={{ color: C.textDim, opacity: 0.55 }} aria-hidden>
              <IconoPieza size={56} />
            </span>
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
          <div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginBottom: 6 }}>
              <span style={{ color: C.textDim, fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>{item.sku}</span>
              {esMedicamentoControlado(item) && <Tag col={C.red} sm>Controlado</Tag>}
              {esCategoriaAntibiotico(item.categoria) && !esMedicamentoControlado(item) && (
                <Tag col={C.amber} sm>Receta recomendada</Tag>
              )}
              {servicio ? <Tag col={C.teal} sm>Atención</Tag> : null}
              {!servicio && item.tipo === "generico" && <Tag col={C.teal} sm>Genérico</Tag>}
              {!servicio && !esMedicamentoControlado(item) && !esCategoriaAntibiotico(item.categoria) && (
                <Tag col={C.blue} sm>Venta libre</Tag>
              )}
              {!servicio && (sinLotes ? <Tag col={C.red} sm>Sin lotes</Tag> : agotado ? <Tag col={C.red} sm>Agotado</Tag> : <Tag col={C.green} sm>{etiquetaStock}</Tag>)}
            </div>
            {!servicio && (
              <PosAjusteStock producto={item} stockCajas={stockCajas} C={C} onToast={onToast} />
            )}
            <h2 style={{ margin: 0, fontSize: stack ? 17 : 20, fontWeight: 900, color: C.text, lineHeight: 1.25 }}>
              {tituloPublicoProducto(item)}
            </h2>
            {posSubtituloProducto(item) && (
              <div style={{ fontSize: 12, color: C.textMid, marginTop: 6, lineHeight: 1.4 }}>
                {posSubtituloProducto(item)}
              </div>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: stack ? "1fr 1fr" : "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {metaCell("Gramaje / dosis", item.concentracion || null)}
            {metaCell("Presentación", item.presentacion || null)}
            {metaCell("Forma", forma)}
          </div>

          <div style={{ background: C.blueDim, borderRadius: 12, padding: "12px 14px" }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: C.blue, letterSpacing: 0.5, marginBottom: 6, textTransform: "uppercase" }}>
              Para qué se usa normalmente
            </div>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: usoLoading ? C.textDim : C.textMid, fontStyle: usoLoading ? "italic" : "normal" }}>
              {uso}
            </p>
          </div>

          {variantes.length > 1 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, color: C.textDim, letterSpacing: 0.5, marginBottom: 8 }}>
                Otras presentaciones (mismo principio)
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {variantes.map((v) => {
                  const sel = v.id === item.id;
                  const { nombre, detalle } = posFichaLinea(v);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVariante(v)}
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: `2px solid ${sel ? C.blue : C.border}`,
                        background: sel ? C.blueDim : C.bg,
                        cursor: "pointer",
                        fontSize: 12,
                        fontWeight: sel ? 800 : 600,
                        color: sel ? C.blue : C.text,
                        textAlign: "left",
                        maxWidth: 220,
                      }}
                    >
                      <div style={{ fontWeight: 800, lineHeight: 1.25 }}>{nombre || v.nombre}</div>
                      {detalle ? (
                        <div style={{ fontSize: 11, color: C.textMid, marginTop: 2, fontWeight: 600, lineHeight: 1.3 }}>
                          {detalle}
                        </div>
                      ) : null}
                      <div style={{ fontSize: 11, color: C.textDim, marginTop: 2 }}>{$(v.precio)}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, justifyContent: "space-between" }}>
            <div>
              <div style={{ fontSize: 11, color: C.textDim, marginBottom: 2 }}>Precio</div>
              <div style={{ fontSize: stack ? 22 : 26, fontWeight: 900, color: C.blue, lineHeight: 1 }}>
                {item.descuento_pct > 0 && !cajaFalsa ? (
                  <PrecioOferta prod={item} size="md" showAhorro={false} />
                ) : (
                  $(cajaFalsa ? (precioUnidadParaVenta(item) || precioFicha) : pesoPublico(precioFicha))
                )}
              </div>
              {!cajaFalsa && Math.abs((parseFloat(item.precio) || 0) - pesoPublico(item.precio)) > 0.001 && !(item.descuento_pct > 0) && (
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 4 }}>
                  Lista {$(item.precio)} · en caja se cobra peso entero
                </div>
              )}
            </div>
            {!servicio && (
            <span style={{ fontSize: 12, fontWeight: 700, color: item.ubicacion_texto ? C.blue : C.textDim, display: "inline-flex", alignItems: "center", gap: 6 }}>
              <IconoAnaquel size={15} />
              {item.ubicacion_texto || "Sin ubicación"}
            </span>
            )}
          </div>

          {!servicio && resumenFefo?.ok && (
            <div
              data-testid="pos-fefo-aviso"
              style={{
                borderRadius: 10,
                padding: "10px 12px",
                border: `1px solid ${
                  resumenFefo.nivel === "critico" || resumenFefo.nivel === "sin_fecha"
                    ? C.amber
                    : resumenFefo.nivel === "alerta"
                      ? "#f59e0b55"
                      : C.border
                }`,
                background:
                  resumenFefo.nivel === "critico" || resumenFefo.nivel === "sin_fecha"
                    ? "#fffbeb"
                    : resumenFefo.nivel === "alerta"
                      ? "#fffbeb"
                      : C.bg,
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 800, color: C.textDim, letterSpacing: 0.4, marginBottom: 4, textTransform: "uppercase" }}>
                Caducidad · FEFO
              </div>
              <div style={{ fontSize: 13, fontWeight: 800, color: C.text, lineHeight: 1.35 }}>
                {resumenFefo.titulo}
              </div>
              {resumenFefo.secundaria && (
                <div style={{ fontSize: 12, color: C.textMid, marginTop: 4, fontWeight: 600 }}>
                  {resumenFefo.secundaria}
                </div>
              )}
              {resumenFefo.especial != null && (
                <div style={{ fontSize: 12, color: C.amber, marginTop: 4, fontWeight: 800 }}>
                  Precio especial {$(resumenFefo.especial)} · por caducar
                </div>
              )}
              {typeof resumenFefo.dias === "number" && resumenFefo.dias <= 90 && (
                <div style={{ fontSize: 11, color: C.textMid, marginTop: 4 }}>
                  {resumenFefo.dias === 0
                    ? "Caduca hoy (fin de mes)."
                    : resumenFefo.dias < 0
                      ? "Lote vencido — no debería venderse."
                      : `Quedan ${resumenFefo.dias} días hasta fin de mes.`}
                </div>
              )}
              {resumenFefo.nivel === "sin_fecha" && (
                <div style={{ fontSize: 11, color: C.amber, marginTop: 4, fontWeight: 700 }}>
                  Sin MMAA se vende primero. Corrige en Lotes o Recibir.
                </div>
              )}
            </div>
          )}

          {!servicio && vendeBlister && (
            <div style={{ fontSize: 12, fontWeight: 700, color: C.textMid }}>
              {stockCajas} cajas · {stockBlisters} blisters · {stockPiezas} piezas
            </div>
          )}

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 4 }}>
            {servicio ? (
              <Btn
                col={C.teal}
                full
                disabled={sinPrecio}
                onClick={() => onAddCaja(item)}
                style={filaIconoBtn()}
              >
                <IconoBolsa size={18} />
                {sinPrecio ? "Sin precio de venta" : `Agregar · ${$(pesoPublico(item.precio))}`}
              </Btn>
            ) : sinPrecio ? (
              <Btn col={C.amber} disabled full>
                Sin precio de venta — cárgalo en Inventario
              </Btn>
            ) : cajaFalsa ? (
              <Btn
                col={C.blue}
                full
                disabled={stockVisible <= 0}
                onClick={() => {
                  if (item.stock_unidades > 0) onAddUnidad(item);
                  else if (stockCajas > 0) onAddCaja(item);
                  else showToast("Sin stock disponible.", "warning");
                }}
                style={filaIconoBtn()}
              >
                <IconoPieza size={18} />
                Agregar · {$(precioUnidadParaVenta(item) || precioFicha)}
              </Btn>
            ) : item.venta_unidad ? (
              <>
                <Btn col={C.blue} disabled={stockCajas <= 0} onClick={() => onAddCaja(item)} style={filaIconoBtn({ flex: "1 1 140px" })}>
                  <IconoCaja size={18} />
                  Caja · {$(item.precio)}
                </Btn>
                {vendeBlister && (
                  <Btn
                    outline
                    col={C.blue}
                    disabled={blistersDisponibles(item, stockCajas) <= 0}
                    onClick={() => {
                      if (blistersDisponibles(item, stockCajas) > 0) onAddBlister(item);
                      else showToast("Sin stock disponible.", "warning");
                    }}
                    style={filaIconoBtn({ flex: "1 1 140px" })}
                  >
                    <IconoBlister size={18} />
                    Blister · {$(precioBlisterParaVenta(item))}
                  </Btn>
                )}
                <Btn
                  outline
                  col={C.green}
                  disabled={piezasSueltasDisponibles(item, stockCajas) <= 0 && stockCajas <= 0}
                  onClick={() => {
                    if (piezasSueltasDisponibles(item, stockCajas) > 0) onAddUnidad(item);
                    else if (stockCajas > 0) onAbrirCaja(item);
                    else showToast("Sin stock disponible.", "warning");
                  }}
                  style={filaIconoBtn({ flex: "1 1 140px" })}
                >
                  <IconoPieza size={18} />
                  Pieza · {$(precioUnidadParaVenta(item))}
                </Btn>
              </>
            ) : (
              <Btn
                col={C.blue}
                full
                disabled={sinLotes || stockCajas <= 0 || yaEnCarritoMax}
                onClick={() => {
                  if (sinLotes) {
                    showToast("Sin lotes registrados. Ve a Inventario → Lotes.", "warning");
                    return;
                  }
                  onAddCaja(item);
                }}
                style={filaIconoBtn()}
              >
                <IconoBolsa size={18} />
                {yaEnCarritoMax
                  ? `Ya en el carrito · ${enCarrito} de ${stockFifo}`
                  : `Agregar · ${$(item.precio)}`}
              </Btn>
            )}
          </div>
        </div>
      </div>
    </div>
    <Modal open={Boolean(fotoAbierta && galeria.length)} onClose={cerrarFoto} title={tituloPublicoProducto(item)}>
      <GaleriaProducto
        imagenes={galeria}
        alt={tituloPublicoProducto(item)}
        maxAlto={520}
        style={{ borderRadius: 12, background: "#fff" }}
        mostrarPuntos={false}
      />
    </Modal>
    </>
  );
}

function PosCampoBusqueda({ forzar, onCommit, onClear, inputRef, onKeyDown, onFocus, onBlur, onTouchStart, onMouseDown, isNarrow, C }) {
  const [texto, setTexto] = useState("");
  const localRef = useRef("");
  const vistoRef = useRef(0);
  useEffect(() => {
    if (!forzar || forzar.n === vistoRef.current) return;
    vistoRef.current = forzar.n;
    const next = forzar.value ?? "";
    localRef.current = next;
    setTexto(next);
  }, [forzar]);
  const hay = texto.trim().length > 0;
  return (
    <>
      <input
        ref={inputRef}
        className="farmacapital-pos-srch farmacapital-field-input"
        data-tour="pos-buscador"
        inputMode="text"
        enterKeyHint="enter"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        value={texto}
        onTouchStart={onTouchStart}
        onMouseDown={onMouseDown}
        onChange={(e) => {
          const v = e.currentTarget.value;
          localRef.current = v;
          setTexto(v);
          onCommit(v);
        }}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        placeholder="Código, SKU, nombre o molestia"
        style={{ width: "100%", boxSizing: "border-box", padding: hay ? "9px 38px 9px 13px" : "9px 13px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#ffffff", color: C.text, WebkitTextFillColor: C.text, caretColor: C.text, colorScheme: "light", fontSize: isNarrow ? 16 : 13, outline: "none", fontFamily: "var(--fc-body)", touchAction: "manipulation", minHeight: 44 }}
      />
      {hay && (
        <button
          type="button"
          onClick={() => {
            localRef.current = "";
            setTexto("");
            onClear();
          }}
          aria-label="Borrar búsqueda"
          title="Borrar búsqueda"
          style={{
            position: "absolute",
            right: 8,
            top: "50%",
            transform: "translateY(-50%)",
            width: 28,
            height: 28,
            borderRadius: 14,
            border: "none",
            background: "transparent",
            color: C.textDim,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
            lineHeight: 1,
            padding: 0,
          }}
        >
          ×
        </button>
      )}
    </>
  );
}

export default function POS({negocio,usuario,initialTab="venta",onNavigate,onSesionExpirada,onCerrarSesion}){
  const exigeCaja = esVendedor(usuario);
  const [cajaAbierta, setCajaAbierta] = useState(() => !esVendedor(usuario));
  const [cajaCheck, setCajaCheck] = useState(() => !esVendedor(usuario));
  const [cajaVerifyError, setCajaVerifyError] = useState(null);
  const [cajaRetry, setCajaRetry] = useState(0);
  const [sesionCaja, setSesionCaja] = useState(null);
  /** Admin/gerente: abrir caja a voluntad sin bloquear la venta. */
  const [mostrarAperturaOpcional, setMostrarAperturaOpcional] = useState(false);
  const C = C_LIGHT;
  /** Vista estrecha (tablet / ventana angosta): tipografía, grillas, cabecera. */
  const isNarrow = useMediaQuery("(max-width: 1100px)");
  /** Solo celular / pantalla muy estrecha: carrito en modal + barra Carrito/total/? (no afecta escritorio). */
  const isMobilePos = useMediaQuery("(max-width: 768px)");
  const [tab,setTab]         = useState(initialTab); // venta | online | consultas | servicios | pedidos_cons
  const [pedidosConsN, setPedidosConsN] = useState(0);
  const [salidaCajaOpen, setSalidaCajaOpen] = useState(false);
  const [productos,setProds] = useState([]);
  const [cart,setCart]       = useState([]);
  // Nombre que la pantalla del cliente muestra en «Te atendió …» (usuarios.nombre_pantalla).
  // Es quien tiene la sesión del POS, que es también quien abrió la caja (caja_sesiones.empleado_id).
  const [nombreAtiende, setNombreAtiende] = useState(() => String(usuario?.nombre || "").trim().split(/\s+/)[0] || "");
  useEffect(() => {
    let vivo = true;
    setNombreAtiende(String(usuario?.nombre || "").trim().split(/\s+/)[0] || "");
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (tok) {
      supabase.rpc("empleado_nombre_pantalla", { p_session_token: tok }).then(({ data: n, error: e }) => {
        if (vivo && !e && typeof n === "string" && n.trim()) setNombreAtiende(n.trim());
      });
    }
    return () => { vivo = false; };
  }, [usuario?.id, usuario?.nombre]);
  // Compra de personal (precio de empleado): manda el carrito a aprobación
  // en vez de cobrarlo. Ver src/ComprasPersonalModule.jsx y
  // sql/patch_compra_personal_20260925.sql.
  const [modalCompraPersonal, setModalCompraPersonal] = useState(false);
  const [personalActivo, setPersonalActivo] = useState([]);
  const [beneficiarioId, setBeneficiarioId] = useState("");
  const [enviandoCompraPersonal, setEnviandoCompraPersonal] = useState(false);
  const especialesRef = useRef({});
  useEffect(() => {
    setBloqueaReloadApp(cart.length > 0, "pos-cart");
    return () => setBloqueaReloadApp(false, "pos-cart");
  }, [cart.length]);
  const [srch,setSrch]       = useState("");
  const [filtroForma, setFiltroForma] = useState("");
  const [filtroDosis, setFiltroDosis] = useState("");
  const srchRef = useRef(null);
  const busquedaTimerRef = useRef(null);
  const forzarBusquedaN = useRef(0);
  const [forzarBusqueda, setForzarBusqueda] = useState({ n: 0, value: "" });
  const fijarTextoBusqueda = useCallback((value) => {
    clearTimeout(busquedaTimerRef.current);
    const next = value ?? "";
    setSrch(next);
    forzarBusquedaN.current += 1;
    setForzarBusqueda({ n: forzarBusquedaN.current, value: next });
  }, []);
  const srchWrapRef = useRef(null);
  /** Tour POS: botón "?" va en la barra de carrito (no FAB esquina). */
  const posTourRef = useRef(null);
  // En tablet/celular no autoenfocar: Android enfoca sin abrir el teclado y el toque siguiente no hace nada.
  useEffect(() => {
    if (tab !== "venta" || typeof window === "undefined") return;
    if (isCoarsePointer() || window.matchMedia("(max-width: 768px)").matches) return;
    srchRef.current?.focus();
  }, [tab]);
  useEffect(() => {
    if (tab !== "venta") return;
    armInputForTouchKeyboard(srchRef.current);
  }, [tab]);
  const [favs,setFavs]       = useState(()=>{ try{ return JSON.parse(localStorage.getItem("farmacapital_pos_favs")||"[]"); }catch{ return []; } });
  const toggleFav = id => {
    setFavs(p=>{
      const n = p.includes(id)?p.filter(x=>x!==id):[...p,id].slice(0,8);
      localStorage.setItem("farmacapital_pos_favs", JSON.stringify(n));
      return n;
    });
  };
  const [pay,setPay]         = useState("efectivo");
  const [montoRecibido, setMontoRecibido] = useState("");
  /** Parte de la cuenta en efectivo cuando pay === "mixto". */
  const [montoMixtoEfectivo, setMontoMixtoEfectivo] = useState("");
  /** Canal de la pata tarjeta en mixto: Point MP o terminal BBVA. */
  const [mixtoCanalTarjeta, setMixtoCanalTarjeta] = useState("tarjeta");
  const mixtoMontosRef = useRef({ efectivo: 0, tarjeta: 0 });
  const [usarCredito, setUsarCredito] = useState(false);
  const [montoCredito, setMontoCredito] = useState("");
  const [tel,setTel]         = useState("");
  const [cli,setCli]         = useState(null);
  const [modalDev, setModalDev] = useState(false);
  const [devQuery, setDevQuery] = useState("");
  const [ticket,setTicket]   = useState(null);
  /** Procedimientos del consultorio por cobrar del paciente identificado (cita_cargos pendientes). */
  const [cargosConsultorio, setCargosConsultorio] = useState([]);
  const [citasCargos, setCitasCargos] = useState([]);
  const cargosPorAgregarRef = useRef(null);
  const ticketRef = useRef(null);
  const [rxM,setRxM]         = useState(null);
  const [rx,setRx]           = useState({receta:"",medico:"",cedula:"",paciente:"",indicaciones:""});
  const [pedOnline,setPedOn] = useState([]);
  const [pedOnlineHist,setPedOnHist] = useState([]);
  const surtirLockRef = useRef(false);
  /** Todas las citas en ventana (para resumen de estado de pago). */
  const [citasVentana, setCitasVentana] = useState([]);
  /** Citas con la consulta pendiente de cobro en caja (agendadas en línea o en Agenda de consultas). */
  const [consxCobrar,setConsCobrar] = useState([]);
  /** Recetas del consultorio en cola para imprimir / surtir (planta baja). */
  const [recetasPorSurtir, setRecetasPorSurtir] = useState([]);
  const [buscaConsulta, setBuscaConsulta] = useState("");
  const consultaMatch = useCallback((...parts) => {
    const q = buscaConsulta.trim().toLowerCase();
    if (!q) return true;
    const blob = parts.filter(Boolean).join(" ").toLowerCase();
    if (blob.includes(q)) return true;
    const digits = q.replace(/\D/g, "");
    return digits.length >= 3 && blob.replace(/\D/g, "").includes(digits);
  }, [buscaConsulta]);
  const recetasConsultaVis = useMemo(
    () => recetasPorSurtir.filter((r) => consultaMatch(r.paciente_nombre, r.paciente_telefono, r.folio, r.medico_nombre)),
    [recetasPorSurtir, consultaMatch]
  );
  const citasAdeudoSinReceta = useMemo(() => {
    const cubiertas = new Set();
    for (const rx of recetasConsultaVis) {
      const fila = encontrarCitaCargosParaReceta(citasCargos, rx);
      if (fila?.cita_id != null) cubiertas.add(String(fila.cita_id));
    }
    return citasCargos.filter(
      (c) => !cubiertas.has(String(c.cita_id)) && consultaMatch(c.nombre, c.telefono, c.motivo)
    );
  }, [citasCargos, recetasConsultaVis, consultaMatch]);
  const consxCobrarVis = useMemo(
    () => consxCobrar.filter((c) => consultaMatch(c.nombre, c.telefono, c.motivo)),
    [consxCobrar, consultaMatch]
  );
  const [imprimiendoRecetaId, setImprimiendoRecetaId] = useState(null);
  const [resolviendoRecetaId, setResolviendoRecetaId] = useState(null);
  const [consultaTelById, setConsultaTelById] = useState({});
  const [consultaCliById, setConsultaCliById] = useState({});
  const [consultaPayById, setConsultaPayById] = useState({});
  const [consultaMontoById, setConsultaMontoById] = useState({});
  const [cliSearchItems, setCliSearchItems] = useState([]);
  const [loading,setLoad]    = useState(false);
  const [guardando,setGuard] = useState(false);
  const [cartOpen, setCartOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    return !window.matchMedia("(max-width: 768px)").matches;
  });
  useEffect(() => {
    if (!(isMobilePos && cartOpen)) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev || "auto";
    };
  }, [isMobilePos, cartOpen]);
  const [mpModal,setMpModal]     = useState(false);
  const [mpFolio,setMpFolio]     = useState("");
  const [bbvaModal,setBbvaModal] = useState(false);
  const [speiModal,setSpeiModal]     = useState(false);
  const [speiMpModal,setSpeiMpModal] = useState(false);
  const [bbvaFolio,setBbvaFolio] = useState("");
  /** Tras elegir origen de receta, cobro con tarjeta (Point) usa este valor al confirmar el pago. */
  const recetaOrigenPendienteRef = useRef("no_aplica");
  const recetaOrigenEfectivoRef = useRef("no_aplica");
  const [modalConfirmEfectivo, setModalConfirmEfectivo] = useState(false);
  const [modalRecetaVenta, setModalRecetaVenta] = useState(false);
  const [modalRecetaModo, setModalRecetaModo] = useState(null);
  const [recetaOrigenSel, setRecetaOrigenSel] = useState("no_aplica");
  /** Si no es null, el modal MP cobra esa cita (no venta de carrito). */
  const mpCitaRef = useRef(null);
  /** Pago de servicios pendiente de registrar tras cobro Point. */
  const mpServicioRef = useRef(null);
  /** Pago de servicios pendiente de registrar tras confirmar la terminal BBVA. */
  const bbvaServicioRef = useRef(null);
  const [serviciosRefresh, setServiciosRefresh] = useState(0);
  const bbvaCitaRef = useRef(null);
  /** Pedido online pickup pendiente de cobro BBVA (no venta de carrito). */
  const bbvaOnlinePedidoRef = useRef(null);
  const [ventasDia,setVentasDia] = useState({total:0,count:0});
  const [folioActual,setFolioActual] = useState("VTA-00000000");
  const [fichaProd, setFichaProd] = useState(null);
  const [usoByProdId, setUsoByProdId] = useState(() => readPosUsoCache());
  const [usoLoadingId, setUsoLoadingId] = useState(null);
  const usoFetchRef = useRef(0);
  const scanAddTimerRef = useRef(null);
  const lastScanBurstRef = useRef({ raw: "", ts: 0 });
  const scanLastKeyTsRef = useRef(0);
  const escaneoOkRef = useRef(false);
  const addRef = useRef(null);
  const [promoTicket,setPromoTicket] = useState(null);
  const [promosHoy, setPromosHoy] = useState(() => new Map());
  const franjaPromosRef = useRef(null);
  const promoOfrecidaRef = useRef(false); // recordatorio "¿ofreciste las promos?": una vez por ticket
  const [recordatorioPromo, setRecordatorioPromo] = useState(null); // { modo } pendiente de cobrar
  const cargarPromosHoy = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    const { data, error } = await supabase.rpc("empleado_promos_pos_hoy", { p_session_token: tok });
    if (error) { console.warn("promos POS:", error.message); return; }
    setPromosHoy(indexarPromosPos(data));
  }, []);
  useEffect(() => {
    cargarPromosHoy();
    const t = setInterval(cargarPromosHoy, 10 * 60 * 1000);
    return () => clearInterval(t);
  }, [cargarPromosHoy]);
  // Pantalla del cliente: los días sin promo anuncia las del próximo día que tenga ("Este miércoles…").
  const [promosProximas, setPromosProximas] = useState(null);
  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) return;
      const { data, error } = await supabase.rpc("empleado_promos_pos_proximas", { p_session_token: tok });
      if (!vivo) return;
      if (error) { console.warn("promos próximas:", error.message); return; }
      setPromosProximas(data?.fecha ? { fecha: data.fecha, esHoy: Boolean(data.es_hoy), map: indexarPromosPos(data) } : null);
    };
    cargar();
    const t = setInterval(cargar, 30 * 60 * 1000);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  const [loadErr,setLoadErr] = useState("");
  const [config,setConfig]   = useState(mergeFarmaciaConfig({}, {
    precio_consulta: CONSULTA_PRECIO_DEFAULT,
    nombre_doctor: "Andrik Rodrigo Pérez Chávez",
  }));

  useEffect(() => {
    try {
      const t = sessionStorage.getItem("farmacapital_pos_initial_tab");
      if (t === "consultas" || t === "online" || t === "venta") {
        setTab(t);
        sessionStorage.removeItem("farmacapital_pos_initial_tab");
        return;
      }
    } catch (_) { /* noop */ }
    setTab(initialTab);
  }, [initialTab]);
  useEffect(() => {
    let vivo = true;
    const load = () => contarPedidosConsultorioPendientes().then((n) => { if (vivo) setPedidosConsN(n); });
    load();
    const id = setInterval(load, 60000);
    return () => { vivo = false; clearInterval(id); };
  }, [tab]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!exigeCaja) {
        // Admin puede vender sin caja; igual consultamos si ya hay sesión
        // para mostrar el badge y ocultar el botón Abrir caja.
        setCajaAbierta(true);
        setCajaCheck(true);
        setCajaVerifyError(null);
        const { sesion, auth } = await fetchSesionCajaAbierta();
        if (cancelled) return;
        if (auth) {
          showToast("Tu sesión caducó. Entra de nuevo con tu usuario — la caja no se cierra.", "warning");
          onSesionExpirada?.();
          return;
        }
        if (sesion) setSesionCaja(sesion);
        return;
      }
      const { sesion, error, auth } = await fetchSesionCajaAbierta();
      if (cancelled) return;
      if (auth) {
        showToast("Tu sesión caducó. Entra de nuevo con tu usuario — la caja no se cierra.", "warning");
        onSesionExpirada?.();
        return;
      }
      if (error) {
        setCajaVerifyError(error);
        setSesionCaja(null);
        setCajaAbierta(false);
        setCajaCheck(true);
        return;
      }
      setCajaVerifyError(null);
      setSesionCaja(sesion);
      setCajaAbierta(!!sesion);
      setCajaCheck(true);
    })();
    return () => { cancelled = true; };
  }, [exigeCaja, cajaRetry, onSesionExpirada]);

  useEffect(()=>{
    supabase.from("configuracion").select("*").then(({ data: cfg }) => {
      if (cfg && cfg.length) {
        const map = configRowsToMap(cfg);
        setConfig((p) => mergeFarmaciaConfig(map, {
          ...p,
          precio_consulta: parseFloat(map.precio_consulta) || CONSULTA_PRECIO_DEFAULT,
          nombre_doctor: map.nombre_doctor || p.nombre_doctor,
        }));
      }
    });
  }, []);

  const refrescarCitasPOS = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      setCitasVentana([]);
      setConsCobrar([]);
      setRecetasPorSurtir([]);
      return;
    }
    const hoy = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const toSv = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    const desdeDt = new Date(hoy);
    desdeDt.setDate(desdeDt.getDate() - 21);
    const hastaDt = new Date(hoy);
    hastaDt.setDate(hastaDt.getDate() + 45);
    const desde = toSv(desdeDt);
    const hasta = toSv(hastaDt);
    const { data, error } = await supabase.rpc("empleado_listar_citas_ventana_pos", {
      p_session_token: tok,
      p_desde: desde,
      p_hasta: hasta,
    });
    if (error) {
      console.error("[POS] Citas:", error);
      setCitasVentana([]);
      setConsCobrar([]);
    } else {
    const citas = Array.isArray(data) ? data : [];
    setCitasVentana(citas);
    // Las citas futuras (p. ej. un seguimiento) se cobran el día que llega el paciente, no antes.
    setConsCobrar(citasPorCobrarEnCaja(citas, toSv(hoy)));
    }
    try {
      const { data: cc, error: ccErr } = await supabase.rpc("empleado_listar_citas_cargos_pendientes", {
        p_session_token: tok,
      });
      setCitasCargos(!ccErr && Array.isArray(cc) ? cc : []);
    } catch (e) {
      console.warn("[POS] citas con cargos:", e);
      setCitasCargos([]);
    }
    try {
      const { data: recs, error: recErr } = await supabase.rpc("empleado_listar_recetas_por_surtir", {
        p_session_token: tok,
      });
      if (recErr) {
        console.warn("[POS] recetas cola:", recErr);
        setRecetasPorSurtir([]);
      } else {
        setRecetasPorSurtir(Array.isArray(recs) ? recs : []);
      }
    } catch (e) {
      console.warn("[POS] recetas cola:", e);
      setRecetasPorSurtir([]);
    }
  }, []);

  const hoySvPos = useMemo(
    () => hoyISOMexico(),
    []
  );

  const citasResumenPos = useMemo(
    () =>
      (citasVentana || [])
        .filter((c) => citaRelevanteParaResumenPOS(c, { hoySv: hoySvPos }))
        .sort((a, b) => {
          const fa = `${a.fecha || ""} ${a.hora || ""}`;
          const fb = `${b.fecha || ""} ${b.hora || ""}`;
          return fa.localeCompare(fb);
        }),
    [citasVentana, hoySvPos]
  );

  const consPendientesCount = consxCobrar.length;
  const consPagadasCount = citasResumenPos.filter((c) => citaEstaPagada(c)).length;

  const recargarPedidosOnline = useCallback(async () => {
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const shown = await fetchPedidosOnlineMostrador(supabase, tok, { maxRows: 300, histLimit: 20 });
      if (shown.colaError && !esErrorColumnaCostoEnvio(shown.colaError)) {
        console.warn("[POS] Pedidos online:", shown.colaError.message);
      } else if (shown.colaError) {
        console.warn("[POS] Pedidos online: falta pedidos.costo_envio. Corre sql/patch_pedidos_costo_envio_col_20260916.sql");
      }
      setPedOn(shown.cola || []);
      if (shown.histError) {
        console.warn("[POS] Historial online:", shown.histError.message);
      }
      setPedOnHist(shown.hist || []);
    } catch (e) {
      console.warn("[POS] recargarPedidosOnline:", e);
    }
  }, []);

  useEffect(() => {
    if (tab !== "online") return;
    recargarPedidosOnline();
  }, [tab, recargarPedidosOnline]);

  /** Actualización automática: citas siempre; pedidos online en su pestaña (cada 30 s). */
  useEffect(() => {
    const tick = () => {
      refrescarCitasPOS();
      if (tab === "online") recargarPedidosOnline();
    };
    tick();
    const iv = setInterval(tick, 30000);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [tab, refrescarCitasPOS, recargarPedidosOnline]);

  /** Citas en línea ya traen teléfono: vincular cliente automáticamente para puntos/ticket. */
  useEffect(() => {
    const pendientes = (consxCobrar || []).filter((c) => String(c.telefono || "").trim());
    if (!pendientes.length) return;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    let cancelled = false;
    pendientes.forEach((cita) => {
      const key = String(cita.id);
      if (consultaCliById[key]) return;
      void (async () => {
        try {
          const { data, error } = await supabase.rpc("empleado_buscar_clientes_pos", {
            p_session_token: tok,
            p_busqueda: cita.telefono,
            p_limit: 5,
          });
          if (cancelled || error) return;
          const rows = Array.isArray(data) ? data : [];
          const match =
            rows.find((r) => telefonosMxEquivalentes(r.telefono, cita.telefono)) ||
            rows[0] ||
            null;
          if (match) {
            setConsultaCliById((prev) => ({ ...prev, [key]: match }));
            setConsultaTelById((prev) => ({ ...prev, [key]: match.telefono || cita.telefono }));
          } else {
            setConsultaTelById((prev) => ({ ...prev, [key]: cita.telefono }));
          }
        } catch (e) {
          console.warn("[POS] cliente cita:", e);
        }
      })();
    });
    return () => {
      cancelled = true;
    };
  }, [consxCobrar, consultaCliById]);

  useEffect(() => {
    const raw = (tel || "").trim();
    if (!raw) {
      setCliSearchItems([]);
      setCli(null);
      return;
    }
    const tmr = setTimeout(async () => {
      try {
        const tok = sessionStorage.getItem("farmacapital_session_token");
        if (!tok) {
          setCliSearchItems([]);
          return;
        }
        const digits = soloDigitosTel(tel);
        if (!(digits.length >= 4 || raw.length >= 2)) {
          setCliSearchItems([]);
          return;
        }
        const { data, error } = await supabase.rpc("empleado_buscar_clientes_pos", {
          p_session_token: tok,
          p_busqueda: raw,
          p_limit: 12,
        });
        if (error) throw error;
        const rows = Array.isArray(data) ? data : [];
        setCliSearchItems(rows);
        if (digits.length >= 10) {
          const exact = rows.find((r) => telefonosMxEquivalentes(r.telefono, tel));
          setCli(exact || null);
        } else {
          setCli(null);
        }
      } catch (e) {
        console.error("[POS] Buscar clientes:", e);
        setCliSearchItems([]);
      }
    }, 320);
    return () => clearTimeout(tmr);
  }, [tel]);

  // Estado de sincronización del catálogo: desde cuándo pedir deltas y cuándo fue el último refresco completo.
  const catalogoSyncRef = useRef({ desde: null, fullAt: 0, enCurso: false, pendiente: false });

  useEffect(()=>{
    const cargar = async () => {
      setLoad(true);
      if (typeof setLoadErr === "function") setLoadErr("");
      try {
        const inicioCargaMs = Date.now();
        const tok = sessionStorage.getItem("farmacapital_session_token");
        cargarAliasBusqueda(supabase, tok);
        const [prodsRes, shown, lotesMap, especialesMap] = await Promise.all([
          tok
            ? fetchProductosCatalogoPos(tok)
            : Promise.resolve({ data: [], error: { message: "Sin sesión" } }),
          fetchPedidosOnlineMostrador(supabase, tok, { maxRows: 300, histLimit: 20 }),
          fetchLotesMapPos(tok),
          fetchEspecialesCaducidadPos(tok),
        ]);
        especialesRef.current = especialesMap || {};

        const errs = [];
        if (prodsRes?.error) errs.push(`Productos (${prodsRes.status||"?"}): ${prodsRes.error.message}`);
        if (shown.colaError && !esErrorColumnaCostoEnvio(shown.colaError)) {
          errs.push(`Pedidos online: ${shown.colaError.message}`);
        } else if (shown.colaError) {
          console.warn("[POS] Pedidos online: falta pedidos.costo_envio. Corre sql/patch_pedidos_costo_envio_col_20260916.sql");
        }
        if (shown.histError) errs.push(`Historial online: ${shown.histError.message}`);

        if (errs.length) {
          console.error("[POS] Errores de carga:", { prodsRes, shown });
          if (typeof setLoadErr === "function") setLoadErr(errs.join(" | "));
        }

        const prodsRaw = Array.isArray(prodsRes?.data) ? prodsRes.data : [];
        setProds(enrichPosProductosConLotes(prodsRaw, lotesMap));
        catalogoSyncRef.current.desde = new Date(inicioCargaMs - CATALOGO_DELTA_MARGEN_MS).toISOString();
        catalogoSyncRef.current.fullAt = Date.now();
        setPedOn(shown.cola || []);
        setPedOnHist(shown.hist || []);

      } catch (e) {
        console.error("[POS] Excepción cargando datos:", e);
        if (typeof setLoadErr === "function") setLoadErr("Error inesperado cargando datos. Revisa consola.");
        setProds([]); setPedOn([]); setPedOnHist([]); setCitasVentana([]); setConsCobrar([]); setRecetasPorSurtir([]);
      } finally {
        setLoad(false);
      }
    };
    cargar();
  },[refrescarCitasPOS]);

  /**
   * Refresco del catálogo tras un cambio (venta, recepción, edición…).
   * Antes: bajaba TODO el catálogo (+ lotes) en cada evento, de cada terminal.
   * Ahora: pide solo los productos cambiados (RPC delta) y los mezcla; cada 5 min
   * o si el RPC no existe/falla, hace el refresco completo de siempre.
   * Un solo refresco a la vez: si llegan eventos durante uno, se repite una vez al final.
   */
  const refrescarCatalogoPos = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    const sync = catalogoSyncRef.current;
    if (sync.enCurso) {
      sync.pendiente = true;
      return;
    }
    sync.enCurso = true;
    try {
      const inicioMs = Date.now();
      const requiereFull = !sync.desde || inicioMs - sync.fullAt > CATALOGO_FULL_CADA_MS;
      if (!requiereFull) {
        const delta = await fetchCatalogoDeltaPos(tok, sync.desde);
        if (delta) {
          if (delta.productos.length) {
            const especialesMap = await fetchEspecialesCaducidadPos(tok);
            especialesRef.current = especialesMap || {};
            const enriquecidos = enrichPosProductosConLotes(filasDeltaAnaquel(delta.productos), {});
            setProds((prev) => mergeCatalogoDelta(prev, enriquecidos));
          }
          sync.desde = new Date(new Date(delta.ahora).getTime() - CATALOGO_DELTA_MARGEN_MS).toISOString();
          return;
        }
      }
      cargarAliasBusqueda(supabase, tok);
      const [prodsRes, lotesMap, especialesMap] = await Promise.all([
        fetchProductosCatalogoPos(tok),
        fetchLotesMapPos(tok),
        fetchEspecialesCaducidadPos(tok),
      ]);
      if (prodsRes?.error) return;
      especialesRef.current = especialesMap || {};
      setProds(enrichPosProductosConLotes(Array.isArray(prodsRes.data) ? prodsRes.data : [], lotesMap));
      sync.desde = new Date(inicioMs - CATALOGO_DELTA_MARGEN_MS).toISOString();
      sync.fullAt = Date.now();
    } catch (_) { /* se queda el catálogo que ya está en pantalla */ }
    finally {
      sync.enCurso = false;
      if (sync.pendiente) {
        sync.pendiente = false;
        setTimeout(() => refrescarCatalogoRef.current?.(), 0);
      }
    }
  }, []);
  const refrescarCatalogoRef = useRef(null);
  refrescarCatalogoRef.current = refrescarCatalogoPos;

  useCatalogoVivo(refrescarCatalogoPos, { debounceMs: 1500 });

  useEffect(() => {
    setFichaProd((prev) => {
      if (!prev?.id) return prev;
      const next = productos.find((p) => String(p.id) === String(prev.id));
      if (!next) return prev;
      if (
        next.stock === prev.stock &&
        next.precio === prev.precio &&
        next.nombre === prev.nombre &&
        next.min_caducidad_lotes === prev.min_caducidad_lotes &&
        Number(next.stock_unidades) === Number(prev.stock_unidades) &&
        Number(next.stock_blisters) === Number(prev.stock_blisters) &&
        firmaLotesPos(next) === firmaLotesPos(prev)
      ) return prev;
      return { ...prev, ...next };
    });
  }, [productos]);

  useEffect(() => {
    refrescarCitasPOS();
  }, [refrescarCitasPOS]);

  useEffect(() => {
    const ids = new Set((consxCobrar || []).map((c) => String(c.id)));
    setConsultaTelById((prev) => {
      const next = {};
      let changed = false;
      for (const [k, v] of Object.entries(prev || {})) {
        if (ids.has(String(k))) next[k] = v;
        else changed = true;
      }
      return changed ? next : prev;
    });
    setConsultaCliById((prev) => {
      const next = {};
      let changed = false;
      for (const [k, v] of Object.entries(prev || {})) {
        if (ids.has(String(k))) next[k] = v;
        else changed = true;
      }
      return changed ? next : prev;
    });
    setConsultaPayById((prev) => {
      const next = {};
      let changed = false;
      for (const [k, v] of Object.entries(prev || {})) {
        if (ids.has(String(k))) next[k] = v;
        else changed = true;
      }
      return changed ? next : prev;
    });
    setConsultaMontoById((prev) => {
      const next = {};
      let changed = false;
      for (const [k, v] of Object.entries(prev || {})) {
        if (ids.has(String(k))) next[k] = v;
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [consxCobrar]);


  const atencionRapida = React.useMemo(
    () => serviciosAtencionActivos(productos),
    [productos],
  );

  const filDirecta = React.useMemo(() => {
    const s = queryCatalogoDesdeInputPos(srch);
    if (!s) return [];
    // Dígitos a medias (la pistola aún no cierra el EAN): no recorras el catálogo.
    if (isAllDigitsInput(srch) && !looksLikeCompleteScanInput(srch)) return [];
    const exact = findProductExactScan(productos, normalizeBarcodeRaw(srch) || s);
    if (exact) return [exact];
    if (isAllDigitsInput(srch)) return [];
    return buscarProductos(productos, s, { modo: "tienda", exacto: false });
  }, [productos, srch]);

  useEffect(() => {
    setFiltroForma("");
    setFiltroDosis("");
  }, [srch]);

  const srchEsEscaneoTmp = isAllDigitsInput(srch);
  const correccionPosTemprana = !srchEsEscaneoTmp
    ? correccionPalabrasBusqueda(productos, queryCatalogoDesdeInputPos(srch))
    : null;
  const fil = !filDirecta.length && correccionPosTemprana?.corregida
    ? buscarProductos(productos, correccionPosTemprana.corregida, { modo: "tienda", exacto: false })
    : filDirecta;

  const opcionesPresentacion = React.useMemo(() => opcionesFiltroPresentacion(fil), [fil]);
  const filPresentacion = React.useMemo(
    () => fil.filter((p) => productoPasaFiltroPresentacion(p, { forma: filtroForma, dosis: filtroDosis })),
    [fil, filtroForma, filtroDosis],
  );

  const srchEsEscaneo = isAllDigitsInput(srch);

  /**
   * Equivalentes por PA: enriquecen la búsqueda (Treda al buscar neomicina…).
   * NUNCA sustituyen la lista: lo que coincidió por nombre/marca/PA siempre se ve.
   */
  const grupoEquivalentes = React.useMemo(() => {
    if (srchEsEscaneo || !srch.trim() || !filPresentacion.length) return null;
    return grupoEquivalentesDeBusqueda(productos, filPresentacion, srch);
  }, [productos, filPresentacion, srch, srchEsEscaneo]);

  const idsEnGrupoEquivalentes = React.useMemo(() => {
    if (!grupoEquivalentes) return null;
    const ids = new Set();
    for (const lista of [
      grupoEquivalentes.coincidenciasDirectas,
      grupoEquivalentes.mismaConfiguracion,
      grupoEquivalentes.otroContenido,
      grupoEquivalentes.otrasPresentaciones,
    ]) {
      (lista || []).forEach((p) => { if (p?.id != null) ids.add(p.id); });
    }
    return ids;
  }, [grupoEquivalentes]);

  const filFueraDelGrupo = React.useMemo(() => {
    if (!idsEnGrupoEquivalentes) return filPresentacion;
    return filPresentacion.filter((p) => !idsEnGrupoEquivalentes.has(p.id));
  }, [filPresentacion, idsEnGrupoEquivalentes]);

  const clearPosSearch = useCallback(() => {
    fijarTextoBusqueda("");
    setFichaProd(null);
    srchRef.current?.focus();
  }, [fijarTextoBusqueda]);

  const aplicarBusqueda = useCallback((v) => {
    clearTimeout(busquedaTimerRef.current);
    const espera = esperaBusquedaPos(v);
    if (espera == null) return;
    const run = () => {
      setSrch(v);
      if (!String(v || "").trim()) {
        setFichaProd(null);
        return;
      }
      const scanKey = normalizeBarcodeRaw(v) || String(v).trim();
      const exact = findProductExactScan(productos, scanKey);
      if (exact) setFichaProd(exact);
      else if (!isAllDigitsInput(v) || isCompleteBarcodeLength(v) || looksLikeInternalSku(v)) setFichaProd(null);
    };
    if (espera === 0) run();
    else busquedaTimerRef.current = setTimeout(run, espera);
  }, [productos]);

  const srchAnteriorRef = useRef(srch);
  useEffect(() => {
    if (tab !== "venta") return;
    const cambioBusqueda = srchAnteriorRef.current !== srch;
    srchAnteriorRef.current = srch;
    const s = queryCatalogoDesdeInputPos(srch);
    if (isAllDigitsInput(srch) && !looksLikeCompleteScanInput(srch)) return;
    if (!s) {
      // Tras un beep bueno vaciamos el recuadro pero la ficha se queda.
      // Si no, el efecto ve "" y borra lo que acaba de abrir.
      if (cambioBusqueda && !escaneoOkRef.current) setFichaProd(null);
      escaneoOkRef.current = false;
      return;
    }
    const exact = findProductExactScan(productos, normalizeBarcodeRaw(srch) || s);
    if (exact) {
      setFichaProd(exact);
      return;
    }
    if (srchEsEscaneo) return;
    // Texto nuevo: volver al tablero. El EAN/SKU exacto sí abre la ficha.
    if (cambioBusqueda) setFichaProd(null);
  }, [srch, tab, productos, srchEsEscaneo]);

  useEffect(() => {
    if (tab !== "venta" || !fichaProd?.id) return;
    const id = fichaProd.id;
    if (posDescripcionEsUsoValido(fichaProd)) {
      setUsoByProdId((prev) => (prev[id] === fichaProd.descripcion ? prev : { ...prev, [id]: fichaProd.descripcion }));
      return;
    }
    const cached = usoByProdId[id];
    if (cached && !posDescripcionPareceTicket(cached) && !posEsUsoGenericoObsoleto(cached)) return;

    const tok = sessionStorage.getItem("farmacapital_session_token");
    const localPreview = describePosProductUseLocal(fichaProd) || posUsoFallback(fichaProd);
    setUsoByProdId((prev) => (prev[id] === localPreview ? prev : { ...prev, [id]: localPreview }));

    if (!tok) return;

    const reqId = ++usoFetchRef.current;
    setUsoLoadingId(id);
    (async () => {
      try {
        const resp = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            session_token: tok,
            mode: "pos_uso",
            product: {
              nombre: fichaProd.nombre,
              marca: fichaProd.marca,
              principio_activo: fichaProd.principio_activo,
              concentracion: fichaProd.concentracion,
              presentacion: fichaProd.presentacion,
              forma_farmaceutica: fichaProd.forma_farmaceutica,
              categoria: fichaProd.categoria,
              tipo: fichaProd.tipo,
              requiere_receta: fichaProd.requiere_receta,
              controlado: fichaProd.controlado,
            },
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (reqId !== usoFetchRef.current) return;
        if (resp.ok && data?.uso) {
          const texto = String(data.uso).trim();
          writePosUsoCacheEntry(id, texto);
          setUsoByProdId((prev) => ({ ...prev, [id]: texto }));
        }
      } catch {
        /* mantiene respaldo local */
      } finally {
        if (reqId === usoFetchRef.current) setUsoLoadingId(null);
      }
    })();
  }, [fichaProd, tab, usoByProdId]);

  const etiquetaIntencion = etiquetaIntencionMostrador(queryCatalogoDesdeInputPos(srch));
  const tituloResultados = etiquetaIntencion
    ? `Para ${etiquetaIntencion}`
    : `${filPresentacion.length} resultado${filPresentacion.length !== 1 ? "s" : ""} · mejores primero`;
  const correccionPos = correccionPosTemprana;

  const paymentLabel = (method) => ({
    efectivo:       "Efectivo",
    tarjeta:        "Tarjeta",
    spei:           "SPEI",
    spei_mp:        "SPEI MP",
    mercadopago:    "Tarjeta MP",
    bbva_terminal:  "Tarjeta BBVA",
    mixto:          "Mixto",
  }[method] || "Otro");

  useEffect(() => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!cli?.id || !tok) {
      setCargosConsultorio([]);
      return undefined;
    }
    let vivo = true;
    supabase
      .rpc("empleado_listar_cargos_pendientes_cliente", { p_session_token: tok, p_cliente_id: cli.id })
      .then(({ data, error }) => {
        if (vivo) setCargosConsultorio(!error && Array.isArray(data) ? data : []);
      });
    return () => {
      vivo = false;
    };
  }, [cli?.id, ticket]);

  useEffect(() => {
    setCart((p) => (p.some((c) => c.esCargo) ? p.filter((c) => !c.esCargo) : p));
  }, [cli?.id]);

  const agregarCargoConsultorio = (g) => {
    setCart((p) =>
      p.some((c) => c.cargo_id === g.id)
        ? p
        : [
            ...p,
            {
              id: `cargo_${g.id}`,
              cargo_id: g.id,
              esCargo: true,
              producto_id: null,
              nombre: g.nombre,
              precio: Number(g.precio) || 0,
              qty: 1,
              rxI: null,
              esUnidad: false,
              esBlister: false,
            },
          ]
    );
  };

  useEffect(() => {
    const pend = cargosPorAgregarRef.current;
    if (!pend || !cli?.id || String(cli.id) !== String(pend.clienteId)) return;
    const ids = new Set(pend.cargoIds.map(String));
    const hallados = cargosConsultorio.filter((g) => ids.has(String(g.id)));
    if (!hallados.length) return;
    cargosPorAgregarRef.current = null;
    hallados.forEach((g) => agregarCargoConsultorio(g));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cargosConsultorio, cli?.id]);

  const cobrarCargosDeCita = (c) => {
    const cliente = c.cliente;
    if (!cliente?.id) {
      showToast("Esta cita no tiene cliente ligado. Busca al paciente por teléfono en la venta.", "warning");
      setTel(c.telefono || "");
      setTab("venta");
      return;
    }
    cargosPorAgregarRef.current = { clienteId: cliente.id, cargoIds: (c.cargos || []).map((g) => g.id) };
    setTel(cliente.telefono || c.telefono || "");
    setCli(cliente);
    setTab("venta");
    if (String(cli?.id) === String(cliente.id)) {
      (cargosConsultorio || [])
        .filter((g) => cargosPorAgregarRef.current.cargoIds.map(String).includes(String(g.id)))
        .forEach((g) => agregarCargoConsultorio(g));
      cargosPorAgregarRef.current = null;
    }
  };

  const totalCobroConsulta = (cita) => {
    const precioBase = parseFloat(config?.precio_consulta) || CONSULTA_PRECIO_DEFAULT;
    const yaPagoConsulta =
      cita.pago_estado === "pagada" || cita.estado === "pagada" || !!cita.pedido_consulta_id;
    return yaPagoConsulta ? 0 : precioBase;
  };

  const add = (item, modo=false) => {
    if (esServicio(item)) {
      const esUnidad = modo === true || modo === "unidad";
      const esBlister = modo === "blister";
      if (esUnidad || esBlister) {
        showToast("La atención se cobra completa, no por unidad ni por blister.", "warning");
        return false;
      }
      if (item.activo === false) {
        showToast(`"${item?.nombre || "Atención"}" está desactivado.`, "warning");
        return false;
      }
      if (!productoEsVendible(item)) {
        showToast(`"${item?.nombre || "Atención"}" no tiene precio de venta. Cárgalo en Inventario antes de cobrarlo.`, "warning");
        return false;
      }
      setCart((p) => {
        const ex = p.find((c) => c.id === item.id);
        if (ex) return p.map((c) => (c.id === item.id ? { ...c, qty: c.qty + 1 } : c));
        return [...p, {
          ...item,
          producto_id: item.id,
          qty: 1,
          rxI: null,
          esUnidad: false,
          esBlister: false,
          nombre: tituloPublicoProducto(item),
          ...precioCajaDesdeProducto(item, 1, especialesRef.current),
        }];
      });
      return true;
    }
    const esUnidad = modo === true || modo === "unidad";
    const esBlister = modo === "blister";
    if (esBlister && precioBlisterParaVenta(item) <= 0) {
      showToast(`"${item?.nombre || "Producto"}" no tiene precio de blister. Cárgalo en Inventario.`, "warning");
      return false;
    }
    if (!esBlister && !productoEsVendible(item)) {
      showToast(`"${item?.nombre || "Producto"}" no tiene precio de venta. Cárgalo en Inventario antes de cobrarlo.`, "warning");
      return false;
    }
    // Validar lotes vencidos solo si no queda nada vendible por FEFO
    if (!esUnidad && !esBlister) {
      const hoy = hoyISOMexico();
      const fefo = ordenarLotesFefo(item.lotes || [], hoy);
      const hayFilasLote = Array.isArray(item.lotes) && item.lotes.some((l) => l?.activo !== false);
      if (hayFilasLote && fefo.length === 0) {
        showToast(`⚠️ ${item.nombre}: solo hay lotes vencidos o sin stock. No se puede vender.`, "error");
        return false;
      }
    }
    if (esMedicamentoControlado(item) && !esUnidad && !esBlister) {
      setRxM(item);
      return false;
    }
    if (esCategoriaAntibiotico(item.categoria) && !esUnidad && !esBlister) {
      const yaEnCarrito = cart.some((c) => c.id === item.id || c.producto_id === item.id);
      if (!yaEnCarrito) {
        showToast("Antibiótico: se recomienda receta. No es obligatoria para cobrar.", "info");
      }
    }
    if (esUnidad) {
      const dispUnidades = piezasSueltasDisponibles(item, getStockFifoDisponible(item));
      if (dispUnidades <= 0) {
        showToast("Sin unidades disponibles para venta suelta.", "warning");
        return false;
      }
      const keyU = item.id+"_unit";
      let added = true;
      setCart(p=>{
        const ex = p.find(c=>c.id===keyU);
        if (ex && ex.qty >= dispUnidades) {
          showToast(`Máx piezas: ${dispUnidades}`, "warning");
          added = false;
          return p;
        }
        return ex
          ? p.map(c=>c.id===keyU?{...c,qty:c.qty+1}:c)
          : [...p,{...item,id:keyU,producto_id:item.id,qty:1,rxI:null,esUnidad:true,esBlister:false,precio:precioUnidadParaVenta(item),nombre:`${tituloPublicoProducto(item)} (unidad)`}];
      });
      return added;
    }
    if (esBlister) {
      const dispBlisters = blistersDisponibles(item, getStockFifoDisponible(item));
      if (dispBlisters <= 0) {
        showToast("Sin blisters disponibles.", "warning");
        return false;
      }
      const keyB = item.id+"_blister";
      const precioB = precioBlisterParaVenta(item);
      let added = true;
      setCart(p=>{
        const ex = p.find(c=>c.id===keyB);
        if (ex && ex.qty >= dispBlisters) {
          showToast(`Máx blisters: ${dispBlisters}`, "warning");
          added = false;
          return p;
        }
        return ex
          ? p.map(c=>c.id===keyB?{...c,qty:c.qty+1}:c)
          : [...p,{...item,id:keyB,producto_id:item.id,qty:1,rxI:null,esUnidad:false,esBlister:true,precio:precioB,nombre:`${tituloPublicoProducto(item)} (blister)`}];
      });
      return added;
    }
    if (!validarProductoParaCarrito(item, 1, false)) {
      return false;
    }

    setCart(p=>{
      const disponibleFifo = getStockFifoDisponible(item);
      const ex=p.find(c=>c.id===item.id);
      const qtyActual = Number(ex?.qty || 0);

      if(qtyActual + 1 > disponibleFifo){
        showToast(`Stock FIFO insuficiente. Disponible por lotes: ${disponibleFifo}, en carrito: ${qtyActual}.`, "warning");
        return p;
      }

      if(ex){
        const qty = ex.qty + 1;
        const priced = precioCajaDesdeProducto(item, qty, especialesRef.current);
        return p.map(c=>c.id===item.id?{...c,qty,...priced}:c);
      }

      return [...p,{
        ...item,
        producto_id:item.id,
        qty:1,
        rxI:null,
        esUnidad:false,
        nombre:tituloPublicoProducto(item),
        ...precioCajaDesdeProducto(item, 1, especialesRef.current),
      }];
    });
    // Aviso corto al escanear: solo si el lote FEFO es crítico, sin fecha o con especial.
    const aviso = resumenFefoMostrador(item, especialesRef.current, hoyISOMexico());
    if (aviso.ok) {
      if (aviso.nivel === "critico") {
        showToast(`FEFO: cad. ${aviso.etiquetaCad} · quedan ${aviso.dias} días`, "warning");
      } else if (aviso.especial != null) {
        showToast(`Precio especial por caducar: ${$(aviso.especial)}`, "info");
      } else if (aviso.nivel === "sin_fecha") {
        showToast("FEFO: lote sin MMAA se vende primero — captura en Lotes", "warning");
      }
    }
    return true;
  };
  addRef.current = add;

  const imprimirRecetaBrother = async (rxRow) => {
    if (!rxRow?.id) return;
    setImprimiendoRecetaId(rxRow.id);
    try {
      imprimirRecetaDirecto(buildRecetaHtml(recetaOptsDesdeFila(rxRow)));
      const tokRx = sessionStorage.getItem("farmacapital_session_token");
      if (tokRx) {
        const { error: mErr } = await supabase.rpc("empleado_marcar_receta_impresa", {
          p_session_token: tokRx,
          p_receta_id: rxRow.id,
        });
        if (mErr) console.warn("[POS] marcar impresa:", mErr);
      }
      showToast("Receta lista para Brother (hoja carta). Elige la Brother en el diálogo de impresión.", "success");
      refrescarCitasPOS();
    } finally {
      setImprimiendoRecetaId(null);
    }
  };

  const surtirRecetaEnMostrador = async (rxRow) => {
    if (!rxRow) return;
    const productosFifo = (productos || []).map((p) => ({
      ...p,
      stock: esServicio(p) ? 0 : getStockFifoDisponible(p),
    }));
    const plan = planSurtirReceta({
      medicamentos: rxRow.medicamentos,
      productos: productosFifo,
      cart,
    });
    const rxI = {
      receta: rxRow.folio || "",
      recetaId: rxRow.id || null,
      medico: rxRow.medico_nombre || "",
      cedula: rxRow.medico_cedula || "",
      paciente: rxRow.paciente_nombre || "",
      indicaciones: "",
    };
    if (plan.lineas.length) {
      setCart((prev) => {
        let next = [...prev];
        for (const { producto, qty } of plan.lineas) {
          const ex = next.find((c) => String(c.id) === String(producto.id) && !c.esUnidad && !c.esBlister);
          if (ex) {
            const newQty = (Number(ex.qty) || 0) + qty;
            const priced = precioCajaDesdeProducto(producto, newQty, especialesRef.current);
            next = next.map((c) =>
              c.id === producto.id && !c.esUnidad && !c.esBlister ? { ...c, qty: newQty, rxI, ...priced } : c
            );
          } else {
            next = [
              ...next,
              {
                ...producto,
                producto_id: producto.id,
                qty,
                rxI,
                esUnidad: false,
                nombre: tituloPublicoProducto(producto),
                ...precioCajaDesdeProducto(producto, qty, especialesRef.current),
              },
            ];
          }
        }
        return next;
      });
    }

    // Procedimientos pendientes de la misma consulta → mismo ticket que los medicamentos.
    let cargosAnexados = [];
    const citaCargosRow = encontrarCitaCargosParaReceta(citasCargos, rxRow);
    if (rxRow.cita_id) {
      try {
        const tokRx = sessionStorage.getItem("farmacapital_session_token");
        if (tokRx) {
          const { data: cargosRaw } = await supabase.rpc("empleado_listar_cargos_cita", {
            p_session_token: tokRx,
            p_cita_id: Number(rxRow.cita_id),
          });
          cargosAnexados = cargosProcedimientoPendientes(cargosRaw);
        }
      } catch (e) {
        console.warn("[POS] cargos de cita al surtir:", e);
      }
    }
    if (!cargosAnexados.length && citaCargosRow?.cargos?.length) {
      cargosAnexados = cargosProcedimientoPendientes(
        (citaCargosRow.cargos || []).map((g) => ({ ...g, estado: g.estado || "pendiente", tipo: g.tipo || "procedimiento" }))
      );
    }
    if (cargosAnexados.length) {
      cargosAnexados.forEach((g) => agregarCargoConsultorio(g));
      const cliente = citaCargosRow?.cliente;
      if (cliente?.id) {
        setCli(cliente);
        setTel(cliente.telefono || rxRow.paciente_telefono || "");
      } else if (rxRow.paciente_telefono) {
        setTel(String(rxRow.paciente_telefono));
      }
    } else if (rxRow.paciente_telefono) {
      setTel(String(rxRow.paciente_telefono));
    }

    setRecetaOrigenSel("medico_farmacapital");
    recetaOrigenPendienteRef.current = "medico_farmacapital";
    recetaOrigenEfectivoRef.current = "medico_farmacapital";
    setTab("venta");
    setCartOpen(true);
    const avisos = [];
    if (plan.lineas.length) avisos.push(`${plan.lineas.length} pieza(s) al carrito`);
    if (cargosAnexados.length) {
      avisos.push(
        `${cargosAnexados.length} procedimiento(s) · ${$(totalCargos(cargosAnexados))}`
      );
    }
    if (plan.libres.length) avisos.push(`No lo vendemos: ${plan.libres.join(", ")}`);
    if (plan.sinPiezas.length) avisos.push(`Sin stock: ${plan.sinPiezas.join(", ")}`);
    if (!plan.lineas.length && !cargosAnexados.length && (plan.libres.length || plan.sinPiezas.length)) {
      showToast(avisos.join(" · ") || "Nada que surtir de catálogo.", "warning");
    } else if (avisos.length) {
      showToast(
        `${avisos.join(" · ")}. Cobra el total (medicamentos + procedimientos).`,
        plan.libres.length || plan.sinPiezas.length ? "warning" : "success"
      );
    } else {
      showToast("Esa receta no trae renglones.", "warning");
    }
  };

  const cerrarAlertaReceta = async (rxRow, decision) => {
    if (!rxRow?.id || resolviendoRecetaId) return;
    const nombre = String(rxRow.paciente_nombre || "").trim() || "Este paciente";
    if (decision === "no_surtida") {
      const extra = procedimientosPendientesDeReceta(citasCargos, rxRow).cargos.length
        ? " Si debe un procedimiento, ese adeudo sigue."
        : "";
      if (!window.confirm(`${nombre} no compró la receta aquí. Se quita de la lista. La receta sigue en su expediente.${extra}`)) return;
    }
    if (decision === "quitada") {
      if (!window.confirm(`¿Quitar a ${nombre} de la lista? La receta no se borra.`)) return;
    }
    setResolviendoRecetaId(rxRow.id);
    try {
      if (decision === "surtida") await surtirRecetaEnMostrador(rxRow);
      const tokRx = sessionStorage.getItem("farmacapital_session_token");
      let cerrado = false;
      if (tokRx) {
        const out = await resolverRecetaMostrador(supabase, {
          p_session_token: tokRx,
          recetaId: rxRow.id,
          decision,
        });
        cerrado = out.ok;
        if (!cerrado && decision === "surtida") {
          const { error } = await supabase.rpc("empleado_marcar_receta_surtida", {
            p_session_token: tokRx,
            p_receta_id: rxRow.id,
            p_pedido_id: null,
          });
          cerrado = !error;
        }
      }
      if (!cerrado) {
        showToast("No se pudo actualizar la lista. Recarga e intenta otra vez.", "error");
        return;
      }
      setRecetasPorSurtir((prev) => prev.filter((r) => Number(r.id) !== Number(rxRow.id)));
      if (decision === "no_surtida") showToast(`${nombre} no se surtió aquí. Ya no sale en la lista.`, "success");
      if (decision === "quitada") showToast(`${nombre} ya no sale en la lista. La receta sigue en su expediente.`, "success");
      refrescarCitasPOS();
    } finally {
      setResolviendoRecetaId(null);
    }
  };

  const finalizarEscaneoExitoso = useCallback((exact, raw) => {
    const now = Date.now();
    const prev = lastScanBurstRef.current;
    // Evitar doble add solo cuando timer + Enter disparan el mismo escaneo
    const mismoEscaneo = prev.raw === raw && now - prev.ts < 400;
    escaneoOkRef.current = true;
    setFichaProd(exact);
    fijarTextoBusqueda("");
    srchRef.current?.focus();
    if (mismoEscaneo) return;
    lastScanBurstRef.current = { raw, ts: now };
    add(exact, false);
  }, [add, fijarTextoBusqueda]);

  const onHidScan = useCallback((raw) => {
    const exact = findProductExactScan(productos, raw);
    if (exact) {
      finalizarEscaneoExitoso(exact, raw);
      return;
    }
    if (looksLikeBarcodeInput(raw)) {
      showToast("Código de barras no encontrado en inventario.", "warning");
    }
  }, [productos, finalizarEscaneoExitoso]);

  useHidBarcodeWedge({
    enabled: tab === "venta" && !mpModal && !bbvaModal && !speiModal && !speiMpModal && !ticket && !modalConfirmEfectivo,
    onScan: onHidScan,
  });

  useEffect(() => {
    if (tab !== "venta") return;
    clearTimeout(scanAddTimerRef.current);
    const raw = normalizeBarcodeRaw(srch);
    // Igual que Recibir: no busques hasta EAN-8/12/13/14 (o SKU FC-…).
    // A los 9–11 dígitos el código aún se está armando; a los 12 no borres
    // si no hay match — puede faltar el dígito del EAN-13.
    if (!raw || !looksLikeCompleteScanInput(raw)) return;

    scanAddTimerRef.current = setTimeout(() => {
      const exact = findProductExactScan(productos, raw, { allowNearPrefix: false });
      if (!exact) {
        if (shouldClearScanMiss(raw, { fromEnter: false })) {
          showToast("Código de barras no encontrado en inventario.", "warning");
          fijarTextoBusqueda("");
        }
        return;
      }
      finalizarEscaneoExitoso(exact, raw);
    }, 140);

    return () => clearTimeout(scanAddTimerRef.current);
  }, [srch, productos, tab, finalizarEscaneoExitoso, fijarTextoBusqueda]);


  const getLoteCantidadDisponible = (lote) => {
    const n = Number(
      lote?.cantidad_actual ??
      lote?.cantidad_disponible ??
      lote?.stock_disponible ??
      lote?.existencia ??
      lote?.stock ??
      lote?.cantidad ??
      0
    );
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  const getStockFifoDisponible = (producto) => {
    if (!producto) return 0;
    if (esServicio(producto)) return STOCK_SERVICIO_POS;
    const lotes = Array.isArray(producto.lotes) ? producto.lotes : [];
    const hayFilasLote = lotes.some((l) => l?.activo !== false);
    // Misma regla que SQL get_lote_fefo: no contar vencidos.
    const fromLots = ordenarLotesFefo(lotes, hoyISOMexico()).reduce(
      (sum, lote) => sum + getLoteCantidadDisponible(lote),
      0
    );
    if (fromLots > 0) return fromLots;
    // Hay lotes (aunque vencidos o en 0): no usar el caché productos.stock
    if (hayFilasLote) return 0;
    return Math.max(0, Number(producto?.stock || 0));
  };

  /** ¿Hay filas de lote activas con existencia? (PEPS — fuente de verdad en POS) */
  const productoTieneLotesActivos = (producto) => {
    const lotes = Array.isArray(producto?.lotes) ? producto.lotes : [];
    return lotes.some(
      (l) => l?.activo !== false && getLoteCantidadDisponible(l) > 0
    );
  };

  /**
   * Stock vendible en caja alineado con Inventario → Lotes:
   * - Con lotes: suma cantidad_actual de lotes activos
   * - Sin lotes (legacy): productos.stock
   */
  const getStockCajasPOS = (producto) => getStockFifoDisponible(producto);

  const productoSinLotesPEPS = (producto) => {
    if (esServicio(producto)) return false;
    if (producto?.venta_unidad) return false;
    return getStockFifoDisponible(producto) <= 0;
  };

  /** Mismo criterio que la lista de resultados, para el tablero de equivalentes. */
  const estadoStockPos = (producto) => {
    if (esServicio(producto)) return { agotado: false, etiqueta: "Atención" };
    if (productoSinLotesPEPS(producto)) return { agotado: true, etiqueta: "Sin lotes" };
    const existencia = existenciaMostradorPos(producto, getStockCajasPOS(producto));
    return { agotado: existencia.agotado, etiqueta: existencia.etiqueta };
  };

  const getCantidadEnCarrito = (cartActual, productoId, modo = false) => {
    const want = modo === true ? "unidad" : modo === false ? "caja" : modo;
    return (cartActual || []).reduce((sum, item) => {
      const itemId = String(item.producto_id ?? item.id ?? "");
      const baseId = String(productoId ?? "");
      if (modoVentaDeLinea(item) !== want) return sum;
      return itemId === baseId ? sum + (Number(item.qty) || 0) : sum;
    }, 0);
  };

  const validarProductoParaCarrito = (item, cantidadNueva = 1, esUnidad = false, cartActual = cart) => {
    if (!item) {
      showToast("Producto inválido.", "warning");
      return false;
    }

    if (!productoEsVendible(item)) {
      showToast(`"${item.nombre || "Producto"}" no tiene precio de venta. Cárgalo en Inventario antes de cobrarlo.`, "warning");
      return false;
    }

    if (esServicio(item)) return true;

    if (esUnidad) {
      const disponibleUnidades = piezasSueltasDisponibles(item, getStockFifoDisponible(item));
      const enCarritoUnidades = getCantidadEnCarrito(cartActual, item.id, true);

      if (disponibleUnidades <= 0) {
        showToast("Sin unidades disponibles para venta suelta.", "warning");
        return false;
      }

      if (enCarritoUnidades + cantidadNueva > disponibleUnidades) {
        showToast(`Máx piezas: ${disponibleUnidades}`, "warning");
        return false;
      }

      return true;
    }

    const disponibleFifo = getStockFifoDisponible(item);
    const enCarrito = getCantidadEnCarrito(cartActual, item.id, false);

    if (disponibleFifo <= 0) {
      showToast("Stock 0: no se puede cobrar. Entra las piezas en Recibir (pistola + caducidad MMAA), no lo des de alta otra vez.", "warning");
      return false;
    }

    if (enCarrito + cantidadNueva > disponibleFifo) {
      if (enCarrito >= disponibleFifo) {
        showToast(
          `Ya está en el carrito (${enCarrito} de ${disponibleFifo}). Cobra esa pieza; no hay más en stock.`,
          "warning"
        );
      } else {
        showToast(
          `Solo hay ${disponibleFifo} en stock. En el carrito ya van ${enCarrito}.`,
          "warning"
        );
      }
      return false;
    }

    return true;
  };

  const aplicarStockPos = (productoId, mutator) => {
    setProds((prev) => prev.map((p) => (String(p.id) === String(productoId) ? mutator(p) : p)));
    setFichaProd((prev) => (prev && String(prev.id) === String(productoId) ? mutator(prev) : prev));
  };

  const abrirCaja = async (item) => {
    if (esServicio(item)) return;
    if (getStockCajasPOS(item) <= 0) { showToast("Sin stock de cajas disponibles.", "warning"); return; }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) { showToast("Sesión expirada.", "error"); return; }
    const { data, error } = await supabase.rpc("abrir_caja_secure", {
      p_session_token: tok,
      p_producto_id: item.id,
    });
    if (error) {
      showToast(`Error al abrir caja: ${error.message}`, "error");
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    const destino = unidadesAlAbrirCaja(item);
    aplicarStockPos(item.id, (p) => {
      const base = restarUnaCajaLocal(p, hoyISOMexico());
      if (destino.stock === "blisters") {
        return {
          ...base,
          stock_blisters: row?.stock_blisters_nuevo ?? ((Number(p.stock_blisters) || 0) + destino.cantidad),
          stock_unidades: row?.stock_unidades_nuevo ?? p.stock_unidades,
        };
      }
      return {
        ...base,
        stock_unidades: row?.stock_unidades_nuevo ?? ((Number(p.stock_unidades) || 0) + destino.cantidad),
      };
    });
    if (destino.stock === "blisters") {
      const n = row?.stock_blisters_nuevo ?? ((Number(item.stock_blisters) || 0) + destino.cantidad);
      showToast(`Caja abierta. Blisters disponibles: ${n}`, "success");
    } else {
      const n = row?.stock_unidades_nuevo ?? ((Number(item.stock_unidades) || 0) + destino.cantidad);
      showToast(`Caja abierta. Unidades disponibles: ${n}`, "success");
    }
  };

  const abrirBlister = async (item) => {
    if ((Number(item.stock_blisters) || 0) <= 0) {
      showToast("Sin blisters sueltos. Abre una caja primero.", "warning");
      return;
    }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) { showToast("Sesión expirada.", "error"); return; }
    const { data, error } = await supabase.rpc("abrir_blister_secure", {
      p_session_token: tok,
      p_producto_id: item.id,
    });
    if (error) {
      showToast(`Error al abrir blister: ${error.message}`, "error");
      return;
    }
    const row = Array.isArray(data) ? data[0] : data;
    const ppb = parseInt(item.piezas_por_blister, 10) || 0;
    aplicarStockPos(item.id, (p) => ({
      ...p,
      stock_blisters: row?.stock_blisters_nuevo ?? Math.max(0, (Number(p.stock_blisters) || 0) - 1),
      stock_unidades: row?.stock_unidades_nuevo ?? ((Number(p.stock_unidades) || 0) + ppb),
    }));
    const piezas = row?.stock_unidades_nuevo ?? ((Number(item.stock_unidades) || 0) + ppb);
    showToast(`Blister abierto. Piezas disponibles: ${piezas}`, "success");
  };

  /** Abre N cajas cerradas para completar piezas (cobro por unidad). */
  const abrirCajasDeProducto = async (item, n, tokSesion) => {
    let actual = item;
    const veces = Math.max(0, Math.floor(Number(n) || 0));
    for (let i = 0; i < veces; i += 1) {
      const { data, error } = await supabase.rpc("abrir_caja_secure", {
        p_session_token: tokSesion,
        p_producto_id: item.id,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      const upc = Math.max(1, Number(actual.unidades_por_caja) || 1);
      const sueltas = row?.stock_unidades_nuevo != null
        ? Number(row.stock_unidades_nuevo)
        : (Number(actual.stock_unidades) || 0) + upc;
      const base = restarUnaCajaLocal(actual, hoyISOMexico());
      actual = {
        ...base,
        stock_unidades: sueltas,
        stock: row?.stock_nuevo != null ? Number(row.stock_nuevo) : base.stock,
      };
    }
    return actual;
  };

  const RX_IND_PRESETS = ["Cada 8 hrs con alimentos","Cada 12 hrs, completar tratamiento","En ayunas, 30 min antes de desayuno","Solo por la noche antes de dormir","No exceder dosis indicada por médico"];

  const toggleRxIndicacion = (t) => {
    setRx((p) => {
      const parts = (p.indicaciones || "").split(/\s*;\s*/).map((s) => s.trim()).filter(Boolean);
      const i = parts.indexOf(t);
      if (i >= 0) parts.splice(i, 1);
      else parts.push(t);
      return { ...p, indicaciones: parts.join("; ") };
    });
  };

  const rxPresetActiva = (t) =>
    (rx.indicaciones || "")
      .split(/\s*;\s*/)
      .map((s) => s.trim())
      .filter(Boolean)
      .includes(t);

  const confRx = () => {
    if(!rx.receta||!rx.medico||!rx.cedula||!rx.paciente) return;
    if (!validarProductoParaCarrito(rxM, 1, false)) return;

    setCart(p=>{
      const disponibleFifo = getStockFifoDisponible(rxM);
      const ex = p.find(c=>c.id===rxM.id);
      const qtyActual = Number(ex?.qty || 0);

      if (qtyActual + 1 > disponibleFifo) {
        showToast(`Stock FIFO insuficiente. Disponible por lotes: ${disponibleFifo}, en carrito: ${qtyActual}.`, "warning");
        return p;
      }

      return ex
        ? p.map(c=>{
            if (c.id !== rxM.id) return c;
            const qty = c.qty + 1;
            return { ...c, qty, rxI: { ...rx }, ...precioCajaDesdeProducto(rxM, qty, especialesRef.current) };
          })
        : [...p,{
            ...rxM,
            producto_id:rxM.id,
            qty:1,
            rxI:{...rx},
            esUnidad:false,
            ...precioCajaDesdeProducto(rxM, 1, especialesRef.current),
          }];
    });

    setRxM(null); setRx({receta:"",medico:"",cedula:"",paciente:"",indicaciones:""});
  };

  // P2.2: Total a cobrar = precio de línea (FEFO) + promos de paquete del día (miércoles).
  const desglosePromos = useMemo(() => desglosarCarritoPromos(cart, promosHoy), [cart, promosHoy]);
  const importeLineaNormal = (c) =>
    modoVentaDeLinea(c) === "unidad" ? cobroUnidad(c.precio, c.qty) : cobroLinea(c.precio, c.qty);
  const { total: sub, ahorro: ahorroPromos } = totalesConPromos(cart, desglosePromos, importeLineaNormal);
  const franjaPromos = useMemo(
    () => promosParaFranja(promosHoy, productos, cart, desglosePromos, (p) => getStockFifoDisponible(p)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [promosHoy, productos, cart, desglosePromos]
  );
  useEffect(() => {
    if (!cart.length) promoOfrecidaRef.current = false;
  }, [cart.length]);
  const agregarPromoDesdeTarjeta = (p, promo) => {
    const f = franjaPromos.find((x) => x.productoId === String(p?.id));
    if (f?.aplicada) {
      showToast(`La promo ${promo.etiqueta} ya está en el carrito (1 por ticket).`, "info");
      return;
    }
    agregarPaquetePromo(p.id, f ? f.faltan : promo.piezas);
  };
  /** Completa el paquete de la promo: agrega las cajas que falten (1 por 1, con las mismas validaciones de siempre). */
  const agregarPaquetePromo = (productoId, faltan) => {
    const prod = (productos || []).find((x) => String(x.id) === String(productoId));
    if (!prod) {
      showToast("No encontré el producto en el catálogo. Recarga el POS.", "warning");
      return;
    }
    const n = Math.max(1, parseInt(faltan, 10) || 1);
    for (let i = 0; i < n; i++) {
      if (add(prod, false) === false) break;
    }
  }
  const ptsG  = Math.floor(sub/10);
  const total = sub;

  const saldoCredito = parseFloat(cli?.saldo_credito || 0);
  const creditoTope = Math.min(saldoCredito, total);
  const creditoNum = usarCredito && creditoTope > 0
    ? Math.min(creditoTope, Math.max(0, parseFloat(String(montoCredito).replace(/,/g, "").replace(/^\$/, "")) || creditoTope))
    : 0;
  const aCobrar = Math.max(0, Math.round((total - creditoNum) * 100) / 100);

  const parseMontoEfectivo = (s) => {
    const x = String(s ?? "").replace(/,/g, "").trim().replace(/^\$/, "");
    const n = parseFloat(x);
    return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
  };
  const recibidoNum = parseMontoEfectivo(montoRecibido);
  const mixtoParts = pay === "mixto" ? desgloseMixto(aCobrar, montoMixtoEfectivo) : null;
  const mixtoEfectivoParte = mixtoParts?.ok ? mixtoParts.efectivo : null;
  const mixtoTarjetaParte = mixtoParts?.ok ? mixtoParts.tarjeta : null;
  const cambioNum =
    pay === "efectivo" && Number.isFinite(recibidoNum)
      ? Math.round(Math.max(0, recibidoNum - aCobrar) * 100) / 100
      : pay === "mixto" && mixtoEfectivoParte != null && Number.isFinite(recibidoNum)
        ? Math.round(Math.max(0, recibidoNum - mixtoEfectivoParte) * 100) / 100
        : null;

  // Pantalla del cliente (segundo monitor): se le manda el carrito, el cobro y las promos del día.
  // Solo datos del ticket: nada de costos, lotes ni stock (ver src/lib/pantallaCliente.js).
  const pantallaRef = useRef(null);
  const pantallaFirmaRef = useRef({ estado: "", extras: "", tipo: "" });
  useEffect(() => {
    pantallaRef.current = crearEmisorPantalla();
    return () => { pantallaRef.current?.cerrar(); pantallaRef.current = null; };
  }, []);
  const enviarPantalla = (msg, canal) => {
    const firma = firmaMensaje(msg);
    if (pantallaFirmaRef.current[canal] === firma) return;
    pantallaFirmaRef.current[canal] = firma;
    if (canal === "estado") pantallaFirmaRef.current.tipo = msg.tipo;
    pantallaRef.current?.enviar(msg);
  };
  const enviarPantallaRef = useRef(enviarPantalla);
  enviarPantallaRef.current = enviarPantalla;
  const onPantallaServicio = useCallback((msg) => enviarPantallaRef.current(msg, "estado"), []);
  useEffect(() => {
    if (tab === "servicios") return; // la recarga la manda PagoServiciosPanel
    const tipo = pantallaFirmaRef.current.tipo;
    if (!cart.length && (tipo === "venta_terminada" || tipo === "servicio_terminado")) return; // deja ver el «gracias»
    const pago = cart.length ? { metodo: pay, recibido: recibidoNum, aCobrar, parteEfectivo: mixtoEfectivoParte } : null;
    enviarPantalla(snapshotCarrito({ cart, desglose: desglosePromos, importeLinea: importeLineaNormal, total: sub, ahorro: ahorroPromos, puntos: ptsG, cliente: cli, pago }), "estado");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, cart, desglosePromos, sub, ahorroPromos, ptsG, cli, pay, recibidoNum, aCobrar, mixtoEfectivoParte]);
  useEffect(() => {
    if (ticket) enviarPantalla(snapshotVentaTerminada(ticket, { atendio: nombreAtiende }), "estado");
    else if (!cart.length) pantallaFirmaRef.current.tipo = "";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket]);
  // Médico del consultorio para la franja de abajo (nombre, especialidad y cédula; nada de su pago).
  const [medicoPantalla, setMedicoPantalla] = useState(null);
  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) return;
      const { data, error } = await supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: tok });
      if (!vivo || error || !Array.isArray(data)) return;
      const m = data.find((x) => x && x.activo !== false) || null;
      setMedicoPantalla(m ? { nombre: m.nombre, especialidad: m.especialidad, cedula: m.cedula } : null);
    };
    cargar();
    const t = setInterval(cargar, 15 * 60 * 1000);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  const medicoEnConsulta = useMemo(() => hayConsultaEnCurso(citasVentana, hoyISOMexico()), [citasVentana]);
  const proximasPantalla = useMemo(() => (promosProximas?.map?.size
    ? {
        fecha: promosProximas.fecha,
        esHoy: promosProximas.esHoy,
        franja: promosParaFranja(promosProximas.map, productos, [], new Map(), (p) => getStockFifoDisponible(p)),
      }
    : null
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [promosProximas, productos]);
  useEffect(() => {
    enviarPantalla(snapshotExtras({ promosFranja: franjaPromos, precioConsulta: config?.precio_consulta, medico: medicoPantalla, enConsulta: medicoEnConsulta, proximas: proximasPantalla }), "extras");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [franjaPromos, config?.precio_consulta, medicoPantalla, medicoEnConsulta, proximasPantalla]);
  const abrirPantallaCliente = () => {
    const w = window.open(RUTA_PANTALLA, "farmacapital-pantalla-cliente", "popup,width=1280,height=720");
    if (!w) showToast("Chrome bloqueó la ventana. Permite ventanas emergentes para este sitio.", "warning");
  };

  const abrirModalRecetaVenta = (modo) => {
    if (!cart.length) return;
    if (modo === "efectivo" && aCobrar > 0) {
      const rec = parseMontoEfectivo(montoRecibido);
      if (!Number.isFinite(rec) || rec < aCobrar) {
        showToast(`Indica cuánto te entregó el cliente en efectivo (mínimo ${$(aCobrar)}).`, "warning");
        return;
      }
    }
    if (modo === "mixto" || modo === "mixto_tarjeta" || modo === "mixto_bbva") {
      const parts = desgloseMixto(aCobrar, montoMixtoEfectivo);
      if (!parts.ok) {
        showToast(mensajeErrorMixto(parts.reason, aCobrar, $), "warning");
        return;
      }
      const rec = parseMontoEfectivo(montoRecibido);
      if (!Number.isFinite(rec) || rec < parts.efectivo) {
        showToast(`Indica cuánto te entregó en efectivo (mínimo ${$(parts.efectivo)} de la parte en efectivo).`, "warning");
        return;
      }
      mixtoMontosRef.current = { efectivo: parts.efectivo, tarjeta: parts.tarjeta };
    }
    if (debeRecordarPromos(promosHoy, cart, ahorroPromos, promoOfrecidaRef.current)) {
      setRecordatorioPromo({ modo });
      return;
    }
    setRecetaOrigenSel("no_aplica");
    setModalRecetaModo(modo);
    setModalRecetaVenta(true);
  };

  const ejecutarCobrar = async (recetaOrigen = "no_aplica", metodoPagoOverride = null) => {
    if(!cart.length) return;
    // Prevalidación rápida para evitar mandar una venta imposible al RPC.
    const faltantes = cart
      .map((c) => {
        const pid = c.producto_id ?? c.id;
        const p = productos.find((x) => String(x.id) === String(pid));
        const requested = Number(c.qty) || 0;
        const modoLinea = modoVentaDeLinea(c);
        const available = modoLinea === "unidad"
          ? piezasSueltasDisponibles(p, getStockFifoDisponible(p))
          : modoLinea === "blister"
            ? blistersDisponibles(p, getStockFifoDisponible(p))
            : getStockFifoDisponible(p);
        if (!lineaFaltaStock({ ...c, qty: requested }, p, available)) return null;
        return {
          nombre: p.nombre || c.nombre || `Producto ${pid}`,
          requested,
          available,
          unidad: modoLinea === "unidad" ? "unidad(es)" : modoLinea === "blister" ? "blister(s)" : "caja(s)",
        };
      })
      .filter(Boolean);
    if (faltantes.length) {
      const top = faltantes
        .slice(0, 3)
        .map((f) => `• ${f.nombre}: solicitadas ${f.requested} ${f.unidad}, disponibles ${f.available}`)
        .join("\n");
      showToast(`Stock insuficiente para completar la venta:\n${top}`, "warning");
      return;
    }
    const metodoPagoInterno = metodoPagoOverride || pay;
    // El DB solo acepta los valores clásicos del constraint chk_metodo_pago.
    // bbva_terminal y mercadopago (Point MP) se registran como "tarjeta".
    // mixto se guarda como "mixto" con monto_efectivo + monto_tarjeta.
    const DB_METODO_MAP = { bbva_terminal: "tarjeta", mercadopago_point: "tarjeta", spei_mp: "spei" };
    const metodoPagoFinal = DB_METODO_MAP[metodoPagoInterno] ?? metodoPagoInterno;
    if (metodoPagoFinal === "efectivo" && aCobrar > 0) {
      const rec = parseMontoEfectivo(montoRecibido);
      if (!Number.isFinite(rec) || rec < aCobrar) {
        showToast(`Indica cuánto te entregó el cliente en efectivo (mínimo ${$(aCobrar)}).`, "warning");
        return;
      }
    }
    let mixtoEf = null;
    let mixtoTar = null;
    if (metodoPagoFinal === "mixto") {
      const fromRef = mixtoMontosRef.current;
      const parts =
        fromRef?.efectivo > 0 && fromRef?.tarjeta > 0
          ? { ok: true, efectivo: fromRef.efectivo, tarjeta: fromRef.tarjeta }
          : desgloseMixto(aCobrar, montoMixtoEfectivo);
      if (!parts.ok) {
        showToast(mensajeErrorMixto(parts.reason, aCobrar, $), "warning");
        return;
      }
      const rec = parseMontoEfectivo(montoRecibido);
      if (!Number.isFinite(rec) || rec < parts.efectivo) {
        showToast(`Indica cuánto te entregó en efectivo (mínimo ${$(parts.efectivo)}).`, "warning");
        return;
      }
      mixtoEf = parts.efectivo;
      mixtoTar = parts.tarjeta;
    }
    setGuard(true);
    setModalConfirmEfectivo(false);
    try {
      if (exigeCaja && !cajaAbierta) {
        showToast("Abre caja antes de vender.", "warning");
        setGuard(false);
        return;
      }
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) {
        showToast("Sesión expirada. Inicia sesión de nuevo.", "error");
        setGuard(false);
        return;
      }

      const cartItemsMapped = cart.flatMap((c) => c.esCargo
        ? [{ cargo_id: c.cargo_id, cantidad: 1, precio_unitario: Number(c.precio) || 0 }]
        : cartItemsConPromo({
            producto_id: c.producto_id ?? c.id,
            cantidad: c.qty,
            precio_unitario: modoVentaDeLinea(c) === "unidad" ? cobroUnidad(c.precio, 1) : cobroLinea(c.precio, 1),
            modo_venta: modoVentaDeLinea(c),
          }, desglosePromos.get(c.id)));

      const usaMixtoOCredito = creditoNum > 0 || metodoPagoFinal === "mixto";
      const rpcName = usaMixtoOCredito ? "empleado_cobrar_venta_pos" : "create_sale_transaction_secure";
      const rpcArgs = {
        p_session_token: tok,
        p_metodo_pago: aCobrar === 0 ? "efectivo" : metodoPagoFinal,
        p_total: total,
        p_cart_items: cartItemsMapped,
        p_cliente_id: cli?.id ?? null,
        p_tipo: "pos",
        p_tipo_entrega: null,
        p_direccion: null,
        ...(creditoNum > 0 ? { p_monto_credito: creditoNum } : {}),
        ...(metodoPagoFinal === "mixto"
          ? { p_monto_efectivo: mixtoEf, p_monto_tarjeta: mixtoTar, p_monto_credito: creditoNum }
          : {}),
      };
      const porPieza = new Map();
      for (const c of cart) {
        if (modoVentaDeLinea(c) !== "unidad") continue;
        const pid = String(c.producto_id ?? c.id);
        porPieza.set(pid, (porPieza.get(pid) || 0) + (Number(c.qty) || 0));
      }
      let catalogo = productos;
      for (const [pid, qtyPieza] of porPieza) {
        const p = catalogo.find((x) => String(x.id) === pid);
        if (!p) continue;
        const nAbrir = cajasAAbrirParaPiezas(p, getStockFifoDisponible(p), qtyPieza);
        if (nAbrir <= 0) continue;
        const actual = await abrirCajasDeProducto(p, nAbrir, tok);
        catalogo = catalogo.map((x) => (String(x.id) === pid ? actual : x));
      }
      if (catalogo !== productos) setProds(catalogo);

      let { data: rpcData, error: rpcError } = await supabase.rpc(rpcName, rpcArgs);
      if (rpcError && esErrorPiezasSueltas(rpcError.message)) {
        const pidErr = productoIdEnErrorStock(rpcError.message);
        const pErr = catalogo.find((x) => String(x.id) === String(pidErr));
        const nErr = pErr
          ? cajasAAbrirPorError(pErr, getStockFifoDisponible(pErr), rpcError.message)
          : 0;
        if (pErr && nErr > 0) {
          const actual = await abrirCajasDeProducto(pErr, nErr, tok);
          catalogo = catalogo.map((x) => (String(x.id) === String(pErr.id) ? actual : x));
          setProds(catalogo);
          ({ data: rpcData, error: rpcError } = await supabase.rpc(rpcName, rpcArgs));
        }
      }

      if (rpcError) throw rpcError;

      const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      const pedidoId = rpcRow?.pedido_id;
      const ok = rpcRow?.success === true;
      if (!pedidoId || !ok) {
        throw new Error(`RPC ${rpcName} devolvió una respuesta inválida`);
      }

      const ro = recetaOrigen === "medico_farmacapital" || recetaOrigen === "medico_externo" ? recetaOrigen : "no_aplica";
      const tokRo = sessionStorage.getItem("farmacapital_session_token");
      if (tokRo) {
        const { error: uErr } = await supabase.rpc("admin_set_receta_origen_pedido", {
          p_session_token: tokRo, p_pedido_id: pedidoId, p_receta_origen: ro,
        });
        if (uErr) console.warn("[POS] receta_origen:", uErr);
      }

      const recetaIds = [...new Set(cart.map((c) => c.rxI?.recetaId).filter((id) => id != null))];
      if (recetaIds.length) {
        setRecetasPorSurtir((prev) => prev.filter((r) => !recetaIds.includes(Number(r.id)) && !recetaIds.includes(r.id)));
      }
      if (ro === "medico_farmacapital" || recetaIds.length) {
        const fechaSv = hoyISOMexico();
        try {
          if (ro === "medico_farmacapital") {
            await marcarMedicamentosRecetaFarmaCapitalSurtidos(supabase, {
              p_session_token: tokRo,
              fechaCitaLocal: fechaSv,
              telefonoCliente: cli?.telefono,
              clienteId: cli?.id ?? null,
              pedidoId,
              items: cart.filter((c) => !c.esCargo).map((c) => ({ producto_id: c.producto_id ?? c.id, qty: c.qty })),
            });
          }
          if (recetaIds.length) {
            await marcarRecetasConsultorioSurtidas(supabase, {
              p_session_token: tokRo,
              recetaIds,
              pedidoId,
            });
            refrescarCitasPOS();
          }
        } catch (e) {
          console.warn("[POS] sync receta-cita:", e);
        }
      }

      setFolioActual(`VTA-${String(pedidoId).padStart(8,"0")}`);

      const { data: pedidoItemsRaw, error: pedidoItemsError } = await supabase.rpc(
        "empleado_obtener_pedido_items_ticket",
        { p_session_token: tokRo, p_pedido_id: pedidoId }
      );
      if (pedidoItemsError) throw pedidoItemsError;
      const pedidoItems = Array.isArray(pedidoItemsRaw) ? pedidoItemsRaw : [];

      const rxItems = cart.filter(c=>c.rxI);
      if(rxItems.length) {
        const loteByProd = new Map();
        (pedidoItems || []).forEach((it) => {
          if (it.producto_id && it.lotes?.numero_lote && !loteByProd.has(it.producto_id)) {
            loteByProd.set(it.producto_id, {
              numero: it.lotes.numero_lote,
              caducidad: it.lotes.fecha_caducidad || null,
            });
          }
        });
        const tokCof = sessionStorage.getItem("farmacapital_session_token");
        if (tokCof) {
          await supabase.rpc("admin_registrar_bitacora_cofepris", {
            p_session_token: tokCof,
            p_items: rxItems.map(c => {
              const loteInfo = loteByProd.get(c.producto_id ?? c.id) || {};
              return {
                medicamento: c.nombre,
                lote:        loteInfo.numero || "",
                caducidad:   loteInfo.caducidad || null,
                cantidad:    c.qty,
                receta:      c.rxI.receta,
                medico:      c.rxI.medico,
                cedula_medico: c.rxI.cedula,
                paciente:    c.rxI.paciente,
              };
            }),
          });
        }
      }

      const ticketItems = (pedidoItems || []).map((it) => {
        const loteNumero = String(it.lotes?.numero_lote || "").trim();
        const lote = loteNumero && loteNumero !== "—" && loteNumero !== "-" ? loteNumero : null;
        return {
          nombre: it.productos?.nombre || "Producto",
          sku: it.productos?.sku || "",
          qty: it.cantidad || 1,
          precio: it.precio_unitario || 0,
          lote,
          caducidad: lote ? (it.lotes?.fecha_caducidad || null) : null,
        };
      });

      const ivaAmt = parseFloat((total * 0.16 / 1.16).toFixed(2));
      const netoAmt = parseFloat((total - ivaAmt).toFixed(2));
      const folioVenta = `VTA-${String(pedidoId).padStart(8,"0")}`;
      const esEfectivoTicket = metodoPagoFinal === "efectivo" || metodoPagoFinal === "mixto";
      const baseCambio = metodoPagoFinal === "mixto" ? mixtoEf : aCobrar;
      const recEf = esEfectivoTicket ? parseMontoEfectivo(montoRecibido) : null;
      const cambioEf = esEfectivoTicket && Number.isFinite(recEf) && baseCambio != null
        ? Math.round(Math.max(0, recEf - baseCambio) * 100) / 100
        : null;
      const desgloseEf = esEfectivoTicket && cambioEf != null && cambioEf > 0 ? desgloseCambioMN(cambioEf) : "";
      const payLabel =
        metodoPagoFinal === "mixto" && mixtoEf != null && mixtoTar != null
          ? `Mixto · Ef ${$(mixtoEf)} + Tarjeta ${$(mixtoTar)}`
          : paymentLabel(metodoPagoFinal);
      setTicket({
        id:pedidoId,
        folio:folioVenta,
        items:ticketItems.length ? ticketItems : [...cart],
        sub,
        total,
        neto:netoAmt,
        iva:ivaAmt,
        pay:payLabel,
        cli,
        ptsG,
        origen: "tienda",
        ahorroPromo: ahorroPromos,
        ...(metodoPagoFinal === "mixto" ? { montoEfectivo: mixtoEf, montoTarjeta: mixtoTar } : {}),
        ...(esEfectivoTicket && Number.isFinite(recEf)
          ? { recibido: recEf, cambio: cambioEf, cambioDesglose: desgloseEf }
          : {}),
      });
      setVentasDia(p=>({total:p.total+total, count:p.count+1}));
      logAudit(usuario, "VENTA", "pedidos", pedidoId, {
        total, metodo_pago: metodoPagoFinal, items: cart.length,
        ...(metodoPagoFinal === "mixto" ? { monto_efectivo: mixtoEf, monto_tarjeta: mixtoTar } : {}),
        ...(esEfectivoTicket && Number.isFinite(recEf) ? { efectivo_recibido: recEf, cambio: cambioEf } : {}),
      });
      showToast("Venta registrada correctamente", "success");
      avisarCatalogoCambio({ origen: "pos-venta" });
      setCart([]); setTel(""); setCli(null);
      setMontoRecibido("");
      setMontoMixtoEfectivo("");
      mixtoMontosRef.current = { efectivo: 0, tarjeta: 0 };
      setUsarCredito(false);
      setMontoCredito("");
      // Quita la ficha del producto: tras cobrar no debe quedarse pegada en pantalla.
      clearPosSearch();
    } catch(e) {
      console.error(e);
      const msg = e?.message || e?.details || String(e);
      const lower = msg.toLowerCase();
      if (
        ahorroPromos > 0 &&
        (msg.includes("por ticket") || /total mismatch/i.test(msg))
      ) {
        cargarPromosHoy();
        showToast("La promoción cambió o ya no aplica. Revisa el total y vuelve a cobrar.", "warning");
      } else if (lower.includes("stock") || lower.includes("insuficiente")) {
        showToast(`Stock insuficiente o no se pudo completar el descuento de inventario.\n${msg}`, "error");
        // Sincroniza existencias visibles con BD tras un rechazo por stock.
        try {
          const tokRf = sessionStorage.getItem("farmacapital_session_token");
          const [prodsRes, lotesMap, especialesMap] = await Promise.all([
            fetchProductosCatalogoPos(tokRf),
            fetchLotesMapPos(tokRf),
            fetchEspecialesCaducidadPos(tokRf),
          ]);
          especialesRef.current = especialesMap || {};
          setProds(enrichPosProductosConLotes(Array.isArray(prodsRes?.data) ? prodsRes.data : [], lotesMap));
        } catch (_) {
          // noop: no bloquear el flujo por un refresh fallido
        }
      } else {
        showToast(`No se pudo completar la venta.\n${msg}`, "error");
      }
    }
    setGuard(false);
  };

  const cobrar = () => abrirModalRecetaVenta("efectivo");

  const abrirModalCompraPersonal = async () => {
    if (!cart.length) return;
    if (cart.some((c) => c.esCargo)) {
      showToast("Compra de personal no aplica a procedimientos del consultorio. Quita el cargo del carrito.", "warning");
      return;
    }
    if (cart.some((c) => c.esUnidad || c.esBlister)) {
      showToast("Compra de personal por ahora solo aplica a cajas. Quita la pieza suelta o el blister del carrito.", "warning");
      return;
    }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) { showToast("Sesión expirada. Inicia sesión de nuevo.", "error"); return; }
    setModalCompraPersonal(true);
    setBeneficiarioId("");
    try {
      const { data, error } = await supabase.rpc("empleado_listar_personal_activo", { p_session_token: tok });
      if (error) throw error;
      setPersonalActivo(Array.isArray(data) ? data : []);
    } catch (e) {
      showToast(`No se pudo cargar el personal: ${e?.message || e}`, "error");
    }
  };

  const enviarCompraPersonal = async () => {
    if (!cart.length || !beneficiarioId) return;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) { showToast("Sesión expirada. Inicia sesión de nuevo.", "error"); return; }
    setEnviandoCompraPersonal(true);
    try {
      const cartItemsPersonal = cart.map((c) => ({
        producto_id: c.producto_id ?? c.id,
        cantidad: c.qty,
      }));
      const { data, error } = await supabase.rpc("empleado_personal_compra_solicitar", {
        p_session_token: tok,
        p_empleado_beneficiario_id: Number(beneficiarioId),
        p_cart_items: cartItemsPersonal,
      });
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      let aviso = `Se mandó a aprobación. Total con descuento: ${$(row?.total_final ?? 0)}.`;
      if (row?.excede_tope_mensual) aviso += " Excede el tope mensual del beneficiario.";
      if (row?.excede_limite_producto) aviso += " Excede el límite de piezas por producto.";
      logAudit(usuario, "COMPRA_PERSONAL_SOLICITAR", "personal_compras", row?.id, {
        empleado_beneficiario_id: beneficiarioId,
        total_final: row?.total_final,
        items: cart.length,
      });
      showToast(aviso, row?.excede_tope_mensual || row?.excede_limite_producto ? "warning" : "success");
      setModalCompraPersonal(false);
      setCart([]); setTel(""); setCli(null);
      clearPosSearch();
    } catch (e) {
      showToast(`No se pudo mandar a aprobación: ${e?.message || e}`, "error");
    }
    setEnviandoCompraPersonal(false);
  };

  const confirmarRecetaVentaYContinuar = () => {
    const ro = recetaOrigenSel === "medico_farmacapital" || recetaOrigenSel === "medico_externo" ? recetaOrigenSel : "no_aplica";
    setModalRecetaVenta(false);
    const modo = modalRecetaModo;
    setModalRecetaModo(null);
    if (modo === "tarjeta") {
      mpCitaRef.current = null;
      recetaOrigenPendienteRef.current = ro;
      setMpFolio(folioActual || "VTA-PENDIENTE");
      setMpModal(true);
    } else if (modo === "mixto_tarjeta") {
      mpCitaRef.current = null;
      recetaOrigenPendienteRef.current = ro;
      setMpFolio(folioActual || "VTA-PENDIENTE");
      setMpModal(true);
    } else if (modo === "bbva_terminal") {
      recetaOrigenPendienteRef.current = ro;
      setBbvaFolio(folioActual || "VTA-PENDIENTE");
      setBbvaModal(true);
    } else if (modo === "mixto_bbva") {
      recetaOrigenPendienteRef.current = ro;
      setBbvaFolio(folioActual || "VTA-PENDIENTE");
      setBbvaModal(true);
    } else if (modo === "spei") {
      recetaOrigenPendienteRef.current = ro;
      setSpeiModal(true);
    } else if (modo === "spei_mp") {
      recetaOrigenPendienteRef.current = ro;
      setSpeiMpModal(true);
    } else if (modo === "efectivo") {
      recetaOrigenEfectivoRef.current = ro;
      setModalConfirmEfectivo(true);
    }
  };

  const surtirOnline = async (pedido) => {
    if (surtirLockRef.current) return;
    surtirLockRef.current = true;
    setGuard(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) { showToast("Sesión expirada.", "error"); return; }
      // F6b: marcar_pedido_listo ya descuenta stock FEFO internamente
      const { data: respRaw, error: rpcErr } = await supabase.rpc("marcar_pedido_listo", {
        p_session_token: tok, p_pedido_id: pedido.id,
      });
      if (rpcErr) throw rpcErr;
      const resp = payloadMarcarPedidoListo(respRaw);
      if (!resp?.success) throw new Error(resp?.error || "No se pudo surtir");
      setPedOn(p=>p.filter(x=>x.id!==pedido.id));
      // Pick-up: el RPC marca completado (metas) y deja ready_for_pickup para el cliente.
      const estadoHist = resp?.estado || (pedido.tipo_entrega === "recoger" ? "completado" : "listo");
      setPedOnHist((prev) => [{
        ...pedido,
        estado: estadoHist,
        atendido_por: resp?.atendido_por ?? pedido.atendido_por,
        delivery_provider: pedido.tipo_entrega === "recoger" ? "pickup" : pedido.delivery_provider,
        delivery_status: pedido.tipo_entrega === "recoger" ? "ready_for_pickup" : pedido.delivery_status,
      }, ...prev.filter((x) => x.id !== pedido.id)].slice(0, 20));
      const telCli = telefonoClientePedido(pedido);
      let wa = null;
      if (telCli) {
        wa = await notifyOrderReady({ pedidoId: pedido.id, telefono: telCli });
      }
      for (const t of toastsTrasSurtirOk({
        tipoEntrega: pedido.tipo_entrega,
        telefono: telCli,
        wa,
      })) {
        showToast(t.msg, t.tipo);
      }
      if (estadoHist === "completado") {
        fetch("/api/notifications/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "pedir-resena",
            pedidoId: pedido.id,
            employeeSessionToken: tok,
          }),
        }).catch(() => {});
      }
      recargarPedidosOnline();
    } catch (e) {
      console.error("[POS] surtirOnline:", e);
      showToast(mensajeErrorSurtirPedido(e), "error");
    } finally {
      surtirLockRef.current = false;
      setGuard(false);
    }
  };

  const reabrirCitaCobro = async (cita) => {
    if (!window.confirm(`¿Volver a poner en cobro la consulta de ${cita.nombre}? Úsalo si sí se atendió (fuera de horario o se marcó no-show por error).`)) return;
    setGuard(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const { data: resp, error } = await supabase.rpc("empleado_reabrir_cita_cobro", {
        p_session_token: tok,
        p_cita_id: cita.id,
      });
      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo reabrir");
      showToast("Lista para cobrar otra vez.", "success");
      await refrescarCitasPOS();
    } catch (e) {
      const faltaFn = /could not find the function|pgrst202/i.test(e?.message || "");
      showToast(
        faltaFn
          ? "Falta actualizar la base. Ejecuta sql/patch_citas_no_show_corte.sql en Supabase."
          : "No se pudo reabrir: " + (e?.message || e),
        "error"
      );
    }
    setGuard(false);
  };

  const cancelarCitaPorNoShow = async (cita) => {
    if (!puedeCancelarCitaCaja(cita)) return;
    const noShow = esCitaNoShow(cita);
    const ok = window.confirm(
      noShow
        ? `¿Marcar que ${cita.nombre} no se presentó (${cita.fecha || ""} ${cita.hora})? Ya no pedirá cobro y el horario queda libre.`
        : `¿Cancelar la cita de ${cita.nombre} (${cita.fecha || ""} ${cita.hora})? El horario queda libre.`
    );
    if (!ok) return;
    setGuard(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const { data: resp, error } = await supabase.rpc("actualizar_estado_cita", {
        p_session_token: tok, p_cita_id: cita.id, p_estado: noShow ? "no_asistio" : "cancelada",
      });
      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo cancelar");
      showToast(noShow ? "Marcada: no se presentó." : "Cita cancelada. El horario queda libre.", "info");
      await refrescarCitasPOS();
    } catch (e) {
      console.error(e);
      showToast("No se pudo cancelar: " + (e?.message || e), "error");
    }
    setGuard(false);
  };

  const mapMetodoPagoConsulta = (raw) => {
    const DB_METODO_MAP = { bbva_terminal: "tarjeta", mercadopago_point: "tarjeta", spei_mp: "spei" };
    return DB_METODO_MAP[raw] ?? raw ?? "efectivo";
  };

  const cobrarConsulta = async (cita, opts = {}) => {
    setGuard(true);
    try {
      if (exigeCaja && !cajaAbierta) {
        showToast("Abre caja antes de cobrar.", "warning");
        setGuard(false);
        return;
      }
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) throw new Error("Sesión expirada");
      const metodoPagoRaw = opts.metodoPago || "efectivo";
      const metodoPago = mapMetodoPagoConsulta(metodoPagoRaw);
      const clienteSel = opts.clienteSel || null;
      const precioBase = parseFloat(config?.precio_consulta) || CONSULTA_PRECIO_DEFAULT;
      const yaPagoConsulta =
        cita.pago_estado === "pagada" || cita.estado === "pagada" || !!cita.pedido_consulta_id;
      const { data: resp, error } = await supabase.rpc("cobrar_consulta", {
        p_session_token: tok,
        p_cita_id:       cita.id,
        p_metodo_pago:   metodoPago,
        p_precio_consulta: precioBase,
        p_ya_pago_consulta: yaPagoConsulta,
      });
      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo cobrar");
      const baseCobrar = yaPagoConsulta ? 0 : precioBase;
      const totalFinal = Number(resp.total_final ?? resp.total ?? 0);
      const recEf =
        metodoPago === "efectivo" && opts.montoRecibido != null
          ? parseFloat(opts.montoRecibido)
          : null;
      const cambioEf =
        metodoPago === "efectivo" && Number.isFinite(recEf)
          ? Math.round(Math.max(0, recEf - totalFinal) * 100) / 100
          : null;
      const desgloseEf =
        metodoPago === "efectivo" && cambioEf != null && cambioEf > 0
          ? desgloseCambioMN(cambioEf)
          : "";

      await refrescarCitasPOS();
      const itemsConsulta =
        baseCobrar > 0
          ? [{ nombre: "Consulta médica", qty: 1, precio: precioBase }]
          : [];
      const pedidoId = resp.pedido_id || Date.now();
      setTicket({
        id: pedidoId,
        folio: `VTA-${String(pedidoId).padStart(8, "0")}`,
        items: itemsConsulta,
        sub: totalFinal,
        total: totalFinal,
        pay: paymentLabel(metodoPagoRaw),
        cli: clienteSel,
        ptsG: Math.floor(totalFinal / 10),
        origen: "consulta",
        ...(metodoPago === "efectivo" && Number.isFinite(recEf)
          ? { recibido: recEf, cambio: cambioEf, cambioDesglose: desgloseEf }
          : {}),
      });
      setConsultaMontoById((prev) => {
        const next = { ...prev };
        delete next[String(cita.id)];
        return next;
      });
      showToast("Consulta cobrada correctamente", "success");
    } catch (e) {
      console.error(e);
      showToast("No se pudo cobrar la consulta: " + (e?.message || e), "error");
    }
    setGuard(false);
  };

  const iniciarCobroConsulta = (cita, payConsulta, cliConsulta, totalCobro) => {
    const citaKey = String(cita.id);
    if (payConsulta === "efectivo") {
      const rec = parseMontoEfectivo(consultaMontoById[citaKey] || "");
      if (!Number.isFinite(rec) || rec < totalCobro) {
        showToast(`Indica cuánto te entregó el cliente en efectivo (mínimo ${$(totalCobro)}).`, "warning");
        return;
      }
      cobrarConsulta(cita, {
        metodoPago: payConsulta,
        clienteSel: cliConsulta,
        montoRecibido: rec,
      });
      return;
    }
    if (payConsulta === "tarjeta") {
      mpCitaRef.current = cita;
      setMpFolio(`CONS-${cita.id}`);
      setMpModal(true);
      return;
    }
    if (payConsulta === "bbva_terminal") {
      bbvaCitaRef.current = cita;
      setBbvaFolio(`CONS-${cita.id}`);
      setBbvaModal(true);
    }
  };

  const renderPosCarritoVentaInner = () => (
    <>
      <Box style={{padding:16,marginBottom:12}}>
        <div style={{color:C.text,fontWeight:800,fontSize:16,marginBottom:12,display:"flex",alignItems:"center",gap:8}}>
          <span style={{color:BRAND.primary}}><IconoBolsa size={18} /></span>
          Carrito {cart.length>0&&<span style={{color:BRAND.primary,fontWeight:700,fontSize:13}}>({cart.length})</span>}
        </div>
        <div data-tour="pos-cliente">
        <SearchDropdown
          value={tel}
          onChange={setTel}
          onSelect={(c)=>{ setTel(c.telefono||""); setCli(c); }}
          placeholder="📱 Teléfono o nombre del cliente"
          items={cliSearchItems}
          labelKey="nombre"
          subKey="telefono"
          badgeKey="puntos"
          badgeCol="#7c3aed"
          style={{marginBottom:8}}
          emptyMsg="Sin coincidencias · prueba más dígitos del teléfono o el nombre"
        />
        <button
          type="button"
          onClick={() => {
            const q = String(tel || "").replace(/\D/g, "").length >= 10
              ? tel
              : (folioActual !== "VTA-00000000" ? folioActual : tel);
            setDevQuery(String(q || "").trim());
            setModalDev(true);
          }}
          style={{
            marginBottom: 10,
            background: "none",
            border: "none",
            padding: 0,
            color: C.blue,
            fontSize: 12,
            fontWeight: 700,
            cursor: "pointer",
            textAlign: "left",
          }}
        >
          ↩️ Devolver última venta (teléfono o folio)
        </button>
        </div>
        {cli&&<div style={{background:C.purpleDim,border:`1px solid ${C.purple}30`,borderRadius:8,padding:"8px 10px",marginBottom:10}}>
          <div style={{color:C.purple,fontWeight:700,fontSize:12}}>{cli.nombre}</div>
          <div style={{color:C.textMid,fontSize:10}}>⭐ {cli.puntos||0} puntos FarmaCapital</div>
          {saldoCredito>0&&<div style={{color:C.green,fontSize:11,fontWeight:700,marginTop:2}}>Crédito: {$(saldoCredito)}</div>}
        </div>}
        {cli && cargosConsultorio.length > 0 && (
          <div style={{background:C.amberDim,border:`1px solid ${C.amber}55`,borderRadius:8,padding:"8px 10px",marginBottom:10}}>
            <div style={{color:C.amber,fontWeight:800,fontSize:12,marginBottom:6}}>
              Por cobrar del consultorio: {cargosConsultorio.map((g) => `${g.nombre} ${$(g.precio)}`).join(" · ")}
            </div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {cargosConsultorio.map((g) => {
                const enCarrito = cart.some((c) => c.cargo_id === g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    disabled={enCarrito}
                    onClick={() => agregarCargoConsultorio(g)}
                    style={{padding:"5px 10px",borderRadius:8,border:`1px solid ${C.amber}`,background:enCarrito?C.bg:"#ffffff",color:enCarrito?C.textDim:C.amber,fontSize:11,fontWeight:800,cursor:enCarrito?"default":"pointer"}}
                  >
                    {enCarrito ? "En el ticket" : `Agregar al ticket · ${g.nombre}`}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {!cart.length?<div style={{color:C.textMid,fontSize:13,textAlign:"center",padding:"24px 0"}}>Agrega productos</div>:
         cart.map(item=>(
          <div key={item.id} style={{marginBottom:12,paddingBottom:12,borderBottom:`1px solid ${C.border}`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:6,marginBottom:8}}>
              <div style={{flex:1,lineHeight:1.3}}>
                <div style={{color:C.text,fontSize:14,fontWeight:700}}>{item.nombre}</div>
                {(() => {
                  const dPromo = desglosePromos.get(item.id);
                  if (dPromo?.paquetes > 0) {
                    return (
                      <div style={{color:C.green,fontSize:11,fontWeight:700,marginTop:2}}>
                        {dPromo.etiqueta} · ahorras {$(dPromo.ahorro)}
                      </div>
                    );
                  }
                  const falta = faltanteParaPromo(item, promosHoy, dPromo);
                  if (falta) {
                    return (
                      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,marginTop:4,padding:"6px 8px",borderRadius:8,background:C.amberDim}}>
                        <span style={{color:"#92400e",fontSize:12,fontWeight:700,lineHeight:1.25}}>
                          Lleva {falta.faltan} más: {falta.etiqueta}, ahorra {$(falta.ahorro)}
                        </span>
                        <button
                          type="button"
                          onClick={() => agregarPaquetePromo(item.producto_id ?? item.id, falta.faltan)}
                          aria-label={`Agregar ${falta.faltan} más para la promoción ${falta.etiqueta}`}
                          style={{flexShrink:0,minHeight:32,padding:"0 12px",border:0,borderRadius:8,background:C.greenDark||C.green,color:"#fff",fontWeight:850,fontSize:13,cursor:"pointer",fontFamily:"inherit"}}
                        >
                          +{falta.faltan}
                        </button>
                      </div>
                    );
                  }
                  if (item.esUnidad || item.esBlister) {
                    return item.fuentePrecio === "caducidad" ? (
                      <div style={{color:C.amber,fontSize:11,fontWeight:700,marginTop:2}}>Precio especial por caducar</div>
                    ) : null;
                  }
                  if (item.esCargo) return <div style={{color:C.amber,fontSize:11,fontWeight:700,marginTop:2}}>Procedimiento del consultorio · por cobrar</div>;
                  if (esServicio(item)) return null;
                  const prod = productos.find((x) => String(x.id) === String(item.producto_id ?? item.id)) || item;
                  if (esServicio(prod)) return null;
                  const aviso = resumenFefoMostrador(prod, especialesRef.current, hoyISOMexico());
                  if (aviso.ok) {
                    return (
                      <div style={{ color: aviso.nivel === "critico" || aviso.nivel === "sin_fecha" || item.fuentePrecio === "caducidad" ? C.amber : C.textMid, fontSize: 11, fontWeight: 700, marginTop: 2 }}>
                        {aviso.etiquetaCad ? `FEFO cad. ${aviso.etiquetaCad}` : "FEFO sin MMAA"}
                        {item.fuentePrecio === "caducidad" ? " · precio especial" : ""}
                      </div>
                    );
                  }
                  return item.fuentePrecio === "caducidad" ? (
                    <div style={{color:C.amber,fontSize:11,fontWeight:700,marginTop:2}}>Precio especial por caducar</div>
                  ) : null;
                })()}
              </div>
              <button onClick={()=>setCart(p=>p.filter(c=>c.id!==item.id))} style={{background:"none",border:"none",color:C.red,cursor:"pointer",fontSize:18,lineHeight:1,padding:"0 2px",flexShrink:0}}>×</button>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              {item.esCargo ? <div /> : (
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <button onClick={()=>setCart(p=>p.map(c=>{
                  if(c.id!==item.id) return c;
                  const qty = Math.max(1, c.qty - 1);
                  if (c.esUnidad || c.esBlister) return { ...c, qty };
                  const prod = productos.find(x=>String(x.id)===String(item.producto_id??item.id)) || c;
                  return { ...c, qty, ...precioCajaDesdeProducto(prod, qty, especialesRef.current) };
                }))} style={{width:28,height:28,borderRadius:6,border:`1px solid ${C.border}`,background:"none",color:C.text,cursor:"pointer",fontSize:16,fontWeight:700}}>−</button>
                <span style={{color:C.text,fontSize:15,fontWeight:800,minWidth:20,textAlign:"center"}}>{item.qty}</span>
            <button onClick={()=>setCart(p=>p.map(c=>{
              if(c.id!==item.id) return c;
              if(c.esUnidad || c.esBlister){
                const prodLive = productos.find(x=>String(x.id)===String(item.producto_id??item.id)) || c;
                const maxU = c.esBlister
                  ? blistersDisponibles(prodLive, getStockFifoDisponible(prodLive))
                  : piezasSueltasDisponibles(prodLive, getStockFifoDisponible(prodLive));
                if(c.qty>=maxU){ showToast(c.esBlister ? `Máx blisters: ${maxU}` : `Máx piezas: ${maxU}`,"warning"); return c; }
                return {...c,qty:c.qty+1};
              }
              if (esServicio(c)) {
                const qty = c.qty + 1;
                const prodSrv = productos.find(x=>String(x.id)===String(item.producto_id??item.id)) || c;
                return {...c, qty, ...precioCajaDesdeProducto(prodSrv, qty, especialesRef.current)};
              }
              const prod = productos.find(x=>String(x.id)===String(item.producto_id??item.id));
              const maxF = prod ? getStockFifoDisponible(prod) : 0;
              if(c.qty>=maxF){ showToast(`Stock FIFO insuficiente. Disponible: ${maxF}`,"warning"); return c; }
              const qty = c.qty + 1;
              return {...c,qty,...precioCajaDesdeProducto(prod || c, qty, especialesRef.current)};
            }))} style={{width:28,height:28,borderRadius:6,border:`1px solid ${C.border}`,background:"none",color:C.text,cursor:"pointer",fontSize:16,fontWeight:700}}>+</button>
              </div>
              )}
              {(() => {
                const dPromo = desglosePromos.get(item.id);
                if (dPromo?.paquetes > 0) {
                  return (
                    <span style={{textAlign:"right"}}>
                      <span style={{color:C.blue,fontWeight:800,fontSize:16,display:"block"}}>{$(dPromo.importe)}</span>
                      <span style={{color:C.textDim,fontSize:11,textDecoration:"line-through"}}>{$(dPromo.importeNormal)}</span>
                    </span>
                  );
                }
                return (
                  <span style={{color:C.blue,fontWeight:800,fontSize:16}}>
                    {$(modoVentaDeLinea(item) === "unidad" ? cobroUnidad(item.precio, item.qty) : cobroLinea(item.precio, item.qty))}
                  </span>
                );
              })()}
            </div>
          </div>
        ))}
      </Box>

      {/* Crédito en tienda */}
      {cli && saldoCredito > 0 && cart.length > 0 && (
        <Box style={{padding:14,marginBottom:12,background:C.greenDim,border:`1px solid ${C.green}25`}}>
          <label style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",marginBottom:usarCredito?8:0}}>
            <input
              type="checkbox"
              checked={usarCredito}
              onChange={(e)=>{
                setUsarCredito(e.target.checked);
                setMontoCredito(e.target.checked ? String(creditoTope) : "");
              }}
            />
            <span style={{color:C.text,fontSize:12,fontWeight:700}}>Usar crédito FarmaCapital ({$(saldoCredito)})</span>
          </label>
          {usarCredito && (
            <Inp
              value={montoCredito}
              onChange={(e)=>setMontoCredito(e.target.value)}
              inputMode="decimal"
              placeholder={`Máximo ${$(creditoTope)}`}
              style={{width:"100%",boxSizing:"border-box",fontSize:15,fontWeight:700}}
            />
          )}
        </Box>
      )}

      {/* Método pago */}
      {aCobrar > 0 && (
      <Box style={{padding:14,marginBottom:12}}>
        <div style={{color:C.textDim,fontSize:10,letterSpacing:1.5,textTransform:"uppercase",marginBottom:8}}>Método de pago</div>
        <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
          {[
            ["efectivo","💵 Efectivo"],
            ["mixto","💵💳 Mixto"],
            ["tarjeta","💳 Point MP"],
            ["bbva_terminal","🏦 Terminal BBVA"],
            ["spei","💸 Transferencia"],
            ["spei_mp","💸 Transferencia MP"],
          ].map(([v,l])=>(
            <button key={v} type="button" onClick={()=>{ setPay(v); if(v!=="efectivo"&&v!=="mixto") setMontoRecibido(""); if(v!=="mixto") setMontoMixtoEfectivo(""); }} style={{padding:isMobilePos?"8px 14px":"4px 10px",borderRadius:20,border:`1px solid ${pay===v?C.blue:C.border}`,background:pay===v?C.blueDim:"transparent",color:pay===v?C.blue:C.textMid,fontSize:isMobilePos?13:10,fontWeight:700,cursor:"pointer",minHeight:isMobilePos?40:undefined}}>{l}</button>
          ))}
        </div>
      </Box>
      )}
      {pay==="efectivo"&&cart.length>0&&aCobrar>0&&(
        <Box style={{padding:14,marginBottom:12,background:C.greenDim,border:`1px solid ${C.green}25`}}>
          <div style={{color:C.textDim,fontSize:10,letterSpacing:1.2,textTransform:"uppercase",marginBottom:8}}>Efectivo</div>
          <div style={{color:C.textMid,fontSize:11,marginBottom:8}}>¿Cuánto te entregó el cliente?</div>
          <Inp
            value={montoRecibido}
            onChange={(e)=>setMontoRecibido(e.target.value)}
            placeholder={`Mínimo ${$(aCobrar)}`}
            inputMode="decimal"
            style={{width:"100%",boxSizing:"border-box",marginBottom:8,fontSize:16,fontWeight:700}}
          />
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
            <button type="button" onClick={()=>setMontoRecibido(String(aCobrar))} style={{padding:"4px 10px",borderRadius:8,border:`1px solid ${C.green}`,background:"#fff",color:C.green,fontSize:10,fontWeight:700,cursor:"pointer"}}>Exacto {$(aCobrar)}</button>
            {sugerenciasPagoCliente(aCobrar).map(({billete,cambio})=>(
              <button key={billete} type="button" onClick={()=>setMontoRecibido(String(billete))} style={{padding:"4px 10px",borderRadius:8,border:`1px solid ${C.border}`,background:C.card,fontSize:10,fontWeight:600,cursor:"pointer",color:C.text}}>
                ${billete} → cambio {$(cambio)}
              </button>
            ))}
          </div>
          {Number.isFinite(recibidoNum)&&recibidoNum>=aCobrar&&(
            <div style={{marginBottom:8}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                <span style={{color:C.textMid,fontSize:12}}>Cambio a entregar</span>
                <span style={{color:C.green,fontWeight:900,fontSize:22}}>{$(cambioNum)}</span>
              </div>
              {cambioNum>0&&desgloseCambioMN(cambioNum)&&(
                <div style={{color:C.textMid,fontSize:10,marginTop:4,lineHeight:1.4}}>
                  <strong style={{color:C.text}}>Sugerido:</strong> {desgloseCambioMN(cambioNum)}
                </div>
              )}
            </div>
          )}
          {Number.isFinite(recibidoNum)&&recibidoNum>0&&recibidoNum<aCobrar&&(
            <div style={{color:C.red,fontSize:11,fontWeight:700}}>Falta ${(aCobrar-recibidoNum).toFixed(2)}</div>
          )}
          <div style={{color:C.textDim,fontSize:9,marginTop:6,lineHeight:1.35}}>
            Consejo caja: si te quedas sin billetes chicos, pide al cliente pagar con el monto exacto o con billetes que dejen un cambio “redondo” (usa los botones de arriba). Para control fino por denominación usa el corte de caja al cerrar turno.
          </div>
        </Box>
      )}
      {pay==="mixto"&&cart.length>0&&aCobrar>0&&(
        <Box style={{padding:14,marginBottom:12,background:C.blueDim,border:`1px solid ${C.blue}25`}}>
          <div style={{color:C.textDim,fontSize:10,letterSpacing:1.2,textTransform:"uppercase",marginBottom:8}}>Pago mixto</div>
          <div style={{color:C.textMid,fontSize:11,marginBottom:8}}>¿Cuánto de la cuenta va en efectivo?</div>
          <Inp
            value={montoMixtoEfectivo}
            onChange={(e)=>setMontoMixtoEfectivo(e.target.value)}
            placeholder={`Menos de ${$(aCobrar)}`}
            inputMode="decimal"
            style={{width:"100%",boxSizing:"border-box",marginBottom:8,fontSize:16,fontWeight:700}}
          />
          {mixtoParts?.ok ? (
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:10,gap:8,flexWrap:"wrap"}}>
              <span style={{color:C.textMid,fontSize:12}}>En efectivo <strong style={{color:C.text}}>{$(mixtoEfectivoParte)}</strong></span>
              <span style={{color:C.textMid,fontSize:12}}>En tarjeta <strong style={{color:C.blue}}>{$(mixtoTarjetaParte)}</strong></span>
            </div>
          ) : montoMixtoEfectivo.trim() ? (
            <div style={{color:C.red,fontSize:11,fontWeight:700,marginBottom:8}}>{mensajeErrorMixto(mixtoParts?.reason, aCobrar, $)}</div>
          ) : null}
          <div style={{color:C.textMid,fontSize:11,marginBottom:6}}>Terminal para la parte en tarjeta</div>
          <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:12}}>
            {[
              ["tarjeta","💳 Point MP"],
              ["bbva_terminal","🏦 BBVA"],
            ].map(([v,l])=>(
              <button key={v} type="button" onClick={()=>setMixtoCanalTarjeta(v)} style={{padding:"6px 12px",borderRadius:16,border:`1px solid ${mixtoCanalTarjeta===v?C.blue:C.border}`,background:mixtoCanalTarjeta===v?C.blueDim:"#fff",color:mixtoCanalTarjeta===v?C.blue:C.textMid,fontSize:11,fontWeight:700,cursor:"pointer"}}>{l}</button>
            ))}
          </div>
          <div style={{color:C.textMid,fontSize:11,marginBottom:8}}>¿Cuánto te entregó en efectivo? (para el cambio)</div>
          <Inp
            value={montoRecibido}
            onChange={(e)=>setMontoRecibido(e.target.value)}
            placeholder={mixtoEfectivoParte != null ? `Mínimo ${$(mixtoEfectivoParte)}` : "Monto entregado"}
            inputMode="decimal"
            style={{width:"100%",boxSizing:"border-box",marginBottom:8,fontSize:16,fontWeight:700}}
          />
          {mixtoEfectivoParte != null && (
            <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
              <button type="button" onClick={()=>setMontoRecibido(String(mixtoEfectivoParte))} style={{padding:"4px 10px",borderRadius:8,border:`1px solid ${C.green}`,background:"#fff",color:C.green,fontSize:10,fontWeight:700,cursor:"pointer"}}>Exacto {$(mixtoEfectivoParte)}</button>
              {sugerenciasPagoCliente(mixtoEfectivoParte).map(({billete,cambio})=>(
                <button key={billete} type="button" onClick={()=>setMontoRecibido(String(billete))} style={{padding:"4px 10px",borderRadius:8,border:`1px solid ${C.border}`,background:C.card,fontSize:10,fontWeight:600,cursor:"pointer",color:C.text}}>
                  ${billete} → cambio {$(cambio)}
                </button>
              ))}
            </div>
          )}
          {mixtoEfectivoParte != null && Number.isFinite(recibidoNum) && recibidoNum >= mixtoEfectivoParte && (
            <div style={{marginBottom:4}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                <span style={{color:C.textMid,fontSize:12}}>Cambio a entregar</span>
                <span style={{color:C.green,fontWeight:900,fontSize:22}}>{$(cambioNum)}</span>
              </div>
            </div>
          )}
          {mixtoEfectivoParte != null && Number.isFinite(recibidoNum) && recibidoNum > 0 && recibidoNum < mixtoEfectivoParte && (
            <div style={{color:C.red,fontSize:11,fontWeight:700}}>Falta ${(mixtoEfectivoParte - recibidoNum).toFixed(2)} en efectivo</div>
          )}
          <div style={{color:C.textDim,fontSize:9,marginTop:8,lineHeight:1.35}}>
            Primero se cobra la tarjeta por {mixtoTarjetaParte != null ? $(mixtoTarjetaParte) : "la diferencia"}; al aprobarse se registra la venta mixta y el corte suma cada parte donde corresponde.
          </div>
        </Box>
      )}
      {/* Total */}
      <div data-tour="pos-cobrar">
      <Box style={{padding:16}}>
        {ahorroPromos > 0 && (
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
            <span style={{color:C.green,fontSize:12,fontWeight:700}}>Ahorro miércoles</span>
            <span style={{color:C.green,fontWeight:800,fontSize:13}}>−{$(ahorroPromos)}</span>
          </div>
        )}
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
          <span style={{color:C.textMid,fontSize:13}}>Total</span>
          <span style={{color:C.blue,fontWeight:900,fontSize:20}}>{$(total)}</span>
        </div>
        {creditoNum>0&&(
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
            <span style={{color:C.textMid,fontSize:12}}>Crédito</span>
            <span style={{color:C.green,fontWeight:700,fontSize:13}}>−{$(creditoNum)}</span>
          </div>
        )}
        {creditoNum>0&&(
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
            <span style={{color:C.text,fontSize:13,fontWeight:800}}>Por cobrar</span>
            <span style={{color:C.text,fontWeight:900,fontSize:18}}>{$(aCobrar)}</span>
          </div>
        )}
        {cli&&<div style={{color:C.purple,fontSize:11,fontWeight:700,marginBottom:10}}>+{ptsG} puntos → {cli.nombre}</div>}
        {aCobrar===0 ? (
          <Btn onClick={cobrar} full col={C.green} dis={!cart.length||guardando}
          >{guardando?"Procesando...":"✅ Cobrar con crédito"}</Btn>
        ) : pay==="efectivo" ? (
          <Btn onClick={cobrar} full col={C.green} dis={!cart.length||guardando||(!Number.isFinite(recibidoNum)||recibidoNum<aCobrar)}
            onKeyDown={e=>e.key==="Enter"&&!guardando&&cart.length&&Number.isFinite(recibidoNum)&&recibidoNum>=aCobrar&&cobrar()}
          >{guardando?"Procesando...":"✅ Cobrar "+$(aCobrar)}</Btn>
        ) : pay==="mixto" ? (
          <div>
            <Btn
              onClick={() => abrirModalRecetaVenta(mixtoCanalTarjeta === "bbva_terminal" ? "mixto_bbva" : "mixto_tarjeta")}
              full
              col={mixtoCanalTarjeta === "bbva_terminal" ? "#1a237e" : "#009ee3"}
              dis={
                !cart.length
                || guardando
                || !mixtoParts?.ok
                || !Number.isFinite(recibidoNum)
                || recibidoNum < (mixtoEfectivoParte || 0)
              }
            >
              {guardando
                ? "Procesando..."
                : mixtoCanalTarjeta === "bbva_terminal"
                  ? `🏦 Cobrar mixto · tarjeta ${mixtoTarjetaParte != null ? $(mixtoTarjetaParte) : ""}`
                  : `💳 Cobrar mixto · Point ${mixtoTarjetaParte != null ? $(mixtoTarjetaParte) : ""}`}
            </Btn>
            <div style={{color:C.textDim,fontSize:10,marginTop:10,lineHeight:1.45}}>
              Se cobra primero la tarjeta; al aprobarse se registra efectivo + tarjeta en la misma venta.
            </div>
          </div>
        ) : pay==="tarjeta" ? (
          <div>
            <Btn onClick={()=>abrirModalRecetaVenta("tarjeta")}
              full col="#009ee3" dis={!cart.length||guardando}
            >💳 Cobrar con Point MP</Btn>
            <div style={{color:C.textDim,fontSize:10,marginTop:10,lineHeight:1.45}}>
              La app <strong>espera</strong> a que el Point Smart 2 confirme el pago. Recién entonces se registra la venta y se imprime el ticket.
            </div>
          </div>
        ) : pay==="bbva_terminal" ? (
          <div>
            <Btn onClick={()=>abrirModalRecetaVenta("bbva_terminal")}
              full col="#1a237e" dis={!cart.length||guardando}
            >🏦 Cobrar con terminal BBVA</Btn>
            <div style={{color:C.textDim,fontSize:10,marginTop:10,lineHeight:1.45}}>
              Procesa el pago en la terminal física BBVA y confirma el resultado aquí. La venta se registra solo cuando indicas que fue <strong>aprobado</strong>.
            </div>
          </div>
        ) : pay==="spei" ? (
          <div>
            <Btn onClick={()=>abrirModalRecetaVenta("spei")}
              full col="#0891b2" dis={!cart.length||guardando}
            >💸 Cobrar por transferencia</Btn>
            <div style={{color:C.textDim,fontSize:10,marginTop:10,lineHeight:1.45}}>
              El cliente transfiere a la CLABE de la farmacia. La venta se registra solo cuando <strong>tú confirmas</strong> que viste el abono en tu cuenta.
            </div>
          </div>
        ) : pay==="spei_mp" ? (
          <div>
            <Btn onClick={()=>abrirModalRecetaVenta("spei_mp")}
              full col="#009ee3" dis={!cart.length||guardando}
            >💸 Cobrar con CLABE de Mercado Pago</Btn>
            <div style={{color:C.textDim,fontSize:10,marginTop:10,lineHeight:1.45}}>
              Mercado Pago genera una CLABE única y la app <strong>espera</strong> a que el dinero llegue. No hay que revisar comprobantes.
            </div>
          </div>
        ) : null}
      </Box>
      </div>
      <div style={{marginTop:8}}>
        <Btn onClick={abrirModalCompraPersonal} full outline col={C.blue} dis={!cart.length || guardando}>
          Compra de personal
        </Btn>
        <div style={{color:C.textDim,fontSize:10,marginTop:4,textAlign:"center"}}>
          Manda este carrito a aprobación con precio de empleado, en vez de cobrarlo ahora.
        </div>
      </div>
      {modalCompraPersonal && (
        <Modal open zIndex={1200} onClose={()=>setModalCompraPersonal(false)} title="Compra de personal">
          <div style={{display:"flex",flexDirection:"column",gap:12}}>
            <div style={{color:C.textMid,fontSize:13}}>
              El descuento se calcula automáticamente según el margen de cada producto. Esta cuenta
              queda pendiente de aprobación de un admin antes de poder cobrarse.
            </div>
            <select
              className="farmacapital-field-select"
              value={beneficiarioId}
              onChange={(e)=>setBeneficiarioId(e.target.value)}
              style={{padding:"10px 12px",borderRadius:8,border:`1px solid ${C.border}`,fontSize:14,background:"#ffffff",color:"#0f172a",colorScheme:"light",WebkitTextFillColor:"#0f172a"}}
            >
              <option value="">Selecciona a quién corresponde…</option>
              {personalActivo.map((p)=>(
                <option key={p.id} value={p.id}>{p.nombre}</option>
              ))}
            </select>
            <Btn
              onClick={enviarCompraPersonal}
              full
              col={C.blue}
              dis={!beneficiarioId || enviandoCompraPersonal}
            >
              {enviandoCompraPersonal ? "Enviando..." : "Mandar a aprobación"}
            </Btn>
          </div>
        </Modal>
      )}

    </>
  );

  return(
    <div className="farmacapital-pos-root" style={{
      width:"100%",
      maxWidth:"100%",
      minWidth:0,
      boxSizing:"border-box",
      overflowX:"hidden",
      paddingBottom:"max(8px, env(safe-area-inset-bottom, 0px))",
      touchAction:"pan-y",
    }}>
      {exigeCaja && cajaCheck && cajaVerifyError && (
        <div style={{
          position: "fixed", inset: 0, zIndex: 2000, background: C.bg,
          display: "flex", alignItems: "center", justifyContent: "center",
          padding: 24, fontFamily: "var(--fc-body)",
        }}>
          <div style={{ maxWidth: 420, width: "100%", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 22 }}>
            <div style={{ color: C.text, fontWeight: 800, fontSize: 18, marginBottom: 8 }}>No se pudo verificar la caja</div>
            <p style={{ color: C.textMid, fontSize: 14, lineHeight: 1.5, margin: "0 0 16px" }}>
              {cajaVerifyError}. La caja no se cierra por esto. Reintenta; si sigue fallando, entra de nuevo con tu usuario.
            </p>
            <button
              type="button"
              onClick={() => { setCajaCheck(false); setCajaVerifyError(null); setCajaRetry((n) => n + 1); }}
              style={{
                width: "100%", padding: "12px 16px", border: "none", borderRadius: 10,
                background: BRAND.gradient, color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer",
              }}
            >
              Reintentar
            </button>
            {onCerrarSesion && (
              <button
                type="button"
                onClick={onCerrarSesion}
                style={{
                  width: "100%", marginTop: 10, padding: "12px 16px", borderRadius: 10,
                  border: `1px solid ${C.border}`, background: "transparent",
                  color: C.textMid, fontWeight: 700, fontSize: 14, cursor: "pointer",
                }}
              >
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      )}
      {exigeCaja && cajaCheck && !cajaAbierta && !cajaVerifyError && (
        <AperturaCajaModal
          usuario={usuario}
          onSesionExpirada={onSesionExpirada}
          onCerrarSesion={onCerrarSesion}
          onAbierta={(s) => { setSesionCaja(s); setCajaAbierta(true); }}
        />
      )}
      {!exigeCaja && mostrarAperturaOpcional && (
        <AperturaCajaModal
          usuario={usuario}
          opcional
          onCancel={() => setMostrarAperturaOpcional(false)}
          onSesionExpirada={onSesionExpirada}
          onAbierta={(s) => {
            setSesionCaja(s);
            setCajaAbierta(true);
            setMostrarAperturaOpcional(false);
          }}
        />
      )}
      <style>{`
        .farmacapital-pos-root input.farmacapital-pos-srch,
        .farmacapital-pos-root input.farmacapital-field-input,
        .farmacapital-pos-root select.farmacapital-field-select {
          color-scheme: light;
          background: #ffffff !important;
          color: #0f172a;
          -webkit-text-fill-color: #0f172a;
          caret-color: #0f172a;
          touch-action: manipulation;
        }
        .farmacapital-pos-root input.farmacapital-pos-srch::placeholder,
        .farmacapital-pos-root input.farmacapital-field-input::placeholder {
          color: #94a3b8;
          opacity: 1;
        }
        .farmacapital-pos-root input.farmacapital-pos-srch:-webkit-autofill,
        .farmacapital-pos-root input.farmacapital-field-input:-webkit-autofill,
        .farmacapital-pos-root select.farmacapital-field-select:-webkit-autofill {
          -webkit-box-shadow: 0 0 0 1000px #ffffff inset !important;
          box-shadow: 0 0 0 1000px #ffffff inset !important;
          -webkit-text-fill-color: #0f172a !important;
        }
        @media (max-width: 1100px) {
          .farmacapital-pos-root { overflow-x: hidden; max-width: 100%; }
          .farmacapital-pos-root input.farmacapital-pos-srch,
          .farmacapital-pos-root input.farmacapital-field-input,
          .farmacapital-pos-root select.farmacapital-field-select {
            font-size: 16px !important;
          }
        }
        /* Solo ≤768px: marco alto fijo + scroll de productos (carrito en modal por JS). */
        @media (max-width: 768px) {
          .farmacapital-pos-venta-grid.farmacapital-pos-venta-narrow {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 0 !important;
            /* Evitar viewport fijo + scroll anidado en móvil. */
            height: auto !important;
            min-height: 280px !important;
            max-height: none !important;
            width: 100% !important;
            max-width: 100% !important;
            box-sizing: border-box !important;
          }
          .farmacapital-pos-venta-grid.farmacapital-pos-venta-narrow .farmacapital-pos-products-col {
            flex: 1 1 auto !important;
            min-height: auto !important;
            overflow-x: hidden !important;
            overflow-y: visible !important;
            -webkit-overflow-scrolling: touch !important;
            padding-bottom: 4px !important;
          }
        }
      `}</style>
      <div style={{ marginBottom: isNarrow ? 12 : 20 }}>
        {loadErr && (
        <div style={{
          background:"#ff000022",
          border:"1px solid #ff4444",
          borderRadius:8,
          padding:"10px 16px",
          marginBottom:12,
          color:"#ff6666",
          fontSize:12,
          fontWeight:600,
          display:"flex",
          justifyContent:"space-between",
          alignItems:"center",
          gap:8,
        }}>
          <span style={{wordBreak:"break-word"}}>⚠️ {loadErr}</span>
          <button type="button" onClick={()=>setLoadErr("")} style={{background:"transparent",border:"none",color:"#ff6666",cursor:"pointer",fontSize:14,flexShrink:0}}>✕</button>
        </div>
      )}
      <div style={{
        display:"flex",
        flexDirection: isMobilePos ? "column" : isNarrow ? "column" : "row",
        alignItems: isNarrow ? "stretch" : "flex-start",
        justifyContent:"space-between",
        gap: isMobilePos ? 8 : 12,
        flexWrap:"wrap",
      }}>
        <div style={{ display: "flex", flexDirection: "column", gap: isMobilePos ? 6 : 10, minWidth: 0, flex: !isMobilePos && !isNarrow ? "1 1 280px" : "none" }}>
          <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
            <h1 style={{color:C.text,fontSize: isNarrow ? "clamp(16px, 4.5vw, 20px)" : 20,fontWeight:800,margin:0,lineHeight:1.2}}>
              ⊡ Punto de Venta
              {initialTab==="consultas"&&(
                <span style={{fontWeight:700,fontSize: isNarrow ? 12 : 14,color:C.purple}}> · Cobro de consultas</span>
              )}
            </h1>
            {folioActual!=="VTA-00000000"&&(
              <button
                type="button"
                onClick={() => { setDevQuery(folioActual); setModalDev(true); }}
                style={{padding:"3px 10px",borderRadius:20,fontSize:10,fontWeight:700,background:C.blueDim,color:C.blue,border:"none",cursor:"pointer"}}
              >
                Último folio: {folioActual} · devolver
              </button>
            )}
            {sesionCaja?.abierta_at && (
              <span style={{padding:"3px 10px",borderRadius:20,fontSize:10,fontWeight:700,background:C.greenDim,color:C.greenDark}}>
                Caja desde {new Date(sesionCaja.abierta_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}
              </span>
            )}
            {!exigeCaja && !sesionCaja && (
              <button
                type="button"
                onClick={() => setMostrarAperturaOpcional(true)}
                style={{
                  padding: "5px 12px",
                  borderRadius: 20,
                  fontSize: 11,
                  fontWeight: 800,
                  background: C.blueDim,
                  color: C.blue,
                  border: `1px solid ${C.blue}40`,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                Abrir caja
              </button>
            )}
          </div>
          {ventasDia.count>0&&(
            <div style={{display:"flex",gap:12,alignItems:"center",background:C.greenDim,border:`1px solid ${C.green}30`,borderRadius:10,padding:"6px 14px",flexWrap:"wrap"}}>
              {!exigeCaja && (
              <div style={{textAlign:"center"}}>
                <div style={{color:C.textDim,fontSize:9,fontWeight:700,textTransform:"uppercase"}}>Mi día</div>
                <div style={{color:C.green,fontWeight:900,fontSize:16}}>{$(ventasDia.total)}</div>
              </div>
              )}
              {!exigeCaja && <div style={{width:1,height:28,background:C.border}}/>}
              <div style={{textAlign:"center"}}>
                <div style={{color:C.textDim,fontSize:9,fontWeight:700,textTransform:"uppercase"}}>Ventas</div>
                <div style={{color:C.green,fontWeight:900,fontSize:16}}>{ventasDia.count}</div>
              </div>
              {!exigeCaja && (
              <>
              <div style={{width:1,height:28,background:C.border}}/>
              <div style={{textAlign:"center"}}>
                <div style={{color:C.textDim,fontSize:9,fontWeight:700,textTransform:"uppercase"}}>Ticket prom.</div>
                <div style={{color:C.blue,fontWeight:900,fontSize:16}}>{$(ventasDia.count?ventasDia.total/ventasDia.count:0)}</div>
              </div>
              </>
              )}
              <div style={{width:1,height:28,background:C.border}}/>
              <div style={{textAlign:"center"}}>
                <div style={{color:C.textDim,fontSize:9,fontWeight:700,textTransform:"uppercase"}}>En carrito</div>
                <div style={{color:C.amber,fontWeight:900,fontSize:16}}>{cart.length}</div>
              </div>
            </div>
          )}
        </div>
        <div style={{
          display:"flex",
          gap:6,
          alignItems:"center",
          flexWrap: isMobilePos ? "nowrap" : "wrap",
          flexShrink:0,
          overflowX: isMobilePos ? "auto" : "visible",
          WebkitOverflowScrolling: isMobilePos ? "touch" : undefined,
          paddingBottom: isMobilePos ? 2 : 0,
          marginRight: isMobilePos ? -4 : 0,
          width: isMobilePos ? "100%" : undefined,
        }}>
          {[["venta","Venta"],["online",`Online (${pedOnline.length})`],["consultas",`Consultas${consPendientesCount ? ` (${consPendientesCount})` : ""}${recetasPorSurtir.length ? ` · Rx ${recetasPorSurtir.length}` : ""}`],["servicios","Servicios"],["pedidos_cons",`Pedidos del consultorio${pedidosConsN ? ` (${pedidosConsN})` : ""}`]].map(([v,l])=>(
            <button key={v} type="button" onClick={()=>setTab(v)} style={{
              padding:isMobilePos ? "8px 12px" : "6px 12px",
              borderRadius:8,
              border:`1px solid ${tab===v?BRAND.primary:C.border}`,
              background:tab===v?BRAND.primary+"18":"transparent",
              color:tab===v?BRAND.secondary:C.textMid,
              fontSize: isMobilePos ? 12 : isNarrow ? 11 : 12,
              fontWeight:700,
              cursor:"pointer",
              whiteSpace:"nowrap",
              flexShrink:0,
            }}>
              {l}
            </button>
          ))}
          <button type="button" onClick={()=>setSalidaCajaOpen(true)} title="Pago a proveedor, gasto o retiro con dinero del cajón" style={{
            padding:isMobilePos ? "8px 12px" : "6px 12px",
            borderRadius:8,
            border:`1px solid ${C.border}`,
            background:"#fff",color:C.text,
            fontSize: isMobilePos ? 12 : isNarrow ? 11 : 12,
            fontWeight:700,
            cursor:"pointer",
            whiteSpace:"nowrap",
            flexShrink:0,
          }}>↗ Salida de efectivo</button>
          <button type="button" onClick={()=>onNavigate?.("caja")} style={{
            padding:isMobilePos ? "8px 12px" : "6px 12px",
            borderRadius:8,
            border:`1px solid ${C.amber}`,
            background:C.amberDim,color:C.amber,
            fontSize: isMobilePos ? 12 : isNarrow ? 11 : 12,
            fontWeight:700,
            cursor:"pointer",
            whiteSpace:"nowrap",
            flexShrink:0,
          }}>⊞ Cerrar turno</button>
          {!isMobilePos && (
            <button type="button" onClick={abrirPantallaCliente} title="Abre la pantalla del cliente para el segundo monitor" style={{
              padding:"6px 12px",
              borderRadius:8,
              border:`1px solid ${C.border}`,
              background:"#fff",color:C.text,
              fontSize: isNarrow ? 11 : 12,
              fontWeight:700,
              cursor:"pointer",
              whiteSpace:"nowrap",
              flexShrink:0,
            }}>🖥 Pantalla cliente</button>
          )}
        </div>
      </div>
      </div>

      {/* Modal RX */}
      {recordatorioPromo && (
        <Modal open zIndex={1200} onClose={()=>setRecordatorioPromo(null)} title="🏷️ ¿Ya le ofreciste las promos de hoy?" ac={C.greenDark||C.green}>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {franjaPromos.filter((it) => !it.sinStock).map((it) => (
              <div key={it.productoId} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,padding:"8px 10px",border:`1px solid ${C.border}`,borderRadius:10}}>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:800,color:C.text}}>{it.producto?.nombre}</div>
                  <div style={{fontSize:12,color:C.textMid}}>
                    <b style={{color:C.greenDark||C.green}}>{it.promo.etiqueta}</b> · {it.promo.piezas} por {$(it.promo.precioPaquete)} · ahorra {$(it.ahorro)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { agregarPaquetePromo(it.productoId, it.faltan); setRecordatorioPromo(null); }}
                  style={{flexShrink:0,minHeight:36,padding:"0 12px",border:0,borderRadius:8,background:C.greenDark||C.green,color:"#fff",fontWeight:850,fontSize:13,cursor:"pointer",fontFamily:"inherit"}}
                >
                  Agregar {it.faltan}
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const modo = recordatorioPromo.modo;
                promoOfrecidaRef.current = true;
                setRecordatorioPromo(null);
                abrirModalRecetaVenta(modo);
              }}
              style={{marginTop:4,minHeight:44,border:`1px solid ${C.border}`,borderRadius:10,background:C.card,color:C.text,fontWeight:800,fontSize:14,cursor:"pointer",fontFamily:"inherit"}}
            >
              Sí, ya le ofrecí · seguir cobrando
            </button>
          </div>
        </Modal>
      )}
      <Modal open={!!rxM} zIndex={1200} onClose={()=>setRxM(null)} title="⚕ Medicamento controlado — receta obligatoria" ac={C.red}>
        <div style={{color:C.textMid,fontSize:13,marginBottom:14}}><strong style={{color:C.text}}>{rxM?.nombre}</strong> — controlado: captura receta, médico, cédula y paciente para bitácora COFEPRIS/SICAD</div>
        {[["Número de receta","receta","RX-2024-XXX"],["Médico prescriptor","medico","Dr. Nombre Completo"],["Cédula profesional","cedula","Número cédula SEP"],["Nombre del paciente","paciente","Nombre completo"]].map(([l,k,ph])=>(
          <div key={k} style={{marginBottom:12}}>
            <div style={{color:C.textMid,fontSize:11,marginBottom:4}}>{l} *</div>
            <Inp value={rx[k]} onChange={e=>setRx(p=>({...p,[k]:e.target.value}))} placeholder={ph} style={{width:"100%",boxSizing:"border-box"}}/>
          </div>
        ))}
        {/* Indicaciones */}
        <div style={{marginBottom:12}}>
          <div style={{color:C.textMid,fontSize:11,marginBottom:6}}>Indicaciones / Precauciones (opcional)</div>
          <div style={{color:C.textDim,fontSize:10,marginBottom:6}}>Toca varias opciones para combinarlas (se unen con «;»). Puedes editar el texto abajo.</div>
          <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:6}}>
            {RX_IND_PRESETS.map((t)=>(
              <button key={t} type="button" onClick={()=>toggleRxIndicacion(t)}
                style={{padding:"3px 8px",borderRadius:20,fontSize:10,fontWeight:600,cursor:"pointer",
                  background:rxPresetActiva(t)?C.amberDim:"#f8fafc",
                  border:`1px solid ${rxPresetActiva(t)?C.amber:C.border}`,
                  color:rxPresetActiva(t)?C.amber:C.textMid}}>{t}</button>
            ))}
          </div>
          <textarea value={rx.indicaciones} onChange={e=>setRx(p=>({...p,indicaciones:e.target.value}))}
            rows={3} maxLength={500} placeholder="Texto final (editable): combina frases de arriba o escribe libremente..."
            style={{width:"100%",boxSizing:"border-box",padding:"8px 10px",borderRadius:8,
              border:`1px solid ${C.border}`,background:C.card,color:C.text,
              fontSize:12,outline:"none",resize:"vertical",fontFamily:"inherit"}}/>
        </div>
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setRxM(null)} ol col={C.textMid} sm>Cancelar</Btn>
          <Btn onClick={confRx} col={C.amber} dis={!rx.receta||!rx.medico||!rx.cedula||!rx.paciente}>✓ Registrar y agregar</Btn>
        </div>
      </Modal>

      {/* Origen de receta (POS) — antes de registrar la venta */}
      <Modal
        open={modalRecetaVenta}
        zIndex={1200}
        onClose={()=>{ setModalRecetaVenta(false); setModalRecetaModo(null); }}
        title="¿La receta es de un médico de FarmaCapital?"
        ac={C.blue}
      >
        <div style={{color:C.textMid,fontSize:13,marginBottom:14,lineHeight:1.45}}>
          Indica si el medicamento surtido corresponde a receta prescrita por algún médico o médica que atiende en el consultorio FarmaCapital. Así medimos ventas ligadas a consultas y estimamos oportunidad cuando el paciente surte fuera.
        </div>
        <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
          {[
            ["no_aplica", "No aplica / venta sin receta de consultorio"],
            ["medico_farmacapital", "Sí — receta de doctor(a) de FarmaCapital"],
            ["medico_externo", "Receta de otro médico (externo)"],
          ].map(([val, lab])=>(
            <label key={val} style={{display:"flex",alignItems:"flex-start",gap:10,cursor:"pointer",padding:"8px 10px",borderRadius:8,border:`1px solid ${recetaOrigenSel===val?C.blue:C.border}`,background:recetaOrigenSel===val?C.blueDim:C.card}}>
              <input type="radio" name="recetaOrigenPos" checked={recetaOrigenSel===val} onChange={()=>setRecetaOrigenSel(val)} style={{marginTop:3}} />
              <span style={{color:C.text,fontSize:13,fontWeight:600}}>{lab}</span>
            </label>
          ))}
        </div>
        <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
          <Btn ol col={C.textMid} sm onClick={()=>{ setModalRecetaVenta(false); setModalRecetaModo(null); }}>Cancelar</Btn>
          <Btn col={C.green} onClick={confirmarRecetaVentaYContinuar} dis={guardando}>Continuar</Btn>
        </div>
      </Modal>

      <Modal
        open={modalConfirmEfectivo}
        zIndex={1200}
        onClose={() => { if (!guardando) setModalConfirmEfectivo(false); }}
        title="¿Ya recibiste el efectivo?"
        ac={C.green}
      >
        <div style={{ color: C.textMid, fontSize: 13, marginBottom: 14, lineHeight: 1.5 }}>
          La venta se registra y se descuenta el inventario solo cuando confirmas que el dinero ya está en caja.
        </div>
        <div style={{ background: C.greenDim, border: `1px solid ${C.green}30`, borderRadius: 10, padding: "12px 14px", marginBottom: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13 }}>
            <span style={{ color: C.textMid }}>Total</span>
            <strong style={{ color: C.text }}>{$(total)}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6, fontSize: 13 }}>
            <span style={{ color: C.textMid }}>Recibido</span>
            <strong style={{ color: C.text }}>{Number.isFinite(recibidoNum) ? $(recibidoNum) : "—"}</strong>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15 }}>
            <span style={{ color: C.textMid }}>Cambio</span>
            <strong style={{ color: C.green, fontWeight: 900 }}>{cambioNum != null ? $(cambioNum) : "—"}</strong>
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Btn ol col={C.textMid} sm onClick={() => setModalConfirmEfectivo(false)} dis={guardando}>Aún no</Btn>
          <Btn col={C.green} onClick={() => ejecutarCobrar(recetaOrigenEfectivoRef.current)} dis={guardando}>{guardando ? "Registrando…" : "Sí, registrar venta"}</Btn>
        </div>
      </Modal>

      {/* Modal ticket — TicketPreviewModal (aparece automáticamente después de venta) */}
      {/* Mercado Pago Point Smart 2 Modal */}
      <MercadoPagoModal
        open={mpModal}
        total={
          mpCitaRef.current
            ? totalCobroConsulta(mpCitaRef.current)
            : mpServicioRef.current
              ? (mpServicioRef.current.totalPoint
                ?? mpServicioRef.current.montoTarjeta
                ?? mpServicioRef.current.total)
              : (pay === "mixto" && mixtoMontosRef.current?.tarjeta > 0
                ? mixtoMontosRef.current.tarjeta
                : (creditoNum > 0 ? aCobrar : total))
        }
        folio={
          mpCitaRef.current
            ? `CONS-${mpCitaRef.current.id}`
            : mpServicioRef.current?.folio || mpFolio
        }
        hint={
          mpServicioRef.current
            ? (mpServicioRef.current.metodoPago === "mixto"
              ? `Pago mixto: cobra solo ${mpServicioRef.current.montoTarjeta != null ? $(mpServicioRef.current.montoTarjeta) : "la parte en tarjeta"} en el Point. El efectivo ya lo capturaste aparte.`
              : mpServicioRef.current.categoria === "recarga"
              ? "Cobra al cliente el monto de la recarga en la Point. El tiempo aire ya salió del saldo MP. Queda registrado como tarjeta en el corte, no como efectivo."
              : "Cobra al cliente el recibo + tu recargo en la Point. El servicio ya se pagó con saldo MP. Queda registrado como tarjeta en el corte, no como efectivo.")
            : pay === "mixto"
              ? `Pago mixto: cobra solo ${mixtoMontosRef.current?.tarjeta > 0 ? $(mixtoMontosRef.current.tarjeta) : "la parte en tarjeta"} en el Point. El efectivo ya lo capturaste aparte.`
              : "El terminal recibe el monto; al aprobarse se registra la venta y podrás imprimir o enviar el ticket por WhatsApp."
        }
        onSuccess={async ()=>{
          setMpModal(false);
          const citaMp = mpCitaRef.current;
          const servMp = mpServicioRef.current;
          mpCitaRef.current = null;
          mpServicioRef.current = null;
          if (servMp) {
            try {
              const data = await rpcRegistrarPagoServicio(servMp);
              showToast(`Servicio registrado · ${data.folio} · ${$(data.total_cobrado)}`, "success");
              printServicioTicket({
                ...servMp,
                folio: data.folio,
                total: data.total_cobrado,
                comision: data.comision ?? servMp.comision,
              }, config);
              enviarPantalla(snapshotServicioTerminado({
                ...servMp,
                folio: data.folio,
                total: data.total_cobrado,
                comision: data.comision ?? servMp.comision,
              }, { atendio: nombreAtiende }), "estado");
              setServiciosRefresh((n) => n + 1);
            } catch (e) {
              showToast(e?.message || "Tarjeta cobrada pero no se registró el servicio. Regístralo manualmente.", "error");
            }
            return;
          }
          if (citaMp) {
            const citaKey = String(citaMp.id);
            await cobrarConsulta(citaMp, {
              metodoPago: "tarjeta",
              clienteSel: consultaCliById[citaKey] || null,
            });
          }
          else {
            const ro = recetaOrigenPendienteRef.current || "no_aplica";
            recetaOrigenPendienteRef.current = "no_aplica";
            await ejecutarCobrar(ro, pay === "mixto" ? "mixto" : null);
          }
        }}
        onCancel={()=>{ setMpModal(false); mpCitaRef.current = null; mpServicioRef.current = null; recetaOrigenPendienteRef.current = "no_aplica"; }}
      />

      {/* Terminal BBVA Modal */}
      <BBVATerminalModal
        open={bbvaModal}
        total={
          bbvaServicioRef.current
            ? Number(bbvaServicioRef.current.totalBbva ?? bbvaServicioRef.current.montoTarjeta ?? bbvaServicioRef.current.total) || 0
            : bbvaOnlinePedidoRef.current
            ? Number(bbvaOnlinePedidoRef.current.total) || 0
            : bbvaCitaRef.current
            ? totalCobroConsulta(bbvaCitaRef.current)
            : (pay === "mixto" && mixtoMontosRef.current?.tarjeta > 0
              ? mixtoMontosRef.current.tarjeta
              : (creditoNum > 0 ? aCobrar : total))
        }
        folio={
          bbvaServicioRef.current?.folio
            || (bbvaOnlinePedidoRef.current
            ? formatFolioOnline(bbvaOnlinePedidoRef.current.id)
            : bbvaCitaRef.current
              ? `CONS-${bbvaCitaRef.current.id}`
              : bbvaFolio)
        }
        hint={
          bbvaServicioRef.current
            ? (bbvaServicioRef.current.metodoPago === "mixto"
              ? `Pago mixto: ingresa solo ${$(bbvaServicioRef.current.totalBbva ?? bbvaServicioRef.current.montoTarjeta)} en la terminal BBVA. El efectivo ya lo capturaste aparte.`
              : "Ingresa el total del servicio en la terminal BBVA y confirma el voucher. Queda como tarjeta en el corte, no como efectivo.")
            : bbvaOnlinePedidoRef.current
            ? "Pick-up online: ingresa el total del pedido en la terminal BBVA, procesa la tarjeta y confirma el voucher aquí. No se crea una venta nueva."
            : pay === "mixto"
            ? `Pago mixto: ingresa solo ${mixtoMontosRef.current?.tarjeta > 0 ? $(mixtoMontosRef.current.tarjeta) : "la parte en tarjeta"} en la terminal BBVA.`
            : "Ingresa el monto en la terminal física BBVA, procesa la tarjeta del cliente y confirma aquí el resultado del voucher."
        }
        onSuccess={async () => {
          setBbvaModal(false);
          const pedidoOnlineBbva = bbvaOnlinePedidoRef.current;
          bbvaOnlinePedidoRef.current = null;
          if (pedidoOnlineBbva) {
            const tok = sessionStorage.getItem("farmacapital_session_token");
            if (!tok) {
              showToast("Sesión expirada.", "error");
              return;
            }
            setGuard(true);
            try {
              const { data: resp, error } = await supabase.rpc("empleado_cobrar_pedido_online_bbva", {
                p_session_token: tok,
                p_pedido_id: pedidoOnlineBbva.id,
              });
              if (error) throw error;
              if (!resp?.success) throw new Error(resp?.error || "No se pudo registrar el cobro");
              const patch = {
                ...pedidoOnlineBbva,
                metodo_pago: "tarjeta",
                payment_provider: "bbva",
                payment_status: "approved",
              };
              setPedOn((prev) => prev.map((x) => (x.id === pedidoOnlineBbva.id ? { ...x, ...patch } : x)));
              setPedOnHist((prev) => prev.map((x) => (x.id === pedidoOnlineBbva.id ? { ...x, ...patch } : x)));
              showToast(resp.already ? "Cobro BBVA ya estaba registrado" : "Cobro BBVA confirmado", "success");
            } catch (e) {
              showToast(e?.message || "Error al cobrar con BBVA", "error");
            } finally {
              setGuard(false);
            }
            return;
          }
          const servBbva = bbvaServicioRef.current;
          bbvaServicioRef.current = null;
          if (servBbva) {
            try {
              const data = await rpcRegistrarPagoServicio(servBbva);
              const como = servBbva.metodoPago === "mixto"
                ? `Mixto · Ef ${$(servBbva.montoEfectivo)} + BBVA ${$(servBbva.montoTarjeta)}`
                : "Tarjeta BBVA";
              showToast(`Servicio registrado · ${data.folio} · ${$(data.total_cobrado)} · ${como}`, "success");
              printServicioTicket({
                ...servBbva,
                folio: data.folio,
                total: data.total_cobrado,
                comision: data.comision ?? servBbva.comision,
                canalTarjeta: "bbva",
              }, config);
              enviarPantalla(snapshotServicioTerminado({
                ...servBbva,
                folio: data.folio,
                total: data.total_cobrado,
                comision: data.comision ?? servBbva.comision,
              }, { atendio: nombreAtiende }), "estado");
              setServiciosRefresh((n) => n + 1);
            } catch (e) {
              showToast(e?.message || "La terminal BBVA ya cobró, pero no se registró el servicio. Regístralo en Mixto.", "error");
            }
            return;
          }
          const citaBbva = bbvaCitaRef.current;
          bbvaCitaRef.current = null;
          if (citaBbva) {
            const citaKey = String(citaBbva.id);
            await cobrarConsulta(citaBbva, {
              metodoPago: "bbva_terminal",
              clienteSel: consultaCliById[citaKey] || null,
            });
          } else {
            const ro = recetaOrigenPendienteRef.current || "no_aplica";
            recetaOrigenPendienteRef.current = "no_aplica";
            await ejecutarCobrar(ro, pay === "mixto" ? "mixto" : "bbva_terminal");
          }
        }}
        onCancel={() => {
          setBbvaModal(false);
          bbvaCitaRef.current = null;
          bbvaOnlinePedidoRef.current = null;
          bbvaServicioRef.current = null;
          recetaOrigenPendienteRef.current = "no_aplica";
        }}
      />

      {/* Transferencia SPEI a la cuenta de la farmacia (confirmación manual) */}
      <SpeiManualModal
        open={speiModal}
        total={total}
        folio={folioActual || "VTA-PENDIENTE"}
        onSuccess={async () => {
          setSpeiModal(false);
          const ro = recetaOrigenPendienteRef.current || "no_aplica";
          recetaOrigenPendienteRef.current = "no_aplica";
          await ejecutarCobrar(ro, "spei");
        }}
        onCancel={() => {
          setSpeiModal(false);
          recetaOrigenPendienteRef.current = "no_aplica";
        }}
      />

      {/* Transferencia SPEI con CLABE única de Mercado Pago (acreditación automática) */}
      <SpeiMPModal
        open={speiMpModal}
        total={total}
        folio={folioActual || "VTA-PENDIENTE"}
        clienteEmail={cli?.email || null}
        onSuccess={async () => {
          setSpeiMpModal(false);
          const ro = recetaOrigenPendienteRef.current || "no_aplica";
          recetaOrigenPendienteRef.current = "no_aplica";
          await ejecutarCobrar(ro, "spei_mp");
        }}
        onCancel={() => {
          setSpeiMpModal(false);
          recetaOrigenPendienteRef.current = "no_aplica";
        }}
      />

      {ticket&&<TicketPreviewModal
        open={!!ticket}
        venta={{
          id:ticket.id,
          folio:ticket.folio,
          total:ticket.total,
          created_at:new Date().toISOString(),
          metodo_pago:ticket.pay,
          neto:ticket.neto,
          iva:ticket.iva,
          recibido:ticket.recibido,
          cambio:ticket.cambio,
          cambioDesglose:ticket.cambioDesglose,
          montoEfectivo:ticket.montoEfectivo,
          montoTarjeta:ticket.montoTarjeta,
        }}
        productos={ticket.items}
        cliente={ticket.cli}
        metodoPago={ticket.pay}
        config={config}
        promoMsg={ticket?.ahorroPromo > 0
          ? `Ahorraste ${$(ticket.ahorroPromo)} con las promociones del miércoles${promoTicket ? ` · ${promoTicket}` : ""}`
          : promoTicket}
        origen={ticket.origen || "tienda"}
        autoWhatsApp={ticket.autoWhatsApp === true}
        onClose={()=>setTicket(null)}
        onNuevaVenta={()=>{ setTicket(null); setCart([]); setTel(""); setCli(null); clearPosSearch(); }}
      />}

      {modalDev && (
        <NuevaDevolucionModal
          usuario={usuario}
          initialQuery={devQuery}
          onClose={() => setModalDev(false)}
          onSaved={() => { setModalDev(false); showToast("Devolución registrada", "success"); }}
        />
      )}
      

      {/* TAB: VENTA NORMAL */}
      {tab==="venta"&&(
        <>
        <RecetaColaMostrador
          compact
          recetas={recetasPorSurtir}
          citasCargos={citasCargos}
          onVerTodas={() => setTab("consultas")}
        />
        <div
          className={`farmacapital-pos-venta-grid${isMobilePos ? " farmacapital-pos-venta-narrow" : ""}`}
          style={{
          display: isMobilePos ? "flex" : "grid",
          flexDirection: isMobilePos ? "column" : undefined,
          gridTemplateColumns: isMobilePos
            ? undefined
            : (cartOpen ? "1fr minmax(260px, 320px)" : "1fr"),
          gap: isMobilePos ? 0 : 16,
          alignItems: isMobilePos ? "stretch" : "start",
          position:"relative",
          minWidth:0,
          width:"100%",
          maxWidth:"100%",
        }}>
          <div className="farmacapital-pos-products-col" style={{ minWidth: 0, touchAction: "pan-y" }}>
            {isMobilePos && (
            <div
              className="farmacapital-pos-venta-toolbar"
              style={{
                position: "sticky",
                top: 0,
                zIndex: 8,
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 0 8px",
                marginBottom: 8,
                background: C.card,
                borderBottom: `1px solid ${C.border}`,
                boxShadow: "0 2px 10px rgba(15,50,70,.05)",
              }}
            >
              <button
                type="button"
                data-tour="pos-toolbar-carrito"
                onClick={() => setCartOpen(true)}
                aria-expanded={cartOpen}
                aria-label="Abrir carrito y cobrar"
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: `1px solid ${cart.length ? BRAND.primary : C.border}`,
                  background: cart.length ? BRAND.primary + "12" : C.bg,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  textAlign: "left",
                }}
              >
                <span
                  style={{
                    lineHeight: 1,
                    flexShrink: 0,
                    color: cart.length ? BRAND.primary : C.textMid,
                  }}
                  aria-hidden
                >
                  <IconoBolsa size={20} />
                </span>
                <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 800, fontSize: 12, color: C.text }}>
                    Carrito
                    {cart.length > 0 ? (
                      <span style={{ fontWeight: 700, color: C.textDim }}>
                        {" "}
                        · {cart.length} {cart.length === 1 ? "ítem" : "ítems"}
                      </span>
                    ) : null}
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: C.textDim,
                      letterSpacing: 0.3,
                      textTransform: "uppercase",
                    }}
                  >
                    Total
                  </span>
                </div>
                <div
                  style={{
                    marginLeft: "auto",
                    flex: "1 1 120px",
                    minWidth: 96,
                    maxWidth: "48%",
                    padding: "6px 10px",
                    borderRadius: 10,
                    background: C.blueDim,
                    border: `1px solid ${C.blue}35`,
                    textAlign: "center",
                  }}
                >
                  <span
                    style={{
                      fontWeight: 900,
                      fontSize: 16,
                      color: C.blue,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {$(total)}
                  </span>
                </div>
              </button>
              {!isMobilePos && (
              <button
                type="button"
                onClick={() => posTourRef.current?.startTour()}
                aria-label={TOURS.pos?.label || "Tour del Punto de Venta"}
                title={TOURS.pos?.label || "Tour del Punto de Venta"}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  flexShrink: 0,
                  border: "none",
                  background: "linear-gradient(135deg,#1E3ABA,#1E3ABA)",
                  color: "#fff",
                  fontWeight: 800,
                  fontSize: 16,
                  lineHeight: 1,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(0, 82, 204, 0.28)",
                }}
              >
                ?
              </button>
              )}
            </div>
            )}
            <PosAtencionRapida
              servicios={atencionRapida}
              onAdd={(p) => add(p, false)}
              C={C}
            />
            <PosPromosHoy
              items={franjaPromos}
              onAgregar={(it) => agregarPaquetePromo(it.productoId, it.faltan)}
              franjaRef={franjaPromosRef}
              C={C}
            />
            <div style={{display:"flex",gap:8,marginBottom:12,alignItems:"center",flexWrap: isNarrow ? "wrap" : "nowrap"}}>
              <form ref={srchWrapRef} onSubmit={(e)=>{ e.preventDefault(); e.stopPropagation(); }} style={{flex:1,minWidth:0,position:"relative"}}>
              <PosCampoBusqueda
                forzar={forzarBusqueda}
                onCommit={aplicarBusqueda}
                onClear={clearPosSearch}
                inputRef={srchRef}
                isNarrow={isNarrow}
                C={C}
                onTouchStart={(e)=>unlockInputForTouchKeyboard(e.currentTarget)}
                onMouseDown={(e)=>unlockInputForTouchKeyboard(e.currentTarget)}
                onFocus={(e)=>{
                  unlockInputForTouchKeyboard(e.currentTarget);
                  if (isAllDigitsInput(e.currentTarget.value)) e.currentTarget.select();
                }}
                onBlur={(e)=>{
                  lockInputAfterTouchKeyboard(e.currentTarget);
                }}
                onKeyDown={e=>{
                  if (e.key.length === 1 && /\d/.test(e.key)) {
                    const now = Date.now();
                    const enCaja = e.currentTarget.value;
                    if (shouldReplaceScanInput(enCaja, scanLastKeyTsRef.current, now)) {
                      e.preventDefault();
                      fijarTextoBusqueda(e.key);
                      setFichaProd(null);
                      scanLastKeyTsRef.current = now;
                      return;
                    }
                    scanLastKeyTsRef.current = now;
                  }
                  if(e.key==="Enter"){
                    e.preventDefault();
                    e.stopPropagation();
                    // Tablet: Enter de la pistola llega antes de que React tenga srch.
                    const vivo = e.currentTarget.value;
                    const raw = normalizeBarcodeRaw(vivo) || String(vivo || "").trim();
                    if (!raw) return;
                    // Nombre ("levo") nunca se trata como escaneo: no agrega ni borra.
                    if (looksLikeBarcodeInput(raw) || looksLikeInternalSku(raw)) {
                      const exact = findProductExactScan(productos, raw);
                      if (exact) {
                        finalizarEscaneoExitoso(exact, raw);
                        return;
                      }
                      if (shouldClearScanMiss(raw, { fromEnter: true })) {
                        showToast("Código de barras no encontrado en inventario.","warning");
                        fijarTextoBusqueda("");
                      }
                    }
                  }
                }}
              />
              </form>
              {!isMobilePos && (
              <button onClick={()=>setCartOpen(p=>!p)} style={{
                padding:"9px 14px",borderRadius:8,border:`1px solid ${C.border}`,
                background:cart.length?BRAND.primary+"18":"transparent",
                color:cart.length?BRAND.primary:C.textMid,
                fontWeight:700,fontSize:12,cursor:"pointer",whiteSpace:"nowrap",flexShrink:0,
                display:"inline-flex",alignItems:"center",gap:8,
              }}>
                <IconoBolsa size={16} />
                {cart.length>0?` (${cart.length})`:""}
                <IconoChevron size={12} direccion={cartOpen ? "der" : "izq"} />
              </button>
              )}
            </div>
            {fichaProd ? (
            <PosProductoFichaPanel
              item={fichaProd}
              productos={productos}
              onVolver={() => {
                if (srch.trim() && !srchEsEscaneo) {
                  setFichaProd(null);
                  // La pistola escanea a nivel documento, pero devolver el foco
                  // deja al vendedor listo para teclear sin buscar el campo.
                  srchRef.current?.focus();
                } else {
                  // Tras escaneo el buscador queda vacío: sin esto no había forma de cerrar la ficha.
                  clearPosSearch();
                }
              }}
              volverTexto={
                srch.trim() && !srchEsEscaneo
                  ? (grupoEquivalentes ? `Volver a las ${grupoEquivalentes.total} opciones` : "Volver a los resultados")
                  : "Cerrar producto"
              }
              usoTexto={fichaProd ? posUsoParaMostrar(
                fichaProd,
                usoByProdId[fichaProd.id] || (posDescripcionEsUsoValido(fichaProd) ? fichaProd.descripcion : null)
              ) : null}
              usoLoading={!!fichaProd && usoLoadingId === fichaProd.id}
              onSelectVariante={setFichaProd}
              onAddCaja={(it) => add(it, false)}
              onAddUnidad={(it) => add(it, true)}
              onAddBlister={(it) => add(it, "blister")}
              onAbrirCaja={abrirCaja}
              onAbrirBlister={abrirBlister}
              onToast={showToast}
              getStockCajasPOS={getStockCajasPOS}
              productoSinLotesPEPS={productoSinLotesPEPS}
              enCarrito={fichaProd ? getCantidadEnCarrito(cart, fichaProd.id, false) : 0}
              stockFifo={fichaProd ? getStockFifoDisponible(fichaProd) : 0}
              resumenFefo={
                fichaProd
                  ? resumenFefoMostrador(fichaProd, especialesRef.current, hoyISOMexico())
                  : null
              }
              C={C}
              isMobilePos={isMobilePos}
              isNarrow={isNarrow}
              sticky={!!srch.trim() || !!fichaProd}
            />
            ) : srch.trim() && !srchEsEscaneo && fil.length > 0 && !looksLikeBarcodeInput(normalizeBarcodeRaw(srch) || srch) ? (
              <>
                {correccionPos?.corregida ? (
                  <div style={{ margin: "8px 0", fontSize: 13, color: C.text }}>
                    <span style={{ fontWeight: 800, color: C.blue }}>¿Quisiste decir? </span>
                    <button type="button" onClick={() => fijarTextoBusqueda(correccionPos.corregida)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: C.blue, fontWeight: 800, textDecoration: "underline", fontSize: "inherit" }}>
                      {correccionPos.corregida}
                    </button>
                  </div>
                ) : null}
                <FiltroPresentacionChips
                  opciones={opcionesPresentacion}
                  forma={filtroForma}
                  dosis={filtroDosis}
                  onForma={setFiltroForma}
                  onDosis={setFiltroDosis}
                  C={C}
                />
                {filPresentacion.length === 0 ? (
                  <div style={{ padding: 16, color: C.textMid, fontWeight: 700 }}>Ningún resultado con ese filtro.</div>
                ) : null}
                {grupoEquivalentes ? (
                  <TableroEquivalentes
                    grupo={grupoEquivalentes}
                    onSelect={setFichaProd}
                    onAdd={(it) => add(it, false)}
                    promoDe={(p) => promosHoy.get(String(p?.id))}
                    onAddPromo={agregarPromoDesdeTarjeta}
                    estadoStock={estadoStockPos}
                  />
                ) : null}
                {(!grupoEquivalentes || filFueraDelGrupo.length > 0) ? (
                  <TableroResultados
                    productos={(grupoEquivalentes ? filFueraDelGrupo : fil).slice(0, 80)}
                    titulo={grupoEquivalentes ? (filFueraDelGrupo.length === 1 ? "También coincide con tu búsqueda" : `También coinciden · ${filFueraDelGrupo.length}`) : tituloResultados}
                    onSelect={setFichaProd}
                    onAdd={(it) => add(it, false)}
                    promoDe={(p) => promosHoy.get(String(p?.id))}
                    onAddPromo={agregarPromoDesdeTarjeta}
                    estadoStock={estadoStockPos}
                  />
                ) : null}
              </>
            ) : srch.trim() ? null : (
            <PosProductoFichaPanel
              item={null}
              productos={productos}
              usoTexto={null}
              usoLoading={false}
              onSelectVariante={setFichaProd}
              onAddCaja={(it) => add(it, false)}
              onAddUnidad={(it) => add(it, true)}
              onAddBlister={(it) => add(it, "blister")}
              onAbrirCaja={abrirCaja}
              onAbrirBlister={abrirBlister}
              onToast={showToast}
              getStockCajasPOS={getStockCajasPOS}
              productoSinLotesPEPS={productoSinLotesPEPS}
              enCarrito={0}
              stockFifo={0}
              C={C}
              isMobilePos={isMobilePos}
              isNarrow={isNarrow}
            />
            )}

            {favs.length>0 && !srch.trim() && !fichaProd &&(
              <div data-tour="pos-favoritos" style={{marginBottom:12}}>
                <div style={{color:C.textDim,fontSize:10,fontWeight:700,letterSpacing:1,textTransform:"uppercase",marginBottom:6}}>⭐ Favoritos</div>
                <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                  {productos.filter(p=>favs.includes(p.id)&&p.activo).map(p=>(
                    <button key={p.id} onClick={()=>setFichaProd(p)}
                      style={{padding:"5px 10px",borderRadius:8,border:`1px solid ${C.amber}`,background:C.amberDim,color:"#92400e",fontSize:11,fontWeight:700,cursor:"pointer",maxWidth:130,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                      ⭐ {tituloPublicoProducto(p)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {srch.trim() && fil.length === 0 && (
              <div style={{textAlign:"center",padding:"32px 16px",color:C.textDim,fontSize:13}}>
                {!productos.length
                  ? <>El catálogo todavía no carga. Espera un momento o recarga el POS.</>
                  : looksLikeBarcodeInput(normalizeBarcodeRaw(srch) || srch)
                  ? <>Código de barras no registrado: <strong style={{color:C.text}}>{srch.trim()}</strong></>
                  : <>No se encontró ningún producto con "<strong style={{color:C.text}}>{srch}</strong>".</>}
                <br/>
                <span style={{fontSize:11}}>
                  {looksLikeBarcodeInput(normalizeBarcodeRaw(srch) || srch)
                    ? "Verifica el código o captúralo en Inventario."
                    : "Intenta con otro nombre, SKU o código de barras."}
                </span>
                {correccionPos?.corregida ? (
                  <div style={{ marginTop: 12, fontSize: 13, color: C.text }}>
                    <span style={{ fontWeight: 800, color: C.blue }}>¿Quisiste decir? </span>
                    <button type="button" onClick={() => fijarTextoBusqueda(correccionPos.corregida)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer", color: C.blue, fontWeight: 800, textDecoration: "underline", fontSize: "inherit" }}>
                      {correccionPos.corregida}
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
          {/* Carrito: escritorio = columna; móvil = modal (barra compacta arriba). */}
          {!isMobilePos && cartOpen ? (
          <div
            id="farmacapital-pos-cart"
            className="farmacapital-pos-cart-col"
            data-tour="pos-carrito"
            style={{
            position: "sticky",
            top: 12,
            alignSelf: "start",
            minWidth: 0,
            maxWidth: "100%",
            maxHeight: "calc(100dvh - 120px)",
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
          }}>
            {renderPosCarritoVentaInner()}
          </div>
          ) : null}
        </div>
        {isMobilePos && cartOpen && (
          <div
            className="farmacapital-pos-cart-sheet-root"
            role="dialog"
            aria-modal="true"
            aria-label="Carrito de venta"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1100,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              pointerEvents: "auto",
              overscrollBehavior: "contain",
            }}
          >
            <button
              type="button"
              aria-label="Cerrar carrito"
              onClick={() => setCartOpen(false)}
              style={{
                position: "absolute",
                inset: 0,
                border: "none",
                padding: 0,
                margin: 0,
                background: "rgba(15,23,42,.48)",
                cursor: "pointer",
              }}
            />
            <div
              className="farmacapital-pos-cart-sheet-panel"
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                maxHeight: "96dvh",
                height: "96dvh",
                background: C.card,
                borderTopLeftRadius: 18,
                borderTopRightRadius: 18,
                boxShadow: "0 -16px 48px rgba(15,23,42,.28)",
                paddingBottom: "max(12px, env(safe-area-inset-bottom, 0px))",
                overflow: "hidden",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  flexShrink: 0,
                  padding: "8px 12px 10px",
                  borderBottom: `1px solid ${C.border}`,
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 4,
                    borderRadius: 2,
                    background: C.border,
                    margin: "0 auto 10px",
                  }}
                  aria-hidden
                />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <div style={{ width: 40, flexShrink: 0 }} aria-hidden />
                  <span
                    style={{
                      fontWeight: 900,
                      fontSize: 16,
                      color: C.text,
                      flex: 1,
                      textAlign: "center",
                    }}
                  >
                    Carrito · {$(total)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    aria-label="Cerrar"
                    style={{
                      flexShrink: 0,
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      border: `1px solid ${C.border}`,
                      background: C.bg,
                      color: C.textMid,
                      fontSize: 18,
                      lineHeight: 1,
                      cursor: "pointer",
                    }}
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div
                id="farmacapital-pos-cart"
                data-tour="pos-carrito"
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: "auto",
                  WebkitOverflowScrolling: "touch",
                  padding: "8px 14px 4px",
                  overscrollBehavior: "contain",
                }}
              >
                {renderPosCarritoVentaInner()}
              </div>
            </div>
          </div>
        )}
        </>
      )}

      {/* TAB: PEDIDOS ONLINE */}
      {tab==="online"&&(
        <div>
          <div style={{background:C.blueDim,border:`1px solid ${C.blue}30`,borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:C.blue,lineHeight:1.45}}>
            <strong>Operación:</strong> pick-up confirmado (cobro en tienda con BBVA) y domicilio. En domicilio el pedido entra <strong>sin pago</strong> para que cotices DiDi/Uber, avises por WhatsApp y el cliente pague productos + envío. Cuando Mercado Pago marque aprobado, surtes y marcas en ruta.
          </div>
          {loading ? <SkeletonTable rows={3} cols={4}/> : (
            <>
              {!pedOnline.length ? (
                <div style={{color:C.textMid,padding:40,textAlign:"center"}}>✓ Sin pedidos online pendientes</div>
              ) : pedOnline.map((p) => (
                <PedidoOnlineCard
                  key={p.id}
                  pedido={p}
                  isNarrow={isNarrow}
                  showToast={showToast}
                  guardando={guardando}
                  surtirOnline={surtirOnline}
                  setPedOn={setPedOn}
                  onCobrarBbva={(ped) => {
                    bbvaOnlinePedidoRef.current = ped;
                    setBbvaFolio(formatFolioOnline(ped.id));
                    setBbvaModal(true);
                  }}
                  onCancelar={async (ped) => {
                    const tok = sessionStorage.getItem("farmacapital_session_token");
                    const { error } = await supabase.rpc("admin_cancelar_pedido", {
                      p_session_token: tok, p_pedido_id: ped.id,
                    });
                    if (error) showToast("Error: " + error.message, "error");
                    else setPedOn((x) => x.filter((z) => z.id !== ped.id));
                  }}
                />
              ))}
              <div style={{marginTop:18}}>
                <div style={{color:C.text,fontWeight:800,fontSize:13,marginBottom:8}}>Historial reciente (surtidos)</div>
                {pedOnlineHist.length === 0 ? (
                  <div style={{color:C.textDim,fontSize:12,padding:"8px 0"}}>Sin pedidos surtidos recientes</div>
                ) : pedOnlineHist.map((p)=>(
                  <PedidoOnlineHistRow
                    key={`hist-${p.id}`}
                    pedido={p}
                    guardando={guardando}
                    onCobrarBbva={(ped) => {
                      bbvaOnlinePedidoRef.current = ped;
                      setBbvaFolio(formatFolioOnline(ped.id));
                      setBbvaModal(true);
                    }}
                    onEnviarRecibo={async (ped) => {
                      const tokU = sessionStorage.getItem("farmacapital_session_token");
                      const r = await reenviarTicketCorreoPedido({ pedidoId: ped.id, sessionToken: tokU });
                      if (r.ok) {
                        const dest = Array.isArray(r.to) ? r.to.join(", ") : "";
                        showToast(dest ? `Recibo enviado a ${dest}` : "Recibo enviado por correo", "success");
                      } else {
                        showToast(
                          r.error === "missing_email"
                            ? "Falta el correo del cliente en la ficha."
                            : `No se envió el recibo: ${r.error || r.detail || "error"}`,
                          "warning",
                        );
                      }
                    }}
                    onMarcarRuta={async (ped) => {
                      const tokU = sessionStorage.getItem("farmacapital_session_token");
                      const r = await despacharEnvioPedido({ pedidoId: ped.id, sessionToken: tokU });
                      if (r.ok) {
                        showToast("En ruta. Pide el Uber/DiDi y entrega.", "success");
                        setPedOnHist((prev) => prev.map((x) => x.id === ped.id ? { ...x, delivery_status: "in_route" } : x));
                      } else {
                        showToast(
                          r.error === "envio_no_pagado"
                            ? "Este pedido aún no está pagado. El cliente liquida en su cuenta; después marcas en ruta."
                            : `No se despachó: ${r.error}`,
                          "warning",
                        );
                      }
                    }}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB: COBRAR CONSULTAS */}
      {tab==="consultas"&&(
        <div>
          <div style={{display:"flex",justifyContent:"flex-end",marginBottom:12}}>
            <Btn sm col={BRAND.primary} onClick={()=>onNavigate?.("agenda")}>Ir a agenda →</Btn>
          </div>

          <div style={{display:"flex",gap:10,marginBottom:16,flexWrap:"wrap"}}>
            {[["⏳ Por cobrar", consPendientesCount, C.amber], ["✅ Pagadas (ventana)", consPagadasCount, C.green]].map(([lbl, val, col]) => (
              <div key={lbl} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 16px",minWidth:120}}>
                <div style={{color:col,fontWeight:900,fontSize:22}}>{val}</div>
                <div style={{color:C.textMid,fontSize:11}}>{lbl}</div>
              </div>
            ))}
          </div>

          <div style={{marginBottom:14}}>
            <div style={{color:C.textMid,fontSize:12,fontWeight:700,marginBottom:6}}>
              El paciente pregunta por su receta
            </div>
            <Inp
              value={buscaConsulta}
              onChange={(e) => setBuscaConsulta(e.target.value)}
              placeholder="Nombre o teléfono"
              style={{ width: "100%", boxSizing: "border-box" }}
            />
          </div>

          <RecetaColaMostrador
            recetas={recetasConsultaVis}
            citasCargos={citasCargos}
            busqueda={buscaConsulta}
            imprimiendoId={imprimiendoRecetaId}
            resolviendoId={resolviendoRecetaId}
            onImprimir={imprimirRecetaBrother}
            onResolver={cerrarAlertaReceta}
          />

          {citasAdeudoSinReceta.length > 0 && (
            <div style={{marginBottom:20}}>
              <div style={{color:C.text,fontWeight:800,fontSize:14,marginBottom:6}}>Adeudo de procedimiento, sin receta en cola</div>
              <div style={{color:C.textMid,fontSize:12,marginBottom:10}}>
                El paciente no tiene receta por imprimir, pero sí un procedimiento pendiente. El botón lo pasa al ticket.
              </div>
              {citasAdeudoSinReceta.map((c) => (
                <Box key={c.cita_id} style={{padding: isNarrow ? 12 : 16,marginBottom:10,minWidth:0}}>
                  <div style={{display:"flex",justifyContent:"space-between",gap:10,flexWrap:"wrap",alignItems:"center"}}>
                    <div style={{minWidth:0,flex:"1 1 220px"}}>
                      <div style={{color:C.text,fontWeight:800,fontSize:14}}>{c.nombre}</div>
                      <div style={{color:C.textMid,fontSize:12,marginTop:2}}>
                        {c.fecha ? `${c.fecha} · ` : ""}{c.hora ? `${String(c.hora).slice(0,5)} hrs · ` : ""}{formatTelefonoMx(c.telefono)}{c.motivo ? ` · ${c.motivo}` : ""}
                      </div>
                      <div style={{color:C.textMid,fontSize:12,marginTop:4}}>
                        {(c.cargos || []).map((g) => `${g.nombre} ${$(g.precio)}`).join(" · ")}
                      </div>
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:12}}>
                      <div style={{color:C.green,fontWeight:900,fontSize:18}}>{$(c.total)}</div>
                      <Btn sm col={BRAND.primary} onClick={() => cobrarCargosDeCita(c)}>Cobrar en el ticket</Btn>
                    </div>
                  </div>
                </Box>
              ))}
            </div>
          )}

          <div style={{color:C.text,fontWeight:800,fontSize:14,marginBottom:10}}>💳 Cobrar en caja</div>

          {!consxCobrar.length?<div style={{color:C.textMid,padding:24,textAlign:"center",background:C.bg,borderRadius:10,border:`1px solid ${C.border}`,marginBottom:20}}>✓ Nada pendiente de cobro en caja</div>:
           !consxCobrarVis.length?<div style={{color:C.textMid,padding:24,textAlign:"center",background:C.bg,borderRadius:10,border:`1px solid ${C.border}`,marginBottom:20}}>Nadie con ese nombre en caja</div>:
           consxCobrarVis.map(cita=>{
            const citaKey = String(cita.id);
            const precioBase = parseFloat(config?.precio_consulta) || CONSULTA_PRECIO_DEFAULT;
            const yaPagoConsulta =
              cita.pago_estado === "pagada" || cita.estado === "pagada" || !!cita.pedido_consulta_id;
            const totalCobro = yaPagoConsulta ? 0 : precioBase;
            const telConsulta = consultaTelById[citaKey] ?? "";
            const cliConsulta = consultaCliById[citaKey] ?? null;
            const payConsulta = consultaPayById[citaKey] ?? "efectivo";
            const montoConsulta = consultaMontoById[citaKey] ?? "";
            const recConsultaNum = parseMontoEfectivo(montoConsulta);
            const cambioConsultaNum =
              payConsulta === "efectivo" && Number.isFinite(recConsultaNum)
                ? Math.round(Math.max(0, recConsultaNum - totalCobro) * 100) / 100
                : null;
            const pagoTag = labelEstadoPagoCita(cita);
            return(
              <Box key={cita.id} style={{padding: isNarrow ? 14 : 20,marginBottom:12,minWidth:0}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:12,flexWrap:"wrap",gap:10}}>
                  <div>
                    <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                      <div style={{color:C.text,fontWeight:800,fontSize:15}}>Consulta — {cita.nombre}</div>
                      <Tag col={pagoTag.col} sm>{pagoTag.label}</Tag>
                      {cita.canal && <Tag col={C.blue} sm>{labelCanal(cita)}</Tag>}
                      {puedeCancelarCitaCaja(cita) && (
                        <Btn sm ol col={C.red} onClick={()=>cancelarCitaPorNoShow(cita)} dis={guardando}>
                          {esCitaNoShow(cita) ? "No se presentó" : "Cancelar cita"}
                        </Btn>
                      )}
                      {puedeEliminarCitas(usuario) && (
                        <Btn sm ol col={C.red} onClick={async()=>{ if (await eliminarCitaAdmin(cita)) await refrescarCitasPOS(); }} dis={guardando}>
                          Borrar
                        </Btn>
                      )}
                    </div>
                    <div style={{color:C.textMid,fontSize:12,marginTop:2}}>
                      {cita.fecha ? `${cita.fecha} · ` : ""}{cita.hora} hrs · {cita.motivo||"Consulta general"}
                    </div>
                  </div>
                  <div style={{textAlign: isNarrow ? "left" : "right",minWidth:0,flex:"1 1 140px"}}>
                    <div style={{color:C.green,fontWeight:900,fontSize:18}}>{$(totalCobro)}</div>
                    <div style={{color:C.textDim,fontSize:10}}>
                      {yaPagoConsulta ? "Consulta ya cobrada" : `Consulta ${$(precioBase)} · insumos incluidos`}
                    </div>
                  </div>
                </div>
                {String(cita.telefono || "").trim() ? (
                  <div
                    style={{
                      background: C.blueDim,
                      border: `1px solid ${C.blue}25`,
                      borderRadius: 8,
                      padding: "10px 12px",
                      marginBottom: 8,
                    }}
                  >
                    <div style={{ color: C.textDim, fontSize: 10, letterSpacing: 1, marginBottom: 4 }}>
                      PACIENTE (CITA EN LÍNEA)
                    </div>
                    <div style={{ color: C.text, fontWeight: 800, fontSize: 14 }}>{cita.nombre}</div>
                    <div style={{ color: C.blue, fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                      📱 {formatTelefonoDisplay(cita.telefono)}
                    </div>
                    {cliConsulta ? (
                      <div style={{ color: C.purple, fontSize: 11, fontWeight: 700, marginTop: 6 }}>
                        ⭐ {cliConsulta.puntos || 0} puntos FarmaCapital
                      </div>
                    ) : (
                      <div style={{ color: C.textMid, fontSize: 11, marginTop: 6 }}>
                        Cliente registrado en la cita — no hace falta buscar teléfono.
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                    <SearchDropdown
                      value={telConsulta}
                      onChange={(v)=>setConsultaTelById((prev)=>({ ...prev, [citaKey]: v }))}
                      onSelect={(c)=>{
                        setConsultaTelById((prev)=>({ ...prev, [citaKey]: c.telefono || "" }));
                        setConsultaCliById((prev)=>({ ...prev, [citaKey]: c }));
                      }}
                      placeholder="Teléfono o nombre (solo citas de mostrador sin teléfono)"
                      items={cliSearchItems}
                      labelKey="nombre"
                      subKey="telefono"
                      badgeKey="puntos"
                      badgeCol="#7c3aed"
                      style={{width:"100%",boxSizing:"border-box",marginBottom:8}}
                      emptyMsg="Sin coincidencias · prueba más dígitos o el nombre"
                    />
                    {cliConsulta&&<div style={{background:C.purpleDim,border:`1px solid ${C.purple}30`,borderRadius:6,padding:"6px 10px",marginBottom:8}}><span style={{color:C.purple,fontSize:11,fontWeight:700}}>{cliConsulta.nombre} · {cliConsulta.puntos||0} pts</span></div>}
                  </>
                )}
                <Box style={{padding:14,marginBottom:12}}>
                  <div style={{color:C.textDim,fontSize:10,letterSpacing:1.5,textTransform:"uppercase",marginBottom:8}}>Método de pago</div>
                  <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:payConsulta==="efectivo"?12:0}}>
                    {[
                      ["efectivo","💵 Efectivo"],
                      ["tarjeta","💳 Point MP"],
                      ["bbva_terminal","🏦 Terminal BBVA"],
                    ].map(([v,l])=>(
                      <button
                        key={v}
                        type="button"
                        onClick={()=>{
                          setConsultaPayById((prev)=>({ ...prev, [citaKey]: v }));
                          if (v !== "efectivo") {
                            setConsultaMontoById((prev)=>({ ...prev, [citaKey]: "" }));
                          }
                        }}
                        style={{
                          padding:"4px 10px",borderRadius:20,
                          border:`1px solid ${payConsulta===v?C.blue:C.border}`,
                          background:payConsulta===v?C.blueDim:"transparent",
                          color:payConsulta===v?C.blue:C.textMid,
                          fontSize:10,fontWeight:700,cursor:"pointer",
                        }}
                      >{l}</button>
                    ))}
                  </div>
                  {payConsulta==="efectivo"&&(
                    <>
                      <div style={{color:C.textMid,fontSize:11,marginBottom:8}}>¿Cuánto te entregó el cliente?</div>
                      <Inp
                        value={montoConsulta}
                        onChange={(e)=>setConsultaMontoById((prev)=>({ ...prev, [citaKey]: e.target.value }))}
                        placeholder={`Mínimo ${$(totalCobro)}`}
                        inputMode="decimal"
                        style={{width:"100%",boxSizing:"border-box",marginBottom:8,fontSize:16,fontWeight:700}}
                      />
                      <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:10}}>
                        <button type="button" onClick={()=>setConsultaMontoById((prev)=>({ ...prev, [citaKey]: String(totalCobro) }))} style={{padding:"4px 10px",borderRadius:8,border:`1px solid ${C.green}`,background:"#fff",color:C.green,fontSize:10,fontWeight:700,cursor:"pointer"}}>Exacto {$(totalCobro)}</button>
                        {sugerenciasPagoCliente(totalCobro).map(({billete,cambio})=>(
                          <button key={billete} type="button" onClick={()=>setConsultaMontoById((prev)=>({ ...prev, [citaKey]: String(billete) }))} style={{padding:"4px 10px",borderRadius:8,border:`1px solid ${C.border}`,background:C.card,fontSize:10,fontWeight:600,cursor:"pointer",color:C.text}}>
                            ${billete} → cambio {$(cambio)}
                          </button>
                        ))}
                      </div>
                      {Number.isFinite(recConsultaNum)&&recConsultaNum>=totalCobro&&(
                        <div style={{marginBottom:4}}>
                          <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                            <span style={{color:C.textMid,fontSize:12}}>Cambio a entregar</span>
                            <span style={{color:C.green,fontWeight:900,fontSize:20}}>{$(cambioConsultaNum)}</span>
                          </div>
                          {cambioConsultaNum>0&&desgloseCambioMN(cambioConsultaNum)&&(
                            <div style={{color:C.textMid,fontSize:10,marginTop:4,lineHeight:1.4}}>
                              <strong style={{color:C.text}}>Sugerido:</strong> {desgloseCambioMN(cambioConsultaNum)}
                            </div>
                          )}
                        </div>
                      )}
                      {Number.isFinite(recConsultaNum)&&recConsultaNum>0&&recConsultaNum<totalCobro&&(
                        <div style={{color:C.red,fontSize:11,fontWeight:700}}>Falta ${(totalCobro-recConsultaNum).toFixed(2)}</div>
                      )}
                    </>
                  )}
                </Box>
                <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
                  {payConsulta==="efectivo" ? (
                    <Btn
                      onClick={()=>iniciarCobroConsulta(cita, payConsulta, cliConsulta, totalCobro)}
                      col={C.green}
                      dis={guardando||!Number.isFinite(recConsultaNum)||recConsultaNum<totalCobro}
                      style={{flex:"1 1 200px"}}
                    >{guardando?"Procesando…":`✅ Cobrar ${$(totalCobro)}`}</Btn>
                  ) : payConsulta==="tarjeta" ? (
                    <div style={{flex:"1 1 200px",minWidth:0}}>
                      <Btn
                        onClick={()=>iniciarCobroConsulta(cita, payConsulta, cliConsulta, totalCobro)}
                        col="#009ee3"
                        dis={guardando||totalCobro<=0}
                        full
                      >💳 Cobrar con Point MP</Btn>
                      <div style={{color:C.textDim,fontSize:10,marginTop:8,lineHeight:1.4}}>
                        La app espera la aprobación en el Point Smart 2; al confirmarse se registra el cobro y se imprime el ticket.
                      </div>
                    </div>
                  ) : (
                    <div style={{flex:"1 1 200px",minWidth:0}}>
                      <Btn
                        onClick={()=>iniciarCobroConsulta(cita, payConsulta, cliConsulta, totalCobro)}
                        col="#1a237e"
                        dis={guardando||totalCobro<=0}
                        full
                      >🏦 Cobrar con terminal BBVA</Btn>
                      <div style={{color:C.textDim,fontSize:10,marginTop:8,lineHeight:1.4}}>
                        Procesa el pago en la terminal física BBVA y confirma aquí. El ticket se imprime solo cuando indicas que fue aprobado.
                      </div>
                    </div>
                  )}
                </div>
              </Box>
            );
          })}

          <div style={{color:C.text,fontWeight:800,fontSize:14,margin:"28px 0 10px"}}>📋 Estado de consultas</div>
          <div style={{color:C.textMid,fontSize:12,marginBottom:12}}>Todas las citas cercanas con su estado de pago. Las <strong style={{color:"#d97706"}}>pendientes</strong> aparecen arriba para cobrar; al pagar pasan a <strong style={{color:C.green}}>Pagada</strong>.</div>
          {!citasResumenPos.length ? (
            <div style={{color:C.textMid,padding:20,textAlign:"center",background:C.bg,borderRadius:10,border:`1px solid ${C.border}`}}>Sin consultas en la ventana de fechas</div>
          ) : (
            <div style={{borderRadius:12,border:`1px solid ${C.border}`,overflow:"hidden"}}>
              {citasResumenPos.map((cita, i) => {
                const pagoTag = labelEstadoPagoCita(cita);
                const enCobro = consxCobrar.some((x) => String(x.id) === String(cita.id));
                const estadoTxt = {
                  agendada: "Agendada",
                  confirmada: "Confirmada",
                  en_consulta: "En consulta",
                  completada: "Atendida",
                  pagada: "Pagada",
                  cancelada: "Cancelada",
                  no_asistio: "No asistió",
                }[cita.estado] || cita.estado || "—";
                return (
                  <div
                    key={cita.id}
                    style={{
                      display:"flex",
                      alignItems:"center",
                      justifyContent:"space-between",
                      gap:10,
                      flexWrap:"wrap",
                      padding:"12px 16px",
                      background: i % 2 === 0 ? C.card : C.bg,
                      borderBottom: i < citasResumenPos.length - 1 ? `1px solid ${C.border}` : "none",
                    }}
                  >
                    <div style={{minWidth:0,flex:"1 1 200px"}}>
                      <div style={{color:C.text,fontWeight:700,fontSize:13}}>{cita.nombre}</div>
                      <div style={{color:C.textMid,fontSize:11,marginTop:2}}>
                        {cita.fecha} · {cita.hora} hrs · {estadoTxt}
                        {enCobro ? " · en cola de cobro" : ""}
                      </div>
                    </div>
                    <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
                      {cita.canal && <Tag col={C.blue} sm>{labelCanal(cita)}</Tag>}
                      <Tag col={pagoTag.col} sm>{pagoTag.label}</Tag>
                      {puedeCancelarCitaCaja(cita) && (
                        <Btn sm ol col={C.red} onClick={()=>cancelarCitaPorNoShow(cita)} dis={guardando}>
                          {esCitaNoShow(cita) ? "No se presentó" : "Cancelar"}
                        </Btn>
                      )}
                      {puedeEliminarCitas(usuario) && (
                        <Btn sm ol col={C.red} onClick={async()=>{ if (await eliminarCitaAdmin(cita)) await refrescarCitasPOS(); }} dis={guardando}>
                          Borrar
                        </Btn>
                      )}
                      {(cita.estado === "no_asistio" || cita.estado === "cancelada") && citaPagoPendiente(cita) && (
                        <Btn sm ol col={C.blue} onClick={()=>reabrirCitaCobro(cita)} dis={guardando}>
                          Cobrar igual
                        </Btn>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab==="servicios"&&(
        <PagoServiciosPanel
          usuario={usuario}
          isNarrow={isNarrow}
          config={config}
          refreshToken={serviciosRefresh}
          atendio={nombreAtiende}
          onPantalla={onPantallaServicio}
          onCobrarPoint={(payload) => {
            mpCitaRef.current = null;
            bbvaServicioRef.current = null;
            mpServicioRef.current = payload;
            setMpFolio(payload.folio);
            setMpModal(true);
          }}
          onCobrarBbva={(payload) => {
            mpServicioRef.current = null;
            bbvaCitaRef.current = null;
            bbvaOnlinePedidoRef.current = null;
            bbvaServicioRef.current = payload;
            setBbvaFolio(payload.folio);
            setBbvaModal(true);
          }}
        />
      )}
      {tab==="pedidos_cons" && (
        <PedidosConsultorioPanel usuario={usuario} onCambio={() => contarPedidosConsultorioPendientes().then(setPedidosConsN)} />
      )}
      <SalidaCajaModal open={salidaCajaOpen} onClose={()=>setSalidaCajaOpen(false)} />
      <OnboardingTour ref={posTourRef} tourId="pos" usuario={usuario} showFab={!isMobilePos} />
    </div>
  );
}
