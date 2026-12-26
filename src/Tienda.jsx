import { useState, useEffect, useMemo, createContext, useContext, useRef } from "react";
import { supabase, isSupabaseProductionMisconfigured, isSupabaseLocalMisconfigured } from "./supabase";
import { useTheme } from "./themeContext";
import { useMediaQuery, useNarrowForBannerImage } from "./hooks/useMediaQuery";
import { saludoUsuario, primerNombre, $, $peso, normalizarSesionLoginResp, nombreCompletoPacienteValido, telefonoMxValido, soloDigitosTel, normalizarTelefonoMxGuardar, getClienteToken } from "./utils";
import {
  setClienteSession,
  clearClienteSession,
  getClienteUser,
  setPostLoginPage,
  getPostLoginPage,
  consumePostLoginPage,
  navigateToCita,
} from "./utils/clienteSession";
import { tiendaProductMatchesBusqueda, correccionPalabrasBusqueda, tiendaCatalogSearchSuggestions, tiendaSearchRelevanceRank, registrarVocabularioCatalogo } from "./utils/fuzzySearch";
import { opcionesFiltroPresentacion, productoPasaFiltroPresentacion } from "./lib/filtroPresentacion";
import FiltroPresentacionChips from "./components/FiltroPresentacionChips";
import { tituloPublicoProducto } from "./utils/posProductDisplay";
import { CONSULTA_PRECIO_DEFAULT, citaPagoOk, labelEstadoPagoCita } from "./utils/consultaConstants";
import { fetchPrecioConsultaConfig } from "./utils/consumiblesConsultorio";
import {
  mapUiEntregaToRpc,
  validarCarritoParaEntrega,
} from "./utils/orderChannels";
import {
  etiquetaPagoPedidoOnline,
  METODO_PENDIENTE_TIENDA,
} from "./utils/pedidosTiendaWeb";
import {
  productoPermitidoEnTiendaFarmaciaWeb,
  razonBloqueoProductoTiendaFarmacia,
  productoEsCategoriaMinisuperTienda,
  productoEsCajaAbiertaMostrador,
  nombrePublicoTienda,
  subtituloPublicoTienda,
  descripcionPublicaTienda,
} from "./utils/tiendaFarmaciaCatalogo";
import { productoEsVendible } from "./utils/productoVendible";
import { esServicio } from "./lib/servicioSalud";
import { productosSimilaresTienda } from "./lib/productosSimilaresTienda";
import { AREA_DERMOCOSMETICA, categoriaCanon, categoriaVitrina, chipsAreaTienda, esCategoriaAntibiotico, productoPasaAreaTienda } from "./constants/categoriasProducto";
import { chipsDeSeccion, conteosDeSeccion, etiquetasFiltroSeccion, productoEnVitrina, SECCIONES_VITRINA } from "./constants/vitrinaTienda";
import { showToast, Logo, BrandSplash } from "./ui";
import GaleriaProducto from "./components/GaleriaProducto";
import PrecioOferta from "./components/PrecioOferta";
import { mapaPromosPorProducto, ofertaDeProducto } from "./lib/precioOferta";
import { hoyISOMexico } from "./lib/fecha";
import { useImagenesPrincipales, useProductoImagenes, useUrlsImagenesProducto, siguienteIndiceFotoTarjeta, productoTieneFotoInventario, fotoGuardadaMandaEnTienda, resolverFotoTienda } from "./hooks/useProductoImagenes";
import { CATALOGO_PAGE_SIZE, clearStaleProductosCache, tiendaCardImageUrl } from "./utils/tiendaCardImage";
import { useCatalogoVivo } from "./hooks/useCatalogoVivo";
import { setBloqueaReloadApp } from "./utils/appUpdate";
import { pageIdToTiendaPath, productIdParaHistorialTienda, resolveTiendaPage, seccionVitrinaFromPath, tiendaPathnameToPageId, tiendaPathSuggestsReceta, tiendaProductIdFromSearch, tiendaQueryFromSearch } from "./shared/tiendaRoutes";
import { aplicarDocumentMeta, metaDeRutaTienda } from "./lib/tiendaDocumentMeta";
import FlyerFarmaCapital from "./components/FlyerFarmaCapital";
import SolicitudCatalogoForm, { CatalogoVacioConseguir, CONSEGUIR_FORM_FLAG } from "./components/SolicitudCatalogoForm";
import VitrinaConseguir from "./components/tienda/VitrinaConseguir";
import FichaProductoEnriquecida from "./components/tienda/FichaProductoEnriquecida";
import BannersEstaSemana from "./components/tienda/BannersEstaSemana";
import IntroAnimacion from "./components/tienda/IntroAnimacion";
import EncabezadoV2 from "./components/tienda/v2/EncabezadoV2";
import EnlaceTienda from "./components/tienda/v2/EnlaceTienda";
import PieV2 from "./components/tienda/v2/PieV2";
import InicioV2 from "./components/tienda/v2/InicioV2";
import CotizarV2 from "./components/tienda/v2/CotizarV2";
import CatalogoV2 from "./components/tienda/v2/CatalogoV2";
import FichaV2 from "./components/tienda/v2/FichaV2";
import NoEncontradaV2 from "./components/tienda/v2/NoEncontradaV2";
import { ResenasResumenCtx, EstrellasDeProducto, ListaResenasPublicas, BloqueResenaPedido, FormularioResenaToken } from "./components/tienda/ResenasTienda";
import TarjetaProducto from "./components/tienda/v2/TarjetaProducto";
import TiendaV2Shell from "./components/tienda/v2/TiendaV2Shell";
import { tiendaV2Activa } from "./theme/tiendaV2";
import "./components/tienda/v2/tiendaV2.css";
import ReservaTarjetaMP from "./components/ReservaTarjetaMP";
import {
  CANTIDAD_MAX_BAJO_PEDIDO,
  COLOR_CTA_ENCARGAR,
  CONSEGUIR_UI,
  cantidadMaximaLinea,
  ctaBajoPedido,
  esBajoPedido,
  estiloRecuadroConseguir,
  ETIQUETA_CTA_ORDENAR,
  motivoNoMezclar,
  pedidoEsBajoPedido,
  prepararListaTienda,
  tipoCarrito,
} from "./lib/bajoPedido";
import { esErrorTimeoutCatalogo, traerProductoPorId, traerProductosActivos } from "./lib/catalogoConsulta";
import { resolverFichaDeepLink } from "./lib/tiendaDeepLinkProducto";
import { precioOnlineMp, cargoPlataformaOnline, totalPedidoConPlataforma, CONCEPTO_CARGO_PLATAFORMA } from "./lib/precioOnlineMp";
import { CANJES_PUNTOS, canjePorPuntos, guardarCanjeActivo, leerCanjeActivo, limpiarCanjeActivo, pesosDePuntos } from "./utils/puntosCanje";
import { TOKENS as T, RADIO, SOMBRA } from "./theme/tokens";
import {
  formatFolioOnline,
  FARMACIA_WHATSAPP_DISPLAY,
  notifyOnlineOrderReceipt,
  openWhatsAppToFarmacia,
  buildCustomerToFarmaciaMessage,
} from "./utils/orderReceiptWhatsApp";
import { notifyCitaConfirmacion, formatTelefonoDisplay, formatCitaFecha } from "./utils/citaWhatsApp";
import { attachEnvioPedido } from "./lib/envioDomicilioClient";
import {
  checkoutPuedePedirEnvio,
  clientePuedePagarPedidoEnvio,
  copyConfirmacionPedido,
  estimarEnvioDesdeCoords,
  etiquetaEstadoEnvioCliente,
  feeEnvioEnCheckout,
  pedidosConEnvioPorPagar,
  formatEnvioMoney,
  getEnvioConfigCliente,
} from "./lib/envioDomicilio";
import DestinationPicker from "./components/DestinationPicker";
import AvisoEnvioPorPagar from "./components/AvisoEnvioPorPagar";
import DesglosePedidoPorPagar from "./components/DesglosePedidoPorPagar";
import PagarPedidoInvitado from "./components/PagarPedidoInvitado";
import RecompraStrip, { ProductosStripStyles } from "./components/RecompraStrip";
import { attachTiendaHorizontalStripWheel } from "./lib/forwardVerticalWheel";
import SocialLoginButtons from "./components/SocialLoginButtons";
import {
  cleanCheckoutColonia,
  splitCalleYNumero,
  composeCheckoutCalle,
  checkoutNumeroOk,
  isCheckoutDestinoListo,
  checkoutDestinoFaltantes,
} from "./lib/checkoutAddress";
import { checkoutAddressDraftKey } from "./lib/savedCheckoutAddresses";
import {
  loadStoredCart,
  saveStoredCart,
  mergeCartLines,
} from "./lib/tiendaCartStorage";
import { recomprasFromPedidos, sugeridosFromRecompras } from "./lib/tiendaRecompras";
import { bandasCatalogoPorCategoria, CATALOGO_CATEGORIA_EVENT, VITRINA_CHIP_KEY, VITRINA_SECCION_KEY, irACatalogoCategoria, irASeccionVitrina, leerVistaCatalogo, guardarVistaCatalogo } from "./lib/tiendaCatalogoCategorias";
import {
  aplicarPosicionCatalogo,
  guardarVisiblesCatalogo,
  hayRestoreCatalogo,
  intentScrollCatalogo,
  leerProductoCatalogo,
  leerScrollCatalogo,
  leerVisiblesCatalogo,
  limpiarRestoreCatalogo,
  marcarRestoreCatalogo,
  snapshotSalidaCatalogo,
} from "./lib/tiendaCatalogoPosicion";
import { FARMACIA_FISCAL } from "./constants/farmaciaFiscal";
import { politicaProducto, validarCarritoPolitica, textosPolitica } from "./config/politicaMedicamentos";
import { HORARIO_FARMACIA } from "./constants/turnos";
import { horarioAtencionTienda } from "./lib/horarioFiestasPantalla";
import { validarPasswordTienda, PASSWORD_RULES_TEXT, PASSWORD_MIN_LENGTH } from "./utils/passwordPolicy";
import { completeClienteOAuth, enabledSocialProviders } from "./utils/clienteOAuth";
import { horariosDisponiblesCita, motivoSinHorariosCita, normalizarHoraCita } from "./utils/citasAgenda";
import {
  X, ShoppingCart, Pill, Tag as TagIcon, Stethoscope, Star,
  MapPin, Clock, Phone, Mail, HelpCircle, FileText,
  LogIn, UserPlus, User, ChevronRight, Menu, Package,
  Store, Bike, PackageCheck, Trophy, CreditCard, Search, Calendar,
  Gift, Truck, Cake, LogOut, Key, Trash2, PackageSearch,
  MessageCircle, Lock, ClipboardList, CircleCheck,
  LayoutGrid, GalleryHorizontal,
} from "lucide-react";

// ═══════════════════════════════════════════════════════════════
// FARMACAPITAL — Tienda en Línea v4
// Popup · Banners · Mapa · Footer legal · FAQ · Políticas
// ═══════════════════════════════════════════════════════════════

const BRAND = {
  // primary/secondary/accent = colores exactos del logotipo registrado
  primary:T.ink, secondary:T.blue, accent:T.jade,
  // cta = terracota; el acento verde queda reservado a stock y confirmaciones
  cta:T.accent, ctaHover:T.accentHover, ctaDim:T.accentDim,
  amber:T.amber,
  gradient:T.gradient,
};
const C = {
  bg:T.canvas, card:T.surface, cardDark:T.surface2, surface:T.surface2,
  border:T.border, borderHi:T.borderHi, dark:T.ink, mid:T.textMid,
  dim:T.textDim, white:"#ffffff", red:T.red, redDim:T.redDim,
  text:T.text, textMid:T.textMid, textDim:T.textDim,
  blue:T.blue, blueDim:T.blueDim,
};

/** Id estable para Maps y RPC (PostgREST a veces mezcla string/bigint). */
function tiendaNormProductId(id) {
  const n = typeof id === "number" && Number.isFinite(id) ? id : parseInt(String(id), 10);
  return Number.isFinite(n) ? n : id;
}

/** Suma cantidad_actual de lotes activos por producto_id. */
function tiendaSumLotesByProduct(lotesRows) {
  const m = new Map();
  for (const row of lotesRows || []) {
    if (row?.activo === false) continue;
    const pid = tiendaNormProductId(row.producto_id);
    const add = Number(row.cantidad_actual) || 0;
    if (add <= 0) continue;
    m.set(pid, (m.get(pid) || 0) + add);
  }
  return m;
}

/** Stock vendible: max(columna productos.stock, suma lotes) por si el trigger no sincronizó. */
function tiendaEffectiveStockFromDb(dbp, sumLotesMap) {
  const col = Number(dbp?.stock) || 0;
  const fromLotes = sumLotesMap.get(tiendaNormProductId(dbp.id)) || 0;
  return Math.max(col, fromLotes);
}

// «Agotado» = stock de anaquel en 0. No es una bandera en BD.
// Recibir sube lotes → trigger → productos.stock. Compra online (SQL
 // patch_online_stock_al_crear) baja el mismo stock al crear el pedido.
// Bajo pedido no es agotado: es vitrina /conseguir a propósito.
const productoAgotadoTienda = (p) =>
  Number(p?.stock) <= 0
  && Number(p?.stock_unidades) <= 0
  && Number(p?.stock_blisters) <= 0
  && !esBajoPedido(p);

/** Catálogo de anaquel. La vitrina (suplementos y dermatología) vive en /conseguir. */
const poolCatalogoTienda = (productos) =>
  (productos || []).filter((p) => p.activo !== false && !esBajoPedido(p));

/** Orden: disponibles primero, agotados al final; respeta rank de búsqueda si aplica. */
function sortCatalogoTienda(arr, busq) {
  const q = String(busq || "").trim();
  const correccion = q ? correccionPalabrasBusqueda(arr, q) : null;
  const qRango = correccion?.corregida || busq;
  return [...arr].sort((a, b) => {
    const agA = productoAgotadoTienda(a) ? 1 : 0;
    const agB = productoAgotadoTienda(b) ? 1 : 0;
    if (agA !== agB) return agA - agB;
    if (q) {
      const ra = tiendaSearchRelevanceRank(a, qRango);
      const rb = tiendaSearchRelevanceRank(b, qRango);
      if (ra !== rb) return ra - rb;
    }
    return String(a.nombre || "").localeCompare(String(b.nombre || ""), "es", { sensitivity: "base" });
  });
}

// ── CONTACTO (descomentar cuando tengas número) ───────────────
const CONTACTO = {
  telefono: FARMACIA_FISCAL.telefono_display,
  whatsapp: FARMACIA_FISCAL.telefono,
  whatsapp_display: FARMACIA_FISCAL.telefono_display,
  whatsapp_link: `https://wa.me/52${FARMACIA_FISCAL.telefono}`,
  email: FARMACIA_FISCAL.email,
  direccion: FARMACIA_FISCAL.direccion_comercial,
  horario: `Todos los días ${HORARIO_FARMACIA.apertura}–${HORARIO_FARMACIA.cierre}`,
  maps_url: FARMACIA_FISCAL.maps_url,
  maps_embed: FARMACIA_FISCAL.maps_embed,
};

// ── BANNERS ROTATIVOS ─────────────────────────────────────────
const BANNERS = [
  {
    id:1,
    titulo:"Genéricos FarmaCapital",
    subtitulo:"Medicamentos desde $10",
    descripcion:"Misma fórmula, mejor precio. Certificados por COFEPRIS.",
    cta:"Ver genéricos",
    pagina:"catalogo",
    bg:T.gradient,
    emoji:"💊",
  },
  {
    id:2,
    titulo:"Consulta médica",
    subtitulo:`$${CONSULTA_PRECIO_DEFAULT} por consulta`,
    descripcion:"O gratis con 800 puntos FarmaCapital. Médico general disponible.",
    cta:"Agendar cita",
    pagina:"cita",
    bg:"linear-gradient(100deg,#001534 0%,#0A3A2C 55%,#02A158 100%)",
    emoji:"🏥",
  },
  {
    id:3,
    titulo:"Puntos FarmaCapital",
    subtitulo:"Acumula y canjea",
    descripcion:"Gana 1 punto por cada $10 en farmacia, minisuper y consultorio.",
    cta:"Conocer más",
    pagina:"puntos",
    bg:"linear-gradient(100deg,#001534 0%,#4A1D0C 55%,#C9451F 100%)",
    emoji:"⭐",
  },
];

/** Texto limpio para banners (vacío = sin render en tienda). */
function bannerTxt(v){
  return v != null ? String(v).trim() : "";
}

/** Normaliza fila Supabase → props de UI; slot: hero | strip | tile | popup | semana | pantalla (esta última solo la usa /pantalla-cliente) */
function mapBannerFromRow(b){
  const s = String(b.slot||"hero").toLowerCase();
  const slot = s==="strip"||s==="tile"||s==="popup"||s==="semana"||s==="pantalla" ? s : "hero";
  const em = b.emoji != null ? String(b.emoji).trim() : "";
  const modoRaw = String(b.modo_visualizacion || "").trim().toLowerCase();
  const modo_visualizacion = modoRaw === "imagen_fondo" ? "imagen_fondo" : "imagen_completa";
  const ctaRaw = b.cta;
  const ctaNorm =
    ctaRaw == null ? "Ver más" : bannerTxt(ctaRaw) === "" ? "" : bannerTxt(ctaRaw);
  return {
    id: b.id,
    titulo: bannerTxt(b.titulo),
    subtitulo: bannerTxt(b.subtitulo),
    descripcion: bannerTxt(b.descripcion),
    emoji: em,
    bg: b.bg||BRAND.gradient,
    cta: ctaNorm,
    pagina: b.pagina||"catalogo",
    slot,
    imagen_url: b.imagen_url || "",
    imagen_url_mobile: bannerTxt(b.imagen_url_mobile) || bannerTxt(b.imagen_mobile_url),
    imagen_mobile_url: b.imagen_mobile_url || "",
    video_url: (b.video_url != null && String(b.video_url).trim()) ? String(b.video_url).trim() : "",
    modo_visualizacion,
    plantilla: b.plantilla || "imagen_propia",
    producto_ids: Array.isArray(b.producto_ids) ? b.producto_ids : [],
    descuento_pct: b.descuento_pct,
    destino: b.destino || "",
    vigente_desde: b.vigente_desde || "",
    vigente_hasta: b.vigente_hasta || "",
    ocultar_sin_stock: b.ocultar_sin_stock !== false,
    activo: b.activo !== false,
    orden: b.orden,
  };
}

/** Vista estrecha (<768px): prioriza imagen_url_mobile (mapeada desde BD nueva + legado imagen_mobile_url). */
function bannerVisualUrl(b, narrow){
  const raw = narrow && bannerTxt(b.imagen_url_mobile)
    ? bannerTxt(b.imagen_url_mobile)
    : (bannerTxt(b.imagen_url) || "");
  return bannerPublicUrl(raw);
}

/** Rompe caché CDN/navegador cuando la URL en Storage no cambió de nombre. */
function bannerPublicUrl(url) {
  const base = bannerTxt(url);
  if (!base) return "";
  if (/[?&](?:v|cb)=/.test(base)) return base;
  const file = base.split("/").pop()?.split("?")[0] || "";
  const stamp = file.match(/-(\d{10,13})\./)?.[1];
  if (stamp) return `${base}${base.includes("?") ? "&" : "?"}cb=${stamp}`;
  return base;
}

/** URL de video corto (MP4/WebM). Si existe, la tienda prioriza video sobre la imagen. */
function bannerVideoUrl(b){
  const v = b?.video_url;
  return v != null && String(v).trim() !== "" ? String(v).trim() : "";
}

/** Desktop 16:5 · móvil 1:1 — `<picture>` evita mostrar la imagen cuadrada en laptop o la panorámica en teléfono. */
function HeroBannerPicture({ banner, alt = "", style, onRatio }) {
  const desktopUrl = bannerPublicUrl(banner?.imagen_url);
  const mobileUrl = bannerPublicUrl(banner?.imagen_url_mobile);
  const fallback = desktopUrl || mobileUrl;
  if (!fallback) return null;
  return (
    <picture style={{ display: "block", width: "100%", height: "100%" }}>
      {mobileUrl ? <source media="(max-width: 767px)" srcSet={mobileUrl} /> : null}
      <img
        src={desktopUrl || mobileUrl}
        alt={alt}
        decoding="async"
        draggable={false}
        style={style}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (onRatio && img.naturalWidth > 0 && img.naturalHeight > 0) {
            onRatio(img.naturalWidth / img.naturalHeight);
          }
          if (process.env.NODE_ENV === "development") {
            console.info("[HeroBanner]", alt || "banner", {
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
              src: img.currentSrc || img.src,
            });
          }
        }}
      />
    </picture>
  );
}

/** Video sin sonido + loop para autoplay en carrusel/banners (políticas del navegador). */
function BannerLoopVideo({ src, poster, style, "aria-label": ariaLabel }){
  return (
    <video
      src={src}
      poster={poster || undefined}
      muted
      playsInline
      loop
      autoPlay
      preload="metadata"
      aria-label={ariaLabel || "Banner en video"}
      style={style}
    />
  );
}

const TiendaPlaceholderCtx = createContext("");
const TiendaPromosCtx = createContext(new Map());

function usePromosProducto(productoId) {
  const mapa = useContext(TiendaPromosCtx);
  return mapa.get(productoId) || null;
}

/**
 * Imagen de producto en catálogo / carrito. La foto guardada en inventario
 * es la de la tienda. La galería solo sustituye el desktop.jpg viejo. Si
 * quitaron la foto de la ficha, no se muestra la galería.
 */
function productImageUrl(prod, narrow, placeholderFallback = "", fotoCatalogo = ""){
  return resolverFotoTienda(prod, fotoCatalogo, { narrow, placeholder: placeholderFallback });
}

// ── FAQ ───────────────────────────────────────────────────────
const FAQ_ITEMS = [
  { p:"¿Cómo hago un pedido en línea?", r:"Agrega los productos al carrito, selecciona tu tipo de entrega (recoger en sucursal o envío), ingresa tus datos y elige tu método de pago. Recibirás confirmación por WhatsApp." },
  { p:"¿Cuánto tarda el envío?", r:"Confirmas tu pedido en línea (aún no se cobra). Cotizamos el transporte según tu zona y te avisamos por WhatsApp o correo. Pagas productos + envío juntos en Mi cuenta con Pagar ahora. Preparamos y salimos en cuanto esté pagado." },
  { p:"¿Puedo recoger mi pedido en la farmacia?", r:"Sí. Recoger en sucursal es gratis y el mismo día. Recibirás un mensaje cuando tu pedido esté listo." },
  { p:"¿Cómo funcionan los Puntos FarmaCapital?", r:"Ganas 1 punto por cada $10 de compra. 1 punto equivale a $0.10 de descuento. 100 puntos son $10. Puedes usarlos en farmacia, minisuper y consultorio." },
  { p:"¿Qué hago si necesito un medicamento con receta?", r:textosPolitica().faqReceta },
  { p:"¿Cómo puedo facturar mi compra?", r:"Solicita tu factura CFDI en el mostrador al momento de tu compra o escríbenos a contacto@farmacapital.mx dentro de las 24 horas siguientes." },
  { p:"¿Cuál es la política de devoluciones?", r:"Aceptamos devoluciones dentro de 72 horas si el producto está en perfecto estado y sin abrir. Medicamentos controlados y con receta no tienen devolución. Consulta nuestra política completa." },
  { p:"¿Tienen medicamentos genéricos?", r:"Sí. Tenemos una amplia variedad de genéricos intercambiables certificados por COFEPRIS, con el mismo principio activo que las marcas de patente pero a menor precio." },
  { p:"¿Qué hago si no está en el catálogo?", r:"En catálogo toca «Te lo conseguimos». Anotas lo que buscas y te escribimos por WhatsApp o correo con el costo y la liga de pago. El envío a domicilio tiene costo. Medicamentos controlados solo en mostrador con receta oficial." },
  { p:"¿Qué es un producto «Por encargo»?", r:"Son productos que pedimos por ti y llegan en 24-48 hrs (dermatología, vitaminas, suplementos, proteína y dispositivos médicos). Toca «Consultar»: todavía no publicamos el precio, te lo cotizamos por WhatsApp o correo." },
];

const HORARIOS_DOCTORA = [
  { dia:"Lunes a viernes", horario:"15:00 – 22:30" },
  { dia:"Sábado",          horario:"08:00 – 15:00" },
  { dia:"Domingo",         horario:"Cerrado" },
];
function localISODate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const ptsGana = p => Math.floor(p/10);
const labelPts = n => `${n} ${n===1?"punto":"puntos"} FarmaCapital`;


// ── UI BASE ───────────────────────────────────────────────────
const Btn=({children,onClick,col,outline,sm,full,disabled,style,type="button"})=>(
  <button type={type} onClick={onClick} disabled={disabled} style={{padding:sm?"7px 16px":"12px 24px",borderRadius:10,border:`2px solid ${outline?(col||BRAND.primary):"transparent"}`,background:outline?"transparent":disabled?C.dim:(col||BRAND.primary),color:outline?(col||BRAND.primary):C.white,fontWeight:700,fontSize:sm?13:14,cursor:disabled?"not-allowed":"pointer",fontFamily:"var(--fc-body)",width:full?"100%":undefined,opacity:disabled?.6:1,transition:"all .15s",...style}}>{children}</button>
);
const Tag=({children,col,sm})=>(
  <span style={{background:col+"18",color:col,border:`1px solid ${col}30`,borderRadius:20,padding:sm?"2px 8px":"4px 12px",fontSize:sm?10:12,fontWeight:700,whiteSpace:"nowrap",display:"inline-block"}}>{children}</span>
);
function TiendaIconWell({ Icon, size = 32, well = 64, color = BRAND.primary, radius = 18, mb = 16 }) {
  return (
    <div style={{
      width: well,
      height: well,
      borderRadius: radius,
      background: `${color}10`,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: mb,
      flexShrink: 0,
    }}>
      <Icon size={size} strokeWidth={1.75} color={color} aria-hidden />
    </div>
  );
}
function IconLabel({ Icon, children, color, size = 15, gap = 8, weight }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap, fontWeight: weight }}>
      <Icon size={size} strokeWidth={1.75} color={color} aria-hidden />
      {children}
    </span>
  );
}
const tiendaFieldStyle=(overrides={},invalid=false)=>({
  background:C.white,
  border:`1px solid ${invalid?C.red:C.border}`,
  borderRadius:10,
  color:C.text,
  WebkitTextFillColor:C.text,
  caretColor:C.text,
  colorScheme:"light",
  padding:"11px 14px",
  fontSize:16,
  outline:"none",
  fontFamily:"var(--fc-body)",
  transition:"border-color .2s",
  width:"100%",
  boxSizing:"border-box",
  ...overrides,
});
const Inp=({value,onChange,placeholder,type,style,onKeyDown,onFocus,onBlur,name,autoComplete,className="",invalid=false})=>(
  <input
    className={`farmacapital-field-input ${className}`.trim()}
    name={name}
    autoComplete={autoComplete}
    value={value}
    onChange={onChange}
    placeholder={placeholder}
    type={type||"text"}
    onKeyDown={onKeyDown}
    style={tiendaFieldStyle(style,invalid)}
    onFocus={e=>{onFocus?.(e);e.target.style.borderColor=invalid?C.red:BRAND.primary}}
    onBlur={e=>{onBlur?.(e);e.target.style.borderColor=invalid?C.red:C.border}}
  />
);

// ── POPUP BIENVENIDA ──────────────────────────────────────────
function PopupBienvenida({onClose,setPage,precioConsulta,banner}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 480px)");
  const mobilePopup = useMediaQuery("(max-width: 767px)");
  const pc = Math.round(Number(precioConsulta) || CONSULTA_PRECIO_DEFAULT);
  const hasBannerRow = !!(banner && banner.id != null);
  const modoCompletoPopup =
    hasBannerRow &&
    String(banner.modo_visualizacion || "").trim().toLowerCase() !== "imagen_fondo";

  const tituloRaw = bannerTxt(banner?.titulo);
  const subtituloRaw = bannerTxt(banner?.subtitulo);
  const descripcionRaw = bannerTxt(banner?.descripcion);
  const ctaRaw = bannerTxt(banner?.cta);
  const paginaRaw = bannerTxt(banner?.pagina);

  let titulo;
  let subtitulo;
  let descripcion;
  let cta;
  let ctaPage;
  if (!hasBannerRow) {
    titulo = tituloRaw || "¡Bienvenido a FarmaCapital!";
    subtitulo =
      subtituloRaw ||
      "Regístrate hoy y gana 10 puntos de bienvenida.";
    descripcion =
      descripcionRaw ||
      "Equivalen a $5 de descuento en tu próxima compra.";
    cta = ctaRaw || "Crear mi cuenta gratis";
    ctaPage = paginaRaw || "registro";
  } else {
    titulo = tituloRaw;
    subtitulo = subtituloRaw;
    descripcion = descripcionRaw;
    cta = ctaRaw;
    ctaPage = paginaRaw || "home";
  }

  const showOverlayCopy =
    !modoCompletoPopup &&
    !!(titulo || subtitulo || descripcion);

  const showBullets = !hasBannerRow || !modoCompletoPopup;

  const showPrimaryBtn = !hasBannerRow ? true : !!(cta && paginaRaw);

  const imgUrl = mobilePopup
    ? (bannerTxt(banner?.imagen_url_mobile) || bannerTxt(banner?.imagen_mobile_url) || bannerTxt(banner?.imagen_url))
    : (bannerTxt(banner?.imagen_url) || bannerTxt(banner?.imagen_url_mobile) || bannerTxt(banner?.imagen_mobile_url));

  const imgAlt =
    modoCompletoPopup && !tituloRaw
      ? "FarmaCapital"
      : titulo || "FarmaCapital";

  const overlayTone = modoCompletoPopup && imgUrl
    ? "transparent"
    : imgUrl
      ? "linear-gradient(180deg, rgba(2,6,23,.12), rgba(2,6,23,.42))"
      : "transparent";

  return(
    <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(2,6,23,.62)",backdropFilter:"blur(3px)",zIndex:500,display:"flex",alignItems:"center",justifyContent:"center",padding:16,overflowY:"auto",WebkitOverflowScrolling:"touch",pointerEvents:"auto"}}>
      <div style={{background:C.white,borderRadius:16,maxWidth:mobilePopup?420:640,width:"100%",maxHeight:"90vh",overflowY:"auto",boxShadow:"0 24px 70px rgba(2,6,23,.48)",border:"1px solid rgba(255,255,255,.4)"}}>
        <div style={{background:BRAND.gradient,padding:"28px 20px",textAlign:"center",position:"relative",overflow:"hidden"}}>
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={imgAlt}
              style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",objectPosition:"center center",zIndex:0,filter:"saturate(1.08) contrast(1.05)"}}
            />
          ) : null}
          <div
            style={{
              position:"absolute",
              inset:0,
              background:overlayTone,
              zIndex:1,
              pointerEvents:"none",
            }}
          />
          <div
            aria-hidden
            style={{
              position:"relative",
              width:"100%",
              aspectRatio: mobilePopup ? "1 / 1" : "16 / 9",
              zIndex:1,
              pointerEvents:"none",
            }}
          />
          <button type="button" onClick={(e)=>{ e.stopPropagation(); onClose(); }} aria-label="Cerrar" style={{position:"absolute",top:12,right:16,zIndex:30,background:"rgba(255,255,255,.25)",border:"none",color:C.white,width:36,height:36,borderRadius:"50%",cursor:"pointer",fontSize:18,lineHeight:1,display:"flex",alignItems:"center",justifyContent:"center",padding:0,pointerEvents:"auto",WebkitTapHighlightColor:"transparent"}}>×</button>
          {showOverlayCopy ? (
            <div style={{position:"relative",zIndex:2}}>
              {titulo ? (
                <h2 style={{color:C.white,fontSize:"clamp(18px,4.5vw,22px)",fontWeight:800,fontFamily:"var(--fc-body)",marginBottom:8}}>{titulo}</h2>
              ) : null}
              {(subtitulo || descripcion) ? (
                <p style={{color:"rgba(255,255,255,.98)",fontSize:14,lineHeight:1.6,textShadow:"0 1px 4px rgba(2,6,23,.7)"}}>
                  {subtitulo ? <strong>{subtitulo}</strong> : null}{subtitulo && descripcion ? " — " : ""}{descripcion || ""}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        <div style={{padding:"20px 20px"}}>
          {showBullets ? (
            <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:10,marginBottom:20}}>
              {[["Genéricos desde $10"],["Envío a domicilio"],[`Consulta médica $${pc}`],["Acumula puntos"]].map(([t])=>(
                <div key={t} style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{color:C.mid,fontSize:12}}>{t}</span>
                </div>
              ))}
            </div>
          ) : null}
          {showPrimaryBtn ? (
            <Btn onClick={()=>{onClose();setPage(ctaPage);}} col={BRAND.primary} full>
              {/→\s*$/.test(String(cta || "")) ? cta : `${cta} →`}
            </Btn>
          ) : null}
          <button onClick={onClose} style={{width:"100%",background:"none",border:"none",color:C.dim,fontSize:13,cursor:"pointer",marginTop:showPrimaryBtn?10:0,padding:8}}>Seguir comprando sin cuenta</button>
        </div>
      </div>
    </div>
  );
}

// ── CARRUSEL PRINCIPAL (zona hero) ────────────────────────────
/** Desktop 16:5 (1920×600) · móvil 1:1 (1080×1080). En imagen_completa no superpone título ni oscurece el arte. */
function HeroCarousel({setPage, items, precioConsulta, useStaticPlaceholder=true}){
  const C = useTheme();
  const [idx,setIdx]=useState(0);
  const [pauseAuto,setPauseAuto]=useState(false);
  const esMobile = useMediaQuery("(max-width: 767px)");
  // El contenedor adopta la proporcion real del arte que se carga, en vez
  // de imponer una fija. Asi un banner 16:5, 16:7 o 4:5 entra completo sin
  // que objectFit:cover le recorte los costados.
  const [ratioArte,setRatioArte]=useState(null);

  const banners = items.length
    ? items
    : useStaticPlaceholder
    ? BANNERS.map((b) =>
        b.id === 2 && precioConsulta
          ? {...b, subtitulo:`$${Math.round(Number(precioConsulta)||CONSULTA_PRECIO_DEFAULT)} por consulta`}
          : b
      )
    : [];

  useEffect(()=>{ setIdx(0); },[banners.length]);
  useEffect(()=>{ setRatioArte(null); },[idx,esMobile]);
  useEffect(()=>{
    if(banners.length<=1||pauseAuto) return undefined;
    const t=setInterval(()=>setIdx(i=>(i+1)%banners.length),4000);
    return ()=>clearInterval(t);
  },[banners.length,pauseAuto]);

  if(banners.length===0) return null;

  const b=banners[idx]||BANNERS[0];
  const vid = bannerVideoUrl(b);
  const desktopImg = bannerPublicUrl(b.imagen_url);
  const mobileImg = bannerPublicUrl(b.imagen_url_mobile);
  const imagenFallback = desktopImg || mobileImg;
  const tieneImagen = !!(vid || imagenFallback);

  const modoCompleto =
    (bannerTxt(b.modo_visualizacion)||"imagen_completa")==="imagen_completa" && tieneImagen;

  // Por defecto coincide con el arte que hay hoy en produccion (16:5 en
  // escritorio, 1:1 en movil) para que no haya salto antes de que cargue.
  // Los topes evitan que un archivo con medidas raras deforme el hero.
  const ratioPorDefecto = esMobile ? 1 : 16 / 5;
  const ratioMin = esMobile ? 0.6 : 1.8;
  const ratioMax = esMobile ? 1.3 : 3.6;
  const ratioHero = Math.min(ratioMax, Math.max(ratioMin, Number(ratioArte) || ratioPorDefecto));

  const heroShellSx = {
    position: "relative",
    width: "100%",
    aspectRatio: String(ratioHero),
    height: "auto",
    overflow: "clip",
    background: T.ink,
  };

  const heroMediaSx = {
    width: "100%",
    height: "100%",
    display: "block",
    objectFit: "cover",
    objectPosition: "center center",
  };

  const heroOverlayCopySx = {
    position: "absolute",
    inset: 0,
    background: esMobile
      ? "linear-gradient(to top, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.18) 45%, transparent 70%)"
      : "linear-gradient(90deg, rgba(13,27,42,0.45) 0%, rgba(13,27,42,0.12) 55%, transparent 100%)",
    pointerEvents: "none",
    zIndex: 1,
  };

  // Zona segura: columna izquierda, por encima del 15% inferior que
  // ocupan los indicadores. Antes caia sobre el arte (QR, producto).
  const heroCtaDesktopSx = {
    position: "absolute",
    left: "clamp(20px, 5%, 64px)",
    bottom: "clamp(46px, 17%, 84px)",
    zIndex: 3,
  };

  const heroCtaMobileSx = {
    position: "absolute",
    left: "50%",
    transform: "translateX(-50%)",
    bottom: "clamp(20px, 5%, 36px)",
    zIndex: 3,
    width: "max-content",
    maxWidth: "calc(100% - 32px)",
  };

  const carouselControls = banners.length > 1 && (
    <>
      <div
        role="tablist"
        aria-label="Banners del carrusel"
        onMouseEnter={()=>setPauseAuto(true)}
        onMouseLeave={()=>setPauseAuto(false)}
        style={{
          position:"absolute",
          bottom: esMobile ? 10 : 14,
          left: esMobile ? "50%" : "clamp(16px, 4vw, 48px)",
          transform: esMobile ? "translateX(-50%)" : undefined,
          display:"flex",
          gap:6,
          zIndex:4,
        }}
      >
        {banners.map((_,i)=>(
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i===idx}
            aria-label={`Banner ${i+1}`}
            onClick={(e)=>{ e.stopPropagation(); setIdx(i); }}
            style={{
              width:i===idx?22:8,
              height:8,
              borderRadius:4,
              border:"none",
              background:i===idx?"rgba(255,255,255,.92)":"rgba(255,255,255,.45)",
              cursor:"pointer",
              padding:0,
              boxShadow:"0 1px 2px rgba(0,0,0,.25)",
            }}
          />
        ))}
      </div>
      {[[-1,"‹"],[1,"›"]].map(([d,icon])=>(
        <button
          key={d}
          type="button"
          aria-label={d===-1?"Banner anterior":"Banner siguiente"}
          onClick={(e)=>{ e.stopPropagation(); setIdx(i=>(i+d+banners.length)%banners.length); }}
          onMouseEnter={()=>setPauseAuto(true)}
          onMouseLeave={()=>setPauseAuto(false)}
          style={{
            position:"absolute",
            top:"50%",
            transform:"translateY(-50%)",
            ...(d===-1
              ? { left: esMobile ? 8 : 12 }
              : { right: esMobile ? 8 : 12 }),
            background:"rgba(13,27,42,0.35)",
            border:"1px solid rgba(255,255,255,0.25)",
            color:C.white,
            width:esMobile?30:36,
            height:esMobile?30:36,
            borderRadius:"50%",
            cursor:"pointer",
            fontSize:esMobile?18:22,
            fontWeight:600,
            display:"flex",
            alignItems:"center",
            justifyContent:"center",
            zIndex:4,
            paddingBottom:2,
          }}
        >
          {icon}
        </button>
      ))}
    </>
  );

  const heroCtaBtn = bannerTxt(b.cta) && b.pagina ? (
    <Btn
      onClick={(e)=>{ e.stopPropagation(); setPage(b.pagina); }}
      style={{
        background:BRAND.cta,
        color:"#fff",
        border:"none",
        borderRadius:RADIO.pill,
        fontWeight:700,
        boxShadow:"0 10px 24px -10px rgba(201,69,31,.85)",
        padding: esMobile ? "11px 20px" : "13px 26px",
        fontSize: esMobile ? 14 : 15,
      }}
    >
      {b.cta}
    </Btn>
  ) : null;

  // ── imagen_completa: arte ya incluye copy; solo CTA opcional en zona segura ──
  if (modoCompleto) {
    return (
      <div className="hero-carousel" style={{ position:"relative", width:"100%", overflow:"clip" }}>
        <div
          className="hero-carousel__frame"
          style={heroShellSx}
          onMouseEnter={()=>setPauseAuto(true)}
          onMouseLeave={()=>setPauseAuto(false)}
        >
          <button
            type="button"
            onClick={()=> b.pagina && setPage(b.pagina)}
            aria-label={bannerTxt(b.titulo) || "Ver banner"}
            style={{
              display:"block",
              width:"100%",
              height:"100%",
              border:"none",
              padding:0,
              margin:0,
              cursor: b.pagina ? "pointer" : "default",
              background:"transparent",
              position:"relative",
            }}
          >
            {vid ? (
              <BannerLoopVideo
                src={vid}
                poster={imagenFallback||undefined}
                aria-label={bannerTxt(b.titulo)||"Banner"}
                style={heroMediaSx}
              />
            ) : (
              <HeroBannerPicture
                onRatio={setRatioArte}
                banner={b}
                alt={bannerTxt(b.titulo)||"Banner FarmaCapital"}
                style={heroMediaSx}
              />
            )}
          </button>
          {heroCtaBtn ? (
            <div className="hero-cta" style={esMobile ? heroCtaMobileSx : heroCtaDesktopSx}>
              {heroCtaBtn}
            </div>
          ) : null}
          {carouselControls}
        </div>
      </div>
    );
  }

  // ── imagen_fondo / gradiente: copy superpuesto con overlay moderado ──
  return (
    <div className="hero-carousel" style={{ position:"relative", width:"100%", overflow:"clip" }}>
      <div
        role="presentation"
        onClick={()=> b.pagina && setPage(b.pagina)}
        style={{
          ...heroShellSx,
          cursor: b.pagina ? "pointer" : "default",
          display:"flex",
          flexDirection:"column",
          justifyContent: esMobile ? "flex-end" : "flex-start",
        }}
      >
        {!vid && !tieneImagen ? (
          <div aria-hidden style={{position:"absolute",inset:0,background:b.bg,zIndex:0}}>
            <svg style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:.07}} aria-hidden>
              <defs>
                <pattern id="fc-grid" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                  <circle cx="20" cy="20" r="1.5" fill="white"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#fc-grid)"/>
            </svg>
          </div>
        ) : null}
        {!vid && tieneImagen ? (
          <div style={{ position:"absolute", inset:0, zIndex:0 }}>
            <HeroBannerPicture onRatio={setRatioArte} banner={b} alt="" style={{ ...heroMediaSx, pointerEvents:"none" }} />
          </div>
        ) : null}
        {vid ? (
          <div style={{position:"absolute",inset:0,zIndex:0}}>
            <BannerLoopVideo
              src={vid}
              poster={imagenFallback||undefined}
              aria-label={bannerTxt(b.titulo)||"Banner"}
              style={heroMediaSx}
            />
          </div>
        ) : null}

        {tieneImagen ? <div aria-hidden style={heroOverlayCopySx} /> : null}

        {esMobile ? (
          <div style={{ position:"relative", zIndex:2, padding:"16px 16px 52px", textAlign:"center" }}>
            {bannerTxt(b.titulo) ? (
              <h2 style={{
                color:"#fff", fontSize:"clamp(20px, 5vw, 26px)", fontWeight:800,
                margin:"0 0 6px", lineHeight:1.2, textShadow:"0 2px 8px rgba(0,0,0,.55)",
              }}>{b.titulo}</h2>
            ) : null}
            {bannerTxt(b.subtitulo) ? (
              <div style={{
                color:"rgba(255,255,255,.9)", fontSize:"clamp(10px, 2.5vw, 12px)",
                letterSpacing:1.5, textTransform:"uppercase", marginBottom:14, fontWeight:600,
                textShadow:"0 1px 3px rgba(0,0,0,.45)",
              }}>{b.subtitulo}</div>
            ) : null}
            {heroCtaBtn}
          </div>
        ) : (
          <>
            <div style={{ position:"relative", zIndex:2, padding:"clamp(20px, 4vw, 32px) clamp(16px, 4vw, 48px) 0", maxWidth:"58%" }}>
              {bannerTxt(b.titulo) ? (
                <h2 style={{
                  color:"#fff", fontSize:"clamp(24px, 3.5vw, 36px)", fontWeight:800,
                  margin:"0 0 8px", lineHeight:1.15, textShadow:"0 2px 8px rgba(0,0,0,.55)",
                }}>{b.titulo}</h2>
              ) : null}
              {bannerTxt(b.subtitulo) ? (
                <div style={{
                  color:"rgba(255,255,255,.9)", fontSize:"clamp(11px, 1.4vw, 14px)",
                  letterSpacing:1.8, textTransform:"uppercase", fontWeight:600,
                  textShadow:"0 1px 3px rgba(0,0,0,.45)",
                }}>{b.subtitulo}</div>
              ) : null}
            </div>
            {heroCtaBtn ? (
              <div style={heroCtaDesktopSx}>{heroCtaBtn}</div>
            ) : null}
          </>
        )}
        {carouselControls}
      </div>
    </div>
  );
}

// ── FRANJA: tarjetas anchas (zona strip) ─────────────────────
function HomeBannersStrip({setPage, items}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const narrowImg = useNarrowForBannerImage();
  if(!items?.length) return null;
  return(
    <div style={{background:"linear-gradient(180deg,#F1E8DD,#F4ECE2)",borderBottom:`1px solid ${C.border}`,padding:"16px 12px"}}>
      <div style={{maxWidth:1200,margin:"0 auto",display:"flex",gap:12,flexWrap:"wrap",justifyContent:"center"}}>
        {items.map((b,i)=>{
          const vid = bannerVideoUrl(b);
          const imgUrl = bannerVisualUrl(b, narrowImg);
          const modo = b.modo_visualizacion === "imagen_fondo" ? "imagen_fondo" : "imagen_completa";
          const soloImg = modo === "imagen_completa" && (!!vid || !!imgUrl);
          const stripHasCopy = !!(b.titulo||b.subtitulo||b.descripcion||b.cta);
          if (soloImg) {
            return (
              <button
                key={`strip-${b.id ?? i}-${i}`}
                type="button"
                onClick={()=>setPage(b.pagina)}
                style={{
                  flex:"1 1 min(100%,280px)",
                  maxWidth:420,
                  minWidth:0,
                  width:"100%",
                  padding:0,
                  border:"none",
                  borderRadius:14,
                  overflow:"hidden",
                  cursor:"pointer",
                  background:"#001534",
                  boxShadow:"0 4px 20px rgba(15,45,110,.12)",
                  transition:"transform .15s, box-shadow .15s",
                  display:"block",
                }}
                onMouseEnter={e=>{ e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="0 8px 28px rgba(15,45,110,.2)"; }}
                onMouseLeave={e=>{ e.currentTarget.style.transform="none"; e.currentTarget.style.boxShadow="0 4px 20px rgba(15,45,110,.12)"; }}
              >
                {vid ? (
                  <BannerLoopVideo
                    src={vid}
                    poster={imgUrl || undefined}
                    aria-label={bannerTxt(b.titulo) || "Banner"}
                    style={{
                      width:"100%",
                      height:"auto",
                      display:"block",
                      maxHeight:220,
                      objectFit:"contain",
                    }}
                  />
                ) : (
                  <img
                    src={imgUrl}
                    alt={bannerTxt(b.titulo)||""}
                    decoding="async"
                    style={{
                      width:"100%",
                      height:"auto",
                      display:"block",
                      maxHeight:220,
                      objectFit:"contain",
                    }}
                  />
                )}
              </button>
            );
          }
          return(
          <button
            key={`strip-${b.id ?? i}-${i}`}
            type="button"
            onClick={()=>setPage(b.pagina)}
            style={{
              position:"relative",
              overflow:"hidden",
              flex:"1 1 min(100%,280px)",maxWidth:420,minWidth:0,width:"100%",textAlign:"left",cursor:"pointer",border:"none",borderRadius:14,
              background:(vid||imgUrl)?"#001534":b.bg,
              color:"#fff",padding:(vid||imgUrl)?0:"16px 18px",boxShadow:"0 4px 20px rgba(15,45,110,.12)",
              display:"flex",alignItems:(vid||imgUrl)?"stretch":"center",gap:(vid||imgUrl)?0:14,
              transition:"transform .15s, box-shadow .15s",
            }}
            onMouseEnter={e=>{ e.currentTarget.style.transform="translateY(-2px)"; e.currentTarget.style.boxShadow="0 8px 28px rgba(15,45,110,.2)"; }}
            onMouseLeave={e=>{ e.currentTarget.style.transform="none"; e.currentTarget.style.boxShadow="0 4px 20px rgba(15,45,110,.12)"; }}
          >
            {(vid||imgUrl) ? (
              stripHasCopy ? (
              <>
                <div style={{
                  width:stack?"36%":"40%",
                  maxWidth:176,
                  flexShrink:0,
                  background:"#001534",
                  display:"flex",
                  alignItems:"center",
                  justifyContent:"center",
                  padding:"10px 8px",
                }}>
                  {vid ? (
                    <BannerLoopVideo
                      src={vid}
                      poster={imgUrl || undefined}
                      aria-label={bannerTxt(b.titulo)||""}
                      style={{
                        width:"100%",
                        height:"auto",
                        display:"block",
                        objectFit:"contain",
                        maxHeight:124,
                      }}
                    />
                  ) : (
                    <img
                      src={imgUrl}
                      alt=""
                      decoding="async"
                      style={{
                        width:"100%",
                        height:"auto",
                        display:"block",
                        objectFit:"contain",
                        maxHeight:124,
                      }}
                    />
                  )}
                </div>
                <div style={{
                  flex:1,
                  minWidth:0,
                  padding:"14px 16px",
                  display:"flex",
                  flexDirection:"column",
                  justifyContent:"center",
                  background:"linear-gradient(90deg,rgba(15,23,42,.95),rgba(30,58,138,.82))",
                }}>
                  {b.titulo?<div style={{fontWeight:800,fontSize:"clamp(14px,3.5vw,16px)",lineHeight:1.25,marginBottom:4}}>{b.titulo}</div>:null}
                  {(b.subtitulo||b.descripcion)?<div style={{fontSize:12,opacity:.92,lineHeight:1.35}}>{b.subtitulo||b.descripcion?.slice(0,80)}{(b.descripcion?.length>80?"…":"")}</div>:null}
                  {b.cta?<div style={{fontSize:11,fontWeight:700,marginTop:8,opacity:.95}}>{b.cta} →</div>:null}
                </div>
              </>
              ) : (
                <div style={{width:"100%",background:"#001534",display:"flex",alignItems:"center",justifyContent:"center",padding:"10px 8px"}}>
                  {vid ? (
                    <BannerLoopVideo
                      src={vid}
                      poster={imgUrl || undefined}
                      aria-label={bannerTxt(b.titulo)||"Banner"}
                      style={{
                        width:"100%",
                        height:"auto",
                        display:"block",
                        objectFit:"contain",
                        maxHeight:140,
                      }}
                  />
                  ) : (
                    <img
                      src={imgUrl}
                      alt=""
                      decoding="async"
                      style={{
                        width:"100%",
                        height:"auto",
                        display:"block",
                        objectFit:"contain",
                        maxHeight:140,
                      }}
                    />
                  )}
                </div>
              )
            ) : (
              <>
                <div style={{flex:1,minWidth:0}}>
                  {b.titulo?<div style={{fontWeight:800,fontSize:"clamp(14px,3.5vw,16px)",lineHeight:1.25,marginBottom:4}}>{b.titulo}</div>:null}
                  {(b.subtitulo||b.descripcion)?<div style={{fontSize:12,opacity:.9,lineHeight:1.35}}>{b.subtitulo||b.descripcion?.slice(0,80)}{(b.descripcion?.length>80?"…":"")}</div>:null}
                  {b.cta?<div style={{fontSize:11,fontWeight:700,marginTop:8,opacity:.95}}>{b.cta} →</div>:null}
                </div>
              </>
            )}
          </button>
        );})}
      </div>
    </div>
  );
}

// ── MOSAICO: rejilla compacta (zona tile) ─────────────────────
function HomeBannersTiles({setPage, items, stack}){
  const C = useTheme();
  const narrowImg = useNarrowForBannerImage();
  if(!items?.length) return null;
  return(
    <div style={{maxWidth:1200,margin:"0 auto",padding:"0 12px 20px"}}>
      <div style={{
        display:"grid",
        gridTemplateColumns:stack?"repeat(2, 1fr)":"repeat(auto-fill, minmax(min(100%, 200px), 1fr))",
        gap:12,
      }}>
        {items.map((b,i)=>{
          const vid = bannerVideoUrl(b);
          const imgUrl = bannerVisualUrl(b, narrowImg);
          const modo = b.modo_visualizacion === "imagen_fondo" ? "imagen_fondo" : "imagen_completa";
          const soloImg = modo === "imagen_completa" && (!!vid || !!imgUrl);
          const tileHasCopy = !!(b.titulo||b.subtitulo||b.cta);
          if (soloImg) {
            return (
              <button
                key={`tile-${b.id ?? i}-${i}`}
                type="button"
                onClick={()=>setPage(b.pagina)}
                style={{
                  position:"relative",
                  overflow:"hidden",
                  textAlign:"center",
                  cursor:"pointer",
                  border:`1px solid ${C.border}`,
                  borderRadius:14,
                  background:"#001534",
                  color:"#fff",
                  padding:0,
                  minHeight:120,
                  display:"flex",
                  alignItems:"center",
                  justifyContent:"center",
                  boxShadow:"0 2px 12px rgba(0,0,0,.06)",
                  transition:"transform .15s",
                }}
                onMouseEnter={e=>{ e.currentTarget.style.transform="translateY(-2px)"; }}
                onMouseLeave={e=>{ e.currentTarget.style.transform="none"; }}
              >
                {vid ? (
                  <BannerLoopVideo
                    src={vid}
                    poster={imgUrl || undefined}
                    aria-label={bannerTxt(b.titulo)||""}
                    style={{
                      width:"100%",
                      height:"auto",
                      display:"block",
                      maxHeight:200,
                      objectFit:"contain",
                    }}
                  />
                ) : (
                  <img
                    src={imgUrl}
                    alt={bannerTxt(b.titulo)||""}
                    decoding="async"
                    style={{
                      width:"100%",
                      height:"auto",
                      display:"block",
                      maxHeight:200,
                      objectFit:"contain",
                    }}
                  />
                )}
              </button>
            );
          }
          return(
          <button
            key={`tile-${b.id ?? i}-${i}`}
            type="button"
            onClick={()=>setPage(b.pagina)}
            style={{
              position:"relative",
              overflow:"hidden",
              textAlign:"left",cursor:"pointer",border:`1px solid ${C.border}`,borderRadius:14,
              background:(vid||imgUrl)?"#001534":b.bg,
              color:"#fff",padding:(vid||imgUrl)?0:16,minHeight:(vid||imgUrl)?undefined:120,
              display:"flex",flexDirection:"column",justifyContent:(vid||imgUrl)?"flex-start":"space-between",gap:(vid||imgUrl)?0:8,
              boxShadow:"0 2px 12px rgba(0,0,0,.06)",transition:"transform .15s",
            }}
            onMouseEnter={e=>{ e.currentTarget.style.transform="translateY(-2px)"; }}
            onMouseLeave={e=>{ e.currentTarget.style.transform="none"; }}
          >
            {(vid||imgUrl) ? (
              <div style={{position:"relative",width:"100%",background:"#001534"}}>
                {vid ? (
                  <BannerLoopVideo
                    src={vid}
                    poster={imgUrl || undefined}
                    aria-label={bannerTxt(b.titulo)||""}
                    style={{
                      width:"100%",
                      height:"auto",
                      display:"block",
                      verticalAlign:"top",
                      objectFit:"contain",
                      maxHeight:stack?200:260,
                    }}
                  />
                ) : (
                  <img
                    src={imgUrl}
                    alt=""
                    decoding="async"
                    style={{
                      width:"100%",
                      height:"auto",
                      display:"block",
                      verticalAlign:"top",
                      objectFit:"contain",
                      maxHeight:stack?200:260,
                    }}
                  />
                )}
                {tileHasCopy ? (
                <>
                <div aria-hidden style={{
                  position:"absolute",
                  inset:0,
                  background:"linear-gradient(180deg,rgba(0,0,0,.12),rgba(0,0,0,.78))",
                  pointerEvents:"none",
                }} />
                <div style={{
                  position:"absolute",
                  left:0,
                  right:0,
                  bottom:0,
                  padding:"12px 14px",
                  zIndex:1,
                  display:"flex",
                  flexDirection:"column",
                  gap:5,
                }}>
                  {b.titulo?<div style={{fontWeight:800,fontSize:14,lineHeight:1.25}}>{b.titulo}</div>:null}
                  {b.subtitulo?<div style={{fontSize:11,opacity:.95,lineHeight:1.3}}>{b.subtitulo}</div>:null}
                  {b.cta?<div style={{fontSize:11,fontWeight:700}}>{b.cta} →</div>:null}
                </div>
                </>
                ) : null}
              </div>
            ) : (
              <>
                <div>
                  {b.titulo?<div style={{fontWeight:800,fontSize:14,lineHeight:1.25}}>{b.titulo}</div>:null}
                  {b.subtitulo&&<div style={{fontSize:11,opacity:.9,marginTop:4,lineHeight:1.3}}>{b.subtitulo}</div>}
                </div>
                {b.cta?<div style={{fontSize:11,fontWeight:700}}>{b.cta} →</div>:null}
              </>
            )}
          </button>
        );})}
      </div>
    </div>
  );
}

// ── MENU LATERAL TIENDA ───────────────────────────────────────
function MenuTienda({ abierto, onClose, setPage, usuario, onLogout }) {
  const C = useTheme();
  useEffect(() => {
    if (!abierto) return undefined;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, onClose]);

  if (!abierto) return null;

  const ahora = new Date();
  const hora = ahora.getHours();

  let estaAbierto = false;
  let horaCierre = "";
  let horarioHoy = "";

  // Mismo horario los siete días. Los minutos importan: cerramos 22:30, no 22:00.
  const minutosAhora = hora * 60 + ahora.getMinutes();
  estaAbierto = minutosAhora >= 8 * 60 && minutosAhora < 22 * 60 + 30;
  horaCierre  = HORARIO_FARMACIA.cierre;
  horarioHoy  = `${HORARIO_FARMACIA.apertura} - ${HORARIO_FARMACIA.cierre}`;

  const navItems = [
    { icon: ShoppingCart, label: "Inicio", page: "home" },
    { icon: Pill, label: "Catálogo", page: "catalogo" },
    { icon: TagIcon, label: "Promociones", page: "promo" },
    { icon: Stethoscope, label: "Consulta médica", page: "cita" },
    { icon: Star, label: "Puntos FarmaCapital", page: "puntos" },
    ...(usuario ? [{ icon: User, label: "Mi cuenta", page: "cuenta" }] : []),
  ];

  const ayudaItems = [
    { icon: HelpCircle, label: "Preguntas frecuentes", page: "faq" },
    { icon: FileText, label: "Política de envíos", page: "envios" },
    { icon: FileText, label: "Política de privacidad", page: "privacidad" },
    { icon: FileText, label: "Términos y condiciones", page: "terminos" },
  ];

  const handleNav = (page) => {
    if (page === "cita") navigateToCita(setPage);
    else if (page === "catalogo") setPage("catalogo", { rx: false });
    else setPage(page);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0,
        background: "rgba(15,23,42,.5)",
        zIndex: 1000,
        display: "flex", justifyContent: "flex-end",
      }}
    >
      <div
        id="fc-menu-tienda"
        role="dialog"
        aria-modal="true"
        aria-label="Menú de la tienda"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
        style={{
          background: C.card,
          width: "min(420px, 100vw)",
          height: "100vh",
          overflowY: "auto",
          boxShadow: "-8px 0 32px rgba(0,0,0,.2)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{
          padding: "20px 24px 16px",
          borderBottom: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
        }}>
          <div>
            <div style={{
              fontSize: 18, fontWeight: 800, color: C.text,
              marginBottom: 2,
            }}>
              {usuario ? `Hola, ${primerNombre(usuario.nombre || "Cliente")}` : "Hola, ¿qué buscas?"}
            </div>
            <div style={{
              fontSize: 12, color: C.textMid,
              display: "flex", alignItems: "center", gap: 6,
            }}>
              <span style={{
                width: 8, height: 8, borderRadius: "50%",
                background: estaAbierto ? "#02A158" : "#ff3d5a",
              }}/>
              {estaAbierto ? `Abierto · cierra a las ${horaCierre}` : "Cerrado ahora"}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú"
            style={{
              background: C.bg, border: "none",
              width: 36, height: 36, borderRadius: "50%",
              cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <X size={20} color={C.textMid} />
          </button>
        </div>

        {!usuario && (
          <div style={{padding: "16px 24px", borderBottom: `1px solid ${C.border}`}}>
            <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8}}>
              <EnlaceTienda
                href={pageIdToTiendaPath("registro")}
                onNavigate={() => handleNav("registro")}
                style={{
                  padding: "12px 8px",
                  borderRadius: 10,
                  border: "none",
                  background: BRAND.accent,
                  color: "#fff",
                  fontWeight: 700, fontSize: 14,
                  cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  textDecoration: "none",
                }}
              >
                <UserPlus size={16}/>
                Crear cuenta
              </EnlaceTienda>
              <EnlaceTienda
                href={pageIdToTiendaPath("login")}
                onNavigate={() => handleNav("login")}
                style={{
                  padding: "12px 8px",
                  borderRadius: 10,
                  border: `1.5px solid ${BRAND.primary}`,
                  background: "transparent",
                  color: BRAND.primary,
                  fontWeight: 700, fontSize: 14,
                  cursor: "pointer",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                  textDecoration: "none",
                }}
              >
                <LogIn size={16}/>
                Iniciar sesión
              </EnlaceTienda>
            </div>
          </div>
        )}

        <div style={{padding: "16px 0"}}>
          <div style={{
            padding: "0 24px 8px",
            fontSize: 11, fontWeight: 800, letterSpacing: 1.5,
            color: C.textDim, textTransform: "uppercase",
          }}>
            Explora
          </div>
          {navItems.map((item) => (
            <EnlaceTienda
              key={item.page}
              href={pageIdToTiendaPath(item.page)}
              onNavigate={() => handleNav(item.page)}
              style={{
                width: "100%",
                padding: "12px 24px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 14,
                color: C.text,
                fontSize: 15,
                fontWeight: 600,
                textAlign: "left",
                transition: "background .15s",
                textDecoration: "none",
                boxSizing: "border-box",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = C.bg; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <item.icon size={20} color={BRAND.primary}/>
              <span style={{flex: 1}}>{item.label}</span>
              <ChevronRight size={16} color={C.textDim}/>
            </EnlaceTienda>
          ))}
          {SECCIONES_VITRINA.map((sec) => (
            <EnlaceTienda
              key={sec.id}
              href={pageIdToTiendaPath("catalogo", { seccion: sec.nombre })}
              onNavigate={() => { irASeccionVitrina(setPage, sec.nombre); onClose(); }}
              style={{
                width: "100%",
                padding: "10px 24px 10px 58px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                color: C.textMid,
                fontSize: 14,
                fontWeight: 600,
                textAlign: "left",
                textDecoration: "none",
                boxSizing: "border-box",
              }}
            >
              {sec.nombre}
            </EnlaceTienda>
          ))}
        </div>

        <div style={{
          padding: "16px 24px",
          borderTop: `1px solid ${C.border}`,
          background: C.bg,
        }}>
          <div style={{
            fontSize: 11, fontWeight: 800, letterSpacing: 1.5,
            color: C.textDim, textTransform: "uppercase",
            marginBottom: 12,
          }}>
            Información
          </div>

          <div style={{display: "flex", gap: 12, marginBottom: 14}}>
            <MapPin size={18} color={BRAND.primary} style={{flexShrink: 0, marginTop: 2}}/>
            <a
              href={CONTACTO.maps_url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <div style={{fontSize: 14, fontWeight: 700, color: C.text}}>
                Iztapalapa, CDMX
              </div>
              <div style={{fontSize: 12, color: BRAND.primary, lineHeight: 1.4, fontWeight: 600}}>
                {CONTACTO.direccion} · Ver en Google Maps →
              </div>
            </a>
          </div>

          <div style={{display: "flex", gap: 12, marginBottom: 14}}>
            <Clock size={18} color={BRAND.primary} style={{flexShrink: 0, marginTop: 2}}/>
            <div>
              <div style={{fontSize: 14, fontWeight: 700, color: C.text}}>
                Hoy: {horarioHoy}
              </div>
              <div style={{fontSize: 12, color: C.textMid, lineHeight: 1.6}}>
                Todos los días, incluidos sábados y domingos
              </div>
            </div>
          </div>

          <a
            href={CONTACTO.whatsapp_link}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "10px 12px",
              borderRadius: 8,
              background: "#25D36612",
              border: "1px solid #25D36630",
              textDecoration: "none",
              marginBottom: 8,
            }}
          >
            <Phone size={18} color="#25D366"/>
            <div style={{flex: 1}}>
              <div style={{fontSize: 13, fontWeight: 700, color: "#25D366"}}>
                WhatsApp
              </div>
              <div style={{fontSize: 12, color: C.textMid}}>
                {CONTACTO.whatsapp_display} · Hablar con nosotros
              </div>
            </div>
            <ChevronRight size={16} color="#25D366"/>
          </a>

          <a
            href="mailto:contacto@farmacapital.mx"
            style={{
              display: "flex", alignItems: "center", gap: 12,
              padding: "10px 12px",
              borderRadius: 8,
              background: BRAND.primary + "10",
              border: `1px solid ${BRAND.primary}30`,
              textDecoration: "none",
            }}
          >
            <Mail size={18} color={BRAND.primary}/>
            <div style={{flex: 1}}>
              <div style={{fontSize: 13, fontWeight: 700, color: BRAND.primary}}>
                Email
              </div>
              <div style={{fontSize: 12, color: C.textMid}}>
                contacto@farmacapital.mx
              </div>
            </div>
            <ChevronRight size={16} color={BRAND.primary}/>
          </a>
        </div>

        <div style={{padding: "16px 0"}}>
          <div style={{
            padding: "0 24px 8px",
            fontSize: 11, fontWeight: 800, letterSpacing: 1.5,
            color: C.textDim, textTransform: "uppercase",
          }}>
            Ayuda
          </div>
          {ayudaItems.map((item) => (
            <EnlaceTienda
              key={item.page}
              href={pageIdToTiendaPath(item.page)}
              onNavigate={() => handleNav(item.page)}
              style={{
                width: "100%",
                padding: "10px 24px",
                background: "transparent",
                border: "none",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 14,
                color: C.textMid,
                fontSize: 13,
                textAlign: "left",
                transition: "background .15s",
                textDecoration: "none",
                boxSizing: "border-box",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = C.bg; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
            >
              <item.icon size={16} color={C.textDim}/>
              <span>{item.label}</span>
            </EnlaceTienda>
          ))}
        </div>

        {usuario && (
          <div style={{
            padding: "16px 24px",
            borderTop: `1px solid ${C.border}`,
          }}>
            <button
              type="button"
              onClick={() => { onLogout?.(); onClose(); }}
              style={{
                width: "100%", padding: 12,
                borderRadius: 10,
                border: `1px solid ${C.border}`,
                background: "transparent",
                color: "#ff3d5a",
                fontWeight: 700, fontSize: 14,
                cursor: "pointer",
              }}
            >
              Cerrar sesión
            </button>
          </div>
        )}

        <div style={{
          marginTop: "auto",
          padding: "20px 24px",
          background: C.bg,
          borderTop: `1px solid ${C.border}`,
        }}>
          <div style={{display: "flex", alignItems: "center", gap: 8, marginBottom: 8}}>
            <Logo size={24}/>
            <span style={{fontSize: 11, color: C.textDim}}>
              © 2026 FarmaCapital
            </span>
          </div>
          <div style={{fontSize: 10, color: C.textDim, lineHeight: 1.4}}>
            Todos los derechos reservados.<br/>
            Aviso COFEPRIS: las imágenes de productos son referenciales.
          </div>
        </div>
      </div>
    </div>
  );
}

// ── HEADER ────────────────────────────────────────────────────

/** Publica la altura de un nodo como variable CSS (header / buscador sticky). */
function useCssVarHeight(ref, cssVar, enabled = true) {
  useEffect(() => {
    if (!enabled) {
      document.documentElement.style.removeProperty(cssVar);
      return undefined;
    }
    const el = ref.current;
    if (!el) return undefined;
    const apply = () => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h > 0) document.documentElement.style.setProperty(cssVar, `${h}px`);
    };
    apply();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(apply) : null;
    ro?.observe(el);
    window.addEventListener("resize", apply);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", apply);
      document.documentElement.style.removeProperty(cssVar);
    };
  }, [cssVar, enabled]);
}

function Header({page,setPage,cart,user,setUser,busqHero,setBusqHero,productos,setProdDetalle}){
  const C = useTheme();
  const stackHeader = useMediaQuery("(max-width: 768px)");
  const [menuOpen, setMenuOpen] = useState(false);
  const [busqFocus, setBusqFocus] = useState(false);
  const searchInputRef = useRef(null);
  const headerStickyRef = useRef(null);
  useCssVarHeight(headerStickyRef, "--fc-header-h");
  const n=cart.reduce((a,c)=>a+c.qty,0);
  const mostrarBuscador = page === "carrito";
  const poolHeader = useMemo(() => poolCatalogoTienda(productos || []), [productos]);
  const headerSuggestions = useMemo(
    () => (busqFocus && String(busqHero || "").trim().length >= 2
      ? tiendaCatalogSearchSuggestions(poolHeader, busqHero, { limit: 8 })
      : []),
    [poolHeader, busqHero, busqFocus]
  );

  useEffect(()=>{ setMenuOpen(false); }, [page]);

  const irACatalogoBusqueda = () => {
    const q = String(busqHero || "").trim();
    setBusqFocus(false);
    try { if (q) sessionStorage.setItem("farmacapital_busq", q); } catch (_) { /* noop */ }
    setPage("catalogo", { catalogoScroll: "results" });
    requestAnimationFrame(() => {
      document.getElementById("farmacapital-catalogo-resultados")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const go = (id) => {
    setMenuOpen(false);
    setPage(id);
  };

  const logout = async () => {
    const tok = getClienteToken();
    if (tok) { try { await supabase.rpc("logout_cliente", { p_session_token: tok }); } catch(e){} }
    clearClienteSession();
    setUser(null);
    setMenuOpen(false);
    setPage("home");
  };

  return(
    <>
      <div ref={headerStickyRef} className="farmacapital-header-sticky" style={{position:"sticky",top:0,zIndex:50}}>
      <header data-brand-surface="dark" style={{
        background:BRAND.primary,
        borderBottom:"none",
        padding:"10px 16px",
        paddingLeft:"max(16px, env(safe-area-inset-left, 0px))",
        paddingRight:"max(16px, env(safe-area-inset-right, 0px))",
        paddingTop:"max(10px, env(safe-area-inset-top, 0px))",
        display:"flex",
        alignItems:"center",
        justifyContent:"space-between",
        gap:12,
      }}>
        <button
          type="button"
          onClick={()=>{ setMenuOpen(false); setPage("home"); }}
          style={{
            background:"none",border:"none",padding:0,
            cursor:"pointer",display:"flex",alignItems:"center",gap:8,
          }}
          aria-label="Inicio FarmaCapital"
        >
          <Logo size={40} />
        </button>

        <div className="farmacapital-header-info-desktop" style={{
          display:"none",
          alignItems:"center",gap:16,fontSize:12,color:"rgba(255,255,255,.7)",flex:"1 1 auto",
          justifyContent:"center",minWidth:0,
        }}>
          <span>Iztapalapa, CDMX</span>
          <span>Abierto hasta {HORARIO_FARMACIA.cierre}</span>
        </div>

        <div style={{display:"flex",alignItems:"center",gap:8,flexShrink:0}}>
          {mostrarBuscador && (
            <button
              type="button"
              aria-label="Buscar producto"
              onClick={() => searchInputRef.current?.focus()}
              style={{
                background:"rgba(255,255,255,.15)",
                border:"none",padding:8,borderRadius:8,
                cursor:"pointer",
                display:"flex",alignItems:"center",justifyContent:"center",
              }}
            >
              <Search size={22} color="#fff"/>
            </button>
          )}
          <button
            type="button"
            aria-label="Ir al carrito"
            onClick={()=>setPage("carrito")}
            style={{
              background:n>0?"rgba(255,255,255,.15)":"transparent",
              border:"none",padding:8,borderRadius:8,
              cursor:"pointer",position:"relative",
              display:"flex",alignItems:"center",justifyContent:"center",
            }}
          >
            <ShoppingCart size={22} color="#fff"/>
            {n>0&&(
              <span style={{
                position:"absolute",top:0,right:0,
                background:BRAND.accent,color:"#fff",
                fontSize:10,fontWeight:800,
                minWidth:18,height:18,borderRadius:9,
                display:"flex",alignItems:"center",justifyContent:"center",
                padding:"0 5px",
              }}>{n}</span>
            )}
          </button>
          <button
            type="button"
            aria-label={menuOpen?"Cerrar menú":"Abrir menú"}
            aria-expanded={menuOpen}
            onClick={()=>setMenuOpen((o)=>!o)}
            style={{
              background:"rgba(255,255,255,.12)",border:"1px solid rgba(255,255,255,.2)",
              padding:8,borderRadius:8,cursor:"pointer",
              display:"flex",alignItems:"center",justifyContent:"center",
            }}
          >
            <Menu size={22} color="#fff"/>
          </button>
        </div>
      </header>
      <AvisoEnvioPorPagar user={user} setPage={setPage} />
      {mostrarBuscador && (
        <div style={{
          background:"#fff",
          borderBottom:`1px solid ${C.border}`,
          padding:"10px 16px",
          paddingLeft:"max(16px, env(safe-area-inset-left, 0px))",
          paddingRight:"max(16px, env(safe-area-inset-right, 0px))",
        }}>
          <TiendaBusquedaBar
            compact
            showCita={false}
            showCatalogo={false}
            showConseguir={false}
            inputRef={searchInputRef}
            stack={stackHeader}
            value={busqHero || ""}
            onChange={(e) => {
              const v = e.target.value;
              setBusqHero?.(v);
              try { if (v.trim()) sessionStorage.setItem("farmacapital_busq", v); } catch (_) { /* noop */ }
            }}
            onFocus={() => setBusqFocus(true)}
            onBlur={() => setTimeout(() => setBusqFocus(false), 280)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                irACatalogoBusqueda();
              }
              if (e.key === "Escape") setBusqFocus(false);
            }}
            placeholder="Buscar para agregar al carrito…"
            suggestions={headerSuggestions}
            productos={productos || []}
            onPickSuggestion={(row) => {
              if (!row) return;
              setProdDetalle?.(row);
              setBusqFocus(false);
              setPage("detalle", { productId: row.id });
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            setPage={setPage}
          />
        </div>
      )}
      </div>

      <MenuTienda
        abierto={menuOpen}
        onClose={() => setMenuOpen(false)}
        setPage={setPage}
        usuario={user}
        onLogout={logout}
      />

      <style>{`
        @media (min-width: 768px) {
          .farmacapital-header-info-desktop { display: flex !important; }
        }
      `}</style>
    </>
  );
}

// ── PRODUCT CARD ──────────────────────────────────────────────
function ProductCard(props){
  if (tiendaV2Activa()) {
    return <TarjetaProducto prod={props.prod} onClick={props.onClick} />;
  }
  return <ProductCardClasica {...props} />;
}

function ProductCardClasica({prod,addToCart,onClick}){
  const C = useTheme();
  const narrow = useMediaQuery("(max-width: 768px)");
  const [added,setAdded]=useState(false);
  const [imgRota,setImgRota]=useState(false);
  const [fotoIdx,setFotoIdx]=useState(0);
  const promosProd = usePromosProducto(prod?.id);
  const oferta = ofertaDeProducto(prod, promosProd);
  const agotado = productoAgotadoTienda(prod);
  const cta = ctaBajoPedido(prod); // "ordenar" | "encargar" | null
  const d=prod.disponible||(prod.stock>0?"inmediato":"48hrs");
  const placeholderUrl = useContext(TiendaPlaceholderCtx);
  const urlsFotoDe = useUrlsImagenesProducto();
  const urlsFoto = productoTieneFotoInventario(prod) && !fotoGuardadaMandaEnTienda(prod) ? urlsFotoDe(prod?.id) : [];
  const fotoCatalogo = urlsFoto[fotoIdx] || urlsFoto[0] || "";
  const imgSrc = productImageUrl(prod, narrow, placeholderUrl, fotoCatalogo);
  useEffect(() => { setFotoIdx(0); setImgRota(false); }, [prod?.id, urlsFoto.length]);
  useEffect(() => { setImgRota(false); }, [imgSrc]);
  const handleDetailClick = () => { onClick?.(); };
  const handleAddClick = (e) => {
    e.stopPropagation();
    if(cta==="ordenar"){ handleDetailClick(); return; }
    if(agotado)return;
    if(!productoPermitidoEnTiendaFarmaciaWeb(prod)){
      alert(razonBloqueoProductoTiendaFarmacia(prod));
      return;
    }
    if(addToCart(prod)===false) return;
    setAdded(true);
    setTimeout(()=>setAdded(false),1500);
  };
  // width/maxWidth 100%: llena la celda del grid O el hueco de 220px de RecompraStrip.
  // Nunca quitar el wrapper fijo de RecompraStrip: sin él la banda se ve como 1 tarjeta a todo el ancho.
  const recuadroEncargo = cta ? estiloRecuadroConseguir() : null;
  return(
    <div
      data-catalogo-producto={prod?.id != null ? String(prod.id) : undefined}
      style={{
      background: recuadroEncargo ? recuadroEncargo.background : C.white,
      borderRadius:12,
      border: recuadroEncargo ? recuadroEncargo.border : `1px solid ${C.border}`,
      overflow:"clip",
      display:"flex",
      flexDirection:"column",
      width:"100%",
      maxWidth:"100%",
      minWidth:0,
      scrollMarginTop:80,
      cursor:narrow?"default":"pointer",
      opacity:agotado ? 0.42 : 1,
      transition:"border-color .2s, transform .15s, opacity .15s",
    }}
      {...(!narrow ? { onClick: handleDetailClick } : {})}
      onMouseEnter={agotado ? undefined : (e=>{ e.currentTarget.style.borderColor=cta ? CONSEGUIR_UI.amber : BRAND.secondary; e.currentTarget.style.transform="translateY(-2px)"; })}
      onMouseLeave={agotado ? undefined : (e=>{ e.currentTarget.style.borderColor=cta ? CONSEGUIR_UI.border : C.border; e.currentTarget.style.transform="translateY(0)"; })}
    >
      <div
        style={{
          background:"#fff",
          overflow:"clip",
          minHeight:152,
          height:152,
          display:"flex",
          alignItems:"center",
          justifyContent:"center",
          padding:"10px 12px",
          WebkitTapHighlightColor:"transparent",
        }}
      >
        {imgSrc && !imgRota ? (
          <img
            src={tiendaCardImageUrl(imgSrc)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => {
              const siguiente = siguienteIndiceFotoTarjeta(urlsFoto, fotoIdx);
              if (siguiente >= 0) {
                setFotoIdx(siguiente);
                return;
              }
              setImgRota(true);
            }}
            style={{maxWidth:"100%",maxHeight:"100%",width:"auto",height:"auto",objectFit:"contain",display:"block"}}
          />
        ) : (
          <div style={{padding:"24px",display:"flex",alignItems:"center",justifyContent:"center",color:C.dim}}>
            <Package size={44} strokeWidth={1.25} aria-hidden/>
          </div>
        )}
      </div>
      <div
        style={{
          padding:"14px",
          flex:1,
          display:"flex",
          flexDirection:"column",
          WebkitTapHighlightColor:"transparent",
        }}
      >
        <div style={{display:"flex",gap:4,flexWrap:"wrap",marginBottom:8}}>
          {cta
            ? <><Tag col={BRAND.secondary} sm>Bajo pedido</Tag><Tag col="#f59e0b" sm>24-48 hrs</Tag></>
            : agotado
            ? <Tag col={C.red} sm>Agotado</Tag>
            : prod.stock<=3
              ? <Tag col="#f59e0b" sm>Últimas {prod.stock}</Tag>
              : <Tag col={d==="inmediato"?BRAND.accent:"#f59e0b"} sm>{d==="inmediato"?"Hoy":"24-48 hrs"}</Tag>
          }
          {prod.tipo==="generico"&&<Tag col={BRAND.secondary} sm>Genérico</Tag>}
          {politicaProducto(prod).requiereReceta&&<Tag col={C.red} sm>{politicaProducto(prod).etiquetaCorta}</Tag>}
        </div>
        <div style={{color:C.dark,fontWeight:700,fontSize:14,marginBottom:4,lineHeight:1.3,pointerEvents:"none"}}>{nombrePublicoTienda({ nombre: tituloPublicoProducto(prod) }) || prod.nombre}</div>
        <EstrellasDeProducto prod={prod} />
        <div style={{color:C.dim,fontSize:11,marginBottom:8,flex:1}}>{subtituloPublicoTienda(prod)}</div>
        <div style={{marginBottom:10}}>
          {cta === "ordenar"
            ? null
            : <PrecioOferta prod={prod} promos={promosProd} size="sm" />}
          {!oferta.hayOferta && prod.precio_marca ? (
            <div style={{display:"flex",alignItems:"baseline",gap:8,marginTop:4}}>
              <span style={{color:C.dim,fontSize:11,textDecoration:"line-through"}}>{$peso(prod.precio_marca)} marca</span>
            </div>
          ) : null}
          {!oferta.hayOferta && prod.tipo==="generico"&&prod.precio_marca&&<div style={{color:BRAND.accent,fontSize:11,fontWeight:600}}>Ahorras {$peso(prod.precio_marca-prod.precio)} vs marca</div>}
        </div>
        <div style={{color:C.dim,fontSize:10,marginBottom:10}}>{cta === "ordenar" ? "\u00a0" : (cta === "encargar" ? "Precio al ordenar · 24-48 hrs" : `+${labelPts(ptsGana(oferta.oferta))}`)}</div>
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={handleDetailClick} outline col={BRAND.primary} sm style={{flex:1}}>Ver detalle</Btn>
          {cta === "ordenar" ? (
            <Btn onClick={handleAddClick} col={BRAND.primary} sm style={{flex:1}}>{ETIQUETA_CTA_ORDENAR}</Btn>
          ) : cta === "encargar" ? (
            <Btn onClick={handleAddClick} col={added ? BRAND.secondary : COLOR_CTA_ENCARGAR} sm style={{flex:1}}>{added ? "✓ Listo" : ETIQUETA_CTA_ORDENAR}</Btn>
          ) : (
          <Btn onClick={handleAddClick} col={agotado||!productoPermitidoEnTiendaFarmaciaWeb(prod)?"#9A9184":added?BRAND.secondary:BRAND.primary} sm style={{flex:1,opacity:(agotado||!productoPermitidoEnTiendaFarmaciaWeb(prod))?0.6:1,cursor:agotado||!productoPermitidoEnTiendaFarmaciaWeb(prod)?"not-allowed":"pointer"}}>{agotado?"Agotado":!productoPermitidoEnTiendaFarmaciaWeb(prod)?(productoEsCategoriaMinisuperTienda(prod)?"Solo minisuper":"Solo en mostrador"):added?"✓ Listo":"+ Carrito"}</Btn>
          )}
        </div>
      </div>
    </div>
  );
}

// ── DETALLE PRODUCTO ──────────────────────────────────────────
function DetalleProducto({prod,productos,addToCart,setPage,setProdDetalle,busqHero,setBusqHero,loadingFicha=false}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 700px)");
  const narrowSuggest = useMediaQuery("(max-width: 768px)");
  const [busqFocus,setBusqFocus]=useState(false);
  const [added,setAdded]=useState(false);
  const placeholderUrl = useContext(TiendaPlaceholderCtx);
  const fotoCatalogoDe = useImagenesPrincipales();
  const poolCatalogo = useMemo(
    ()=>poolCatalogoTienda(productos),
    [productos]
  );
  const suggestions = useMemo(
    ()=>(busqFocus&&String(busqHero||"").trim().length>=2?tiendaCatalogSearchSuggestions(poolCatalogo,busqHero,{limit:8}):[]),
    [poolCatalogo,busqHero,busqFocus]
  );
  const irACatalogoBusqueda = ()=>{
    const q = String(busqHero||"").trim();
    setBusqFocus(false);
    try { if (q) sessionStorage.setItem("farmacapital_busq", q); } catch (err) { /* ignore */ }
    setPage("catalogo", { catalogoScroll: "results" });
    requestAnimationFrame(()=>{
      document.getElementById("farmacapital-catalogo-resultados")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };
  // Antes del early return: los hooks deben correr en el mismo orden siempre.
  const tieneFotoInventario = productoTieneFotoInventario(prod);
  const mandaFotoGuardada = fotoGuardadaMandaEnTienda(prod);
  const imgSrc = productImageUrl(prod, stack, placeholderUrl, tieneFotoInventario && !mandaFotoGuardada ? fotoCatalogoDe(prod?.id) : "");
  const { imagenes: galeria } = useProductoImagenes(tieneFotoInventario && !mandaFotoGuardada ? prod?.id : null, imgSrc);
  const promosProd = usePromosProducto(prod?.id);
  const oferta = ofertaDeProducto(prod, promosProd);
  const [fichaPub, setFichaPub] = useState(null);
  useEffect(() => {
    if (!prod?.id) {
      setFichaPub(null);
      return undefined;
    }
    let cancelled = false;
    supabase.rpc("tienda_ficha_producto", { p_producto_id: prod.id }).then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        setFichaPub(null);
        return;
      }
      setFichaPub(data || null);
    });
    return () => { cancelled = true; };
  }, [prod?.id]);
  if(!prod) {
    if (loadingFicha) {
      return (
        <div className="fc-body fc-ficha" style={{maxWidth:720,margin:"40px auto",padding:"0 24px"}} aria-busy="true" aria-live="polite">
          <div className="fc-skeleton" style={{height:28,width:"40%",marginBottom:16}} />
          <div className="fc-skeleton" style={{height:220,marginBottom:16}} />
          <div className="fc-skeleton" style={{height:48,width:"55%"}} />
          <p style={{color:C.mid,fontSize:14,marginTop:16}}>Cargando producto…</p>
        </div>
      );
    }
    return (
    <div style={{maxWidth:560,margin:"80px auto",padding:"0 24px",textAlign:"center"}}>
      <h2 style={{color:C.dark,fontSize:22,fontWeight:800,marginBottom:12}}>Este producto ya no está disponible</h2>
      <p style={{color:C.mid,fontSize:14,marginBottom:20,lineHeight:1.5}}>El enlace no corresponde a un producto activo. Vuelve al catálogo para elegir otro.</p>
      <Btn onClick={()=>setPage("catalogo")} col={BRAND.primary}>Ver catálogo</Btn>
    </div>
    );
  }
  const agotado = productoAgotadoTienda(prod);
  const cta = ctaBajoPedido(prod); // "ordenar" | "encargar" | null
  const permitidoWeb = productoPermitidoEnTiendaFarmaciaWeb(prod);
  const irACotizar = () => {
    const nombre = String(prod.nombre || "");
    try { sessionStorage.setItem("farmacapital_busq", nombre); } catch (_) { /* noop */ }
    setBusqHero?.(nombre);
    if (tiendaV2Activa()) {
      setPage("cotizar");
      return;
    }
    try { sessionStorage.setItem(CONSEGUIR_FORM_FLAG, "1"); } catch (_) { /* noop */ }
    setPage("conseguir", { search: nombre });
  };
  const similares = productosSimilaresTienda(prod, productos);
  const d=prod.disponible||(prod.stock>0?"inmediato":"48hrs");
  if (tiendaV2Activa()) {
    const politica = politicaProducto(prod);
    const infoFicha = (
      <FichaProductoEnriquecida
        producto={prod}
        ficha={fichaPub ? { ...fichaPub, estado: "publicado" } : null}
        monografia={fichaPub?.monografia ? { ...fichaPub.monografia, estado: "publicado" } : null}
        whatsappHref={`${CONTACTO.whatsapp_link}?text=${encodeURIComponent(`Hola, tengo dudas sobre ${nombrePublicoTienda({ nombre: tituloPublicoProducto(prod) }) || prod.nombre || "un producto"}`)}`}
        ocultarFichaTecnica
      />
    );
    return (
      <FichaV2
        prod={{ ...prod, nombre: nombrePublicoTienda({ nombre: tituloPublicoProducto(prod) }) || prod.nombre }}
        imagen={imgSrc}
        categoriaLabel={categoriaVitrina(prod) || "Catálogo"}
        precioSlot={cta === "ordenar" ? null : <PrecioOferta prod={prod} promos={promosProd} size="lg" />}
        estadoCompra={{
          agotado,
          permitidoWeb,
          esEncargo: Boolean(cta),
          encargoConPrecio: cta === "encargar",
          textoBloqueo: productoEsCategoriaMinisuperTienda(prod) ? "Solo minisuper" : "Solo en mostrador",
        }}
        requiereReceta={politica.requiereReceta}
        avisoReceta={politica.avisoFicha}
        added={added}
        onAgregar={() => {
          if (agotado) return;
          if (!permitidoWeb) { alert(razonBloqueoProductoTiendaFarmacia(prod)); return; }
          if (addToCart(prod) === false) return;
          setAdded(true); setTimeout(() => setAdded(false), 1500);
        }}
        onComprar={() => {
          if (agotado || !permitidoWeb) return;
          if (addToCart(prod) === false) return;
          setPage("carrito");
        }}
        onCotizar={irACotizar}
        ficha={fichaPub ? { ...fichaPub, estado: "publicado" } : null}
        monografia={fichaPub?.monografia ? { ...fichaPub.monografia, estado: "publicado" } : null}
        infoSlot={infoFicha}
        similares={similares}
        onProducto={(p) => { setProdDetalle(p); window.scrollTo({ top: 0, behavior: "smooth" }); }}
        onAgregarSimilar={addToCart}
        setPage={setPage}
      />
    );
  }
  return(
    <div style={{maxWidth:1100,margin:"0 auto",padding:"clamp(20px, 4vw, 32px) 16px"}}>
      <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:16,marginBottom:20}}>
        <TiendaBusquedaBar
          compact
          value={busqHero||""}
          onChange={(e)=>{
            const v = e.target.value;
            setBusqHero?.(v);
            try { if (v.trim()) sessionStorage.setItem("farmacapital_busq", v); } catch (err) { /* ignore */ }
          }}
          onKeyDown={(e)=>{
            if (e.key === "Enter") {
              e.preventDefault();
              irACatalogoBusqueda();
            }
            if (e.key === "Escape") setBusqFocus(false);
          }}
          onFocus={()=>setBusqFocus(true)}
          onBlur={()=>setTimeout(()=>setBusqFocus(false),280)}
          placeholder="Buscar otro producto (nombre, principio activo o marca…)"
          suggestions={suggestions}
          productos={productos}
          onPickSuggestion={(row)=>{
            if (row){
              setProdDetalle(row);
              setBusqFocus(false);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
          setPage={setPage}
          stack={stack}
        />
        <div style={{display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",marginTop:12}}>
          <Btn sm col={BRAND.primary} onClick={irACatalogoBusqueda}>Ver resultados en catálogo</Btn>
          <span style={{color:C.dim,fontSize:12}}>Enter también abre el catálogo filtrado</span>
        </div>
      </div>
      <button type="button" onClick={()=>{ setProdDetalle(null); setPage("catalogo"); }} style={{background:"none",border:"none",color:BRAND.primary,cursor:"pointer",fontSize:14,fontWeight:700,marginBottom:20,display:"flex",alignItems:"center",gap:6}}>← Volver al catálogo</button>
      <div className="farmacapital-ficha-layout" style={{marginBottom:48,opacity:agotado?0.85:1}}>
        <div>
        <div style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:20,overflow:"hidden",display:"flex",alignItems:"center",justifyContent:"center",minHeight:stack?220:280,padding:stack?16:20,opacity:agotado?0.42:1}}>
          <GaleriaProducto
            imagenes={galeria}
            alt={prod?.nombre || ""}
            maxAlto={stack?360:420}
            iconoVacio={88}
            style={{padding:galeria.length?0:(stack?32:48)}}
          />
        </div>
        <div style={{marginTop:20}}>
          <div style={{display:"flex",gap:8,marginBottom:12,flexWrap:"wrap"}}>
            {cta
              ? <><Tag col={BRAND.secondary}>Bajo pedido</Tag><Tag col="#f59e0b">24-48 hrs</Tag></>
              : agotado
              ? <Tag col={C.red}>Agotado</Tag>
              : <Tag col={d==="inmediato"?BRAND.accent:"#f59e0b"}>{d==="inmediato"?"Disponible hoy":"24-48 hrs"}</Tag>
            }
            {prod.tipo==="generico"&&<Tag col={BRAND.secondary}>Genérico</Tag>}
            {politicaProducto(prod).requiereReceta&&<Tag col={C.red}>{politicaProducto(prod).etiqueta}</Tag>}
            <Tag col={C.mid} sm>{prod.categoria}</Tag>
          </div>
          <h1 style={{color:C.dark,fontSize:"clamp(20px, 5vw, 28px)",fontWeight:800,marginBottom:8,lineHeight:1.25}}>{nombrePublicoTienda({ nombre: tituloPublicoProducto(prod) }) || prod.nombre}</h1>
          <EstrellasDeProducto prod={prod} />
          <ListaResenasPublicas prod={prod} />
          {prod.marca&&<div style={{color:C.mid,fontSize:14,marginBottom:16}}>Marca de referencia: {prod.marca}</div>}
          <div style={{marginBottom:20}}>
            {cta === "ordenar"
              ? null
              : <PrecioOferta prod={prod} promos={promosProd} size="lg" />}
            {!oferta.hayOferta && prod.precio_marca ? (
              <div style={{color:C.dim,fontSize:16,textDecoration:"line-through",marginTop:6}}>{$peso(prod.precio_marca)} marca</div>
            ) : null}
            {!oferta.hayOferta && prod.tipo==="generico"&&prod.precio_marca&&(
              <div style={{background:BRAND.accent+"18",border:`1px solid ${BRAND.accent}30`,borderRadius:8,padding:"8px 12px",marginTop:8,display:"inline-block"}}>
                <span style={{color:BRAND.accent,fontWeight:700}}>Ahorras {$peso(prod.precio_marca-(prod.precio||prod.precio||0))} vs marca</span>
              </div>
            )}
          </div>
          {cta ? null : (
          <div style={{background:"#fef3c7",border:"1px solid #f59e0b30",borderRadius:10,padding:"10px 14px",marginBottom:20}}>
            <div style={{color:"#92400e",fontWeight:700}}>Ganas {labelPts(ptsGana(oferta.oferta))} con esta compra</div>
          </div>
          )}
          {cta && (
            <div style={{background:CONSEGUIR_UI.cream,border:`2px solid ${CONSEGUIR_UI.border}`,borderRadius:10,padding:"12px 14px",marginBottom:16}}>
              <div style={{color:CONSEGUIR_UI.text,fontWeight:800,fontSize:14,marginBottom:4}}>Bajo pedido · 24-48 hrs</div>
              <div style={{color:C.mid,fontSize:13,lineHeight:1.55}}>
                {cta === "encargar"
                  ? "Sin existencias en anaquel. Puedes ordenarlo al precio indicado; apartamos con reserva y te lo conseguimos en 24-48 hrs."
                  : "Disponible bajo pedido en 24-48 hrs. Toca Ordenar y te cotizamos el precio por WhatsApp o correo."}
              </div>
            </div>
          )}
          {descripcionPublicaTienda(prod)&&(
            <div style={{background:C.cardDark,borderRadius:12,padding:16,marginBottom:20}}>
              <div style={{color:C.dark,fontWeight:700,fontSize:14,marginBottom:6}}>Descripción</div>
              <div style={{color:C.mid,fontSize:14,lineHeight:1.7}}>{descripcionPublicaTienda(prod)}</div>
            </div>
          )}
          {politicaProducto(prod).requiereReceta&&(
            <div style={{background:C.red+"10",border:`1px solid ${C.red}30`,borderRadius:10,padding:"10px 14px",marginBottom:16}}>
              <div style={{color:C.red,fontWeight:700,fontSize:13}}>
                <IconLabel Icon={FileText} color={C.red} size={14}>{politicaProducto(prod).avisoFicha}</IconLabel>
              </div>
            </div>
          )}
          {agotado&&(
            <div style={{background:C.red+"10",border:`1px solid ${C.red}30`,borderRadius:10,padding:"10px 14px",marginBottom:16}}>
              <div style={{color:C.red,fontWeight:700,fontSize:13}}>Producto agotado por el momento. Puedes ver la ficha; cuando haya stock podrás agregarlo al carrito.</div>
            </div>
          )}
          {cta === "ordenar" ? (
          <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
            <Btn onClick={irACotizar} col={BRAND.primary} style={{flex:"1 1 min(100%,240px)",minWidth:0}}>{ETIQUETA_CTA_ORDENAR}</Btn>
          </div>
          ) : cta === "encargar" ? (
          <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
            <Btn onClick={()=>{
              if(!permitidoWeb){
                alert(razonBloqueoProductoTiendaFarmacia(prod));
                return;
              }
              if(addToCart(prod)===false) return;
              setAdded(true);setTimeout(()=>setAdded(false),1500);
            }} disabled={!permitidoWeb} col={!permitidoWeb?"#9A9184":added?BRAND.secondary:COLOR_CTA_ENCARGAR} style={{flex:"1 1 min(100%,200px)",minWidth:0}}>{!permitidoWeb?(productoEsCategoriaMinisuperTienda(prod)?"Solo minisuper":"Solo en mostrador"):added?"✓ Agregado":ETIQUETA_CTA_ORDENAR}</Btn>
            <Btn onClick={()=>{
              if(!permitidoWeb) return;
              if(addToCart(prod)===false) return;
              setPage("carrito");
            }} disabled={!permitidoWeb} outline col={BRAND.primary} style={{flex:"1 1 min(100%,200px)",minWidth:0}}>Ir al carrito</Btn>
          </div>
          ) : (
          <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
            <Btn onClick={()=>{
              if(agotado) return;
              if(!permitidoWeb){
                alert(razonBloqueoProductoTiendaFarmacia(prod));
                return;
              }
              addToCart(prod);setAdded(true);setTimeout(()=>setAdded(false),1500);
            }} disabled={agotado||!permitidoWeb} col={agotado||!permitidoWeb?"#9A9184":added?BRAND.secondary:BRAND.primary} style={{flex:"1 1 min(100%,200px)",minWidth:0}}>{agotado?"Agotado":!permitidoWeb?(productoEsCategoriaMinisuperTienda(prod)?"Solo minisuper":"Solo en mostrador"):added?"✓ Agregado":"Agregar al carrito"}</Btn>
            <Btn onClick={()=>{
              if(agotado||!permitidoWeb) return;
              addToCart(prod);setPage("carrito");
            }} disabled={agotado||!permitidoWeb} outline col={BRAND.primary} style={{flex:"1 1 min(100%,200px)",minWidth:0}}>{permitidoWeb?"Comprar ahora":"Ver en sucursal"}</Btn>
          </div>
          )}
        </div>
        </div>
        <FichaProductoEnriquecida
          producto={prod}
          ficha={fichaPub ? { ...fichaPub, estado: "publicado" } : null}
          monografia={fichaPub?.monografia ? { ...fichaPub.monografia, estado: "publicado" } : null}
          whatsappHref={`${CONTACTO.whatsapp_link}?text=${encodeURIComponent(`Hola, tengo dudas sobre ${nombrePublicoTienda({ nombre: tituloPublicoProducto(prod) }) || prod.nombre || "un producto"}`)}`}
        />
      </div>
      {similares.length>0&&(
        <div>
          <h2 style={{color:C.dark,fontSize:20,fontWeight:800,marginBottom:16}}>Productos similares</h2>
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,200px),1fr))",gap:14}}>
            {similares.map(p=><ProductCard key={p.id} prod={p} addToCart={addToCart} onClick={()=>{setProdDetalle(p);window.scrollTo({top:0,behavior:'smooth'});}}/>)}
          </div>
        </div>
      )}
    </div>
  );
}

// ── FOOTER COMPLETO ───────────────────────────────────────────
function Footer({setPage}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const goSurtirReceta = () => {
    try {
      sessionStorage.removeItem("farmacapital_cat");
      sessionStorage.removeItem("farmacapital_busq");
      sessionStorage.removeItem("farmacapital_tipo");
      sessionStorage.setItem("farmacapital_rx", "1");
    } catch (_) { /* noop */ }
    setPage("catalogo", { rx: true });
  };
  return(
    <footer data-brand-surface="dark" style={{background:C.dark,marginTop:48}}>
      {/* Links principales */}
      <div style={{maxWidth:1200,margin:"0 auto",padding:"48px 24px 32px",display:"grid",gridTemplateColumns:stack?"1fr":"repeat(4,1fr)",gap:stack?28:32}}>
        {/* FarmaCapital */}
        <div>
          <div style={{marginBottom:16}}><Logo size={28} /></div>
          <p style={{color:"rgba(255,255,255,.6)",fontSize:13,lineHeight:1.7,marginBottom:16}}>Tu farmacia de confianza en Chinampac de Juárez. Medicamentos genéricos y de marca certificados por COFEPRIS.</p>
          <div style={{color:"rgba(255,255,255,.5)",fontSize:12,marginBottom:8}}>{CONTACTO.direccion}</div>
          <a href={CONTACTO.maps_url} target="_blank" rel="noopener noreferrer" style={{color:"rgba(255,255,255,.75)",fontSize:12,fontWeight:700,textDecoration:"none"}}>
            <IconLabel Icon={MapPin} color="rgba(255,255,255,.75)" size={13}>Ver en Google Maps →</IconLabel>
          </a>
        </div>
        {/* Atención a clientes */}
        <div>
          <div style={{color:C.white,fontWeight:700,fontSize:14,marginBottom:16,textTransform:"uppercase",letterSpacing:1}}>Atención a clientes</div>
          {[
            ["Teléfono / WhatsApp", CONTACTO.whatsapp_display, () => window.open(CONTACTO.whatsapp_link, "_blank", "noopener,noreferrer")],
            ["Correo", CONTACTO.email, () => { window.location.href = `mailto:${CONTACTO.email}`; }],
            ["Horario", CONTACTO.horario, null],
            ["Dirección", CONTACTO.direccion, () => window.open(CONTACTO.maps_url, "_blank", "noopener,noreferrer")],
          ].map(([l,v,fn])=>(
            <div key={l} style={{marginBottom:10}}>
              <div style={{color:"rgba(255,255,255,.5)",fontSize:11,marginBottom:2}}>{l}</div>
              <div onClick={fn||undefined} style={{color:fn?"rgba(255,255,255,.8)":"rgba(255,255,255,.7)",fontSize:13,cursor:fn?"pointer":"default",textDecoration:fn?"underline":"none"}}>{v}</div>
            </div>
          ))}
        </div>
        {/* Mi consultorio */}
        <div>
          <div style={{color:C.white,fontWeight:700,fontSize:14,marginBottom:16,textTransform:"uppercase",letterSpacing:1}}>Mi consultorio</div>
          {[["Agendar cita","cita"],["Preguntas frecuentes","faq"],["Surtir receta","catalogo"],["Te lo conseguimos","conseguir"],["Flyer WhatsApp","tarjeta"],["Mis puntos FarmaCapital","puntos"],["Mi cuenta","cuenta"]].map(([l,pg])=>(
            <button key={l} onClick={()=> l==="Surtir receta" ? goSurtirReceta() : l==="Agendar cita" ? navigateToCita(setPage) : setPage(pg)} style={{display:"block",background:"none",border:"none",color:"rgba(255,255,255,.6)",fontSize:13,cursor:"pointer",marginBottom:8,textAlign:"left",padding:0,fontFamily:"var(--fc-body)"}}
              onMouseEnter={e=>(e.currentTarget.style.color="rgba(255,255,255,.9)")}
              onMouseLeave={e=>(e.currentTarget.style.color="rgba(255,255,255,.6)")}>{l}</button>
          ))}
        </div>
        {/* Políticas */}
        <div>
          <div style={{color:C.white,fontWeight:700,fontSize:14,marginBottom:16,textTransform:"uppercase",letterSpacing:1}}>Información legal</div>
          {[["Aviso de privacidad","privacidad"],["Términos y condiciones","terminos"],["Política de envíos","envios"],["Programa Puntos FarmaCapital","terminos-puntos"]].map(([l,pg])=>(
            <button key={l} onClick={()=>setPage(pg)} style={{display:"block",background:"none",border:"none",color:"rgba(255,255,255,.6)",fontSize:13,cursor:"pointer",marginBottom:8,textAlign:"left",padding:0,fontFamily:"var(--fc-body)"}}
              onMouseEnter={e=>(e.currentTarget.style.color="rgba(255,255,255,.9)")}
              onMouseLeave={e=>(e.currentTarget.style.color="rgba(255,255,255,.6)")}>{l}</button>
          ))}
        </div>
      </div>
      {/* Métodos de pago */}
      <div style={{borderTop:"1px solid rgba(255,255,255,.1)",padding:"20px 24px"}}>
        <div style={{maxWidth:1200,margin:"0 auto",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:16}}>
          <div style={{display:"flex",gap:10,alignItems:"center",flexWrap:"wrap"}}>
            <span style={{color:"rgba(255,255,255,.5)",fontSize:12}}>Métodos de pago:</span>
            {["🔵 Mercado Pago"].map(m=>(
              <span key={m} style={{background:"rgba(255,255,255,.1)",color:"rgba(255,255,255,.7)",fontSize:11,padding:"3px 10px",borderRadius:20}}>{m}</span>
            ))}
          </div>
          <div style={{color:"rgba(255,255,255,.3)",fontSize:11,textAlign:"right"}}>
            Responsable sanitario: Q.F.B. · COFEPRIS<br/>
            © 2026 FarmaCapital — Todos los derechos reservados
          </div>
        </div>
      </div>
    </footer>
  );
}

// ── HOME: SERVICIOS — helpers de contenido modal ──────────────
const sStrong = { color:"inherit", fontWeight:700 };
const sH4 = (color)=>({
  color,
  fontSize:13,
  fontWeight:800,
  textTransform:"uppercase",
  letterSpacing:1,
  marginTop:18,
  marginBottom:8,
});
const sList = { margin:"8px 0", paddingLeft:20 };
const sListItem = { marginBottom:6 };

function ContenidoPickup({ C, color }){
  return (
    <>
      <p style={{margin:"0 0 12px"}}>
        Pide en línea y recoge personalmente en FarmaCapital. Sin costo de envío y disponible el mismo día.
      </p>
      <h4 style={sH4(color)}>¿Cómo funciona?</h4>
      <ol style={sList}>
        <li style={sListItem}>Haz tu pedido en línea y elige &quot;Recoger en sucursal&quot;</li>
        <li style={sListItem}>Realiza el pago (efectivo al recoger, tarjeta o Mercado Pago)</li>
        <li style={sListItem}>Recibe confirmación cuando tu pedido esté listo (15–30 minutos)</li>
        <li style={sListItem}>Pasa por él en nuestro horario de atención</li>
      </ol>
      <h4 style={sH4(color)}>Dirección</h4>
      <p style={{margin:"0 0 12px"}}>
        {CONTACTO.direccion}{" "}
        <a href={CONTACTO.maps_url} target="_blank" rel="noopener noreferrer" style={{color,fontWeight:700}}>
          Ver en Google Maps →
        </a>
      </p>
      <h4 style={sH4(color)}>Horario</h4>
      <ul style={sList}>
        <li style={sListItem}>Todos los días: {HORARIO_FARMACIA.apertura} – {HORARIO_FARMACIA.cierre}</li>
      </ul>
      <h4 style={sH4(color)}>Importante</h4>
      <p style={{margin:0,color:C.textMid,fontSize:13}}>
        Trae una identificación oficial y el número de pedido. Si pagas en efectivo al recoger, ten lista la cantidad exacta cuando sea posible.
      </p>
    </>
  );
}

function ContenidoCDMX({ C, color }){
  const horario = `${HORARIO_FARMACIA.apertura} a ${HORARIO_FARMACIA.cierre}`;
  return (
    <>
      <p style={{margin:"0 0 12px"}}>
        Entrega a domicilio en zona cercana. Confirmas tu pedido en línea sin pagar todavía; cotizamos el transporte según tu dirección y te avisamos por WhatsApp o correo para que pagues productos + envío juntos en Mi cuenta.
      </p>
      <h4 style={sH4(color)}>¿Cómo funciona?</h4>
      <ol style={sList}>
        <li style={sListItem}>Agrega productos al carrito y elige &quot;Entrega a domicilio&quot;</li>
        <li style={sListItem}>Confirma tu dirección y registra el pedido (aún no se cobra)</li>
        <li style={sListItem}>Cotizamos el envío y te escribimos con el total final</li>
        <li style={sListItem}>Pagas productos + transporte en Mi cuenta con Mercado Pago (un solo cargo)</li>
        <li style={sListItem}>Preparamos el pedido y un mensajero te lo lleva a domicilio</li>
      </ol>
      <h4 style={sH4(color)}>Cobertura</h4>
      <p style={{margin:"0 0 12px"}}>
        Zona cercana a la farmacia. Si tu dirección queda fuera de cobertura, te lo decimos antes de cobrar.
      </p>
      <h4 style={sH4(color)}>Costo</h4>
      <p style={{margin:"0 0 12px"}}>
        El envío depende de la distancia. Lo sumamos al total de productos y lo ves antes de pagar en Mi cuenta.
      </p>
      <h4 style={sH4(color)}>Horario de servicio</h4>
      <p style={{margin:"0 0 12px"}}>
        Disponible todos los días de {horario}.
      </p>
      <h4 style={sH4(color)}>Recomendación</h4>
      <p style={{margin:0,color:C.textMid,fontSize:13}}>
        Para entregas de medicamentos refrigerados o productos frágiles, considera hacer tu pedido al inicio de nuestro horario para mayor frescura.
      </p>
    </>
  );
}

function ContenidoPago({ C, color }){
  return (
    <>
      <p style={{margin:"0 0 12px"}}>
        En FarmaCapital aceptamos varias formas de pago para tu comodidad.
      </p>
      <h4 style={sH4(color)}>En línea (a través de Mercado Pago)</h4>
      <ul style={sList}>
        <li style={sListItem}>Tarjetas de crédito (Visa, Mastercard, American Express)</li>
        <li style={sListItem}>Tarjetas de débito</li>
        <li style={sListItem}>Transferencia bancaria SPEI</li>
        <li style={sListItem}>OXXO Pay (paga en cualquier OXXO)</li>
        <li style={sListItem}>Mercado Crédito (a meses sin intereses según tu cuenta)</li>
      </ul>
      <h4 style={sH4(color)}>En la farmacia (al recoger en sucursal)</h4>
      <ul style={sList}>
        <li style={sListItem}>Efectivo</li>
        <li style={sListItem}>Tarjetas de crédito y débito</li>
        <li style={sListItem}>Transferencia bancaria SPEI</li>
      </ul>
      <h4 style={sH4(color)}>Seguridad</h4>
      <p style={{margin:"0 0 12px",color:C.textMid,fontSize:13}}>
        Mercado Pago es una pasarela externa certificada. Tus datos bancarios nunca se almacenan en FarmaCapital. Todo el proceso de pago en línea es manejado directamente por Mercado Pago con cifrado de extremo a extremo.
      </p>
      <h4 style={sH4(color)}>Reembolsos</h4>
      <p style={{margin:0,color:C.textMid,fontSize:13}}>
        Si necesitas un reembolso, te lo procesamos por el mismo medio de pago que usaste, en un plazo de 3–7 días hábiles.
      </p>
    </>
  );
}

function ServicioModal({ abierto, onClose, titulo, color, contenido: Contenido }){
  const C = useTheme();
  if (!abierto) return null;
  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position:"fixed",
        inset:0,
        background:"rgba(15,23,42,.6)",
        display:"flex",
        alignItems:"center",
        justifyContent:"center",
        zIndex:1000,
        padding:16,
        backdropFilter:"blur(2px)",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="farmacapital-servicio-modal-titulo"
        onClick={(e)=>e.stopPropagation()}
        style={{
          background:C.card,
          borderRadius:16,
          maxWidth:560,
          width:"100%",
          maxHeight:"85vh",
          overflowY:"auto",
          boxShadow:"0 20px 60px rgba(0,0,0,.3)",
        }}
      >
        <div style={{
          background:`linear-gradient(135deg, ${color}, ${color}dd)`,
          padding:"20px 24px",
          color:"#fff",
          position:"relative",
          borderRadius:"16px 16px 0 0",
        }}>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            style={{
              position:"absolute",
              top:12,
              right:12,
              background:"rgba(255,255,255,.2)",
              border:"none",
              color:"#fff",
              width:32,
              height:32,
              borderRadius:"50%",
              cursor:"pointer",
              fontSize:18,
              display:"flex",
              alignItems:"center",
              justifyContent:"center",
            }}
          >
            ×
          </button>
          <h3 id="farmacapital-servicio-modal-titulo" style={{
            margin:0,
            fontSize:20,
            fontWeight:800,
            paddingRight:32,
            lineHeight:1.3,
            fontFamily:"var(--fc-body)",
          }}>
            {titulo}
          </h3>
        </div>
        <div style={{
          padding:24,
          color:C.text,
          fontSize:14,
          lineHeight:1.7,
          fontFamily:"var(--fc-body)",
        }}>
          <Contenido C={C} color={color}/>
        </div>
        <div style={{
          padding:"16px 24px 24px",
          borderTop:`1px solid ${C.border}`,
        }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              width:"100%",
              padding:12,
              borderRadius:10,
              border:"none",
              background:color,
              color:"#fff",
              fontWeight:700,
              fontSize:14,
              cursor:"pointer",
              fontFamily:"var(--fc-body)",
            }}
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

// ── HOME: SERVICIOS (carrusel móvil / grid escritorio) ────────
function HomeServices({setPage}){
  const C = useTheme();
  const [modalAbierto,setModalAbierto]=useState(null);
  const servicios = [
    { key:"catalogo", titulo:"Ver catálogo", desc:"Medicamentos y más", color:BRAND.primary, tipo:"page", destino:"catalogo", icon:Pill },
    { key:"pickup", titulo:"Recoger en sucursal", desc:"Recoge hoy", color:BRAND.primary, tipo:"modal", icon:Store },
    { key:"cdmx", titulo:"Entrega a domicilio", desc:"Zona cercana · cotizamos el envío", color:BRAND.secondary, tipo:"modal", icon:Bike },

    { key:"puntos", titulo:"Tus puntos", desc:"Acumula y canjea", color:BRAND.cta, tipo:"page", destino:"puntos", icon:Trophy },
    { key:"pago", titulo:"Pago online", desc:"Mercado Pago", color:T.amber, tipo:"modal", icon:CreditCard },
    { key:"conseguir", titulo:"Te lo conseguimos", desc:"Dermato, vitaminas, proteína y dispositivos", color:CONSEGUIR_UI.amber, tipo:"page", destino:"conseguir", icon:PackageSearch },
  ];
  const handleClick = (s)=>{
    if (s.tipo==="page") {
      if (s.destino === "catalogo") setPage("catalogo", { rx: false });
      else setPage(s.destino);
    } else setModalAbierto(s.key);
  };
  return (
    <>
      <div style={{padding:16,background:C.bg,borderBottom:`1px solid ${C.border}`}}>
        <div className="farmacapital-home-services-scroll" style={{
          display:"flex",
          gap:12,
          overflowX:"auto",
          overflowY:"hidden",
          scrollSnapType:"x mandatory",
          paddingBottom:4,
          scrollbarWidth:"none",
          WebkitOverflowScrolling:"touch",
          overscrollBehaviorX:"contain",
          touchAction:"pan-x pan-y",
        }}>
          {servicios.map((s)=>{
            const encargo = s.key === "conseguir";
            return (
            <button
              key={s.key}
              type="button"
              onClick={()=>handleClick(s)}
              style={{
                flex:"0 0 auto",
                width:"min(160px, 38vw)",
                padding:"14px",
                borderRadius:12,
                border: encargo ? `2px solid ${CONSEGUIR_UI.border}` : "none",
                background: encargo ? CONSEGUIR_UI.cream : s.color+"14",
                cursor:"pointer",
                scrollSnapAlign:"start",
                textAlign:"left",
                display:"flex",
                flexDirection:"column",
                gap:6,
                transition:"transform .15s, background .15s",
                fontFamily:"var(--fc-body)",
              }}
              onMouseEnter={(e)=>{
                e.currentTarget.style.transform="translateY(-2px)";
                e.currentTarget.style.background=encargo ? "#fde68a" : s.color+"22";
              }}
              onMouseLeave={(e)=>{
                e.currentTarget.style.transform="translateY(0)";
                e.currentTarget.style.background=encargo ? CONSEGUIR_UI.cream : s.color+"14";
              }}
            >
              <div style={{width:34,height:34,borderRadius:9,background:s.color+"22",display:"flex",alignItems:"center",justifyContent:"center"}}>
                {s.icon && <s.icon size={18} color={s.color} strokeWidth={2}/>}
              </div>
              <div style={{color:C.dark,fontSize:13,fontWeight:700,lineHeight:1.2}}>{s.titulo}</div>
              <div style={{color:s.color,fontSize:11,fontWeight:600,lineHeight:1.3}}>{s.desc}</div>
            </button>
            );
          })}
        </div>
        <style>{`
          .farmacapital-home-services-scroll::-webkit-scrollbar { display: none; }
          @media (min-width: 769px) {
            .farmacapital-home-services-scroll {
              display: grid !important;
              grid-template-columns: repeat(6, minmax(0, 1fr));
              overflow-x: visible !important;
              scroll-snap-type: none;
            }
            .farmacapital-home-services-scroll > button {
              width: auto !important;
              min-width: 0;
            }
          }
        `}</style>
      </div>
      <ServicioModal
        abierto={modalAbierto==="pickup"}
        onClose={()=>setModalAbierto(null)}
        titulo="Recoge tu pedido en la farmacia"
        color={BRAND.primary}
        contenido={ContenidoPickup}
      />
      <ServicioModal
        abierto={modalAbierto==="cdmx"}
        onClose={()=>setModalAbierto(null)}
        titulo="Entrega rápida en CDMX"
        color={BRAND.secondary}
        contenido={ContenidoCDMX}
      />
      <ServicioModal
        abierto={modalAbierto==="pago"}
        onClose={()=>setModalAbierto(null)}
        titulo="Métodos de pago aceptados"
        color="#8b5cf6"
        contenido={ContenidoPago}
      />
    </>
  );
}

function promoTipoBadgeStyles(tipo){
  if (tipo==="descuento_pct") return { bg:"#EAF0FB", fg:BRAND.primary };
  if (tipo==="2x1") return { bg:"#ede9fe", fg:"#7c3aed" };
  if (tipo==="descuento_fijo") return { bg:"#dcfce7", fg:"#02A158" };
  return { bg:"#dcfce7", fg:"#02A158" };
}

/** Solo home: oculta bloque si no hay promos activas (respuesta ya filtrada por fecha en Home). */
function HomePromociones({promos,setPage}){
  const C = useTheme();
  const activas = useMemo(()=> (promos||[]).filter((p)=> p.activa !== false), [promos]);
  if (!activas.length) return null;
  return (
    <div style={{padding:"16px",maxWidth:1200,margin:"0 auto"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:12,flexWrap:"wrap"}}>
        <h3 style={{
          fontSize:18,fontWeight:800,color:C.text,margin:0,
          fontFamily:"var(--fc-body)",
        }}>
          Promociones y descuentos
        </h3>
        <Btn onClick={()=>setPage("promo")} outline col={BRAND.primary} sm>Ver todas</Btn>
      </div>
      <div className="farmacapital-home-promos-scroll" style={{
        display:"flex",
        gap:12,
        overflowX:"auto",
        overflowY:"hidden",
        scrollSnapType:"x mandatory",
        scrollbarWidth:"none",
        WebkitOverflowScrolling:"touch",
        overscrollBehaviorX:"contain",
        touchAction:"pan-x pan-y",
        paddingBottom:4,
      }}>
        {activas.map((p,i)=>{
          const img = p.imagen_url != null && String(p.imagen_url).trim() !== "" ? String(p.imagen_url).trim() : "";
          const badge = promoTipoBadgeStyles(p.tipo);
          const chip =
            p.tipo==="descuento_pct" ? `${p.valor}% OFF`
            : p.tipo==="descuento_fijo" ? `$${p.valor} OFF`
            : p.tipo==="2x1" ? "2×1"
            : "Combo";
          return (
            <button
              key={p.id ?? i}
              type="button"
              onClick={()=>setPage("promo")}
              style={{
                flex:"0 0 auto",
                width:"min(280px, 75vw)",
                borderRadius:12,
                overflow:"hidden",
                border:`1px solid ${C.border}`,
                background:C.card,
                cursor:"pointer",
                scrollSnapAlign:"start",
                padding:0,
                textAlign:"left",
                fontFamily:"var(--fc-body)",
              }}
            >
              {img ? (
                <img src={img} alt={p.nombre || ""} style={{
                  width:"100%",aspectRatio:"16/9",objectFit:"cover",display:"block",
                }}/>
              ) : (
                <div style={{
                  aspectRatio:"16/9",
                  background:BRAND.gradient,
                  display:"flex",alignItems:"center",justifyContent:"center",
                  color:"#fff",fontWeight:700,fontSize:16,
                  padding:16,textAlign:"center",lineHeight:1.35,
                }}>
                  {nombrePublicoTienda({ nombre: tituloPublicoProducto(p) }) || "Promoción"}
                </div>
              )}
              <div style={{padding:12}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
                  <div style={{fontWeight:700,fontSize:14,color:C.text,lineHeight:1.3,flex:1,minWidth:0}}>{nombrePublicoTienda({ nombre: tituloPublicoProducto(p) })}</div>
                  <span style={{
                    padding:"3px 8px",borderRadius:20,fontSize:10,fontWeight:700,flexShrink:0,
                    background:badge.bg,color:badge.fg,
                  }}>{chip}</span>
                </div>
                {p.descripcion ? (
                  <div style={{fontSize:12,color:C.textMid,marginTop:6,lineHeight:1.45}}>{p.descripcion}</div>
                ) : null}
                {p.fecha_fin ? (
                  <div style={{fontSize:11,color:C.textDim,marginTop:8}}>
                    Válido hasta: {p.fecha_fin}
                  </div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
      <style>{`
        .farmacapital-home-promos-scroll::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  );
}

function TiendaSearchSuggestions({ suggestions, productos, onPick, C }) {
  if (!suggestions?.length) return null;
  return (
    <div
      role="listbox"
      aria-label="Sugerencias de búsqueda"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: "100%",
        marginTop: 6,
        background: C.white,
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        boxShadow: "0 16px 48px rgba(15,23,42,.14)",
        maxHeight: "min(50vh, 300px)",
        overflowY: "auto",
        WebkitOverflowScrolling: "touch",
        zIndex: 50,
      }}
    >
      {suggestions.map((s) => {
        const row = productos.find((x) => x.id === s.id);
        return (
          <button
            key={s.id}
            type="button"
            role="option"
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") e.preventDefault();
            }}
            onClick={() => onPick(row, s)}
            style={{
              display: "block",
              width: "100%",
              textAlign: "left",
              padding: "10px 14px",
              border: "none",
              borderBottom: `1px solid ${C.border}`,
              background: "transparent",
              cursor: "pointer",
              fontFamily: "var(--fc-body)",
            }}
          >
            <div style={{ color: C.dark, fontWeight: 700, fontSize: 13, lineHeight: 1.35 }}>{row ? (nombrePublicoTienda({ nombre: tituloPublicoProducto(row) }) || row.nombre) : s.nombre}</div>
            {Number(s.stock) <= 0 ? (
              <div style={{ color: C.red, fontSize: 11, marginTop: 3 }}>Agotado</div>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Buscador de catálogo + CTAs (Ver catálogo / Agendar cita). */
function TiendaBusquedaBar({
  value,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  placeholder = "Nombre, principio activo o marca…",
  suggestions = [],
  productos = [],
  onPickSuggestion,
  setPage,
  stack,
  compact = false,
  showCita = true,
  showCatalogo = true,
  showConseguir = true,
  inputRef = null,
}) {
  const C = useTheme();
  const q = String(value || "").trim();
  const showActions = showCita || showCatalogo || showConseguir;
  const btnRadius = compact ? 10 : 30;
  const btnMinH = compact ? 44 : 52;
  // Celular con los 3 CTAs: más compactos para que quepan en 360–390px sin cortarse.
  const tresCtas = stack && [showCita, showCatalogo, showConseguir].filter(Boolean).length === 3;
  const btnPad = tresCtas ? "11px 6px" : stack ? "13px 14px" : "14px 18px";
  const btnFont = tresCtas ? 12 : stack ? 13 : 15;
  const btnGap = tresCtas ? 4 : 8;
  const btnIcon = tresCtas ? 15 : 18;
  const btnFlex = tresCtas ? "1 1 0" : stack ? 1 : "0 0 auto";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: stack ? "column" : "row",
        gap: stack ? 10 : 12,
        alignItems: stack ? "stretch" : "center",
        width: "100%",
        marginBottom: compact ? 16 : 0,
      }}
    >
      <div style={{ position: "relative", flex: 1, minWidth: 0, zIndex: 30 }}>
        <Search
          size={18}
          strokeWidth={2.25}
          aria-hidden
          style={{
            position: "absolute",
            left: compact ? 12 : 16,
            top: "50%",
            transform: "translateY(-50%)",
            color: q ? BRAND.primary : C.textDim,
            pointerEvents: "none",
            zIndex: 1,
          }}
        />
        <input
          ref={inputRef}
          type="search"
          className="farmacapital-field-input"
          value={value}
          onChange={onChange}
          onFocus={onFocus}
          onBlur={onBlur}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          enterKeyHint="search"
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: compact ? "12px 14px 12px 40px" : "16px 20px 16px 44px",
            borderRadius: compact ? 10 : 30,
            border: compact ? `1px solid ${C.border}` : `2px solid ${BRAND.primary}30`,
            fontSize: 16,
            lineHeight: 1.25,
            fontFamily: "var(--fc-body)",
            outline: "none",
            background: "#ffffff",
            color: C.text,
            WebkitTextFillColor: C.text,
            caretColor: BRAND.primary,
            colorScheme: "light",
            boxShadow: compact ? "none" : "0 4px 20px rgba(15,45,110,.1)",
          }}
        />
        <TiendaSearchSuggestions
          suggestions={suggestions}
          productos={productos}
          onPick={onPickSuggestion}
          C={C}
        />
      </div>
      {showActions && (
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            gap: tresCtas ? 6 : 8,
            flexShrink: 0,
            width: stack ? "100%" : "auto",
            alignItems: "stretch",
          }}
        >
          {showCatalogo && (
            <button
              type="button"
              onClick={() => setPage("catalogo", { rx: false })}
              style={{
                flex: btnFlex,
                minWidth: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: btnGap,
                padding: btnPad,
                borderRadius: btnRadius,
                border: `2px solid ${BRAND.primary}`,
                background: C.white,
                color: BRAND.primary,
                fontWeight: 800,
                fontSize: btnFont,
                fontFamily: "var(--fc-body)",
                cursor: "pointer",
                whiteSpace: "nowrap",
                minHeight: btnMinH,
              }}
            >
              {!tresCtas && <Pill size={btnIcon} strokeWidth={2.25} aria-hidden />}
              Ver catálogo
            </button>
          )}
          {showConseguir && (
            <button
              type="button"
              onClick={() => {
                try { if (q) sessionStorage.setItem("farmacapital_busq", q); } catch (_) { /* noop */ }
                setPage("conseguir", { search: q });
              }}
              style={{
                flex: btnFlex,
                minWidth: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: btnGap,
                padding: btnPad,
                borderRadius: btnRadius,
                border: `2px solid ${CONSEGUIR_UI.amber}`,
                background: CONSEGUIR_UI.cream,
                color: CONSEGUIR_UI.text,
                fontWeight: 800,
                fontSize: btnFont,
                fontFamily: "var(--fc-body)",
                cursor: "pointer",
                whiteSpace: "nowrap",
                minHeight: btnMinH,
              }}
            >
              {!tresCtas && <PackageSearch size={btnIcon} strokeWidth={2.25} aria-hidden />}
              {stack ? "Conseguir" : "Te lo conseguimos"}
            </button>
          )}
          {showCita && (
            <button
              type="button"
              onClick={() => navigateToCita(setPage)}
              style={{
                flex: btnFlex,
                minWidth: 0,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: btnGap,
                padding: btnPad,
                borderRadius: btnRadius,
                border: "none",
                background: BRAND.gradient,
                color: "#fff",
                fontWeight: 800,
                fontSize: btnFont,
                fontFamily: "var(--fc-body)",
                cursor: "pointer",
                boxShadow: "0 4px 16px rgba(30,58,186,.22)",
                whiteSpace: "nowrap",
                minHeight: btnMinH,
              }}
            >
              {!tresCtas && <Stethoscope size={btnIcon} strokeWidth={2.25} aria-hidden />}
              Agendar cita
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ── HOME ──────────────────────────────────────────────────────
/** Home: catálogo en bandas horizontales por categoría (mejor que A–Z al entrar sin cuenta). */
function HomeCatalogoPorCategoria({productos,loadingProductos,addToCart,setProdDetalle,setPage,setBusqHero}){
  const C = useTheme();
  const bandas = useMemo(
    () => bandasCatalogoPorCategoria(poolCatalogoTienda(productos), { perCat: 12, maxCats: 14 }),
    [productos]
  );
  const abrirCategoria = (categoria) => {
    setBusqHero?.("");
    irACatalogoCategoria(setPage, categoria);
  };

  if (loadingProductos && (!productos || productos.length === 0)) {
    return (
      <div style={{maxWidth:1200,margin:"0 auto",padding:"8px 16px 48px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20,flexWrap:"wrap",gap:12}}>
          <div>
            <h2 style={{color:C.dark,fontSize:"clamp(20px,4.5vw,24px)",fontWeight:800,margin:0}}>Explora por categoría</h2>
            <div style={{color:C.mid,fontSize:13,marginTop:4}}>En celular desliza · en laptop usa las flechas</div>
          </div>
        </div>
        {Array.from({length:2}).map((_,i)=>(
          <div key={i} style={{marginBottom:28}}>
            <div style={{height:22,width:140,borderRadius:8,background:C.surface,marginBottom:12,opacity:0.8}}/>
            <div style={{display:"flex",gap:12,overflow:"hidden"}}>
              {Array.from({length:5}).map((__,j)=>(
                <div key={j} style={{flex:"0 0 auto",width:220,height:260,borderRadius:12,background:C.surface,animation:"pulse 1.4s ease-in-out infinite",opacity:0.7}}/>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!bandas.length) return null;

  return (
    <div style={{maxWidth:1200,margin:"0 auto",padding:"8px 16px 48px"}}>
      <ProductosStripStyles />
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginBottom:8,flexWrap:"wrap",gap:12}}>
        <div>
          <h2 style={{color:C.dark,fontSize:"clamp(20px,4.5vw,24px)",fontWeight:800,margin:0}}>Explora por categoría</h2>
          <div style={{color:C.mid,fontSize:13,marginTop:4,lineHeight:1.4}}>
            En celular desliza · en laptop usa las flechas · Analgésicos, alergia, vitaminas y más
          </div>
        </div>
        <Btn onClick={()=>setPage("catalogo",{rx:false})} outline col={BRAND.primary} sm>Ver catálogo completo →</Btn>
      </div>
      {bandas.map((banda)=>(
        <RecompraStrip
          key={banda.categoria}
          title={banda.categoria}
          actionLabel="Ver todos →"
          onAction={()=>abrirCategoria(banda.categoria)}
        >
          {banda.productos.map((p)=>(
            <ProductCard
              key={p.id}
              prod={p}
              addToCart={addToCart}
              onClick={()=>{setProdDetalle(p);setPage("detalle",{ productId: p.id });}}
            />
          ))}
        </RecompraStrip>
      ))}
    </div>
  );
}

function Home({setPage,addToCart,productos,setProdDetalle,busqHero,setBusqHero,precioConsulta,loadingProductos,recompras=[],sugeridos=[]}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const [promos, setPromos] = useState([]);
  const [bannerZones, setBannerZones] = useState({hero:[], strip:[], tile:[]});
  const [bannersAll, setBannersAll] = useState([]);
  const [bannerMeta, setBannerMeta] = useState({ status: "loading", total: 0 });
  const [heroBusqFocus, setHeroBusqFocus] = useState(false);
  const poolHeroStock = useMemo(
    () => poolCatalogoTienda(productos),
    [productos]
  );
  const heroSuggestions = useMemo(
    () =>
      heroBusqFocus && busqHero.trim().length >= 2
        ? tiendaCatalogSearchSuggestions(poolHeroStock, busqHero, { limit: 8 })
        : [],
    [poolHeroStock, busqHero, heroBusqFocus]
  );

  useEffect(()=>{
    const hoy = new Date().toISOString().split("T")[0];
    supabase.from("promociones").select("*")
      .eq("activa",true)
      .or(`fecha_fin.is.null,fecha_fin.gte.${hoy}`)
      .then(({data})=>setPromos(data||[]));
  },[]);

  useEffect(()=>{
    let cancelled = false;
    const loadBanners = ()=>{
      supabase.from("banners").select("*").eq("activo",true).order("orden").then(({data, error})=>{
        if (cancelled) return;
        if (error) {
          console.warn("[Tienda] banners:", error.message);
          setBannerMeta({ status: "error", total: 0 });
          setBannerZones({hero:[], strip:[], tile:[]});
          setBannersAll([]);
          return;
        }
        const rows = (data||[]).map(mapBannerFromRow);
        setBannerMeta({ status: "ok", total: rows.length });
        setBannersAll(rows);
        setBannerZones({
          hero: rows.filter(r=>r.slot==="hero"),
          strip: rows.filter(r=>r.slot==="strip"),
          tile: rows.filter(r=>r.slot==="tile"),
        });
      });
    };
    loadBanners();
    const onVis = ()=>{ if (document.visibilityState==="visible") loadBanners(); };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{ cancelled = true; document.removeEventListener("visibilitychange", onVis); };
  },[]);

  const useStaticHero =
    bannerMeta.status !== "ok" || bannerMeta.total === 0;

  if (tiendaV2Activa()) {
    return (
      <InicioV2
        productos={productos}
        loadingProductos={loadingProductos}
        setPage={setPage}
        setProdDetalle={setProdDetalle}
        onAgregar={addToCart}
        precioConsulta={precioConsulta}
        bannersSlot={(
          <BannersEstaSemana
            banners={bannersAll}
            productos={productos}
            setPage={setPage}
            setProdDetalle={setProdDetalle}
          />
        )}
      />
    );
  }

  return(
    <div>
      <HeroCarousel
        setPage={setPage}
        items={bannerZones.hero}
        precioConsulta={precioConsulta}
        useStaticPlaceholder={useStaticHero}
      />

      <HomeServices setPage={setPage}/>

      <BannersEstaSemana
        banners={bannersAll}
        productos={productos}
        setPage={setPage}
        setProdDetalle={setProdDetalle}
      />

      <HomeBannersStrip setPage={setPage} items={bannerZones.strip}/>

      {/* Barra búsqueda + cita */}
      <div style={{background:`linear-gradient(180deg,${BRAND.primary}10,transparent)`,padding:"24px 16px"}}>
        <div style={{maxWidth:920,margin:"0 auto"}}>
          <TiendaBusquedaBar
            value={busqHero}
            onChange={(e)=>setBusqHero(e.target.value)}
            onFocus={()=>setHeroBusqFocus(true)}
            onBlur={()=>setTimeout(()=>setHeroBusqFocus(false),280)}
            onKeyDown={(e)=>{
              if(e.key==="Enter"&&busqHero.trim()){
                try{
                  const t=busqHero.trim();
                  sessionStorage.setItem("farmacapital_busq",t);
                  const p=JSON.parse(localStorage.getItem("farmacapital_busqs")||"[]");
                  localStorage.setItem("farmacapital_busqs",JSON.stringify([t,...p.filter(b=>b!==t)].slice(0,5)));
                }catch(err){}
                setPage("catalogo");
              }
            }}
            suggestions={heroSuggestions}
            productos={productos}
            onPickSuggestion={(row)=>{
              if(row){ setProdDetalle(row); setPage("detalle", { productId: row.id }); }
              setHeroBusqFocus(false);
            }}
            setPage={setPage}
            stack={stack}
          />
        </div>
      </div>

      <HomeBannersTiles setPage={setPage} items={bannerZones.tile} stack={stack}/>

      <HomePromociones promos={promos} setPage={setPage}/>

      {(recompras.length > 0 || sugeridos.length > 0) && (
        <div style={{maxWidth:1200,margin:"0 auto",padding:"0 16px 8px"}}>
          <ProductosStripStyles />
          <RecompraStrip
            title="Comprar de nuevo"
            subtitle="Lo que ya pediste en FarmaCapital, listo para agregar."
            empty={recompras.length === 0}
          >
            {recompras.slice(0, 8).map((r) => (
              <ProductCard
                key={r.prod.id}
                prod={r.prod}
                addToCart={addToCart}
                onClick={()=>{setProdDetalle(r.prod);setPage("detalle", { productId: r.prod.id });}}
              />
            ))}
          </RecompraStrip>
          <RecompraStrip
            title="Sugerido para ti"
            subtitle="Según lo que sueles comprar."
            empty={sugeridos.length === 0}
          >
            {sugeridos.map((p) => (
              <ProductCard
                key={p.id}
                prod={p}
                addToCart={addToCart}
                onClick={()=>{setProdDetalle(p);setPage("detalle", { productId: p.id });}}
              />
            ))}
          </RecompraStrip>
        </div>
      )}

      {/* Catálogo por categoría (bandas horizontales) */}
      <HomeCatalogoPorCategoria
        productos={productos}
        loadingProductos={loadingProductos}
        addToCart={addToCart}
        setProdDetalle={setProdDetalle}
        setPage={setPage}
        setBusqHero={setBusqHero}
      />

      {/* Consultorio */}
      <div style={{background:BRAND.primary+"12",padding:"48px 24px"}}>
        <div style={{maxWidth:800,margin:"0 auto",textAlign:"center"}}>
          <h2 style={{color:C.dark,fontSize:28,fontWeight:800,marginBottom:12}}>Consultorio médico FarmaCapital</h2>
          <p style={{color:C.mid,fontSize:16,lineHeight:1.7,marginBottom:28}}>Atención médica general · <strong>{$(precioConsulta ?? CONSULTA_PRECIO_DEFAULT)} por consulta</strong> · O gratis con <strong style={{color:BRAND.primary}}>800 puntos FarmaCapital</strong>. Al terminar tu consulta, surte tu receta con <strong>10% de descuento</strong>.</p>
          <Btn onClick={()=>navigateToCita(setPage)} col={BRAND.primary}>Agendar cita online</Btn>
        </div>
      </div>

      {/* Puntos FarmaCapital */}
      <div style={{maxWidth:1200,margin:"48px auto",padding:"0 16px"}}>
        <div style={{background:C.dark,borderRadius:20,padding:stack?"28px 20px":"40px",display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:stack?28:40,alignItems:"center"}}>
          <div>
            <div style={{color:BRAND.secondary,fontWeight:700,fontSize:13,letterSpacing:2,textTransform:"uppercase",marginBottom:12}}>Programa de lealtad</div>
            <h2 style={{color:C.white,fontSize:"clamp(22px,5vw,28px)",fontWeight:800,marginBottom:16}}>Puntos FarmaCapital</h2>
            <p style={{color:"rgba(255,255,255,.75)",fontSize:15,lineHeight:1.7,marginBottom:24}}>Acumula puntos en farmacia, minisuper y consultorio. Canjéalos por descuentos o consultas gratis.</p>
            <Btn onClick={()=>setPage("puntos")} style={{background:BRAND.accent,color:C.white,border:"none"}}>Ver programa de puntos</Btn>
          </div>
          <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:12}}>
            {[["100 puntos","$10 de descuento",BRAND.secondary],["250 puntos","Envío gratis",BRAND.accent],["800 puntos","Consulta gratis","#ffaa00"],["500 puntos","$50 de descuento","#9d6fff"]].map(([a,b,col])=>(
              <div key={a} style={{background:"rgba(255,255,255,.08)",borderRadius:12,padding:16,border:"1px solid rgba(255,255,255,.1)"}}>
                <div style={{color:col,fontWeight:700,fontSize:13,marginBottom:4}}>{b}</div>
                <div style={{color:"rgba(255,255,255,.6)",fontSize:12}}>{a}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* FAQ preview */}
      <div style={{maxWidth:1200,margin:"0 auto 48px",padding:"0 16px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20,flexWrap:"wrap",gap:12}}>
          <h2 style={{color:C.dark,fontSize:"clamp(18px,4vw,22px)",fontWeight:800,margin:0}}>Preguntas frecuentes</h2>
          <Btn onClick={()=>setPage("faq")} outline col={BRAND.primary} sm>Ver todas →</Btn>
        </div>
        <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:12}}>
          {FAQ_ITEMS.slice(0,4).map((f,i)=>(
            <div key={i} style={{background:C.white,borderRadius:12,border:`1px solid ${C.border}`,padding:16,cursor:"pointer"}} onClick={()=>setPage("faq")}>
              <div style={{color:C.dark,fontWeight:700,fontSize:14,marginBottom:6}}>{f.p}</div>
              <div style={{color:C.mid,fontSize:13,lineHeight:1.6}}>{f.r.slice(0,80)}...</div>
            </div>
          ))}
        </div>
      </div>

      {!tiendaV2Activa() && <Footer setPage={setPage}/>}
    </div>
  );
}

// ── CATÁLOGO ──────────────────────────────────────────────────
function Catalogo({addToCart,productos,setProdDetalle,setPage,busqHero,setBusqHero,loadingProductos,filtroRx,onClearRx}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const busqStickyRef = useRef(null);
  useCssVarHeight(busqStickyRef, "--fc-catalogo-busq-h");
  const v2 = tiendaV2Activa();
  const [seccion, setSeccion] = useState(() => {
    try {
      return seccionVitrinaFromPath(window.location.pathname)
        || sessionStorage.getItem(VITRINA_SECCION_KEY)
        || "";
    } catch {
      return "";
    }
  });
  const [chip, setChip] = useState(() => {
    try { return sessionStorage.getItem(VITRINA_CHIP_KEY) || "Todos"; } catch { return "Todos"; }
  });
  const [cat,setCat]=useState(()=>{
    try {
      const saved = sessionStorage.getItem("farmacapital_cat") || "Todos";
      return saved === "Todos" ? "Todos" : (categoriaCanon(saved) || "Todos");
    } catch {
      return "Todos";
    }
  });
  const [busq,setBusq]=useState(busqHero||sessionStorage.getItem("farmacapital_busq")||"");
  const [filtroForma, setFiltroForma] = useState("");
  const [filtroDosis, setFiltroDosis] = useState("");
  const [tipo,setTipo]=useState(()=>sessionStorage.getItem("farmacapital_tipo")||"todos");
  const [busqFocus,setBusqFocus]=useState(false);
  const [visibles, setVisibles] = useState(() => leerVisiblesCatalogo(CATALOGO_PAGE_SIZE));
  const [vista, setVista] = useState(() => leerVistaCatalogo());
  const setVistaCatalogo = (v) => setVista(guardarVistaCatalogo(v));
  useEffect(()=>{ sessionStorage.setItem("farmacapital_cat",cat); },[cat]);
  useEffect(() => {
    try {
      if (seccion) sessionStorage.setItem(VITRINA_SECCION_KEY, seccion);
      else sessionStorage.removeItem(VITRINA_SECCION_KEY);
      sessionStorage.setItem(VITRINA_CHIP_KEY, chip || "Todos");
    } catch { /* noop */ }
  }, [seccion, chip]);
  useEffect(() => {
    const sync = () => {
      let saved = "Todos";
      let sec = "";
      let ch = "Todos";
      try {
        saved = sessionStorage.getItem("farmacapital_cat") || "Todos";
        sec = sessionStorage.getItem(VITRINA_SECCION_KEY) || "";
        ch = sessionStorage.getItem(VITRINA_CHIP_KEY) || "Todos";
      } catch { /* noop */ }
      setCat(saved === "Todos" ? "Todos" : (categoriaCanon(saved) || "Todos"));
      setSeccion(sec);
      setChip(ch);
      setBusq("");
      setBusqHero?.("");
    };
    window.addEventListener(CATALOGO_CATEGORIA_EVENT, sync);
    return () => window.removeEventListener(CATALOGO_CATEGORIA_EVENT, sync);
  }, [setBusqHero]);
  useEffect(()=>{ sessionStorage.setItem("farmacapital_busq",busq); },[busq]);
  useEffect(()=>{ sessionStorage.setItem("farmacapital_tipo",tipo); },[tipo]);
  const filtrosCatalogoKey = `${cat}|${seccion}|${chip}|${tipo}|${String(busq || "").trim()}|${filtroRx ? "1" : "0"}`;
  const filtrosCatalogoKeyRef = useRef(filtrosCatalogoKey);
  useEffect(() => {
    if (filtrosCatalogoKeyRef.current === filtrosCatalogoKey) return;
    filtrosCatalogoKeyRef.current = filtrosCatalogoKey;
    setVisibles(CATALOGO_PAGE_SIZE);
    guardarVisiblesCatalogo(CATALOGO_PAGE_SIZE, CATALOGO_PAGE_SIZE);
  }, [filtrosCatalogoKey]);
  useEffect(() => { guardarVisiblesCatalogo(visibles, CATALOGO_PAGE_SIZE); }, [visibles]);
  useEffect(()=>{
    const t = busqHero != null && String(busqHero).trim();
    if (t) {
      setBusq(busqHero);
      setTipo("todos");
      setCat("Todos");
      setSeccion("");
      setChip("Todos");
    }
  },[busqHero]);
  const cats = useMemo(
    () => (v2
      ? chipsDeSeccion(seccion, poolCatalogoTienda(productos))
      : chipsAreaTienda(poolCatalogoTienda(productos), cat)),
    [v2, productos, seccion, cat]
  );
  const conteosChips = useMemo(
    () => (v2 ? conteosDeSeccion(seccion, poolCatalogoTienda(productos)) : {}),
    [v2, productos, seccion]
  );
  const etiquetasChips = useMemo(() => etiquetasFiltroSeccion(seccion), [seccion]);
  const basePool = useMemo(()=>poolCatalogoTienda(productos)
    .filter(p => v2
      ? productoEnVitrina(p, { seccion, chip, busqueda: busq })
      : productoPasaAreaTienda(p, cat === "Cuidado personal" ? AREA_DERMOCOSMETICA : cat))
    .filter(p=>tipo==="todos"||p.tipo===tipo)
    .filter(p=>!filtroRx || p.requiere_receta || esCategoriaAntibiotico(p.categoria)),
  [v2, productos, seccion, chip, busq, cat, tipo, filtroRx]);
  const filBusqueda = useMemo(()=>{
    registrarVocabularioCatalogo(basePool);
    const arr = basePool.filter((p)=>tiendaProductMatchesBusqueda(p, busq));
    return sortCatalogoTienda(arr, busq);
  }, [basePool, busq]);
  const opcionesPresentacion = useMemo(
    () => (String(busq || "").trim() ? opcionesFiltroPresentacion(filBusqueda, { forma: filtroForma }) : { formas: [], dosis: [] }),
    [busq, filBusqueda, filtroForma],
  );
  const fil = useMemo(
    () => filBusqueda.filter((p) => productoPasaFiltroPresentacion(p, { forma: filtroForma, dosis: filtroDosis })),
    [filBusqueda, filtroForma, filtroDosis],
  );
  useEffect(() => {
    setFiltroForma("");
    setFiltroDosis("");
  }, [busq]);
  const pageFil = useMemo(() => fil.slice(0, visibles), [fil, visibles]);
  const hayMasCatalogo = fil.length > visibles;
  const bandasVista = useMemo(
    () => (vista === "bandas" ? bandasCatalogoPorCategoria(fil, { perCat: 16, maxCats: 24 }) : []),
    [vista, fil]
  );
  const poolCatalogo = useMemo(
    ()=>poolCatalogoTienda(productos),
    [productos]
  );
  const suggestions = useMemo(
    ()=>{
      if (!(busqFocus && busq.trim().length >= 2)) return [];
      registrarVocabularioCatalogo(poolCatalogo);
      return tiendaCatalogSearchSuggestions(poolCatalogo, busq, { limit: 8 });
    },
    [poolCatalogo,busq,busqFocus]
  );
  const hayCoincidenciasSinFiltrosLaterales = useMemo(()=>{
    if (!busq.trim()) return false;
    const pool = poolCatalogoTienda(productos);
    registrarVocabularioCatalogo(pool);
    return pool.some(p=>tiendaProductMatchesBusqueda(p,busq));
  },[productos,busq]);
  const filtrosLateralesActivos = cat!=="Todos"||tipo!=="todos";
  const correccionBusqueda = useMemo(
    ()=>correccionPalabrasBusqueda(poolCatalogo, busq),
    [poolCatalogo, busq]
  );
  const limpiarFiltrosLaterales = ()=>{
    setCat("Todos"); setTipo("todos");
  };
  const busqActiva = busq.trim().length > 0;
  const [ordenV2, setOrdenV2] = useState("relevancia");
  if (tiendaV2Activa()) {
    return (
      <CatalogoV2
        titulo={filtroRx ? "Surtir receta" : (busqActiva ? "Resultados de búsqueda" : (seccion || "Catálogo"))}
        descripcion={busqActiva
          ? `Búsqueda: «${busq.trim()}»`
          : "Revisa la presentación, disponibilidad y forma de entrega de cada producto."}
        productos={pageFil}
        total={fil.length}
        categorias={cats}
        categoria={chip}
        conteos={conteosChips}
        etiquetaMas={etiquetasChips.etiquetaMas}
        etiquetaBuscar={etiquetasChips.etiquetaBuscar}
        onCategoria={(c) => {
          setChip(c);
          setBusq("");
          setBusqHero?.("");
        }}
        orden={ordenV2}
        onOrden={setOrdenV2}
        hayMas={hayMasCatalogo}
        onVerMas={() => setVisibles((n) => n + CATALOGO_PAGE_SIZE)}
        loading={loadingProductos}
        onProducto={(prod) => { setProdDetalle(prod); setPage("detalle", { productId: prod?.id }); }}
        onAgregar={addToCart}
        setPage={setPage}
        correccion={correccionBusqueda}
        onElegirCorreccion={(texto) => {
          setBusq(texto);
          setBusqHero?.(texto);
        }}
        filtroPresentacion={busqActiva ? {
          opciones: opcionesPresentacion,
          forma: filtroForma,
          dosis: filtroDosis,
          onForma: (id) => { setFiltroForma(id); setFiltroDosis(""); },
          onDosis: setFiltroDosis,
        } : null}
        avisoRx={filtroRx ? (
          <div className="fc-info-box" style={{ marginBottom: 16 }}>
            <strong>Medicamentos con receta</strong>
            {textosPolitica().catalogoRx}
          </div>
        ) : null}
      />
    );
  }

  const catBtnStyle = (c) => ({
    width: stack ? "auto" : "100%",
    flexShrink: 0,
    textAlign: "left",
    padding: stack ? "6px 12px" : "8px 10px",
    borderRadius: stack ? 20 : 8,
    border: stack ? `1px solid ${cat === c ? BRAND.primary : C.border}` : "none",
    background: cat === c ? BRAND.primary + "18" : "transparent",
    color: cat === c ? BRAND.primary : C.mid,
    fontSize: 13,
    fontWeight: cat === c ? 700 : 400,
    cursor: "pointer",
    marginBottom: stack ? 0 : 2,
    whiteSpace: "nowrap",
    fontFamily: "var(--fc-body)",
  });
  return(
    <div style={{maxWidth:1200,margin:"0 auto",padding:"clamp(20px,4vw,32px) 16px",width:"100%",minHeight:"100dvh"}}>
      <h1 style={{color:C.dark,fontSize:"clamp(22px,5vw,28px)",fontWeight:800,marginBottom:6}}>
        {filtroRx ? "Surtir receta" : "Catálogo FarmaCapital"}
      </h1>
      {filtroRx && (
        <div style={{background:"#EAF0FB",border:`1px solid ${BRAND.secondary}40`,borderRadius:10,padding:"10px 14px",marginBottom:16,display:"flex",flexWrap:"wrap",gap:10,alignItems:"center",justifyContent:"space-between"}}>
          <div style={{color:BRAND.primary,fontSize:13,lineHeight:1.45}}>
            {textosPolitica().catalogoRx}
          </div>
          <Btn sm outline col={BRAND.primary} onClick={()=>onClearRx?.()}>Ver catálogo completo</Btn>
        </div>
      )}
      <div style={{display:"flex",justifyContent:busqActiva?"space-between":"flex-end",alignItems:"center",gap:12,flexWrap:"wrap",marginBottom:24}}>
        {busqActiva ? (
          <div style={{color:C.dim,fontSize:14,lineHeight:1.45,minWidth:0,flex:"1 1 200px"}}>
            Refina con filtros o escribe más palabras (ej. «ácido fólico»)
          </div>
        ) : null}
        <div
          role="group"
          aria-label="Cómo ver el catálogo"
          style={{display:"inline-flex",border:`1px solid ${C.border}`,borderRadius:10,overflow:"hidden",flexShrink:0,background:C.white}}
        >
          <button
            type="button"
            title="Vista cuadrícula"
            aria-pressed={vista === "grid"}
            onClick={() => setVistaCatalogo("grid")}
            style={{
              display:"inline-flex",alignItems:"center",gap:6,
              padding:"8px 12px",border:"none",cursor:"pointer",
              background: vista === "grid" ? BRAND.primary + "18" : "transparent",
              color: vista === "grid" ? BRAND.primary : C.mid,
              fontWeight: vista === "grid" ? 700 : 500,
              fontSize:12,fontFamily:"var(--fc-body)",
            }}
          >
            <LayoutGrid size={16} strokeWidth={2} aria-hidden />
            <span>Cuadrícula</span>
          </button>
          <button
            type="button"
            title="Vista en bandas"
            aria-pressed={vista === "bandas"}
            onClick={() => setVistaCatalogo("bandas")}
            style={{
              display:"inline-flex",alignItems:"center",gap:6,
              padding:"8px 12px",border:"none",borderLeft:`1px solid ${C.border}`,cursor:"pointer",
              background: vista === "bandas" ? BRAND.primary + "18" : "transparent",
              color: vista === "bandas" ? BRAND.primary : C.mid,
              fontWeight: vista === "bandas" ? 700 : 500,
              fontSize:12,fontFamily:"var(--fc-body)",
            }}
          >
            <GalleryHorizontal size={16} strokeWidth={2} aria-hidden />
            <span>Bandas</span>
          </button>
        </div>
      </div>
      <div
        ref={busqStickyRef}
        id="farmacapital-catalogo-busqueda"
        className="farmacapital-catalogo-busqueda-sticky"
        style={{
          background: C.bg,
          marginLeft: -16,
          marginRight: -16,
          paddingLeft: 16,
          paddingRight: 16,
          paddingTop: 8,
          paddingBottom: 12,
        }}
      >
      <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:20}}>
        <TiendaBusquedaBar
          compact
          value={busq}
          onChange={(e)=>{
            const v = e.target.value;
            setBusq(v);
            setBusqHero?.(v);
            try {
              if (v.trim()) sessionStorage.setItem("farmacapital_busq", v);
            } catch (err) { /* ignore */ }
          }}
          onKeyDown={(e)=>{
            if (e.key === "Enter") {
              e.preventDefault();
              const q = busq.trim();
              setBusqFocus(false);
              try {
                if (q) sessionStorage.setItem("farmacapital_busq", q);
              } catch (err) { /* ignore */ }
              setBusqHero?.(busq);
              requestAnimationFrame(()=>{
                document.getElementById("farmacapital-catalogo-resultados")?.scrollIntoView({ behavior: "smooth", block: "start" });
              });
            }
            if (e.key === "Escape") setBusqFocus(false);
          }}
          onFocus={()=>setBusqFocus(true)}
          onBlur={()=>setTimeout(()=>setBusqFocus(false),280)}
          placeholder="Nombre, principio activo o marca…"
          suggestions={suggestions}
          productos={productos}
          onPickSuggestion={(row)=>{
            if (row){ setProdDetalle(row); setPage("detalle", { productId: row.id }); }
            setBusqFocus(false);
          }}
          setPage={setPage}
          stack={stack}
        />
        {busq.trim() ? (
          <FiltroPresentacionChips
            opciones={opcionesPresentacion}
            forma={filtroForma}
            dosis={filtroDosis}
            onForma={setFiltroForma}
            onDosis={setFiltroDosis}
            C={C}
          />
        ) : null}
        {fil.length===0&&busq.trim()&&hayCoincidenciasSinFiltrosLaterales&&filtrosLateralesActivos&&(
          <div style={{marginBottom:14,padding:"10px 12px",borderRadius:10,background:"#fef3c7",border:"1px solid #f59e0b40",fontSize:13,color:"#92400e",lineHeight:1.5}}>
            Hay resultados para tu búsqueda pero los filtros de categoría o tipo los ocultan.{" "}
            <button type="button" onClick={limpiarFiltrosLaterales} style={{background:"none",border:"none",padding:0,cursor:"pointer",color:BRAND.primary,fontWeight:800,textDecoration:"underline",fontSize:"inherit"}}>
              Quitar filtros y mostrar coincidencias
            </button>
          </div>
        )}
        {correccionBusqueda?.corregida&&(
          <div style={{marginBottom:14,padding:"10px 12px",borderRadius:10,background:BRAND.primary+"12",border:`1px solid ${BRAND.primary}35`,fontSize:13,color:C.dark,lineHeight:1.5}}>
            <span style={{fontWeight:700,color:BRAND.primary}}>¿Quisiste decir? </span>
            <button type="button" onClick={()=>setBusq(correccionBusqueda.corregida)} style={{background:"none",border:"none",padding:0,cursor:"pointer",color:BRAND.primary,fontWeight:700,textDecoration:"underline",fontSize:"inherit"}}>{correccionBusqueda.corregida}</button>
          </div>
        )}
        <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
          {[["todos","Todos"],["generico","Genérico"],["marca","Marca"]].map(([v,l])=>(
            <button key={v} onClick={()=>setTipo(v)} style={{padding:"5px 12px",borderRadius:20,border:`1px solid ${tipo===v?BRAND.primary:C.border}`,background:tipo===v?BRAND.primary+"18":"transparent",color:tipo===v?BRAND.primary:C.mid,fontSize:12,cursor:"pointer",fontWeight:600}}>{l}</button>
          ))}
        </div>
        {stack && (
          <div
            className="farmacapital-catalogo-cats-scroll"
            role="listbox"
            aria-label="Categorías"
            style={{
              display: "flex",
              gap: 6,
              alignItems: "center",
              marginTop: 10,
              paddingTop: 10,
              borderTop: `1px solid ${C.border}`,
            }}
          >
            {cats.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} style={catBtnStyle(c)}>{c}</button>
            ))}
          </div>
        )}
      </div>
      </div>
      <div style={{
        display: "grid",
        gap: 20,
        alignItems: "start",
        gridTemplateColumns: stack ? "1fr" : "180px 1fr",
        gridTemplateAreas: stack ? '"resultados"' : '"categorias resultados"',
        width: "100%",
      }}>
        <div
          id="farmacapital-catalogo-resultados"
          style={{
            gridArea: "resultados",
            width: "100%",
            minWidth: 0,
            height: "auto",
            overflow: "visible",
            position: "relative",
            scrollMarginTop: "calc(var(--fc-header-h, 60px) + var(--fc-catalogo-busq-h, 120px) + 8px)",
            display: vista === "bandas" ? "block" : "grid",
            gap: stack ? 16 : 18,
            /** Móvil: una columna; laptop/desktop: rejilla tipo “antes”, varias tarjetas por fila */
            gridTemplateColumns: vista === "bandas"
              ? undefined
              : stack
                ? "1fr"
                : "repeat(auto-fill, minmax(min(100%, 220px), 1fr))",
            alignItems: "stretch",
          }}
        >
          {loadingProductos && productos.length===0
            ? (vista === "bandas"
                ? (
                  <div>
                    <ProductosStripStyles />
                    {Array.from({length:2}).map((_,i)=>(
                      <div key={i} style={{marginBottom:24}}>
                        <div style={{height:20,width:120,borderRadius:8,background:"#F1E8DD",marginBottom:12,opacity:0.8}}/>
                        <div style={{display:"flex",gap:12,overflow:"hidden"}}>
                          {Array.from({length:5}).map((__,j)=>(
                            <div key={j} style={{flex:"0 0 auto",width:220,height:260,borderRadius:12,background:"#F1E8DD",animation:"pulse 1.4s ease-in-out infinite",opacity:0.7}}/>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )
                : Array.from({length:8}).map((_,i)=>(
                    <div key={i} style={{borderRadius:12,background:"#F1E8DD",height:260,animation:"pulse 1.4s ease-in-out infinite",opacity:0.7}}/>
                  ))
              )
            : fil.length===0
              ? <CatalogoVacioConseguir busq={busq} setPage={setPage} />
              : vista === "bandas"
                ? (
                  <div>
                    <ProductosStripStyles />
                    {bandasVista.map((banda)=>(
                      <RecompraStrip
                        key={banda.categoria}
                        title={banda.categoria}
                        actionLabel={cat === banda.categoria ? undefined : "Ver todos →"}
                        onAction={cat === banda.categoria ? undefined : () => {
                          setCat(banda.categoria);
                          setVistaCatalogo("grid");
                        }}
                      >
                        {banda.productos.map((p)=>(
                          <ProductCard
                            key={p.id}
                            prod={p}
                            addToCart={addToCart}
                            onClick={()=>{setProdDetalle(p);setPage("detalle", { productId: p.id });}}
                          />
                        ))}
                      </RecompraStrip>
                    ))}
                  </div>
                )
                : pageFil.map(p=><ProductCard key={p.id} prod={p} addToCart={addToCart} onClick={()=>{setProdDetalle(p);setPage("detalle", { productId: p.id });}}/>)
          }
          {vista === "grid" && hayMasCatalogo && !(loadingProductos && productos.length===0) && (
            <div style={{gridColumn:"1/-1",display:"flex",justifyContent:"center",padding:"8px 0 4px"}}>
              <Btn
                type="button"
                outline
                col={BRAND.primary}
                onClick={() => setVisibles((n) => n + CATALOGO_PAGE_SIZE)}
              >
                Cargar más
              </Btn>
            </div>
          )}
        </div>
        {!stack && (
          <div
            className="farmacapital-catalogo-categorias"
            style={{
              gridArea: "categorias",
              background: C.white,
              borderRadius: 14,
              border: `1px solid ${C.border}`,
              padding: 16,
              height: "fit-content",
            }}
          >
            <div style={{ color: C.dark, fontWeight: 700, fontSize: 13, marginBottom: 12 }}>Categorías</div>
            {cats.map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} style={catBtnStyle(c)}>{c}</button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── CARRITO ───────────────────────────────────────────────────
function Carrito({cart,setCart,setPage,setEntregaGlobal,user}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const placeholderUrl = useContext(TiendaPlaceholderCtx);
  const mapaPromos = useContext(TiendaPromosCtx);
  const fotoCatalogoDe = useImagenesPrincipales();
  const [entrega,setEntrega]=useState("pickup");
  const [, setCanjeTick] = useState(0);
  useEffect(()=>{ setEntregaGlobal?.(entrega); },[entrega,setEntregaGlobal]);
  const cobroDe=(c)=>ofertaDeProducto(c, mapaPromos.get(c.id)).oferta * c.qty;
  const sub=cart.reduce((a,c)=>a+cobroDe(c),0);
  const qtyTouch = stack ? 44 : 28;
  const qtyBtnStyle = {
    width: qtyTouch,
    height: qtyTouch,
    borderRadius: 8,
    border: `1px solid ${C.border}`,
    background: C.white,
    color: C.dark,
    cursor: "pointer",
    fontSize: stack ? 22 : 18,
    fontWeight: 800,
    lineHeight: 1,
    fontFamily: "'Poppins', -apple-system, BlinkMacSystemFont, sans-serif",
    colorScheme: "light",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    flexShrink: 0,
  };
  const upd=(id,d)=>setCart(p=>p.map(c=>{
    if(c.id!==id) return c;
    const next = Math.max(1,c.qty+d);
    const max = esBajoPedido(c) ? CANTIDAD_MAX_BAJO_PEDIDO : Number(c.stock||next);
    return {...c,qty:Math.min(next,max)};
  }));
  const carritoEncargo = tipoCarrito(cart) === "bajo_pedido";
  const [porPagar, setPorPagar] = useState([]);
  const [pagandoId, setPagandoId] = useState(null);
  useEffect(() => {
    let vivo = true;
    const tok = getClienteToken();
    if (!tok) {
      setPorPagar([]);
      return undefined;
    }
    supabase.rpc("cliente_listar_mis_pedidos", { p_session_token: tok, p_limite: 20 })
      .then(({ data }) => {
        if (!vivo) return;
        setPorPagar(pedidosConEnvioPorPagar(Array.isArray(data) ? data : []));
      })
      .catch(() => { if (vivo) setPorPagar([]); });
    return () => { vivo = false; };
  }, [user?.id, user?.telefono]);
  const pagarPedidoEnCarrito = async (p) => {
    const tokCli = getClienteToken();
    if (!tokCli) {
      setPostLoginPage("carrito");
      setPage("login");
      return;
    }
    setPagandoId(p.id);
    try {
      const mpResp = await fetch("/api/payments/mp/create-preference", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokCli}` },
        body: JSON.stringify({
          pedidoId: p.id,
          amount: Number(p.total || 0),
          baseUrl: window.location.origin,
          payer: {
            name: String(user?.nombre || "").trim() || null,
            email: String(user?.email || "").trim() || null,
          },
        }),
      });
      const mpData = await mpResp.json().catch(() => ({}));
      if (!mpResp.ok || !mpData?.ok || !(mpData.initPoint || mpData.sandboxInitPoint)) {
        alert(mpData?.error || "No se pudo iniciar Mercado Pago.");
        setPagandoId(null);
        return;
      }
      window.location.href = mpData.initPoint || mpData.sandboxInitPoint;
    } catch (_) {
      alert("No se pudo iniciar Mercado Pago.");
      setPagandoId(null);
    }
  };
  const bloquePorPagar = porPagar.length > 0 ? (
    <div style={{maxWidth:600,margin:"0 auto 20px",textAlign:"left"}}>
      {porPagar.map((p) => (
        <DesglosePedidoPorPagar
          key={p.id}
          pedido={p}
          busy={pagandoId===p.id}
          onPagar={pagarPedidoEnCarrito}
        />
      ))}
    </div>
  ) : null;
  const rm=id=>setCart(p=>p.filter(c=>c.id!==id));
  if(!cart.length) return(
    <div style={{maxWidth:600,margin:"40px auto",padding:"0 24px",textAlign:"center"}}>
      {bloquePorPagar}
      {!porPagar.length && (
        <>
          <div style={{width:64,height:64,borderRadius:18,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:16}}>
            <ShoppingCart size={32} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
          </div>
          <h2 style={{color:C.dark,fontSize:24,fontWeight:800,marginBottom:8}}>Carrito vacío</h2>
          <p style={{color:C.mid,fontSize:14,lineHeight:1.5,margin:"0 0 16px"}}>
            Elige un producto del catálogo para empezar.
          </p>
          <Btn onClick={()=>setPage("catalogo",{rx:false})} col={BRAND.primary}>Ver catálogo</Btn>
          {!getClienteToken() ? (
            <p style={{color:C.mid,fontSize:13,lineHeight:1.5,margin:"16px 0 0"}}>
              Si ya pediste a domicilio,{" "}
              <button type="button" onClick={()=>{ setPostLoginPage("carrito"); setPage("login"); }} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,cursor:"pointer",textDecoration:"underline",padding:0,fontSize:13}}>
                entra con el teléfono del pedido
              </button>
              .
            </p>
          ) : null}
        </>
      )}
    </div>
  );
  return(
    <div style={{maxWidth:1100,margin:"0 auto",padding:"clamp(20px,4vw,32px) 16px"}}>
      <h1 style={{color:C.dark,fontSize:"clamp(22px,5vw,26px)",fontWeight:800,marginBottom:24,display:"flex",alignItems:"center",gap:10}}>
        <ShoppingCart size={24} strokeWidth={2} color={BRAND.primary} aria-hidden />
        Tu carrito
      </h1>
      {bloquePorPagar}
      <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr min(340px, 100%)",gap:24,alignItems:"start"}}>
        <div style={{minWidth:0}}>
          {cart.map(item=>{
            const lineImg = productImageUrl(item, stack, placeholderUrl, fotoCatalogoDe(item?.id));
            return (
            <div key={item.id} style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:16,marginBottom:12,display:"flex",gap:16,alignItems:"center",flexWrap:"wrap"}}>
              <div style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,width:64,height:64,overflow:"hidden",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
                {lineImg ? (
                  <img src={tiendaCardImageUrl(lineImg, 128)} alt="" loading="lazy" decoding="async" style={{width:"100%",height:"100%",objectFit:"cover"}}/>
                ) : (
                  <Pill size={24} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
                )}
              </div>
              <div style={{flex:1}}><div style={{color:C.dark,fontWeight:700,fontSize:15}}>{nombrePublicoTienda({ nombre: tituloPublicoProducto(item) }) || item.nombre}</div><div style={{color:C.mid,fontSize:12,marginTop:4}}>+{labelPts(ptsGana(cobroDe(item)))}</div></div>
              <div style={{display:"flex",alignItems:"center",gap:10,flexShrink:0,flexWrap:"wrap",marginLeft:"auto"}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <button type="button" aria-label="Disminuir cantidad" onClick={()=>upd(item.id,-1)} style={qtyBtnStyle}>-</button>
                  <span style={{color:C.dark,fontWeight:700,fontSize:15,minWidth:24,textAlign:"center"}}>{item.qty}</span>
                  <button type="button" aria-label="Aumentar cantidad" onClick={()=>upd(item.id,1)} style={qtyBtnStyle}>+</button>
                </div>
                <div style={{minWidth:88,textAlign:"right"}}>
                  <PrecioOferta prod={item} promos={mapaPromos.get(item.id)} size="md" showAhorro={false} align="end" />
                  {item.qty > 1 && (
                    <div style={{color:BRAND.primary,fontWeight:800,fontSize:13,marginTop:4}}>{$(cobroDe(item))}</div>
                  )}
                </div>
                <button type="button" aria-label="Quitar del carrito" onClick={()=>rm(item.id)} style={{background:"none",border:"none",color:C.dim,cursor:"pointer",padding:8,minWidth:44,minHeight:44,display:"inline-flex",alignItems:"center",justifyContent:"center"}}><Trash2 size={18} strokeWidth={1.75} aria-hidden /></button>
              </div>
            </div>
          );})}
          <Btn onClick={()=>setPage("catalogo")} outline col={BRAND.primary} sm>← Seguir comprando</Btn>
        </div>
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:24,position:stack?"relative":"sticky",top:"calc(env(safe-area-inset-top, 0px) + 100px)"}}>
          <div style={{color:C.dark,fontWeight:800,fontSize:16,marginBottom:14}}>Tipo de entrega</div>
          <div role="radiogroup" aria-label="Tipo de entrega">
          {[{id:"pickup",label:"Recoger en sucursal",sub:"Gratis · Mismo día",Icon:Store},{id:"cdmx",label:"Entrega a domicilio",sub:"Zona cercana · cotizamos el envío",Icon:Bike}].map(({id,label,sub,Icon})=>(
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={entrega===id}
              onClick={()=>setEntrega(id)}
              style={{width:"100%",textAlign:"left",padding:"12px 14px",borderRadius:10,border:`2px solid ${entrega===id?BRAND.primary:C.border}`,background:entrega===id?BRAND.primary+"18":C.white,cursor:"pointer",marginBottom:8,display:"flex",alignItems:"center",gap:12}}
            >
              <div style={{width:36,height:36,borderRadius:10,background:entrega===id?BRAND.primary+"20":"#FBFAF8",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <Icon size={18} strokeWidth={1.75} color={entrega===id?BRAND.primary:C.mid} aria-hidden />
              </div>
              <div style={{minWidth:0}}>
                <div style={{color:entrega===id?BRAND.primary:C.dark,fontWeight:700,fontSize:14}}>{label}</div>
                <div style={{color:C.dim,fontSize:12,marginTop:2}}>{sub}</div>
              </div>
            </button>
          ))}
          </div>
          {entrega==="cdmx"&&(<div style={{background:"#fef3c7",border:"1px solid #f59e0b30",borderRadius:8,padding:"10px 12px",marginBottom:8}}><div style={{color:"#92400e",fontSize:12,display:"flex",alignItems:"flex-start",gap:8}}><Bike size={14} strokeWidth={1.75} color="#92400e" aria-hidden style={{marginTop:2,flexShrink:0}}/>Confirmas la orden sin pagar todavía. Cotizamos el envío y te avisamos por WhatsApp o correo para pagar productos + transporte en Mi cuenta.</div></div>)}
          {entrega!=="pickup"&&(() => {
            const pol = validarCarritoPolitica(cart, "envio");
            if (pol.ok) {
              return (
                <div style={{background:"#EAF0FB",border:`1px solid ${BRAND.secondary}35`,borderRadius:8,padding:"10px 12px",marginBottom:8}}>
                  <div style={{color:BRAND.primary,fontSize:11,lineHeight:1.45}}>
                    {textosPolitica().carritoAviso}
                  </div>
                </div>
              );
            }
            return (
              <div role="alert" style={{background:C.red+"10",border:`1px solid ${C.red}35`,borderRadius:8,padding:"10px 12px",marginBottom:8}}>
                <div style={{color:C.red,fontSize:12,fontWeight:700,marginBottom:4}}>No se puede enviar a domicilio</div>
                {pol.bloqueados.map((b)=>(
                  <div key={String(b.prod?.id ?? b.motivo)} style={{color:C.dark,fontSize:12,lineHeight:1.45}}>• {b.motivo}</div>
                ))}
                <div style={{color:C.mid,fontSize:11,lineHeight:1.45,marginTop:8,marginBottom:8}}>Los antibióticos se entregan solo en sucursal, con receta. Recógelo ahí o quítalo del pedido.</div>
                <Btn sm col={BRAND.primary} onClick={()=>setEntrega("pickup")}>Recoger todo en sucursal</Btn>
              </div>
            );
          })()}
          {(() => {
            const canje = leerCanjeActivo();
            if (!canje) return null;
            return (
              <div style={{background:"#EAF0FB",border:`1px solid ${BRAND.secondary}40`,borderRadius:10,padding:"10px 12px",marginBottom:12,fontSize:12,color:BRAND.primary,lineHeight:1.45}}>
                Canje activo: <strong>{canje.ben}</strong>
                {canje.codigo ? ` · código ${canje.codigo}` : ""}. Se confirma en sucursal al recoger o coordinar el envío.
                {" "}
                <button type="button" onClick={()=>{ limpiarCanjeActivo(); setCanjeTick((n)=>n+1); }} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,cursor:"pointer",textDecoration:"underline",padding:"8px 10px",minHeight:44}}>Quitar</button>
              </div>
            );
          })()}
          <div style={{borderTop:`1px solid ${C.border}`,paddingTop:14,marginTop:8,marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
              <span style={{color:C.mid,fontSize:13}}>Productos</span>
              <span style={{color:C.dark,fontWeight:700}}>{$peso(sub)}</span>
            </div>
            {cargoPlataformaOnline({ entrega }) > 0 ? (
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
                <span style={{color:C.mid,fontSize:13}}>{CONCEPTO_CARGO_PLATAFORMA}</span>
                <span style={{color:C.dark,fontWeight:700}}>{$peso(cargoPlataformaOnline({ entrega }))}</span>
              </div>
            ) : null}
            <div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:C.dark,fontWeight:800,fontSize:16}}>Total</span><span style={{color:BRAND.primary,fontWeight:900,fontSize:22}}>{$peso(totalPedidoConPlataforma(sub, { entrega }) || sub)}</span></div>
            <div style={{color:"#92400e",fontSize:12,fontWeight:700,marginTop:6}}>
              <IconLabel Icon={Star} color="#92400e" size={13}>+{labelPts(Math.floor(sub/10))}</IconLabel>
            </div>
          </div>
          {carritoEncargo && (
            <div style={{background:BRAND.secondary+"10",border:`1px solid ${BRAND.secondary}30`,borderRadius:10,padding:"10px 12px",marginBottom:12,fontSize:12,color:BRAND.primary,lineHeight:1.5}}>
              <strong>Encargo bajo pedido.</strong> Apartas el total con tarjeta de crédito y se cobra cuando lo conseguimos (24-48 hrs). Si no lo conseguimos, cancelamos sin cargo.
            </div>
          )}
          <Btn
            onClick={()=>setPage("checkout")}
            col={BRAND.primary}
            full
            disabled={entrega!=="pickup" && !validarCarritoPolitica(cart, "envio").ok}
          >{carritoEncargo?"Continuar para apartar →":entrega==="cdmx"?"Continuar con el pedido →":"Proceder al pago →"}</Btn>
          <div style={{color:C.dim,fontSize:11,textAlign:"center",marginTop:10}}>
            <IconLabel Icon={Lock} color={C.dim} size={12}>Pago 100% seguro · SSL</IconLabel>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── CHECKOUT ──────────────────────────────────────────────────
function Checkout({cart,setCart,setPage,user,setUser,entrega="pickup",catalogoProductos=[]}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const mapaPromos = useContext(TiendaPromosCtx);
  const unitTienda = (c) => {
    // Precio de tarjeta (3.49%+IVA). Sin cargo de Servicio aparte.
    return ofertaDeProducto(c, mapaPromos.get(c.id)).oferta;
  };
  const cobroDe=(c)=>unitTienda(c) * (Number(c.qty)||0);
  useEffect(() => {
    setBloqueaReloadApp(true, "tienda-checkout");
    return () => setBloqueaReloadApp(false, "tienda-checkout");
  }, []);
  const [step,setStep]=useState(1);
  const [datos,setDatos]=useState(()=>{
    const split = splitCalleYNumero(user?.calle || "");
    return {
      nombre:user?.nombre||"",
      tel:user?.telefono||"",
      email:user?.email||"",
      calle:split.calle||"",
      numero:split.numero||"",
      colonia:user?.colonia||"",
      cp:user?.cp||"",
      referencia:"",
      lat:null,
      lng:null,
    };
  });
  const calleEnvio = composeCheckoutCalle(datos.calle, datos.numero);
  const [metodo,setMetodo]=useState("mercadopago");
  const [conf,setConf]=useState(false);
  // Encargo bajo pedido: pedido ya creado, falta apartar con tarjeta (paso 3).
  const [reservaPendiente,setReservaPendiente]=useState(null);
  const esEncargo = tipoCarrito(cart) === "bajo_pedido";
  const [lastOrder,setLastOrder]=useState(null);
  const [guardando,setG]=useState(false);

  // Si el carrito se vacía (stock, reconciliación, etc.), no dejes "Confirmar" a $0.
  useEffect(() => {
    if (conf || guardando || reservaPendiente) return;
    if (!cart.length) {
      setStep(1);
      setPage("carrito");
    }
  }, [cart.length, conf, guardando, reservaPendiente, setPage]);

  const [checkoutMsg,setCheckoutMsg]=useState(null);
  const [envioEstimacion,setEnvioEstimacion]=useState(null);
  const [enviarReciboWhatsApp,setEnviarReciboWhatsApp]=useState(()=>{
    try {
      const saved = localStorage.getItem("farmacapital_whatsapp_recibo_optin");
      return saved == null ? true : saved === "1";
    } catch {
      return true;
    }
  });
  const [, setCanjeTick] = useState(0);
  const sub=cart.reduce((a,c)=>a+cobroDe(c),0);
  const ptsG=Math.floor(sub/10);
  const canjeActivo = leerCanjeActivo();

  const catalogoById = useMemo(() => {
    const m = new Map();
    for (const p of catalogoProductos || []) {
      m.set(tiendaNormProductId(p.id), p);
    }
    return m;
  }, [catalogoProductos]);

  useEffect(() => {
    if (!catalogoById.size || !cart.length) return;
    setCart((prev) => {
      const next = [];
      const msgs = [];
      let changed = false;
      for (const line of prev) {
        const id = tiendaNormProductId(line.id);
        const live = catalogoById.get(id);
        if (!live) {
          msgs.push(`"${line.nombre}" ya no está en catálogo.`);
          changed = true;
          continue;
        }
        if (!live.activo) {
          msgs.push(`"${line.nombre}" ya no está disponible.`);
          changed = true;
          continue;
        }
        const stCol = Number(live.stock) || 0;
        const want = Number(line.qty) || 0;
        let qty = want;
        if (esBajoPedido(live) !== esBajoPedido(line)) {
          msgs.push(`"${line.nombre}" cambió de disponibilidad; vuelve a agregarlo.`);
          changed = true;
          continue;
        }
        if (esBajoPedido(live)) {
          if (ctaBajoPedido(live) !== "encargar") {
            msgs.push(`"${line.nombre}" ahora se ordena; te cotizamos el precio.`);
            changed = true;
            continue;
          }
          qty = Math.min(Math.max(want, 0), CANTIDAD_MAX_BAJO_PEDIDO);
          if (qty <= 0) { changed = true; continue; }
          if (qty !== want) changed = true;
        } else if (stCol > 0) {
          qty = Math.min(want, stCol);
          if (qty <= 0) {
            changed = true;
            continue;
          }
          if (qty < want) {
            msgs.push(`"${line.nombre}": cantidad ${want} → ${qty}.`);
            changed = true;
          }
        } else if (want <= 0) {
          changed = true;
          continue;
        }
        const precio = Number(live.precio) || Number(line.precio) || 0;
        if (precio !== Number(line.precio)) changed = true;
        next.push({
          ...line,
          id,
          qty,
          stock: stCol > 0 ? stCol : Number(line.stock) || 0,
          precio,
          precio_ancla: live.precio_ancla,
          bajo_pedido: live.bajo_pedido === true,
          activo: live.activo,
        });
      }
      if (!changed) return prev;
      if (msgs.length) showToast(msgs.slice(0, 4).join(" ") + (msgs.length > 4 ? "…" : ""), "warning");
      if (next.length === 0 && prev.length > 0) {
        showToast("Tu carrito quedó vacío. Vuelve al catálogo.", "info");
      }
      return next;
    });
  }, [catalogoById, setCart, cart.length]);

  const notifyCheckout = (msg, type = "warning") => {
    setCheckoutMsg({ text: String(msg || ""), type });
    showToast(msg, type);
  };

  useEffect(() => {
    const splitUser = splitCalleYNumero(user?.calle || "");
    const profile = {
      nombre: String(user?.nombre || "").trim(),
      tel: String(user?.telefono || "").trim(),
      email: String(user?.email || "").trim(),
      calle: splitUser.calle || "",
      numero: splitUser.numero || "",
      colonia: user?.colonia || "",
      cp: user?.cp || "",
    };
    let draft = {};
    try {
      const raw = localStorage.getItem(checkoutAddressDraftKey(user));
      if (raw) {
        const saved = JSON.parse(raw);
        const savedCalle = String(saved?.calle || "");
        const savedNumero = String(saved?.numero || "").trim();
        const splitSaved = savedNumero
          ? { calle: savedCalle, numero: savedNumero }
          : splitCalleYNumero(savedCalle || profile.calle);
        draft = {
          calle: String(splitSaved.calle || ""),
          numero: String(splitSaved.numero || ""),
          colonia: cleanCheckoutColonia(saved?.colonia || ""),
          cp: String(saved?.cp || ""),
          referencia: String(saved?.referencia || ""),
          lat: Number.isFinite(Number(saved?.lat)) ? Number(saved.lat) : null,
          lng: Number.isFinite(Number(saved?.lng)) ? Number(saved.lng) : null,
        };
      }
    } catch (_) { /* noop */ }
    // No pisar lo que el cliente ya escribió con cadenas vacías del perfil.
    setDatos((prev) => ({
      ...prev,
      nombre: profile.nombre || prev.nombre || "",
      tel: profile.tel || prev.tel || "",
      email: profile.email || prev.email || "",
      calle: draft.calle || profile.calle || prev.calle || "",
      numero: draft.numero || profile.numero || prev.numero || "",
      colonia: draft.colonia || cleanCheckoutColonia(profile.colonia || prev.colonia || ""),
      cp: draft.cp || profile.cp || prev.cp || "",
      referencia: draft.referencia != null && draft.referencia !== ""
        ? draft.referencia
        : (prev.referencia || ""),
      lat: draft.lat != null ? draft.lat : (prev.lat ?? null),
      lng: draft.lng != null ? draft.lng : (prev.lng ?? null),
    }));
  }, [user?.id, user?.telefono, user?.nombre, user?.email, user?.calle, user?.colonia, user?.cp]);

  useEffect(() => {
    const payload = {
      calle: String(datos.calle || "").trim(),
      numero: String(datos.numero || "").trim(),
      colonia: cleanCheckoutColonia(datos.colonia || ""),
      cp: String(datos.cp || "").trim(),
      referencia: String(datos.referencia || "").trim(),
      lat: Number.isFinite(Number(datos.lat)) ? Number(datos.lat) : null,
      lng: Number.isFinite(Number(datos.lng)) ? Number(datos.lng) : null,
    };
    try {
      localStorage.setItem(checkoutAddressDraftKey(user), JSON.stringify(payload));
    } catch (_) { /* noop */ }
  }, [datos.calle, datos.numero, datos.colonia, datos.cp, datos.referencia, datos.lat, datos.lng, user?.id, user?.telefono]);

  useEffect(() => {
    try {
      localStorage.setItem("farmacapital_whatsapp_recibo_optin", enviarReciboWhatsApp ? "1" : "0");
    } catch (_) { /* noop */ }
  }, [enviarReciboWhatsApp]);

  const nombreOk = String(datos.nombre || "").trim().length >= 3;
  const telOk = soloDigitosTel(datos.tel || "").length >= 10;
  const emailOk = correoTiendaValido(datos.email || "");
  const tipoEntregaRpc = mapUiEntregaToRpc(entrega).tipo_entrega;
  const direccionOk = tipoEntregaRpc !== "envio" || isCheckoutDestinoListo(datos);
  const datosCheckoutCompletos = nombreOk && telOk && emailOk && direccionOk;
  const envioEstimacionActiva = entrega === "cdmx" && direccionOk
    ? (envioEstimacion || estimarEnvioDesdeCoords({
      lat: datos.lat,
      lng: datos.lng,
      subtotal: sub,
      config: getEnvioConfigCliente(),
    }))
    : null;
  const envioListoParaPagar = checkoutPuedePedirEnvio({
    entrega,
    direccionOk,
  });
  const envioFueraRadio = false;
  const envioFee = 0;
  const cargoPlataforma = cart.length ? cargoPlataformaOnline({ entrega }) : 0;
  const totalPagar = totalPedidoConPlataforma(sub, { entrega }) || Math.round(sub * 100) / 100;

  useEffect(() => {
    if (entrega === "pickup" || !direccionOk) {
      setEnvioEstimacion(null);
      return undefined;
    }
    const t = setTimeout(() => {
      setEnvioEstimacion(estimarEnvioDesdeCoords({
        lat: datos.lat,
        lng: datos.lng,
        subtotal: sub,
        config: getEnvioConfigCliente(),
      }));
    }, 200);
    return () => clearTimeout(t);
  }, [entrega, direccionOk, datos.lat, datos.lng, sub]);
  const faltantesCheckout = useMemo(() => {
    const f = [];
    if (!nombreOk) f.push("nombre completo (mín. 3 letras)");
    if (!telOk) f.push("teléfono de 10 dígitos");
    if (!emailOk) f.push("correo válido");
    if (!direccionOk && tipoEntregaRpc === "envio") {
      const destFaltan = checkoutDestinoFaltantes(datos);
      f.push(destFaltan.length ? destFaltan.join(", ") : "destino de entrega");
    }
    return f;
  }, [nombreOk, telOk, emailOk, direccionOk, tipoEntregaRpc]);

  const confirmar=async()=>{
    if (!cart.length) return;
    const invalidItems = cart.filter(c => !Number.isFinite(Number(c.precio)) || Number(c.precio) <= 0 || !Number.isFinite(Number(c.qty)) || Number(c.qty) <= 0);
    if (invalidItems.length) {
      notifyCheckout("Hay productos con precio o cantidad inválidos. Revisa tu carrito.", "warning");
      return;
    }
    if (!datosCheckoutCompletos) {
      notifyCheckout(
        tipoEntregaRpc === "envio"
          ? "Completa nombre, telefono, correo y direccion (calle, colonia y CP) antes de confirmar."
          : "Completa nombre, telefono y correo antes de confirmar.",
        "warning"
      );
      return;
    }
    setG(true);
    try{
      const productIds = [...new Set(cart.map(c => tiendaNormProductId(c.id)))];
      const numericIds = productIds.filter((id) => Number.isFinite(Number(id))).map((id) => Number(id));
      const [{ data: stockRows }, { data: lotesRowsRaw }] = await Promise.all([
        supabase
          .from("productos")
          .select("id,stock,precio,descuento_pct,activo,requiere_receta,categoria,bajo_pedido,controlado,tipo")
          .in("id", productIds),
        supabase.rpc("tienda_public_lotes_resumen_checkout", { p_producto_ids: numericIds }),
      ]);
      const lotesRows = Array.isArray(lotesRowsRaw) ? lotesRowsRaw : [];
      const sumLotes = tiendaSumLotesByProduct(lotesRows);
      const stockMap = new Map((stockRows||[]).map(p=>[tiendaNormProductId(p.id), p]));
      // Reconciliación automática de carrito contra inventario vivo:
      // evita bloquear al usuario por productos obsoletos.
      const reconciled = [];
      const cambios = [];
      for (const c of cart) {
        const id = tiendaNormProductId(c.id);
        const dbp = stockMap.get(id);
        if (!dbp) {
          cambios.push(`• ${c.nombre}: ya no disponible`);
          continue;
        }
        if (!dbp.activo) {
          cambios.push(`• ${c.nombre}: producto inactivo`);
          continue;
        }
        if (esServicio(dbp)) {
          cambios.push(`• ${c.nombre}: la atención solo se cobra en mostrador`);
          continue;
        }
        if ((dbp.bajo_pedido === true) !== esBajoPedido(c)) {
          cambios.push(`• ${c.nombre}: cambió de disponibilidad, vuelve a agregarlo`);
          continue;
        }
        if (dbp.bajo_pedido === true) {
          // Encargo: no depende de stock; precio web = ancla con MP (igual que el servidor).
          const precioWeb = precioOnlineMp(dbp.precio);
          if (precioWeb == null) {
            cambios.push(`• ${c.nombre}: ahora es por cotización`);
            continue;
          }
          const qtyReqBp = Math.min(Number(c.qty || 0), CANTIDAD_MAX_BAJO_PEDIDO);
          if (Number(c.precio) !== precioWeb) cambios.push(`• ${c.nombre}: precio actualizado a ${$(precioWeb)}`);
          reconciled.push({ ...c, id, qty: qtyReqBp, stock: 0, precio: precioWeb, precio_ancla: Number(dbp.precio), descuento_pct: 0, bajo_pedido: true, activo: dbp.activo });
          continue;
        }
        const eff = tiendaEffectiveStockFromDb(dbp, sumLotes);
        const qtyReq = Number(c.qty || 0);
        if (eff <= 0) {
          cambios.push(`• ${c.nombre}: sin stock`);
          continue;
        }
        if (eff < qtyReq) {
          cambios.push(`• ${c.nombre}: ${qtyReq} → ${eff}`);
        }
        const precioWeb = precioOnlineMp(dbp.precio);
        if (precioWeb == null) {
          cambios.push(`• ${c.nombre}: ahora es por cotización`);
          continue;
        }
        if (Number(c.precio) !== precioWeb) cambios.push(`• ${c.nombre}: precio actualizado a ${$(precioWeb)}`);
        reconciled.push({
          ...c,
          id,
          qty: Math.min(qtyReq, eff),
          stock: eff,
          precio: precioWeb,
          precio_ancla: Number(dbp.precio),
          descuento_pct: Number(dbp.descuento_pct ?? c.descuento_pct ?? 0),
          activo: dbp.activo,
        });
      }
      if (!reconciled.length) {
        setCart([]);
        notifyCheckout("Tu carrito quedó sin productos disponibles. Vuelve al catálogo para agregar nuevos.", "warning");
        setStep(1);
        setPage("carrito");
        setG(false);
        return;
      }
      if (cambios.length) {
        setCart(reconciled);
        const detalle = cambios.slice(0, 4).join("\n");
        notifyCheckout(`Actualizamos tu carrito con inventario real:\n${detalle}${cambios.length > 4 ? "\n…" : ""}\n\nRevisa y confirma de nuevo.`, "warning");
        setG(false);
        return;
      }

      const politica = validarCarritoPolitica(
        reconciled.map((c) => ({ ...c, ...(stockMap.get(tiendaNormProductId(c.id)) || {}) })),
        entrega === "pickup" ? "recoger" : "envio"
      );
      if (!politica.ok) {
        notifyCheckout(`Revisa tu carrito:\n${politica.bloqueados.map((b)=>`• ${b.motivo}`).join("\n")}\n\nQuítalo o elige recoger en farmacia.`, "warning");
        setG(false);
        return;
      }
      const { ok, bloqueados } = validarCarritoParaEntrega(reconciled, entrega, stockMap, {
        permiteEnTiendaWeb: productoPermitidoEnTiendaFarmaciaWeb,
        razonNoPermitidoTienda: razonBloqueoProductoTiendaFarmacia,
      });
      if (!ok) {
        notifyCheckout(`Hay productos no permitidos para esta entrega:\n${bloqueados.map(b=>`• ${b.nombre}: ${b.razon}`).join("\n")}`, "warning");
        setG(false);
        return;
      }

      const { tipo_entrega, order_channel, fulfillment_type, ui_entrega } = mapUiEntregaToRpc(entrega);
      const direccionStr = [calleEnvio, datos.colonia, datos.cp].filter(Boolean).join(", ").trim() || null;
      if (tipo_entrega === "envio" && (!direccionStr || direccionStr.length < 8 || !checkoutNumeroOk(datos.numero))) {
        notifyCheckout("Para envío a domicilio completa calle, número exterior, colonia y código postal.", "warning");
        setG(false);
        return;
      }
      if (tipo_entrega === "envio" && !envioListoParaPagar) {
        notifyCheckout("Completa la dirección de entrega para continuar.", "warning");
        setG(false);
        return;
      }
      const tokCli = getClienteToken();
      const esInvitado = !tokCli;

      // Si tiene sesión, persistir datos al perfil para no reescribir en próximas compras
      if (!esInvitado) {
        try {
          await supabase.rpc("cliente_actualizar_perfil", {
            p_session_token: tokCli,
            p_nombre: String(datos.nombre || "").trim() || null,
            p_email: String(datos.email || "").trim() || null,
            p_calle: calleEnvio || null,
            p_colonia: String(datos.colonia || "").trim() || null,
            p_cp: String(datos.cp || "").trim() || null,
            p_rfc: null,
            p_razon_social: null,
          });
          if (typeof setUser === "function") {
            setUser((prev) => ({
              ...(prev || {}),
              nombre: String(datos.nombre || "").trim() || prev?.nombre || "",
              email: String(datos.email || "").trim() || prev?.email || "",
              calle: calleEnvio || prev?.calle || "",
              colonia: String(datos.colonia || "").trim() || prev?.colonia || "",
              cp: String(datos.cp || "").trim() || prev?.cp || "",
            }));
          }
        } catch (e) {
          console.warn("[Checkout] cliente_actualizar_perfil:", e);
        }
      }

      const p_cart = reconciled.map(c => ({
        producto_id: tiendaNormProductId(c.id),
        cantidad:    Number(c.qty),
      }));

      const tipoCart = tipoCarrito(reconciled);
      if (tipoCart === "mixto") {
        notifyCheckout("Los productos por encargo se pagan aparte. Deja en el carrito solo encargos o solo productos en existencia.", "warning");
        setG(false);
        return;
      }
      const encargo = tipoCart === "bajo_pedido";
      const esPickupCheckout = !encargo && tipo_entrega === "recoger";
      const metodoRpc = esPickupCheckout ? METODO_PENDIENTE_TIENDA : metodo;

      const { data: resp, error: rpcErr } = encargo
        ? await supabase.rpc("cliente_crear_pedido_bajo_pedido", {
          p_session_token: esInvitado ? null : tokCli,
          p_cart,
          p_tipo_entrega: tipo_entrega,
          p_direccion: tipo_entrega === "envio" ? direccionStr : null,
          p_guest_nombre: esInvitado ? String(datos.nombre || "").trim() || null : null,
          p_guest_telefono: esInvitado && telefonoMxValido(datos.tel)
            ? normalizarTelefonoMxGuardar(datos.tel)
            : null,
          p_guest_email: esInvitado ? String(datos.email || "").trim() || null : null,
          p_whatsapp_recibo: Boolean(enviarReciboWhatsApp),
        })
        : await supabase.rpc("cliente_crear_pedido_online", {
        p_session_token: esInvitado ? null : tokCli,
        p_cart,
        p_metodo_pago: metodoRpc,
        p_tipo_entrega: tipo_entrega,
        p_direccion: tipo_entrega === "envio" ? direccionStr : null,
        p_guest_nombre: esInvitado ? String(datos.nombre || "").trim() || null : null,
        p_guest_telefono: esInvitado && telefonoMxValido(datos.tel)
          ? normalizarTelefonoMxGuardar(datos.tel)
          : null,
        p_guest_email: esInvitado ? String(datos.email || "").trim() || null : null,
        p_reservation_session_id: null,
        p_whatsapp_recibo: Boolean(enviarReciboWhatsApp),
      });
      if (rpcErr) throw rpcErr;
      if (!resp?.success) {
        notifyCheckout(resp?.error || "No se pudo crear el pedido", "error");
        setG(false); return;
      }

      const subSnap = reconciled.reduce((a,c)=>a+cobroDe(c),0);
      let totalSnap = subSnap;
      let envioSnap = 0;

      if (tipo_entrega === "envio") {
        const attached = await attachEnvioPedido({
          pedidoId: resp.pedido_id,
          sessionToken: tokCli || null,
          guest: esInvitado,
          guestPhone: esInvitado ? soloDigitosTel(datos.tel).slice(-10) : undefined,
          guestNombre: esInvitado ? String(datos.nombre || "").trim() || undefined : undefined,
          guestEmail: esInvitado ? String(datos.email || "").trim() || undefined : undefined,
          calle: calleEnvio,
          colonia: datos.colonia,
          cp: datos.cp,
          referencia: datos.referencia,
          lat: datos.lat,
          lng: datos.lng,
          displayedFeeMxn: envioFee,
        });
        if (!attached.ok) {
          // El pedido ya existe (con dirección en pedidos.direccion). No dejes al
          // cliente reintentar y duplicar: confirma con aviso y limpia el carrito.
          console.warn("[Checkout] attach envío:", attached.error || attached.detail || attached);
          setLastOrder({
            sub: subSnap,
            productos: subSnap,
            envioFee: 0,
            envioPendienteCotizacion: true,
            envioAttachError: true,
            ptsG: Math.floor(subSnap / 10),
            lines: reconciled.map(c=>({ nombre:c.nombre, qty:c.qty, precio: unitTienda(c) })),
            entregaUi: entrega,
            tipo_entrega,
            order_channel,
            fulfillment_type,
            ui_entrega: ui_entrega || null,
            datosTel: datos.tel,
            pedidoId: resp.pedido_id,
            metodoPago: "mercadopago",
            whatsappRecibo: enviarReciboWhatsApp,
          });
          notifyCheckout(
            "Pedido creado. No pudimos guardar la dirección para cotizar el envío; te contactamos por WhatsApp o correo. Si prefieres, elige recoger en sucursal la próxima vez.",
            "warning"
          );
          setG(false);
          setConf(true);
          setCart([]);
          return;
        }
        totalSnap = Number(attached.total || subSnap);
        envioSnap = 0;
      }

      if (encargo) {
        const totalServidor = Number(resp.total || 0) + envioSnap;
        setReservaPendiente({
          pedidoId: resp.pedido_id,
          monto: Number(tipo_entrega === "envio" ? totalSnap : totalServidor) || totalPagar,
          email: String(datos.email || "").trim(),
          guest: esInvitado,
          guestPhone: esInvitado ? soloDigitosTel(datos.tel) : undefined,
          clienteToken: tokCli || null,
          lastOrder: {
            sub: tipo_entrega === "envio" ? totalSnap : totalServidor,
            productos: Number(resp.total || subSnap),
            envioFee: envioSnap,
            ptsG: Math.floor(Number(resp.total || subSnap) / 10),
            lines: reconciled.map(c=>({ nombre:c.nombre, qty:c.qty, precio: Number(c.precio) })),
            entregaUi: entrega,
            tipo_entrega,
            order_channel,
            fulfillment_type,
            ui_entrega: ui_entrega || null,
            datosTel: datos.tel,
            pedidoId: resp.pedido_id,
            metodoPago: "tarjeta",
            whatsappRecibo: enviarReciboWhatsApp,
            reservado: true,
          },
        });
        setStep(3);
        setG(false);
        return;
      }

      // Domicilio anaquel: la orden entra a Pedidos en línea; el vendedor cotiza y el cliente paga después.
      if (!encargo && tipo_entrega === "envio") {
        setLastOrder({
          sub: totalSnap,
          productos: subSnap,
          envioFee: 0,
          envioPendienteCotizacion: true,
          ptsG: Math.floor(subSnap / 10),
          lines: reconciled.map(c=>({ nombre:c.nombre, qty:c.qty, precio: unitTienda(c) })),
          entregaUi: entrega,
          tipo_entrega,
          order_channel,
          fulfillment_type,
          ui_entrega: ui_entrega || null,
          datosTel: datos.tel,
          pedidoId: resp.pedido_id,
          metodoPago: "mercadopago",
          whatsappRecibo: enviarReciboWhatsApp,
        });
        // Domicilio sin cobro: no mandar “pedido confirmado” / recibo. El aviso sale al cotizar el envío.
        setG(false);
        setConf(true);
        setCart([]);
        return;
      }

      // Pickup de anaquel: confirmado sin Preference / Link MP; cobro en tienda (BBVA).
      if (esPickupCheckout) {
        const ptsPickup = Number(resp?.puntos_ganados) || 0;
        setLastOrder({
          sub: totalSnap,
          productos: subSnap,
          envioFee: 0,
          ptsG: ptsPickup,
          lines: reconciled.map(c=>({ nombre:c.nombre, qty:c.qty, precio: unitTienda(c) })),
          entregaUi: entrega,
          tipo_entrega,
          order_channel,
          fulfillment_type,
          ui_entrega: ui_entrega || null,
          datosTel: datos.tel,
          pedidoId: resp.pedido_id,
          metodoPago: METODO_PENDIENTE_TIENDA,
          cobroEnTienda: true,
          whatsappRecibo: enviarReciboWhatsApp,
        });
        if (enviarReciboWhatsApp) {
          notifyOnlineOrderReceipt({
            pedidoId: resp.pedido_id,
            sessionToken: tokCli || null,
            phoneVerify: tokCli ? null : soloDigitosTel(datos.tel),
          }).catch((e) => console.warn("[Checkout] WhatsApp recibo:", e));
        }
        setG(false);
        setConf(true);
        setCart([]);
        return;
      }

      if (metodo === "mercadopago") {
        const baseUrl = window.location.origin;
        const mpResp = await fetch("/api/payments/mp/create-preference", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(tokCli ? { Authorization: `Bearer ${tokCli}` } : {}),
          },
          body: JSON.stringify({
            pedidoId: resp.pedido_id,
            amount: totalSnap,
            baseUrl,
            guest: esInvitado,
            guestPhone: esInvitado ? soloDigitosTel(datos.tel) : undefined,
            payer: {
              name: String(datos.nombre || "").trim() || null,
              email: String(datos.email || "").trim() || null,
            },
            items: reconciled.map((c) => ({
              title: c.nombre || "Producto",
              quantity: Number(c.qty) || 1,
              unit_price: unitTienda(c) || 0,
            })),
          }),
        });
        const mpData = await mpResp.json().catch(() => ({}));
        if (!mpResp.ok || !mpData?.ok || !(mpData.initPoint || mpData.sandboxInitPoint)) {
          notifyCheckout(
            "Pedido creado, pero no se pudo iniciar Mercado Pago. Puedes reintentar desde Mis pedidos.",
            "warning"
          );
          setLastOrder({
            sub: totalSnap,
            productos: subSnap,
            envioFee: envioSnap,
            ptsG,
            lines: reconciled.map(c=>({ nombre:c.nombre, qty:c.qty, precio: unitTienda(c) })),
            entregaUi: entrega,
            tipo_entrega,
            order_channel,
            fulfillment_type,
            ui_entrega: ui_entrega || null,
            datosTel: datos.tel,
            pedidoId: resp.pedido_id,
            whatsappRecibo: enviarReciboWhatsApp,
          });
          setConf(true);
          setCart([]);
          setG(false);
          return;
        }
        try {
          sessionStorage.setItem(`fc_wa_recibo_${resp.pedido_id}`, enviarReciboWhatsApp ? "1" : "0");
        } catch (_) { /* noop */ }
        setCart([]);
        window.location.href = mpData.initPoint || mpData.sandboxInitPoint;
        return;
      }

      setLastOrder({
        sub: totalSnap,
        productos: subSnap,
        envioFee: envioSnap,
        ptsG: Math.floor(subSnap/10),
        lines: reconciled.map(c=>({ nombre:c.nombre, qty:c.qty, precio: unitTienda(c) })),
        entregaUi: entrega,
        tipo_entrega,
        order_channel,
        fulfillment_type,
        ui_entrega: ui_entrega || null,
        datosTel: datos.tel,
        pedidoId: resp.pedido_id,
        metodoPago: metodo,
        whatsappRecibo: enviarReciboWhatsApp,
      });
      if (enviarReciboWhatsApp) {
        notifyOnlineOrderReceipt({
          pedidoId: resp.pedido_id,
          sessionToken: tokCli || null,
          phoneVerify: tokCli ? null : soloDigitosTel(datos.tel),
        }).catch((e) => console.warn("[Checkout] WhatsApp recibo:", e));
      }
      setG(false);
      setConf(true);
      setCart([]);
      return;
    }catch(e){
      console.warn(e);
      const msg = e?.message || e?.error_description || (typeof e === "string" ? e : "");
      if (msg && (msg.includes("Stock insuficiente") || msg.includes("stock insuficiente"))) {
        notifyCheckout(msg, "warning");
      } else {
        notifyCheckout(msg ? `No se pudo confirmar: ${msg}` : "No se pudo confirmar el pedido. Intenta nuevamente.", "error");
      }
    }
    setG(false);
  };
  if(conf&&lastOrder){
    const folio = formatFolioOnline(lastOrder.pedidoId);
    const esPickup = lastOrder.tipo_entrega==="recoger";
    const copyConf = copyConfirmacionPedido(lastOrder);
    const reenviarReciboWhatsApp = () => {
      openWhatsAppToFarmacia(buildCustomerToFarmaciaMessage({
        pedidoId: lastOrder.pedidoId,
        total: lastOrder.sub,
        customerTel: lastOrder.datosTel,
      }));
    };
    const instruccionEntrega = esPickup
      ? `Pagas al recoger en farmacia con tarjeta. Te avisamos por WhatsApp cuando esté listo. Muestra este folio o menciona tu teléfono.`
      : lastOrder.envioAttachError
        ? "Pedido registrado. Cotizamos el envío con la dirección que nos diste y te avisamos por WhatsApp o correo para pagar productos + transporte."
      : lastOrder.envioPendienteCotizacion
        ? "Aún no pagas. Cotizamos el envío y te llega un correo o WhatsApp para pagar productos + transporte juntos en Mi cuenta."
        : lastOrder.envioFee
          ? `Envío ${formatEnvioMoney(lastOrder.envioFee)} en tu pago. Te avisamos cuando salga el mensajero.`
          : "Te avisamos cuando salga el mensajero.";
    const IconoEntrega = esPickup ? Store : Bike;
    return(
      <div style={{maxWidth:560,margin:"clamp(32px,10vw,72px) auto",padding:"0 16px",textAlign:"center"}}>
        <TiendaIconWell Icon={CircleCheck} color={BRAND.accent} />
        <h1 style={{color:C.dark,fontSize:"clamp(20px,5vw,26px)",fontWeight:800,marginBottom:8,lineHeight:1.2}}>{copyConf.titulo}</h1>
        {lastOrder.reservado && (
          <p style={{color:C.mid,fontSize:14,lineHeight:1.6,margin:"0 auto 8px",maxWidth:460}}>
            Reservamos {$(lastOrder.sub)} en tu tarjeta; todavía no se cobra. Lo conseguimos en 24-48 hrs y cobramos cuando esté listo. Si no lo conseguimos, cancelamos la reserva sin cargo y te avisamos por WhatsApp.
          </p>
        )}
        {folio&&(
          <div style={{background:BRAND.primary,borderRadius:14,padding:"18px 24px",margin:"18px 0",display:"inline-block",minWidth:200}}>
            <div style={{color:"rgba(255,255,255,0.75)",fontSize:11,fontWeight:600,letterSpacing:2,textTransform:"uppercase",marginBottom:4}}>Tu folio</div>
            <div style={{color:"#fff",fontSize:"clamp(24px,7vw,34px)",fontWeight:900,letterSpacing:1}}>{folio}</div>
          </div>
        )}
        <div style={{background:C.white,border:`1px solid ${C.border}`,borderRadius:12,padding:"16px 20px",marginBottom:16,textAlign:"left"}}>
          <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
            <div style={{width:40,height:40,borderRadius:10,background:BRAND.primary+"10",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              <IconoEntrega size={20} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
            </div>
            <div>
              <div style={{color:C.dark,fontWeight:700,fontSize:14,marginBottom:4}}>
                {esPickup?"Recoger en sucursal":"Entrega a domicilio"}
              </div>
              <div style={{color:C.mid,fontSize:13,lineHeight:1.5}}>{instruccionEntrega}</div>
              {esPickup && (
                <a href={CONTACTO.maps_url} target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",gap:6,marginTop:8,color:BRAND.primary,fontWeight:700,fontSize:13,textDecoration:"none"}}>
                  <MapPin size={14} strokeWidth={1.75} aria-hidden />
                  Cómo llegar (Google Maps) →
                </a>
              )}
            </div>
          </div>
        </div>
        {lastOrder.lines?.length>0&&(
          <div style={{background:C.white,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 16px",marginBottom:16,textAlign:"left"}}>
            {lastOrder.lines.map((i,idx)=>(
              <div key={idx} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:idx<lastOrder.lines.length-1?`1px solid ${C.border}`:"none"}}>
                <span style={{color:C.dark,fontSize:13}}>{i.nombre} ×{i.qty}</span>
                <span style={{color:BRAND.primary,fontWeight:700,fontSize:13}}>${(Number(i.precio)*Number(i.qty)).toFixed(2)}</span>
              </div>
            ))}
            <div style={{display:"flex",justifyContent:"space-between",paddingTop:8,marginTop:4,borderTop:`1px solid ${C.border}`}}>
              <span style={{color:C.dark,fontWeight:800}}>{copyConf.totalLabel}</span>
              <span style={{color:BRAND.primary,fontWeight:900}}>${Number(lastOrder.sub).toFixed(2)}</span>
            </div>
          </div>
        )}
        <div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",marginBottom:16}}>
          <Btn onClick={()=>setPage("home")} col={BRAND.primary}>Ir al inicio</Btn>
          {user&&<Btn onClick={()=>setPage("cuenta")} outline col={BRAND.primary}>Ver mis pedidos</Btn>}
          {lastOrder.datosTel && (
            <Btn onClick={reenviarReciboWhatsApp} outline col="#25D366" style={{display:"inline-flex",alignItems:"center",gap:8}}>
              <MessageCircle size={16} strokeWidth={1.75} aria-hidden />
              Contactar por WhatsApp
            </Btn>
          )}
        </div>
        <div style={{background:"#f0fdf4",border:"1px solid #86efac",borderRadius:10,padding:"12px 16px",fontSize:13,color:"#166534",lineHeight:1.6}}>
          {lastOrder.reservado ? (
            <>
              Tu encargo quedó apartado con folio <strong>{folio}</strong>. Te escribimos por WhatsApp a <strong>{lastOrder.datosTel}</strong> cuando lo tengamos y cobremos la reserva.
            </>
          ) : lastOrder.envioPendienteCotizacion ? (
            <>
              {copyConf.pie} Folio <strong>{folio}</strong>
              {lastOrder.datosTel ? <> · te escribimos a <strong>{lastOrder.datosTel}</strong></> : null}.
            </>
          ) : lastOrder.whatsappRecibo !== false ? (
            <>
              Enviaremos el recibo a <strong>{lastOrder.datosTel}</strong> por WhatsApp desde la farmacia ({FARMACIA_WHATSAPP_DISPLAY}).
              {" "}Si no lo recibes en unos minutos, usa el botón de arriba o escríbenos con tu folio {folio}.
            </>
          ) : (
            <>
              Tu pedido quedó registrado con folio <strong>{folio}</strong>.
              {" "}Si prefieres el recibo por WhatsApp, usa el botón de arriba para escribirnos.
            </>
          )}
        </div>
      </div>
    );
  }
  return(
    <div style={{maxWidth:900,margin:"0 auto",padding:"clamp(20px,4vw,32px) 16px"}}>
      <h1 style={{color:C.dark,fontSize:"clamp(22px,5vw,26px)",fontWeight:800,marginBottom:24,lineHeight:1.2}}>Finalizar compra</h1>
      {canjeActivo && (
        <div style={{background:"#EAF0FB",border:`1px solid ${BRAND.secondary}40`,borderRadius:10,padding:"12px 14px",marginBottom:16,fontSize:13,color:BRAND.primary,lineHeight:1.5}}>
          Canje activo: <strong>{canjeActivo.ben}</strong>
          {canjeActivo.codigo ? ` · código ${canjeActivo.codigo}` : ""}. Menciónalo al recoger; el pago en línea cubre el total y el descuento se aplica en farmacia.
          {" "}
          <button type="button" onClick={()=>{ limpiarCanjeActivo(); setCanjeTick((n)=>n+1); }} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,cursor:"pointer",textDecoration:"underline",padding:0}}>Quitar canje</button>
        </div>
      )}
      {checkoutMsg?.text && (
        <div
          style={{
            marginBottom: 14,
            padding: "10px 12px",
            borderRadius: 10,
            border: `1px solid ${checkoutMsg.type === "error" ? C.red + "50" : "#f59e0b55"}`,
            background: checkoutMsg.type === "error" ? C.redDim : "#fef3c7",
            color: checkoutMsg.type === "error" ? C.red : "#92400e",
            fontSize: 13,
            whiteSpace: "pre-line",
            lineHeight: 1.45,
          }}
        >
          {checkoutMsg.text}
        </div>
      )}
      <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr min(300px,100%)",gap:24,alignItems:"start"}}>
        <div style={{minWidth:0}}>
          {step===1&&(()=>{
            const necesitaDireccion = entrega !== "pickup";
            const camposContacto = [
              ["Nombre completo","nombre","Ej. tu nombre","text","name","name"],
              ["Teléfono","tel","Ej. 55 1234 5678","tel","tel","tel"],
              ["Correo electrónico (obligatorio)","email","Ej. tu@correo.com","email","email","email"],
            ];
            const esInvitadoUI = !getClienteToken();
            return(
              <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:stack?20:24}}>
                {esInvitadoUI&&(
                  <div style={{background:"#f0fdf4",border:"1px solid #86efac",borderRadius:10,padding:"8px 12px",marginBottom:14,fontSize:12,color:"#166534"}}>
                    Compra como invitado · no necesitas cuenta.
                  </div>
                )}
                <div style={{color:C.dark,fontWeight:700,fontSize:"clamp(16px,4vw,18px)",marginBottom:18}}>
                  <IconLabel Icon={ClipboardList} color={BRAND.primary} size={18}>Datos de contacto</IconLabel>
                </div>
                <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:14,marginBottom:14}}>
                  {camposContacto.map(([l,k,ph,type,name,autoComplete])=>(
                    <div key={k} style={{gridColumn:!stack&&k==="email"?"1/-1":undefined}}>
                      <div style={{color:C.mid,fontSize:12,marginBottom:6,fontWeight:600}}>{l} <span style={{color:C.red}}>*</span></div>
                      <Inp
                        name={name}
                        autoComplete={autoComplete}
                        type={type}
                        value={datos[k]}
                        onChange={e=>setDatos(p=>({...p,[k]:e.target.value}))}
                        placeholder={ph}
                        style={{width:"100%",boxSizing:"border-box",fontSize:16}}
                      />
                    </div>
                  ))}
                </div>
                {necesitaDireccion && (
                  <div style={{fontSize:12,color:C.mid,marginTop:-4,marginBottom:14,lineHeight:1.45}}>
                    El correo es obligatorio. Cuando coticemos el envío te llega desde contacto@farmacapital.mx la liga para pagar productos + transporte.
                  </div>
                )}
                {necesitaDireccion&&(
                  <>
                    <div style={{color:C.dark,fontWeight:700,fontSize:15,margin:"4px 0 14px",paddingTop:14,borderTop:`1px solid ${C.border}`}}>
                      <IconLabel Icon={MapPin} color={BRAND.primary} size={16}>Dirección de entrega</IconLabel>
                    </div>
                    <div style={{marginBottom:14}}>
                      <div style={{color:C.mid,fontSize:12,marginBottom:6,fontWeight:600}}>¿A dónde entregamos? <span style={{color:C.red}}>*</span></div>
                      <DestinationPicker
                        calle={datos.calle}
                        numero={datos.numero}
                        colonia={datos.colonia}
                        cp={datos.cp}
                        lat={datos.lat}
                        lng={datos.lng}
                        referencia={datos.referencia}
                        user={user}
                        inputStyle={tiendaFieldStyle({width:"100%",boxSizing:"border-box",fontSize:16})}
                        fieldStyle={tiendaFieldStyle({width:"100%",boxSizing:"border-box",fontSize:16})}
                        onConfirm={(next)=>setDatos((p)=>({...p, ...next}))}
                        onNumeroChange={(val)=>setDatos((p)=>({...p, numero: val}))}
                        onColoniaChange={(val)=>setDatos((p)=>({...p, colonia: val}))}
                        onCpChange={(val)=>setDatos((p)=>({...p, cp: val}))}
                      />
                    </div>
                    <div style={{marginBottom:4}}>
                      <div style={{color:C.mid,fontSize:12,marginBottom:6,fontWeight:600}}>Depto / interior / referencia</div>
                      <Inp
                        value={datos.referencia || ""}
                        onChange={e=>setDatos(p=>({...p, referencia:e.target.value}))}
                        placeholder="Ej. depto 4, portón blanco…"
                        style={{width:"100%",boxSizing:"border-box",fontSize:16}}
                      />
                    </div>
                    {entrega==="cdmx"&&(
                      <div style={{marginTop:12,padding:"10px 12px",borderRadius:8,border:`1px solid ${envioFueraRadio?"#fca5a5":envioEstimacionActiva?.ok?"#86efac":C.border}`,background:envioFueraRadio?"#fef2f2":envioEstimacionActiva?.ok?"#f0fdf4":C.bg}}>
                        <div style={{color:C.dark,fontWeight:700,fontSize:13,marginBottom:4}}>
                          <IconLabel Icon={Bike} color={BRAND.primary} size={15}>
                            Entrega a domicilio
                          </IconLabel>
                        </div>
                        {!direccionOk && (
                          <div style={{fontSize:12,color:C.mid}}>
                            {checkoutDestinoFaltantes(datos).length
                              ? `Completa: ${checkoutDestinoFaltantes(datos).join(", ")}.`
                              : "Escribe tu calle, el CP y elige la colonia."}
                          </div>
                        )}
                        {direccionOk && (
                          <div style={{fontSize:13,color:"#166534",lineHeight:1.45}}>
                            Cotizamos el envío según tu dirección y te avisamos por WhatsApp o correo. No se cobra ahora.
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
                {!necesitaDireccion&&(
                  <div style={{background:"#EAF0FB",border:`1px solid ${BRAND.secondary}30`,borderRadius:8,padding:"9px 12px",fontSize:12,color:BRAND.primary,lineHeight:1.45}}>
                    Recoger en sucursal · Te damos un folio al pagar.{" "}
                    <a href={CONTACTO.maps_url} target="_blank" rel="noopener noreferrer" style={{color:BRAND.primary,fontWeight:700}}>Ver mapa</a>
                  </div>
                )}
                <div style={{marginTop:14,fontSize:12,color:C.mid}}>
                  {entrega==="pickup"
                    ? "Recoger en sucursal: confirmas el pedido ahora y pagas al recoger con tarjeta."
                    : "Domicilio: confirmas ahora. Cotizamos el envío y te avisamos; pagas en Mi cuenta."}
                </div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginTop: 12,
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: `1px solid ${enviarReciboWhatsApp ? "#86efac" : C.border}`,
                    background: enviarReciboWhatsApp ? "#f0fdf4" : C.bg,
                    cursor: "pointer",
                    fontSize: 13,
                    color: C.dark,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={enviarReciboWhatsApp}
                    onChange={(e) => setEnviarReciboWhatsApp(e.target.checked)}
                    style={{ accentColor: "#25D366", width: 20, height: 20, flexShrink: 0 }}
                  />
                  <span>Recibo por WhatsApp{datos.tel ? ` · ${datos.tel}` : ""}</span>
                </label>
                {!datosCheckoutCompletos && faltantesCheckout.length > 0 && (
                  <div role="alert" aria-live="polite" style={{marginTop:12,padding:"10px 12px",background:"#fef3c7",border:"1px solid #fcd34d",borderRadius:8,fontSize:12,color:"#92400e",lineHeight:1.45}}>
                    Para continuar completa: <strong>{faltantesCheckout.join(", ")}</strong>
                  </div>
                )}
                <Btn
                  onClick={()=>{
                    if (!cart.length) {
                      setPage("carrito");
                      return;
                    }
                    setMetodo(entrega === "pickup" ? METODO_PENDIENTE_TIENDA : "mercadopago");
                    setStep(2);
                  }}
                  col={BRAND.primary}
                  style={{marginTop:20,width:stack?"100%":undefined}}
                  disabled={!cart.length || !datosCheckoutCompletos || !envioListoParaPagar}
                >
                  {entrega==="pickup" ? "Revisar pedido →" : "Revisar y confirmar →"}
                </Btn>
              </div>
            );
          })()}
          {step===2&&(
            <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:stack?20:24}}>
              <div style={{color:C.dark,fontWeight:700,fontSize:"clamp(16px,4vw,18px)",marginBottom:14}}>Confirmar pedido</div>
              <div style={{fontSize:13,color:C.dark,lineHeight:1.55,marginBottom:14}}>
                <div style={{fontWeight:700}}>{datos.nombre}</div>
                <div style={{color:C.mid}}>{datos.tel} · {datos.email}</div>
                <div style={{marginTop:6}}>
                  {entrega==="pickup"
                    ? "Recoger en sucursal"
                    : `Envío a ${[calleEnvio, datos.colonia, datos.cp].filter(Boolean).join(", ")}`}
                </div>
                {entrega!=="pickup" && (
                  <div style={{marginTop:4,color:"#92400e",fontWeight:600}}>
                    {entrega!=="pickup"
                      ? "Cotizamos el envío y te avisamos. El transporte se suma al total de tu pedido en Mi cuenta."
                      : null}
                  </div>
                )}
                <div style={{marginTop:4,color:C.mid}}>
                  {esEncargo
                    ? "Encargo: reserva en tarjeta de crédito (se cobra al conseguirlo)"
                    : entrega==="pickup"
                      ? "Pagas al recoger con tarjeta"
                      : "Confirmas ahora. Cuando el envío esté cotizado, entras a Mi cuenta y pagas productos + envío."}
                </div>
                {enviarReciboWhatsApp && (
                  <div style={{marginTop:2,color:C.mid}}>Recibo por WhatsApp</div>
                )}
              </div>
              {cart.map(item=>(
                <div key={item.id} style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
                  <span style={{color:C.dark,fontSize:13,fontWeight:600,flex:1,minWidth:0,wordBreak:"break-word"}}>{nombrePublicoTienda({ nombre: tituloPublicoProducto(item) }) || item.nombre} ×{item.qty}</span>
                  <span style={{color:BRAND.primary,fontWeight:700,flexShrink:0}}>{$peso(cobroDe(item))}</span>
                </div>
              ))}
              {entrega!=="pickup"&&(
                <div style={{display:"flex",justifyContent:"space-between",marginTop:8}}>
                  <span style={{color:C.mid,fontSize:13}}>Envío a domicilio</span>
                  <span style={{color:C.dark,fontWeight:700}}>Lo cotiza el vendedor</span>
                </div>
              )}
              {cargoPlataforma > 0 ? (
              <div style={{display:"flex",justifyContent:"space-between",marginTop:8}}>
                <span style={{color:C.mid,fontSize:13}}>{CONCEPTO_CARGO_PLATAFORMA}</span>
                <span style={{color:C.dark,fontWeight:700}}>{$peso(cargoPlataforma)}</span>
              </div>
              ) : null}
              <div style={{display:"flex",justifyContent:"space-between",marginTop:12,paddingTop:10,borderTop:`1px solid ${C.border}`}}>
                <span style={{color:C.dark,fontWeight:800}}>Total</span>
                <span style={{color:BRAND.primary,fontWeight:900,fontSize:18}}>{$peso(totalPagar)}</span>
              </div>
              <div style={{display:"flex",gap:10,marginTop:16,flexWrap:"wrap"}}>
                <Btn onClick={()=>setStep(1)} outline col={C.mid} sm>← Atrás</Btn>
                <Btn onClick={confirmar} col={BRAND.primary} disabled={guardando||!cart.length||sub<=0||!datosCheckoutCompletos||!envioListoParaPagar} style={{flex:stack?1:undefined,minWidth:0}}>
                  {guardando
                    ? "Procesando…"
                    : esEncargo
                      ? "Continuar para apartar "+$peso(totalPagar)
                      : entrega==="pickup"
                        ? `Confirmar pedido · ${$peso(totalPagar)}`
                        : "Confirmar orden · "+$peso(totalPagar)}
                </Btn>
              </div>
            </div>
          )}
          {step===3&&reservaPendiente&&(
            <div style={{display:"grid",gap:12}}>
              <div style={{fontSize:13,color:C.mid,lineHeight:1.5}}>
                Pedido {formatFolioOnline(reservaPendiente.pedidoId)} creado. Falta apartar el pago para confirmar el encargo.
              </div>
              <ReservaTarjetaMP
                pedidoId={reservaPendiente.pedidoId}
                monto={reservaPendiente.monto}
                email={reservaPendiente.email}
                guest={reservaPendiente.guest}
                guestPhone={reservaPendiente.guestPhone}
                clienteToken={reservaPendiente.clienteToken}
                onReservado={(data)=>{
                  setLastOrder({ ...reservaPendiente.lastOrder, sub: Number(data?.reservado ?? reservaPendiente.monto), expiraAt: data?.expira_at || null });
                  setConf(true);
                  setCart([]);
                  setReservaPendiente(null);
                }}
              />
            </div>
          )}
        </div>
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:20,position:stack?"relative":"sticky",top:"calc(env(safe-area-inset-top, 0px) + 100px)"}}>
          <div style={{color:C.dark,fontWeight:700,fontSize:15,marginBottom:14}}>Tu pedido</div>
          {cart.map(item=>(<div key={item.id} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",gap:12,marginBottom:8}}><span style={{color:C.mid,fontSize:13,minWidth:0,overflowWrap:"anywhere"}}>{nombrePublicoTienda({ nombre: tituloPublicoProducto(item) }) || item.nombre} ×{item.qty}</span><span style={{color:C.dark,fontSize:13,fontWeight:600,whiteSpace:"nowrap",flexShrink:0}}>{$(cobroDe(item))}</span></div>))}
          {entrega!=="pickup"&&(
            <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
              <span style={{color:C.mid,fontSize:13}}>Envío a domicilio</span>
              <span style={{color:C.dark,fontSize:13,fontWeight:700}}>Lo cotiza el vendedor</span>
            </div>
          )}
          <div style={{borderTop:`1px solid ${C.border}`,marginTop:12,paddingTop:12}}><div style={{display:"flex",justifyContent:"space-between"}}><span style={{color:C.dark,fontWeight:800}}>Total</span><span style={{color:BRAND.primary,fontWeight:900,fontSize:20}}>{$peso(totalPagar)}</span></div></div>
        </div>
      </div>
    </div>
  );
}

// ── CONSULTORIO CON MAPA ──────────────────────────────────────
function AgendarCita({setPage,user}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const [nombre,setNombre]=useState(user?.nombre||"");
  const [tel,setTel]=useState(user?.telefono||"");
  const [fecha,setFecha]=useState("");
  const [hora,setHora]=useState("");
  const [motivo,setMotivo]=useState("");
  const [conf,setConf]=useState(false);
  const [citaId,setCitaId]=useState(null);
  const [waStatus,setWaStatus]=useState(null);
  const [guardando,setG]=useState(false);
  const [horasOcupadas,setHorasOcupadas]=useState([]);
  const [draftMsg, setDraftMsg] = useState("");
  const fechaInputRef = useRef(null);
  const horarios=horariosDisponiblesCita(fecha);
  const horariosLibres=horarios.filter(h=>!horasOcupadas.includes(h));

  useEffect(() => {
    if (!getClienteToken()) {
      setPostLoginPage("cita");
      setPage("login");
    }
  }, [setPage]);

  useEffect(() => {
    if (user?.nombre) setNombre(user.nombre);
    if (user?.telefono) setTel(user.telefono);
  }, [user?.nombre, user?.telefono]);

  const abrirCalendarioFecha = () => {
    const el = fechaInputRef.current;
    if (!el) return;
    try {
      if (typeof el.showPicker === "function") {
        el.showPicker();
        return;
      }
    } catch (_) { /* requiere gesto del usuario en algunos navegadores */ }
    el.focus();
  };

  useEffect(()=>{
    try {
      const raw = sessionStorage.getItem("farmacapital_cita_draft");
      if (!raw) return;
      const d = JSON.parse(raw);
      if (d?.nombre) setNombre(String(d.nombre));
      if (d?.tel) setTel(String(d.tel));
      if (d?.fecha) setFecha(String(d.fecha));
      if (d?.hora) setHora(String(d.hora));
      if (d?.motivo) setMotivo(String(d.motivo));
      setDraftMsg("Estamos precargando tu cita para reagendarla. Puedes ajustar fecha/hora y confirmar.");
      sessionStorage.removeItem("farmacapital_cita_draft");
    } catch (_) { /* noop */ }
  },[]);

  // J5: Cargar horarios ya ocupados para la fecha seleccionada (RPC público mínimo)
  useEffect(()=>{
    if(!fecha){ setHorasOcupadas([]); return; }
    supabase.rpc("public_listar_horas_ocupadas_citas", { p_fecha: fecha })
      .then(({ data, error })=>{
        if (error) {
          console.warn("[cita] horas ocupadas:", error.message);
          setHorasOcupadas([]);
          return;
        }
        const rows = Array.isArray(data) ? data : [];
        const horas = rows
          .map((c) => normalizarHoraCita(c && typeof c === "object" && "hora" in c ? c.hora : c))
          .filter(Boolean);
        setHorasOcupadas(horas);
      });
  },[fecha]);

  useEffect(()=>{if(hora&&!horariosLibres.includes(hora))setHora("");},[fecha,horariosLibres]);

  const confirmar=async()=>{
    if(!nombre?.trim()||!fecha||!hora)return;
    if(!nombreCompletoPacienteValido(nombre)){
      alert("Escribe el nombre completo del paciente (nombre y apellido).");
      return;
    }
    if(!telefonoMxValido(tel)){
      alert("El teléfono de contacto es obligatorio (al menos 10 dígitos).");
      return;
    }
    // J5: Verificar disponibilidad en tiempo real antes de confirmar
    const { data: occ } = await supabase.rpc("public_cita_horario_ocupado", { p_fecha: fecha, p_hora: hora });
    if (occ?.ocupado === true){
      alert("Lo sentimos, ese horario ya no está disponible. Por favor elige otro.");
      setHora(""); return;
    }
    setG(true);
    try{
      const tokCli = getClienteToken();
      if (!tokCli) { setPostLoginPage("cita"); setPage("login"); setG(false); return; }
      const telNorm = normalizarTelefonoMxGuardar(tel);
      const { data: resp, error } = await supabase.rpc("cliente_agendar_cita", {
        p_session_token: tokCli,
        p_nombre:        nombre,
        p_telefono:      telNorm,
        p_fecha:         fecha,
        p_hora:          hora,
        p_motivo:        motivo || null,
      });
      if (error) throw error;
      if (!resp?.success) { alert(resp?.error || "No se pudo agendar"); setG(false); return; }
      const newCitaId = resp.cita_id ?? resp.citaId ?? null;
      setCitaId(newCitaId);
      setG(false);
      setConf(true);
      setWaStatus("sending");
      notifyCitaConfirmacion({
        citaId: newCitaId,
        telefono: telNorm,
        nombre,
        fecha,
        hora,
        motivo,
        sessionToken: tokCli,
      }).then((r) => {
        if (r.sent) setWaStatus("sent");
        else if (r.notConfigured) setWaStatus("not_configured");
        else setWaStatus("failed");
      }).catch(() => setWaStatus("failed"));
      return;
    }catch(e){ alert("No se pudo agendar. Intenta de nuevo."); console.warn(e); }
    setG(false);
  };
  if (!getClienteToken()) return null;
  if(conf) return(
    <div style={{maxWidth:500,margin:"clamp(40px,12vw,80px) auto",padding:"0 16px",textAlign:"center"}}>
      <div style={{width:64,height:64,borderRadius:18,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:16}}>
        <Calendar size={32} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
      </div>
      <h1 style={{color:C.dark,fontSize:"clamp(22px,5vw,26px)",fontWeight:800,marginBottom:16,lineHeight:1.2}}>¡Cita confirmada!</h1>
      {waStatus === "sending" && (
        <p style={{color:C.mid,marginBottom:24,fontSize:"clamp(14px,3.5vw,16px)",lineHeight:1.5}}>
          Enviando confirmación a tu WhatsApp…
        </p>
      )}
      {waStatus === "sent" && (
        <p style={{color:C.mid,marginBottom:24,fontSize:"clamp(14px,3.5vw,16px)",lineHeight:1.5}}>
          Confirmación enviada a <strong style={{color:C.text}}>{formatTelefonoDisplay(tel || user?.telefono)}</strong> por WhatsApp.
          <br />
          <span style={{fontSize:14,color:C.textMid}}>Te recordaremos 24 hrs antes de tu cita.</span>
        </p>
      )}
      {(waStatus === "not_configured" || waStatus === "failed" || waStatus == null) && waStatus !== "sending" && (
        <p style={{color:C.mid,marginBottom:24,fontSize:"clamp(14px,3.5vw,16px)",lineHeight:1.5}}>
          {waStatus === "failed"
            ? "Tu cita quedó registrada, pero no pudimos enviar el WhatsApp automático."
            : "Tu cita quedó registrada. Te contactaremos por WhatsApp desde la farmacia."}
          <br />
          <span style={{fontSize:14,color:C.textMid}}>
            {formatCitaFecha(fecha) || fecha} · {hora}
            {citaId ? ` · #CITA-${String(citaId).padStart(4, "0")}` : ""}
          </span>
        </p>
      )}
      <div style={{display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap",marginBottom:16}}>
        <Btn onClick={()=>setPage("cuenta")} col={BRAND.primary}>Ver mis citas</Btn>
        <Btn onClick={()=>setPage("catalogo",{rx:false})} outline col={BRAND.primary}>Ver catálogo</Btn>
      </div>
      {waStatus === "failed" && (
        <Btn
          onClick={()=>{
            openWhatsAppToFarmacia(
              `Hola, acabo de agendar cita${citaId ? ` #CITA-${String(citaId).padStart(4,"0")}` : ""} ` +
              `(${fecha} ${hora}). Mi teléfono: ${tel || user?.telefono || ""}. ¿Me confirman por favor?`
            );
          }}
          col="#25D366"
          sm
        >
          <span style={{display:"inline-flex",alignItems:"center",gap:8}}>
            <MessageCircle size={16} strokeWidth={1.75} aria-hidden />
            Escribir a la farmacia
          </span>
        </Btn>
      )}
    </div>
  );
  return(
    <div style={{maxWidth:900,margin:"0 auto",padding:"clamp(24px,5vw,40px) 16px"}}>
      <div style={{textAlign:"center",marginBottom:32}}>
        <TiendaIconWell Icon={Stethoscope} />
        <h1 style={{color:C.dark,fontSize:"clamp(22px,5vw,28px)",fontWeight:800,marginBottom:8,lineHeight:1.2}}>Consultorio FarmaCapital</h1>
        <p style={{color:C.mid,fontSize:"clamp(14px,3.5vw,15px)",lineHeight:1.5}}>Médico general · $80 por consulta (pago en farmacia el día de la cita) · O gratis con 800 puntos FarmaCapital</p>
        {(() => {
          const horario = horarioAtencionTienda(hoyISOMexico(), HORARIO_FARMACIA);
          return (
            <div style={{marginTop:12,color:C.dark,fontSize:14,lineHeight:1.5}}>
              <strong>Farmacia hoy: {horario.textoLargo}</strong>
              {horario.aviso ? (
                <div style={{marginTop:6,color:C.mid,fontSize:13}}>
                  {horario.aviso.dias.map((d) => (
                    <div key={d.fecha}>{d.cuando === "Hoy" || d.cuando === "Mañana" ? `${d.cuando}, ${d.dia}` : d.dia}: {d.horario}</div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })()}
      </div>
      <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:24,marginBottom:24}}>
        {/* Info doctora */}
        <div style={{background:C.white,borderRadius:16,border:`1px solid ${C.border}`,padding:24}}>
          <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:16}}>
            <div style={{width:56,height:56,borderRadius:"50%",background:BRAND.gradient,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <Stethoscope size={26} strokeWidth={1.75} color="#fff" aria-hidden />
            </div>
            <div><div style={{color:C.dark,fontWeight:800,fontSize:16}}>Andrik Rodrigo Pérez Chávez</div><div style={{color:C.mid,fontSize:13,marginTop:2}}>Medicina general · Cédula 12902081 · FES Iztacala, UNAM</div></div>
          </div>
          <div style={{display:"grid",gap:10,marginBottom:16}}>
            {HORARIOS_DOCTORA.map(h=>(
              <div key={h.dia} style={{background:h.dia==="Domingo"?C.cardDark:BRAND.primary+"10",borderRadius:10,padding:"10px 14px",border:`1px solid ${h.dia==="Domingo"?C.border:BRAND.primary+"30"}`}}>
                <div style={{color:h.dia==="Domingo"?C.dim:BRAND.primary,fontWeight:700,fontSize:13,marginBottom:2}}>{h.dia}</div>
                <div style={{color:h.dia==="Domingo"?C.dim:C.dark,fontSize:12}}>{h.horario}</div>
              </div>
            ))}
          </div>
          <div style={{color:C.mid,fontSize:12,lineHeight:1.45,marginBottom:16}}>
            Citas cada 30 minutos. La última empieza a las 22:00 entre semana y a las 14:30 el sábado, para terminar dentro del turno.
          </div>
          <div style={{background:"#fef3c7",border:"1px solid #f59e0b30",borderRadius:8,padding:"10px 12px"}}>
            <div style={{color:"#92400e",fontSize:12,display:"flex",alignItems:"flex-start",gap:8}}>
              <Pill size={14} strokeWidth={1.75} color="#92400e" aria-hidden style={{marginTop:1,flexShrink:0}}/>
              <span>Surte tu receta en FarmaCapital con <strong>10% de descuento especial</strong> tras tu consulta.</span>
            </div>
          </div>
        </div>
        {/* Mapa */}
        <div style={{background:C.white,borderRadius:16,border:`1px solid ${C.border}`,overflow:"hidden"}}>
          <div style={{padding:"16px 20px",borderBottom:`1px solid ${C.border}`}}>
            <div style={{color:C.dark,fontWeight:700,fontSize:14}}>
              <IconLabel Icon={MapPin} color={BRAND.primary} size={15}>Cómo llegar</IconLabel>
            </div>
            <div style={{color:C.mid,fontSize:12,marginTop:4}}>{CONTACTO.direccion}</div>
          </div>
          <iframe
            title="Ubicación FarmaCapital"
            src={CONTACTO.maps_embed}
            width="100%"
            height="280"
            style={{border:"none",display:"block",background:"#e8eef3"}}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <div style={{padding:"12px 16px"}}>
            <a href={CONTACTO.maps_url} target="_blank" rel="noopener noreferrer"
              style={{color:BRAND.primary,fontSize:13,fontWeight:700,textDecoration:"none"}}>
              <IconLabel Icon={MapPin} color={BRAND.primary} size={14}>Abrir en Google Maps →</IconLabel>
            </a>
          </div>
        </div>
      </div>
      {/* Formulario */}
      <div style={{background:C.white,borderRadius:16,border:`1px solid ${C.border}`,padding:"clamp(20px,4vw,32px)"}}>
        <div style={{color:C.dark,fontWeight:700,fontSize:"clamp(15px,3.8vw,16px)",marginBottom:16}}>Agendar mi cita</div>
        {draftMsg&&(
          <div style={{background:"#fff7ed",border:"1px solid #fdba74",borderRadius:8,padding:"10px 12px",marginBottom:12,color:"#9a3412",fontSize:12}}>
            {draftMsg}
          </div>
        )}
        {user&&(<div style={{background:BRAND.primary+"10",border:`1px solid ${BRAND.primary}30`,borderRadius:8,padding:"10px 12px",marginBottom:16}}><div style={{color:BRAND.primary,fontSize:13}}>✓ Datos precargados de tu cuenta. Puedes editarlos si la cita es para otra persona.</div></div>)}
        <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"1fr 1fr",gap:16,marginBottom:16}}>
          <div><div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Nombre completo <span style={{color:"#C62828"}}>*</span></div><Inp value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Nombre y apellido" style={{width:"100%",boxSizing:"border-box"}}/></div>
          <div><div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Teléfono <span style={{color:"#C62828"}}>*</span></div><Inp value={tel} onChange={e=>setTel(e.target.value)} placeholder="10+ dígitos" type="tel" style={{width:"100%",boxSizing:"border-box"}}/></div>
          <div>
            <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Fecha</div>
            <div style={{position:"relative"}}>
              <input
                ref={fechaInputRef}
                className="farmacapital-field-input"
                type="date"
                lang="es-MX"
                value={fecha}
                onChange={e=>setFecha(e.target.value)}
                onClick={abrirCalendarioFecha}
                min={localISODate()}
                aria-label="Fecha de la cita"
                style={tiendaFieldStyle({
                  padding:"9px 44px 9px 13px",
                  cursor:"pointer",
                  WebkitAppearance:"none",
                  appearance:"none",
                })}
              />
              <button
                type="button"
                onClick={abrirCalendarioFecha}
                aria-label="Abrir calendario"
                style={{
                  position:"absolute",
                  right:4,
                  top:"50%",
                  transform:"translateY(-50%)",
                  display:"flex",
                  alignItems:"center",
                  justifyContent:"center",
                  width:36,
                  height:36,
                  border:"none",
                  borderRadius:8,
                  background:"transparent",
                  color:BRAND.secondary,
                  cursor:"pointer",
                }}
              >
                <Calendar size={18} strokeWidth={2.25} aria-hidden="true"/>
              </button>
            </div>
          </div>
          <div>
            <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Horario {fecha && horarios.length===0 ? "— Sin cupo" : ""}{!fecha ? "— elige fecha" : ""}</div>
            <select
              className="farmacapital-field-input farmacapital-field-select"
              value={hora}
              onChange={e=>setHora(e.target.value)}
              style={tiendaFieldStyle({
                color:hora?C.text:C.dim,
                WebkitAppearance:"none",
                appearance:"none",
                cursor:"pointer",
              })}
            >
              <option value="">Seleccionar horario</option>
              {!fecha?<option value="">Primero elige una fecha</option>:horariosLibres.length===0?<option value="">{motivoSinHorariosCita(fecha)}</option>:horariosLibres.map(h=><option key={h} value={h}>{h} hrs</option>)}
            </select>
            {fecha&&horariosLibres.length===0&&<div style={{color:C.red,fontSize:11,marginTop:4}}>{motivoSinHorariosCita(fecha)}</div>}
          </div>
          <div style={{gridColumn:stack?undefined:"1/-1"}}><div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Motivo de consulta (opcional)</div><Inp value={motivo} onChange={e=>setMotivo(e.target.value)} placeholder="Ej: revisión general, control de presión..." style={{width:"100%",boxSizing:"border-box"}}/></div>
        </div>
        <Btn onClick={confirmar} col={BRAND.primary} full disabled={!nombre?.trim()||!telefonoMxValido(tel)||!nombreCompletoPacienteValido(nombre)||!fecha||!hora||guardando}>{guardando?"Guardando...":"Confirmar cita"}</Btn>
      </div>
    </div>
  );
}

// ── PROMOCIONES (página dedicada; los banners pueden usar pagina: "promo") ──
function PromocionesPage({setPage}){
  const C = useTheme();
  const stack = useMediaQuery("(max-width: 768px)");
  const [promos, setPromos] = useState([]);
  const [load, setLoad] = useState(true);
  const [promoError, setPromoError] = useState("");
  const cargarPromos = ()=>{
    const hoy = new Date().toISOString().split("T")[0];
    setLoad(true);
    setPromoError("");
    supabase.from("promociones").select("*")
      .eq("activa",true)
      .or(`fecha_fin.is.null,fecha_fin.gte.${hoy}`)
      .then(({data, error})=>{
        if (error) {
          setPromoError(error.message || "No pudimos cargar las promociones.");
          setPromos([]);
          setLoad(false);
          return;
        }
        setPromos(data||[]);
        setLoad(false);
      })
      .catch(()=>{
        setPromoError("No pudimos cargar las promociones.");
        setPromos([]);
        setLoad(false);
      });
  };
  useEffect(()=>{ cargarPromos(); },[]);
  return(
    <div style={{maxWidth:1200,margin:"0 auto",padding:"clamp(24px,5vw,40px) 16px"}}>
      <button type="button" onClick={()=>setPage("home")} style={{background:"none",border:"none",color:BRAND.primary,cursor:"pointer",fontSize:14,fontWeight:700,marginBottom:16,display:"flex",alignItems:"center",gap:6}}>← Inicio</button>
      <div style={{marginBottom:28}}>
        <h1 style={{color:C.dark,fontSize:"clamp(24px,5.5vw,30px)",fontWeight:800,marginBottom:8,lineHeight:1.2}}>Promociones vigentes</h1>
        <p style={{color:C.mid,fontSize:"clamp(14px,3.5vw,15px)",lineHeight:1.6,maxWidth:640}}>
          Ofertas y campañas activas en FarmaCapital. También puedes verlas en el catálogo o preguntar en sucursal.
        </p>
      </div>
      {load ? (
        <div aria-busy="true" aria-live="polite">
          <div className="fc-skeleton" style={{height:120,marginBottom:12}} />
          <div className="fc-skeleton" style={{height:120}} />
        </div>
      ) : promoError ? (
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:40,textAlign:"center",color:C.mid}}>
          <p style={{margin:"0 0 16px"}}>No pudimos cargar las promociones. Reintentar</p>
          <Btn onClick={cargarPromos} col={BRAND.primary} sm>Reintentar</Btn>
        </div>
      ) : promos.length===0 ? (
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:40,textAlign:"center",color:C.mid}}>
          No hay promociones activas en este momento. Revisa el catálogo o vuelve pronto.
        </div>
      ) : (
        <div style={{display:"grid",gridTemplateColumns:stack?"1fr":"repeat(auto-fill,minmax(min(100%,260px),1fr))",gap:14}}>
          {promos.map(p=>(
            <div key={p.id} style={{background:"#fff",borderRadius:14,border:`2px solid ${BRAND.primary}20`,padding:20,display:"flex",flexDirection:"column",gap:8}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8}}>
                <span style={{fontWeight:800,color:C.dark,fontSize:15}}>{p.nombre}</span>
                <span style={{padding:"3px 10px",borderRadius:20,fontSize:11,fontWeight:700,flexShrink:0,
                  background:p.tipo==="descuento_pct"?"#EAF0FB":p.tipo==="2x1"?"#ede9fe":"#dcfce7",
                  color:p.tipo==="descuento_pct"?BRAND.primary:p.tipo==="2x1"?"#7c3aed":"#02A158"}}>
                  {p.tipo==="descuento_pct"?`${p.valor}% OFF`:p.tipo==="descuento_fijo"?`$${p.valor} OFF`:p.tipo==="2x1"?"2×1":"Combo"}
                </span>
              </div>
              {p.descripcion&&<p style={{color:C.mid,fontSize:13,margin:0,lineHeight:1.5}}>{p.descripcion}</p>}
              {p.fecha_fin&&<div style={{color:C.dim,fontSize:11}}><IconLabel Icon={Clock} color={C.dim} size={12}>Válido hasta: {p.fecha_fin}</IconLabel></div>}
              <Btn onClick={()=>setPage("catalogo",{rx:false})} col={BRAND.primary} sm style={{marginTop:4}}>Ver productos →</Btn>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── FAQ ───────────────────────────────────────────────────────
function FAQPage({setPage}){
  const C = useTheme();
  const [abierto,setAbierto]=useState(null);
  return(
    <div style={{maxWidth:800,margin:"0 auto",padding:"clamp(24px,5vw,40px) 16px"}}>
      <div style={{textAlign:"center",marginBottom:32}}>
        <TiendaIconWell Icon={HelpCircle} />
        <h1 style={{color:C.dark,fontSize:"clamp(22px,5vw,28px)",fontWeight:800,marginBottom:8,lineHeight:1.2}}>Preguntas frecuentes</h1>
        <p style={{color:C.mid,fontSize:"clamp(14px,3.5vw,15px)",lineHeight:1.5}}>Todo lo que necesitas saber sobre FarmaCapital</p>
      </div>
      <div style={{display:"grid",gap:10,marginBottom:32}}>
        {FAQ_ITEMS.map((f,i)=>(
          <div key={i} style={{background:C.white,borderRadius:12,border:`1px solid ${abierto===i?BRAND.primary+"40":C.border}`,overflow:"hidden",transition:"border-color .2s"}}>
            <button type="button" onClick={()=>setAbierto(abierto===i?null:i)} style={{width:"100%",padding:"14px 16px",background:"none",border:"none",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:12,fontFamily:"var(--fc-body)",textAlign:"left"}}>
              <span style={{color:C.dark,fontWeight:700,fontSize:"clamp(14px,3.5vw,15px)",lineHeight:1.35,wordBreak:"break-word"}}>{f.p}</span>
              <span style={{color:BRAND.primary,fontSize:18,flexShrink:0,lineHeight:1.2}}>{abierto===i?"−":"+"}</span>
            </button>
            {abierto===i&&(
              <div style={{padding:"0 16px 16px",color:C.mid,fontSize:"clamp(13px,3.2vw,14px)",lineHeight:1.7,borderTop:`1px solid ${C.border}`,wordBreak:"break-word",overflowWrap:"break-word"}}>
                <div style={{paddingTop:12}}>{f.r}</div>
              </div>
            )}
          </div>
        ))}
      </div>
      <div style={{background:BRAND.primary+"10",border:`1px solid ${BRAND.primary}30`,borderRadius:14,padding:"clamp(18px,4vw,24px)",textAlign:"center"}}>
        <div style={{color:C.dark,fontWeight:700,fontSize:"clamp(15px,3.8vw,16px)",marginBottom:8}}>¿No encontraste tu respuesta?</div>
        <div style={{color:C.mid,fontSize:"clamp(13px,3.2vw,14px)",marginBottom:16,lineHeight:1.5}}>Escríbenos y te respondemos a la brevedad.</div>
        <div style={{display:"flex",gap:12,justifyContent:"center",flexWrap:"wrap"}}>
          <a href="mailto:contacto@farmacapital.mx" style={{color:BRAND.primary,fontWeight:700,fontSize:14,textDecoration:"none"}}>
            <IconLabel Icon={Mail} color={BRAND.primary} size={15}>contacto@farmacapital.mx</IconLabel>
          </a>
          <a href={CONTACTO.whatsapp_link} target="_blank" rel="noopener noreferrer" style={{color:"#25D366",fontWeight:700,fontSize:14,textDecoration:"none"}}>
            <IconLabel Icon={MessageCircle} color="#25D366" size={15}>WhatsApp {CONTACTO.whatsapp_display}</IconLabel>
          </a>
        </div>
      </div>
    </div>
  );
}

// ── PÁGINAS LEGALES ───────────────────────────────────────────
function PaginaLegal({titulo,children,setPage}){
  const C = useTheme();
  return(
    <div style={{maxWidth:800,margin:"0 auto",padding:"clamp(24px,5vw,40px) 16px"}}>
      <button type="button" onClick={()=>setPage("home")} style={{background:"none",border:"none",color:BRAND.primary,cursor:"pointer",fontSize:14,fontWeight:700,marginBottom:20,display:"flex",alignItems:"center",gap:6}}>← Volver al inicio</button>
      <h1 style={{color:C.dark,fontSize:"clamp(20px,4.8vw,26px)",fontWeight:800,marginBottom:8,lineHeight:1.2,wordBreak:"break-word"}}>{titulo}</h1>
      <div style={{color:C.dim,fontSize:"clamp(12px,3vw,13px)",marginBottom:24,lineHeight:1.5}}>Última actualización: Abril 2026 · FarmaCapital · Iztapalapa, CDMX</div>
      <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:"clamp(20px,4vw,32px)",lineHeight:1.8,color:C.mid,fontSize:"clamp(13px,3.2vw,14px)",wordBreak:"break-word",overflowWrap:"break-word"}}>
        {children}
      </div>
    </div>
  );
}

function AvisoPrivacidad({setPage}){
  const C = useTheme();
  return(
    <PaginaLegal titulo="Aviso de Privacidad" setPage={setPage}>
      <p style={{color:C.dark,fontWeight:700,marginBottom:16}}>De conformidad con la Ley Federal de Protección de Datos Personales en Posesión de los Particulares (LFPDPPP) y su Reglamento, FarmaCapital pone a su disposición el presente Aviso de Privacidad.</p>
      {[
        ["1. Responsable del tratamiento de sus datos","Luis Angel Palillero Ventura (RFC PAVL911030NC8), operando bajo el nombre comercial FarmaCapital, con domicilio en Radiodifusora 100, Chinampac de Juárez, Iztapalapa, Ciudad de México, C.P. 09208, es responsable del uso y protección de sus datos personales."],
        ["2. Datos personales que recabamos","Recabamos los siguientes datos personales: nombre completo, número de teléfono, correo electrónico, domicilio de entrega, e historial de compras y citas médicas. No recabamos datos sensibles salvo los necesarios para la atención médica en nuestro consultorio, los cuales se tratan con el máximo nivel de confidencialidad."],
        ["3. Finalidades del tratamiento","Sus datos se utilizan para: procesar sus pedidos y entregas, gestionar su cuenta y programa de puntos FarmaCapital, agendar y dar seguimiento a consultas médicas, enviarle comunicaciones relacionadas con sus pedidos, y cumplir con obligaciones legales ante COFEPRIS."],
        ["4. Transferencia de datos","Sus datos no serán transferidos a terceros sin su consentimiento, salvo en los casos previstos por la ley o cuando sea necesario para el cumplimiento del servicio contratado (ej. empresas de mensajería)."],
        ["5. Derechos ARCO","Usted tiene derecho a Acceder, Rectificar, Cancelar u Oponerse al tratamiento de sus datos (derechos ARCO). Para ejercerlos, envíe un correo a contacto@farmacapital.mx indicando su nombre, el derecho que desea ejercer y los datos a los que se refiere. Responderemos en un plazo máximo de 20 días hábiles."],
        ["6. Cambios al aviso de privacidad","FarmaCapital se reserva el derecho de modificar el presente aviso. Cualquier cambio será notificado a través de nuestro sitio web farmacapital.com.mx."],
        ["7. Cookies","Usamos almacenamiento necesario para el carrito, el inicio de sesión y el pago. Si aceptas las cookies en el aviso de la tienda, también recordamos preferencias de navegación. Puedes elegir «Solo necesarias»; el carrito y la cuenta siguen funcionando. El aviso no vuelve a mostrarse hasta que borres los datos del navegador."],
      ].map(([t,c])=>(
        <div key={t} style={{marginBottom:20}}>
          <div style={{color:C.dark,fontWeight:700,marginBottom:6}}>{t}</div>
          <p>{c}</p>
        </div>
      ))}
    </PaginaLegal>
  );
}

function TerminosCondiciones({setPage}){
  const C = useTheme();
  return(
    <PaginaLegal titulo="Términos y Condiciones" setPage={setPage}>
      {[
        ["1. Aceptación","Al utilizar la plataforma de FarmaCapital, el usuario acepta los presentes Términos y Condiciones. Si no está de acuerdo, le pedimos que no utilice nuestros servicios."],
        ["2. Productos y precios","Los precios mostrados en la plataforma incluyen IVA y están sujetos a disponibilidad. FarmaCapital se reserva el derecho de modificar precios sin previo aviso, respetando siempre el precio vigente al momento de confirmar el pedido."],
        ["3. Disponibilidad de productos","Indicamos claramente si un producto está disponible de forma inmediata o en 24-48 horas. En caso de no poder surtir un pedido, notificaremos al cliente y realizaremos el reembolso correspondiente en un plazo no mayor a 5 días hábiles."],
        ["4. Medicamentos con receta",textosPolitica().terminosReceta],
        ["5. Responsabilidad","FarmaCapital no se hace responsable del uso incorrecto de los medicamentos. Se recomienda siempre consultar a un profesional de la salud. La información en nuestra plataforma es de carácter informativo y no sustituye la opinión médica."],
        ["6. Propiedad intelectual","El contenido de la plataforma de FarmaCapital, incluyendo textos, imágenes y logotipos, es propiedad de FarmaCapital y está protegido por las leyes de propiedad intelectual vigentes en México."],
        ["7. Jurisdicción","Para cualquier controversia derivada del uso de esta plataforma, las partes se someten a la jurisdicción de los tribunales competentes de la Ciudad de México."],
      ].map(([t,c])=>(
        <div key={t} style={{marginBottom:20}}>
          <div style={{color:C.dark,fontWeight:700,marginBottom:6}}>{t}</div>
          <p>{c}</p>
        </div>
      ))}
    </PaginaLegal>
  );
}

function PoliticaEnvios({setPage}){
  const C = useTheme();
  return(
    <PaginaLegal titulo="Política de Envíos y Devoluciones" setPage={setPage}>
      {[
        ["Tipos de entrega disponibles",`• Recoger en sucursal: Gratis. Confirmas ahora y pagas al recoger con tarjeta.\n• Entrega a domicilio: confirmas la orden sin pagar, cotizamos el transporte en zona cercana y te avisamos por WhatsApp o correo. Pagas productos + envío juntos en Mi cuenta.\n• Horario de entrega: todos los días ${HORARIO_FARMACIA.apertura}–${HORARIO_FARMACIA.cierre}.`],
        ["Política de devoluciones","Aceptamos devoluciones dentro de las 72 horas siguientes a la entrega, siempre que el producto esté en perfecto estado, sin abrir y con su empaque original. No se aceptan devoluciones de: medicamentos controlados, productos refrigerados, ni artículos de uso personal."],
        ["Proceso de devolución","Para iniciar una devolución, contáctanos a contacto@farmacapital.mx dentro del plazo indicado. Una vez aprobada la devolución, el reembolso se realizará en un plazo máximo de 5 días hábiles al mismo método de pago utilizado."],
        ["Productos dañados o incorrectos","Si recibes un producto dañado o diferente al solicitado, contáctanos de inmediato. Haremos el reemplazo o reembolso sin costo adicional para ti."],
        ["Medicamentos con receta","Los medicamentos que requieren receta médica no tienen devolución una vez entregados, en cumplimiento con la normativa COFEPRIS."],
      ].map(([t,c])=>(
        <div key={t} style={{marginBottom:20}}>
          <div style={{color:C.dark,fontWeight:700,marginBottom:6}}>{t}</div>
          <p style={{whiteSpace:"pre-line"}}>{c}</p>
        </div>
      ))}
    </PaginaLegal>
  );
}

function TerminosPuntos({setPage}){
  const C = useTheme();
  return(
    <PaginaLegal titulo="Términos del Programa Puntos FarmaCapital" setPage={setPage}>
      {[
        ["¿Qué son los Puntos FarmaCapital?","Los Puntos FarmaCapital son un beneficio exclusivo para clientes registrados en la plataforma de FarmaCapital. No tienen valor monetario en efectivo y solo pueden canjearse bajo los términos aquí descritos."],
        ["Acumulación de puntos","Se otorga 1 punto por cada $10 de compra en precio normal (no aplica en productos con descuento previo). Las consultas médicas otorgan 5 puntos. Las compras en línea otorgan 1.5× puntos. En el mes de cumpleaños se otorga 2× puntos."],
        ["Canje de puntos","100 puntos = $10 de descuento en FarmaCapital. 250 puntos = envío gratis en compra en línea. 500 puntos = $50 de descuento. 800 puntos = consulta médica gratis. 1000 puntos = producto gratis (sujeto a catálogo disponible). 1 punto equivale a $0.10 de descuento."],
        ["Vigencia","Los puntos vencen a los 12 meses de inactividad en la cuenta. FarmaCapital se reserva el derecho de modificar las condiciones del programa con previo aviso de 30 días."],
        ["Restricciones","Los puntos no son transferibles entre cuentas, no se pueden convertir en efectivo, y no aplican en combinación con otras promociones salvo indicación expresa. FarmaCapital se reserva el derecho de cancelar cuentas o puntos obtenidos de forma fraudulenta."],
      ].map(([t,c])=>(
        <div key={t} style={{marginBottom:20}}>
          <div style={{color:C.dark,fontWeight:700,marginBottom:6}}>{t}</div>
          <p>{c}</p>
        </div>
      ))}
    </PaginaLegal>
  );
}

function correoTiendaValido(s) {
  const t = String(s || "").trim();
  if (!t) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t);
}

// ── REGISTRO ──────────────────────────────────────────────────
function Registro({setUser,setPage}){
  const C = useTheme();
  const [nombre,  setNombre] = useState("");
  const [tel,     setTel]    = useState("");
  const [email,   setEmail]  = useState("");
  const [pwd,     setPwd]    = useState("");
  const [pwd2,    setPwd2]   = useState("");
  const [creando, setC]      = useState(false);
  const [error,   setError]  = useState("");
  const [acepto,  setAcepto] = useState(false);

  const contactoOk = telefonoMxValido(tel) || correoTiendaValido(email);

  const registrar = async () => {
    if(!nombre||!pwd) return;
    if(!contactoOk) {
      setError("Indica un teléfono válido (10 dígitos) o un correo electrónico válido (puedes poner ambos).");
      return;
    }
    if(pwd.length < PASSWORD_MIN_LENGTH) { setError(`La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`); return; }
    const valPwd = validarPasswordTienda(pwd);
    if (!valPwd.ok) { setError(valPwd.error); return; }
    if(pwd !== pwd2) { setError("Las contraseñas no coinciden."); return; }
    setC(true); setError("");
    try{
      const telGuardado = telefonoMxValido(tel) ? normalizarTelefonoMxGuardar(tel) : "";
      const { data: raw, error: err } = await supabase.rpc("registrar_cliente", {
        p_nombre:   nombre.trim(),
        p_telefono: telGuardado,
        p_password: pwd,
        p_email:    correoTiendaValido(email) ? email.trim() : null,
        p_user_agent: navigator.userAgent || null,
      });
      if (err) throw err;
      const resp = normalizarSesionLoginResp(raw);
      if (!resp?.success) {
        setError(resp?.error || "No se pudo crear la cuenta.");
        setC(false); return;
      }
      const nuevo = resp.user || {};
      setClienteSession(resp.session_token, nuevo);
      setUser(nuevo);
      setPage(consumePostLoginPage() || "cuenta");
    }catch(e){setError("Error al crear cuenta. Intenta de nuevo.");}
    setC(false);
  };
  return(
    <div style={{maxWidth:440,margin:"80px auto",padding:"0 24px"}}>
      <div style={{background:C.white,borderRadius:20,border:`1px solid ${C.border}`,padding:40}}>
        <div style={{display:"flex",justifyContent:"center",marginBottom:20}}><Logo size={40}/></div>
        <h1 style={{color:C.dark,fontSize:24,fontWeight:800,marginBottom:6,textAlign:"center"}}>Crear cuenta</h1>
        {getPostLoginPage() === "cita" ? (
          <p style={{color:C.textMid,fontSize:14,marginBottom:20,textAlign:"center",lineHeight:1.5}}>
            Crea tu cuenta para <strong style={{color:BRAND.primary}}>agendar tu cita médica</strong>.
          </p>
        ) : (
          <p style={{color:C.mid,fontSize:14,marginBottom:28,textAlign:"center"}}>Crea tu cuenta para guardar pedidos, citas y puntos.</p>
        )}
        {enabledSocialProviders().length > 0 && (
          <SocialLoginButtons colors={C} onError={setError} disabled={creando} />
        )}
        <p style={{color:C.textMid,fontSize:12,marginBottom:20,textAlign:"center",lineHeight:1.5}}>Usa <strong style={{color:C.text}}>correo</strong>, <strong style={{color:C.text}}>teléfono</strong> o <strong style={{color:C.text}}>ambos</strong> para tu cuenta (necesitamos al menos uno).</p>
        <form className="farmacapital-login-form" autoComplete="on" onSubmit={(e)=>{ e.preventDefault(); registrar(); }}>
        <div style={{marginBottom:14}}><div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Nombre completo <span style={{color:C.red}}>*</span></div><Inp name="name" autoComplete="name" value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Tu nombre"/></div>
        <div style={{marginBottom:14}}><div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Teléfono {correoTiendaValido(email)?"(opcional)":"(o completa correo abajo)"}</div><Inp name="tel" autoComplete="tel" value={tel} onChange={e=>setTel(e.target.value)} placeholder="55XXXXXXXX — 10 dígitos" type="tel"/></div>
        <div style={{marginBottom:14}}><div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Correo electrónico {telefonoMxValido(tel)?"(opcional)":"(o completa teléfono arriba)"}</div><Inp name="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="tu@correo.com" type="email"/></div>
        <div style={{marginBottom:14}}>
          <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Contraseña <span style={{color:C.red}}>*</span> <span style={{color:C.dim,fontWeight:400}}>({PASSWORD_RULES_TEXT})</span></div>
          <Inp name="password" autoComplete="new-password" value={pwd} onChange={e=>setPwd(e.target.value)} placeholder="••••••••" type="password" invalid={pwd.length>0&&!validarPasswordTienda(pwd).ok}/>
          {pwd.length>0&&!validarPasswordTienda(pwd).ok&&<div style={{color:C.red,fontSize:11,marginTop:4}}>{validarPasswordTienda(pwd).error}</div>}
        </div>
        <div style={{marginBottom:20}}>
          <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Confirmar contraseña <span style={{color:C.red}}>*</span></div>
          <Inp name="password-confirm" autoComplete="new-password" value={pwd2} onChange={e=>setPwd2(e.target.value)} placeholder="••••••••" type="password" invalid={pwd2.length>0&&pwd!==pwd2}/>
          {pwd2.length>0&&pwd!==pwd2&&<div style={{color:C.red,fontSize:11,marginTop:4}}>Las contraseñas no coinciden</div>}
        </div>
        {error&&<div style={{background:C.redDim,border:`1px solid ${C.red}30`,borderRadius:8,padding:"10px 12px",marginBottom:14,color:C.red,fontSize:13}}>{error}</div>}
        <div style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:16,padding:"12px 14px",background:C.blueDim,borderRadius:10,border:`1px solid ${C.borderHi}`}}>
          <input type="checkbox" id="acepto_privacidad" checked={acepto} onChange={e=>setAcepto(e.target.checked)}
            style={{width:16,height:16,marginTop:2,cursor:"pointer",flexShrink:0,accentColor:BRAND.primary}}/>
          <label htmlFor="acepto_privacidad" style={{color:C.textMid,fontSize:12,lineHeight:1.5,cursor:"pointer"}}>
            He leído y acepto el{" "}
            <button type="button" onClick={()=>setPage("privacidad")} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,fontSize:12,cursor:"pointer",padding:0,textDecoration:"underline"}}>
              Aviso de Privacidad
            </button>
            {" "}de FarmaCapital. Autorizo el uso de mis datos para gestionar mi cuenta y programa de puntos. <span style={{color:C.red,fontWeight:700}}>*</span>
          </label>
        </div>
        <Btn type="submit" col={BRAND.primary} full disabled={!nombre||!contactoOk||!pwd||!pwd2||pwd!==pwd2||!validarPasswordTienda(pwd).ok||creando||!acepto}>{creando?"Creando cuenta...":"Crear mi cuenta →"}</Btn>
        </form>
        <div style={{textAlign:"center",marginTop:16}}><span style={{color:C.mid,fontSize:13}}>¿Ya tienes cuenta? </span><button onClick={()=>setPage("login")} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,fontSize:13,cursor:"pointer"}}>Iniciar sesión</button></div>
      </div>
    </div>
  );
}

// ── RESTABLECER CONTRASEÑA (enlace WhatsApp) ─────────────────
function RestablecerPassword({ token, setPage }) {
  const C = useTheme();
  const [validando, setValidando] = useState(true);
  const [valido, setValido] = useState(false);
  const [nombre, setNombre] = useState("");
  const [errorToken, setErrorToken] = useState("");
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [msg, setMsg] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setValidando(true);
      setErrorToken("");
      try {
        const { data, error } = await supabase.rpc("cliente_validar_reset_token", {
          p_token: token,
        });
        if (cancelled) return;
        if (error || !data?.valid) {
          setValido(false);
          setErrorToken(data?.error || error?.message || "Enlace no válido o expirado.");
          return;
        }
        setValido(true);
        setNombre(String(data.nombre || "Cliente"));
      } catch (e) {
        if (!cancelled) setErrorToken("No se pudo validar el enlace. Intenta solicitar uno nuevo.");
      } finally {
        if (!cancelled) setValidando(false);
      }
    })();
    return () => { cancelled = true; };
  }, [token]);

  const guardar = async () => {
    const val = validarPasswordTienda(pwd);
    if (!val.ok) { setMsg({ ok: false, txt: val.error }); return; }
    if (pwd !== pwd2) { setMsg({ ok: false, txt: "Las contraseñas no coinciden." }); return; }
    setGuardando(true);
    setMsg(null);
    try {
      const { data, error } = await supabase.rpc("cliente_completar_reset_password", {
        p_token: token,
        p_password: pwd,
        p_confirm: pwd2,
      });
      if (error || !data?.success) {
        setMsg({ ok: false, txt: data?.error || error?.message || "No se pudo guardar la contraseña." });
        setGuardando(false);
        return;
      }
      setMsg({ ok: true, txt: "Contraseña actualizada. Ya puedes iniciar sesión." });
      setTimeout(() => {
        try {
          const u = new URL(window.location.href);
          u.searchParams.delete("reset");
          window.history.replaceState({ page: "login" }, "", u.pathname + (u.search || ""));
        } catch (_) { /* noop */ }
        setPage("login");
      }, 1200);
    } catch (e) {
      setMsg({ ok: false, txt: "Error de conexión. Intenta de nuevo." });
    }
    setGuardando(false);
  };

  const inp = tiendaFieldStyle();

  return (
    <div style={{ maxWidth: 440, margin: "80px auto", padding: "0 24px" }}>
      <div style={{ background: C.white, borderRadius: 20, border: `1px solid ${C.border}`, padding: 40 }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}><Logo size={40}/></div>
        <h1 style={{ color: C.dark, fontSize: 24, fontWeight: 800, marginBottom: 8, textAlign: "center" }}>Nueva contraseña</h1>
        {validando ? (
          <p style={{ color: C.mid, textAlign: "center" }}>Validando enlace…</p>
        ) : !valido ? (
          <>
            <p style={{ color: C.red, fontSize: 14, textAlign: "center", lineHeight: 1.5, marginBottom: 20 }}>{errorToken}</p>
            <Btn onClick={() => setPage("login")} col={BRAND.primary} full>Ir a iniciar sesión</Btn>
          </>
        ) : (
          <>
            <p style={{ color: C.mid, fontSize: 14, marginBottom: 20, textAlign: "center", lineHeight: 1.5 }}>
              Hola{ nombre ? ` ${nombre}` : "" }, crea tu nueva contraseña para la tienda FarmaCapital.
            </p>
            <p style={{ color: C.textMid, fontSize: 12, marginBottom: 16, textAlign: "center" }}>{PASSWORD_RULES_TEXT}</p>
            <div style={{ marginBottom: 14 }}>
              <div style={{ color: C.mid, fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Nueva contraseña *</div>
              <input type="password" className="farmacapital-field-input" value={pwd} onChange={(e) => setPwd(e.target.value)} autoComplete="new-password" style={inp}/>
            </div>
            <div style={{ marginBottom: 16 }}>
              <div style={{ color: C.mid, fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Confirmar contraseña *</div>
              <input type="password" className="farmacapital-field-input" value={pwd2} onChange={(e) => setPwd2(e.target.value)} autoComplete="new-password" style={inp}/>
            </div>
            {msg && (
              <div style={{
                background: msg.ok ? "#ecfdf5" : C.red + "10",
                border: `1px solid ${msg.ok ? "#6ee7b7" : C.red + "30"}`,
                borderRadius: 8, padding: "10px 12px", marginBottom: 12,
                color: msg.ok ? "#047857" : C.red, fontSize: 13,
              }}>{msg.txt}</div>
            )}
            <Btn onClick={guardar} col={BRAND.primary} full disabled={guardando || !pwd || !pwd2}>{guardando ? "Guardando…" : "Guardar contraseña"}</Btn>
          </>
        )}
      </div>
    </div>
  );
}

// ── OAUTH CALLBACK (Google / Facebook / Apple) ────────────────
function AuthCallback({ setUser, setPage }) {
  const C = useTheme();
  const [msg, setMsg] = useState("Confirmando tu cuenta…");
  const [err, setErr] = useState("");
  const [needPhone, setNeedPhone] = useState(false);
  const [tel, setTel] = useState("");
  const [savingTel, setSavingTel] = useState(false);

  const finish = (user) => {
    setMsg(user?.nombre ? `¡Listo, ${primerNombre(user.nombre)}!` : "¡Listo! Entrando…");
    setTimeout(() => setPage(consumePostLoginPage() || "cuenta"), 450);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await completeClienteOAuth(supabase);
        if (cancelled) return;
        if (!result.ok) {
          setErr(result.error || "No se pudo completar el inicio de sesión.");
          setMsg("");
          return;
        }
        setClienteSession(result.token, result.user || {});
        setUser(result.user || {});
        const phoneOk = telefonoMxValido(result.user?.telefono);
        if (result.needs_phone || !phoneOk) {
          setNeedPhone(true);
          setMsg("");
          return;
        }
        setMsg(result.created ? "Cuenta lista. Bienvenido/a." : "¡Listo! Entrando…");
        setTimeout(() => {
          if (!cancelled) setPage(consumePostLoginPage() || "cuenta");
        }, 500);
      } catch (_) {
        if (!cancelled) {
          setErr("Error de conexión al completar el login social.");
          setMsg("");
        }
      }
    })();
    return () => { cancelled = true; };
    // setUser/setPage se recrean en cada render del padre; correr una sola vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const guardarTelefono = async () => {
    if (!telefonoMxValido(tel)) {
      setErr("Ingresa un celular de 10 dígitos (WhatsApp).");
      return;
    }
    setSavingTel(true);
    setErr("");
    try {
      const tok = getClienteToken();
      const telNorm = normalizarTelefonoMxGuardar(tel);
      const { data, error } = await supabase.rpc("cliente_completar_telefono", {
        p_session_token: tok,
        p_telefono: telNorm,
      });
      if (error || !data?.success) {
        setErr(data?.error || error?.message || "No se pudo guardar el teléfono.");
        setSavingTel(false);
        return;
      }
      setUser((prev) => {
        const next = { ...(prev || {}), telefono: data.telefono || telNorm };
        setClienteSession(tok, next);
        return next;
      });
      setNeedPhone(false);
      finish({ telefono: telNorm });
    } catch (_) {
      setErr("Error de conexión. Intenta de nuevo.");
    }
    setSavingTel(false);
  };

  return (
    <div style={{ maxWidth: 420, margin: "80px auto", padding: "0 24px" }}>
      <div style={{ background: C.white, borderRadius: 20, border: `1px solid ${C.border}`, padding: 40, textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}><Logo size={40} /></div>
        <h1 style={{ color: C.dark, fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
          {needPhone ? "Tu WhatsApp" : "Iniciar sesión"}
        </h1>
        {msg && !err && !needPhone && <p style={{ color: C.mid, fontSize: 14, lineHeight: 1.5 }}>{msg}</p>}
        {needPhone && (
          <div style={{ textAlign: "left" }}>
            <p style={{ color: C.textMid, fontSize: 14, lineHeight: 1.5, marginBottom: 16, textAlign: "center" }}>
              Para avisarte del pedido, la cita y el recibo necesitamos tu celular con WhatsApp.
            </p>
            <div style={{ marginBottom: 14 }}>
              <div style={{ color: C.mid, fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Celular (10 dígitos)</div>
              <input
                className="farmacapital-field-input"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={tel}
                onChange={(e) => setTel(e.target.value)}
                placeholder="55XXXXXXXX"
                style={tiendaFieldStyle()}
              />
            </div>
            {err && (
              <div style={{ background: C.red + "10", border: `1px solid ${C.red}30`, borderRadius: 8, padding: "10px 12px", marginBottom: 12, color: C.red, fontSize: 13 }}>
                {err}
              </div>
            )}
            <Btn onClick={guardarTelefono} col={BRAND.primary} full disabled={savingTel || !tel.trim()}>
              {savingTel ? "Guardando…" : "Continuar →"}
            </Btn>
          </div>
        )}
        {err && !needPhone && (
          <>
            <p style={{ color: C.red, fontSize: 14, lineHeight: 1.5, marginBottom: 20 }}>{err}</p>
            <Btn onClick={() => setPage("login")} col={BRAND.primary} full>Volver al inicio de sesión</Btn>
          </>
        )}
      </div>
    </div>
  );
}

// ── LOGIN ─────────────────────────────────────────────────────
function Login({setUser,setPage}){
  const C = useTheme();
  const [ident,     setIdent]  = useState("");
  const [pwd,     setPwd]  = useState("");
  const [buscando,setBusc] = useState(false);
  const [error,   setError]= useState("");
  const [intentos,setInt]  = useState(0);
  const [recMode, setRecMode] = useState(false);
  const [recIdent, setRecIdent] = useState("");
  const [recBusy, setRecBusy] = useState(false);
  const [recMsg, setRecMsg] = useState(null);

  const entrar = async () => {
    const id = ident.trim();
    if(!id||!pwd) return;
    if(intentos>=5){ setError("Demasiados intentos. Espera unos minutos."); return; }
    setBusc(true); setError("");
    try{
      const { data: raw, error: err } = await supabase.rpc("login_cliente", {
        p_telefono: correoTiendaValido(id) ? id : soloDigitosTel(id),
        p_password: pwd,
        p_user_agent: navigator.userAgent || null,
      });
      if (err) {
        setError("Error de conexión. Intenta de nuevo.");
        setBusc(false); return;
      }
      const resp = normalizarSesionLoginResp(raw);
      if (!resp?.success) {
        setInt(i=>i+1);
        setError(`${resp?.error || "Credenciales inválidas"} (${intentos+1}/5)`);
        setBusc(false); return;
      }
      const cliente = resp.user || {};
      setInt(0);
      setClienteSession(resp.session_token, cliente);
      setUser(cliente);
      setPage(consumePostLoginPage() || "cuenta");
    }catch(e){setError("Error de conexión. Intenta de nuevo.");}
    setBusc(false);
  };

  const abrirRecuperar = () => {
    setRecMode(true);
    setRecMsg(null);
    setRecIdent(ident.trim());
  };

  const enviarRecuperar = async () => {
    const raw = recIdent.trim();
    const identNorm = correoTiendaValido(raw) ? raw.toLowerCase() : (telefonoMxValido(raw) ? soloDigitosTel(raw) : "");
    if (!identNorm) {
      setRecMsg({ ok: false, txt: "Escribe un correo válido o un teléfono con al menos 10 dígitos." });
      return;
    }
    setRecBusy(true);
    setRecMsg(null);
    try {
      const resp = await fetch("/api/auth/password-reset-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identificador: identNorm }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok) throw new Error(data?.error || "request_failed");
      setRecMsg({
        ok: true,
        txt: data.message ||
          "Si tu correo o teléfono está registrado, recibirás un enlace por WhatsApp en unos minutos para crear tu nueva contraseña.",
      });
    } catch (_) {
      setRecMsg({ ok: false, txt: "No se pudo enviar la solicitud. Intenta de nuevo o escríbenos a contacto@farmacapital.mx." });
    }
    setRecBusy(false);
  };

  return(
    <div style={{maxWidth:420,margin:"80px auto",padding:"0 24px"}}>
      <div style={{background:C.white,borderRadius:20,border:`1px solid ${C.border}`,padding:40}}>
        <div style={{display:"flex",justifyContent:"center",marginBottom:20}}><Logo size={40}/></div>
        <h1 style={{color:C.dark,fontSize:24,fontWeight:800,marginBottom:6,textAlign:"center"}}>Iniciar sesión</h1>
        {getPostLoginPage() === "cita" ? (
          <>
          <p style={{color:C.textMid,fontSize:14,marginBottom:12,textAlign:"center",lineHeight:1.5}}>
            Ingresa con tu correo o teléfono para <strong style={{color:BRAND.primary}}>agendar tu cita</strong>.
          </p>
          {(() => {
            const horario = horarioAtencionTienda(hoyISOMexico(), HORARIO_FARMACIA);
            return (
              <div style={{marginBottom:20,color:C.dark,fontSize:13,lineHeight:1.45,textAlign:"center"}}>
                <strong>Farmacia hoy: {horario.textoLargo}</strong>
                {horario.aviso ? horario.aviso.dias.map((d) => (
                  <div key={d.fecha} style={{color:C.mid}}>{d.cuando === "Hoy" || d.cuando === "Mañana" ? `${d.cuando}, ${d.dia}` : d.dia}: {d.horario}</div>
                )) : null}
              </div>
            );
          })()}
          </>
        ) : (
          <p style={{color:C.mid,fontSize:14,marginBottom:28,textAlign:"center"}}>Accede a tus puntos, pedidos e historial</p>
        )}

        {!recMode && enabledSocialProviders().length > 0 && (
          <SocialLoginButtons
            colors={C}
            disabled={buscando}
            onError={(msg) => { setError(msg); }}
          />
        )}

        {recMode ? (
          <>
            <p style={{color:C.textMid,fontSize:13,marginBottom:16,lineHeight:1.5}}>
              Indica el <strong>mismo correo o teléfono</strong> de tu cuenta FarmaCapital (incluido el celular que diste en mostrador).
              Si está registrado, te enviaremos un <strong>enlace por WhatsApp</strong> para crear tu nueva contraseña.
            </p>
            <div style={{marginBottom:12}}>
              <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Correo o teléfono</div>
              <input className="farmacapital-field-input" value={recIdent} onChange={e=>setRecIdent(e.target.value)}
                onKeyDown={e=>e.key==="Enter"&&enviarRecuperar()} placeholder="tu@correo.com o 55XXXXXXXX" type="text"
                style={tiendaFieldStyle()}/>
            </div>
            {recMsg && (
              <div style={{
                background: recMsg.ok ? "#ecfdf5" : C.red+"10",
                border: `1px solid ${recMsg.ok ? "#6ee7b7" : C.red+"30"}`,
                borderRadius: 8, padding: "10px 12px", marginBottom: 12,
                color: recMsg.ok ? "#047857" : C.red, fontSize: 13, lineHeight: 1.45,
              }}>{recMsg.txt}</div>
            )}
            <Btn onClick={enviarRecuperar} col={BRAND.primary} full disabled={recBusy || !recIdent.trim()}>{recBusy ? "Enviando…" : "Enviar enlace de recuperación"}</Btn>
            <div style={{textAlign:"center",marginTop:14}}>
              <button type="button" onClick={()=>{ setRecMode(false); setRecMsg(null); }} style={{background:"none",border:"none",color:C.mid,fontSize:13,cursor:"pointer",textDecoration:"underline"}}>Volver al inicio de sesión</button>
            </div>
          </>
        ) : (
          <form className="farmacapital-login-form" autoComplete="on" onSubmit={(e)=>{ e.preventDefault(); entrar(); }}>
        <div style={{marginBottom:12}}>
          <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Correo o teléfono</div>
          <input className="farmacapital-field-input" name="username" autoComplete="username email" value={ident} onChange={e=>setIdent(e.target.value)}
            placeholder="tu@correo.com o 55XXXXXXXX" type="text"
            style={tiendaFieldStyle()}/>
        </div>
        <div style={{marginBottom:20}}>
          <div style={{color:C.mid,fontSize:12,fontWeight:700,marginBottom:6}}>Contraseña</div>
          <input className="farmacapital-field-input" name="password" autoComplete="current-password" value={pwd} onChange={e=>setPwd(e.target.value)}
            placeholder="••••••••" type="password"
            style={tiendaFieldStyle()}/>
        </div>
        {error&&(
          <div style={{background:C.red+"10",border:`1px solid ${C.red}30`,borderRadius:8,padding:"10px 12px",marginBottom:12,color:C.red,fontSize:13,lineHeight:1.45}}>
            <div>{error}</div>
            {error.includes("necesita una contraseña") && (
              <div style={{marginTop:10}}>
                <p style={{margin:"0 0 8px",color:C.textMid,fontSize:12}}>
                  Tu correo ya está registrado en FarmaCapital (por ejemplo desde mostrador), pero aún no tiene clave para la tienda web.
                </p>
                <button type="button" onClick={()=>{ setRecMode(true); setRecIdent(ident.trim()); setRecMsg(null); setError(""); }}
                  style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,fontSize:13,cursor:"pointer",textDecoration:"underline",padding:0}}>
                  Crear mi contraseña por WhatsApp →
                </button>
              </div>
            )}
            {!error.includes("necesita una contraseña") && (
              <button type="button" onClick={()=>setPage("registro")} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,fontSize:13,cursor:"pointer",textDecoration:"underline",marginTop:6,padding:0}}>Crear cuenta</button>
            )}
          </div>
        )}
        <Btn type="submit" col={BRAND.primary} full disabled={!ident.trim()||!pwd||buscando}>{buscando?"Buscando...":"Entrar →"}</Btn>
        <div style={{textAlign:"center",marginTop:14}}>
          <button type="button" onClick={abrirRecuperar} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,fontSize:13,cursor:"pointer",textDecoration:"underline"}}>¿Olvidaste tu contraseña o no tienes clave para la tienda?</button>
        </div>
        <div style={{textAlign:"center",marginTop:16}}><span style={{color:C.mid,fontSize:13}}>¿No tienes cuenta? </span><button type="button" onClick={()=>setPage("registro")} style={{background:"none",border:"none",color:BRAND.primary,fontWeight:700,fontSize:13,cursor:"pointer"}}>Regístrate aquí</button></div>
          </form>
        )}
      </div>
    </div>
  );
}

// ── BOTÓN FLOTANTE WHATSAPP ────────────────────────────────────
const WHATSAPP_FLOAT_MSG = "Hola FarmaCapital, tengo una consulta sobre ";

function WhatsAppFloatingButton() {
  const abrir = () => {
    openWhatsAppToFarmacia(WHATSAPP_FLOAT_MSG);
  };

  return (
    <button
      type="button"
      onClick={abrir}
      aria-label={`Escribir por WhatsApp a FarmaCapital (${CONTACTO.whatsapp_display})`}
      title={`WhatsApp ${CONTACTO.whatsapp_display}`}
      style={{
        position: "fixed",
        right: "max(16px, env(safe-area-inset-right, 0px))",
        bottom: "max(20px, env(safe-area-inset-bottom, 0px))",
        zIndex: 950,
        width: 56,
        height: 56,
        borderRadius: "50%",
        border: "none",
        cursor: "pointer",
        background: "#25D366",
        color: "#fff",
        boxShadow: "0 4px 20px rgba(37, 211, 102, 0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "transform 0.2s ease, box-shadow 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = "scale(1.06)";
        e.currentTarget.style.boxShadow = "0 6px 24px rgba(37, 211, 102, 0.55)";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = "scale(1)";
        e.currentTarget.style.boxShadow = "0 4px 20px rgba(37, 211, 102, 0.45)";
      }}
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.435 9.884-9.884 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
    </button>
  );
}

// ── CUENTA ────────────────────────────────────────────────────
function CambiarPwdCliente({user}) {
  const C = useTheme();
  const [pwdA,  setPwdA]  = useState("");
  const [pwdN,  setPwdN]  = useState("");
  const [pwdN2, setPwdN2] = useState("");
  const [msg,   setMsg]   = useState(null);
  const [carg,  setCarg]  = useState(false);

  const hashP = async p => {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p));
    return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
  };

  const cambiar = async () => {
    if(!pwdA||!pwdN||!pwdN2) { setMsg({ok:false,txt:"Completa todos los campos"}); return; }
    const val = validarPasswordTienda(pwdN);
    if (!val.ok) { setMsg({ok:false,txt:val.error}); return; }
    if(pwdN!==pwdN2) { setMsg({ok:false,txt:"Las contraseñas no coinciden"}); return; }
    setCarg(true); setMsg(null);
    try {
      const tok = getClienteToken();
      if (!tok) { setMsg({ok:false,txt:"Sesión expirada. Inicia sesión de nuevo."}); setCarg(false); return; }
      const { data:resp, error:err } = await supabase.rpc("cliente_cambiar_password", {
        p_session_token: tok,
        p_actual: pwdA,
        p_nueva: pwdN,
      });
      if (err) throw err;
      if (!resp?.success) { setMsg({ok:false,txt:resp?.error || "No se pudo cambiar"}); setCarg(false); return; }
      setMsg({ok:true,txt:"Contraseña cambiada correctamente"});
      setPwdA(""); setPwdN(""); setPwdN2("");
    } catch(e) { setMsg({ok:false,txt:"Error: "+e.message}); }
    setCarg(false);
  };

  const inpS = tiendaFieldStyle({ marginBottom: 8 });

  return(
    <div>
      <input type="password" className="farmacapital-field-input" placeholder="Contraseña actual" value={pwdA} onChange={e=>setPwdA(e.target.value)} style={inpS} autoComplete="current-password"/>
      <input type="password" className="farmacapital-field-input" placeholder={`Nueva contraseña (${PASSWORD_RULES_TEXT})`} value={pwdN} onChange={e=>setPwdN(e.target.value)} style={inpS} autoComplete="new-password"/>
      <input type="password" className="farmacapital-field-input" placeholder="Confirmar nueva contraseña" value={pwdN2} onChange={e=>setPwdN2(e.target.value)} style={{...inpS,marginBottom:10}} autoComplete="new-password"/>
      {msg&&<div style={{padding:"8px 12px",borderRadius:8,marginBottom:8,fontSize:12,fontWeight:600,background:msg.ok?"#dcfce7":"#fee2e2",color:msg.ok?"#02A158":"#dc2626"}}>{msg.txt}</div>}
      <Btn onClick={cambiar} col={BRAND.primary} sm dis={carg}>{carg?"Cambiando...":"Cambiar contraseña"}</Btn>
    </div>
  );
}

function parseJsonObjectTienda(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const p = JSON.parse(raw);
      return typeof p === "object" && p !== null ? p : {};
    } catch {
      return {};
    }
  }
  return {};
}

function lineasMedicamentosCita(c) {
  const mp = c?.medicamentos_prescritos;
  if (mp == null) return [];
  if (Array.isArray(mp)) {
    return mp
      .map((m) => {
        const nom = String(m.medicamento || m.nombre || "").trim();
        if (!nom) return null;
        const bits = [nom];
        if (m.dosis) bits.push(String(m.dosis));
        if (m.indicaciones) bits.push(String(m.indicaciones));
        return bits.join(" · ");
      })
      .filter(Boolean);
  }
  if (typeof mp === "string" && mp.trim().startsWith("[")) {
    try {
      const a = JSON.parse(mp);
      if (Array.isArray(a)) return lineasMedicamentosCita({ medicamentos_prescritos: a });
    } catch { /* ignore */ }
  }
  if (typeof mp === "string")
    return mp
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
  return [];
}

function lineasVitalsCita(c) {
  const o = parseJsonObjectTienda(c?.signos_vitales);
  const order = [
    ["ta", "TA"],
    ["fc", "FC"],
    ["temp", "Temp."],
    ["sat", "SatO2"],
    ["peso", "Peso"],
    ["talla", "Talla"],
  ];
  return order
    .map(([k, lab]) => {
      const v = o[k];
      if (v == null || String(v).trim() === "") return null;
      return `${lab} ${v}`;
    })
    .filter(Boolean);
}

function etiquetaEstadoCitaCliente(c) {
  if (!c) return { label: "—", col: C.mid };
  if (c.estado === "cancelada") return { label: "Cancelada", col: C.red };
  if (c.estado === "no_asistio") return { label: "No asistió", col: C.dim };
  if (c.estado === "completada") return { label: "Atendida", col: BRAND.primary };
  if (c.estado === "en_consulta") return { label: "En consulta", col: "#d97706" };
  if (citaPagoOk(c)) return { label: "Confirmada", col: BRAND.accent };
  return { label: "Pendiente de pago", col: "#d97706" };
}

function etiquetaEstadoPagoPedido(p) {
  const muted = "#64748b";
  const s = String(p?.payment_status || "").toLowerCase();
  if (pedidoEsBajoPedido(p)) {
    if (s === "approved") return { label: "Encargo cobrado", col: BRAND.accent };
    if (s === "authorized") return { label: "Pago apartado · se cobra al conseguirlo", col: "#0ea5e9" };
    if (s === "cancelled" || s === "canceled") return { label: "Reserva cancelada · sin cargo", col: muted };
    return { label: "Falta apartar el pago", col: "#d97706" };
  }
  const e = etiquetaPagoPedidoOnline(p, {
    accent: BRAND.accent,
    amber: "#d97706",
    muted,
  });
  if (e.kind === "pending_store") {
    return { label: "Pedido confirmado · pagas al recoger", col: e.col };
  }
  return { label: e.label, col: e.col };
}

function etiquetaLogisticaPedido(p) {
  const danger = "#C62828";
  const envio = p?.logistics_meta?.envio && typeof p.logistics_meta.envio === "object" ? p.logistics_meta.envio : {};
  const es = String(envio.estado || "").toLowerCase();
  const labelEnvio = etiquetaEstadoEnvioCliente(envio, p?.payment_status);
  if (labelEnvio === "En ruta") return { label: labelEnvio, col: "#0ea5e9" };
  if (labelEnvio === "Fuera de zona") return { label: labelEnvio, col: danger };
  if (labelEnvio === "Cotización vencida") return { label: labelEnvio, col: danger };
  if (labelEnvio === "Envío pagado") return { label: labelEnvio, col: BRAND.accent };
  if (labelEnvio === "Envío en el total") return { label: labelEnvio, col: "#0ea5e9" };
  if (labelEnvio === "Envío por pagar" || labelEnvio === "Listo para pagar envío") return { label: labelEnvio, col: "#0ea5e9" };
  if (es === "pendiente_cotizacion" || labelEnvio === "Preparando envío" || labelEnvio === "Cotizando envío") {
    return { label: envio.cobrado_en_checkout ? "Envío en el total" : "Preparando envío", col: "#d97706" };
  }
  const ds = String(p?.delivery_status || "").toLowerCase();
  if (ds === "ready_for_pickup") return { label: "Listo para recoger", col: BRAND.accent };
  if (ds === "quoted" || ds === "courier_requested") {
    return { label: envio.cobrado_en_checkout ? "Envío en el total" : "Preparando envío", col: "#0ea5e9" };
  }
  if (ds === "in_route") return { label: "En ruta", col: "#0ea5e9" };
  if (ds === "delivered") return { label: "Entregado", col: BRAND.primary };
  if (ds === "cancelled") return { label: "Entrega cancelada", col: danger };
  if (p?.tipo_entrega === "envio") {
    if (p?.estado === "listo") return { label: "Listo para envío", col: BRAND.accent };
    if (p?.estado === "completado") return { label: "Entregado", col: BRAND.primary };
    return { label: "Preparando envío", col: "#d97706" };
  }
  if (p?.estado === "listo") return { label: "Listo para recoger", col: BRAND.accent };
  if (p?.estado === "completado") return { label: "Entregado", col: BRAND.primary };
  return { label: "En preparacion", col: "#d97706" };
}

function Cuenta({user,setPage,setUser,addToCart,productos=[],setProdDetalle}){
  const C = useTheme();
  const [tab,setTab]=useState(()=>{
    try {
      const t = sessionStorage.getItem("farmacapital_cuenta_tab");
      if (t) sessionStorage.removeItem("farmacapital_cuenta_tab");
      if (["pedidos","citas","canjear","datos"].includes(t)) return t;
    } catch (_) { /* noop */ }
    return "pedidos";
  });
  const [pedidos,setPeds]=useState([]);
  const [citas,setCitas]=useState([]);
  const [cargando,setC]=useState(true);
  const [busyCitaId,setBusyCitaId]=useState(null);
  const [busyPayPedidoId,setBusyPayPedidoId]=useState(null);
  const [apartarPedidoId,setApartarPedidoId]=useState(null);
  const [misResenas,setMisResenas]=useState([]);
  const [cerrarResena,setCerrarResena]=useState(false);
  useEffect(()=>{
    if(!user?.id){setC(false);return;}
    const tokCli = getClienteToken();
    if (!tokCli) { setPeds([]); setCitas([]); setC(false); return; }
    Promise.all([
      supabase.rpc("cliente_listar_mis_pedidos", { p_session_token: tokCli, p_limite: 150 }),
      supabase.rpc("cliente_listar_mis_citas", { p_session_token: tokCli }),
      supabase.rpc("fn_mis_resenas", { p_session_token: tokCli }),
    ]).then(([pRes, cRes, rRes])=>{
      setPeds(Array.isArray(pRes.data) ? pRes.data : []);
      setCitas(Array.isArray(cRes.data) ? cRes.data : []);
      setMisResenas(Array.isArray(rRes.data) ? rRes.data : []);
      setC(false);
    });
  },[user]);
  const refreshPedidos = async ()=>{
    const tokCli = getClienteToken();
    if (!tokCli) return;
    const { data } = await supabase.rpc("cliente_listar_mis_pedidos", { p_session_token: tokCli, p_limite: 150 });
    setPeds(Array.isArray(data) ? data : []);
  };
  const refreshCitas = async ()=>{
    if(!user?.id) return;
    const tokCli = getClienteToken();
    if (!tokCli) return;
    const { data } = await supabase.rpc("cliente_listar_mis_citas", { p_session_token: tokCli });
    setCitas(Array.isArray(data) ? data : []);
  };
  const cancelarCita = async (cita)=>{
    const tok = getClienteToken();
    if (!tok) { alert("Tu sesión expiró. Inicia sesión de nuevo."); return; }
    if (!window.confirm(`¿Cancelar la cita del ${cita.fecha} a las ${cita.hora}?`)) return;
    setBusyCitaId(cita.id);
    try {
      const { data: resp, error } = await supabase.rpc("cliente_cancelar_cita", {
        p_session_token: tok,
        p_cita_id: cita.id,
      });
      if (error || !resp?.success) throw error || new Error(resp?.error || "No se pudo cancelar");
      await refreshCitas();
      alert("Cita cancelada.");
    } catch (e) {
      alert("No se pudo cancelar la cita.");
    }
    setBusyCitaId(null);
  };
  const reagendarCita = (cita)=>{
    try {
      sessionStorage.setItem("farmacapital_cita_draft", JSON.stringify({
        id: cita.id,
        fecha: cita.fecha || "",
        hora: cita.hora || "",
        motivo: cita.motivo || "",
        nombre: user?.nombre || "",
        tel: user?.telefono || "",
      }));
    } catch (_) { /* noop */ }
    setPage("cita");
  };
  const pagarPedidoMercadoPago = async (p) => {
    const tokCli = getClienteToken();
    if (!tokCli) { alert("Tu sesion expiro. Inicia sesion nuevamente."); setPage("login"); return; }
    setBusyPayPedidoId(p.id);
    try {
      const mpResp = await fetch("/api/payments/mp/create-preference", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokCli}`,
        },
        body: JSON.stringify({
          pedidoId: p.id,
          amount: Number(p.total || 0),
          baseUrl: window.location.origin,
          payer: {
            name: String(user?.nombre || "").trim() || null,
            email: String(user?.email || "").trim() || null,
          },
          items: (p.pedido_items || []).map((it) => ({
            title: it?.productos?.nombre || "Producto",
            quantity: Number(it?.cantidad) || 1,
            unit_price: Number(it?.precio_unitario) || 0,
          })),
        }),
      });
      const mpData = await mpResp.json().catch(() => ({}));
      if (!mpResp.ok || !mpData?.ok || !(mpData.initPoint || mpData.sandboxInitPoint)) {
        const code = mpData?.error;
        const msg = code === "envio_quote_required"
          ? "Todavía estamos cotizando el envío. Cuando esté el precio, aquí pagas productos + transporte."
          : code === "amount_mismatch"
            ? "El total cambió. Recarga Mis pedidos y vuelve a pagar."
            : (code || "No se pudo iniciar Mercado Pago.");
        alert(msg);
        setBusyPayPedidoId(null);
        return;
      }
      window.location.href = mpData.initPoint || mpData.sandboxInitPoint;
    } catch (e) {
      alert("No se pudo iniciar Mercado Pago.");
      setBusyPayPedidoId(null);
    }
  };
  const recompras = useMemo(
    () => recomprasFromPedidos(pedidos, productos),
    [pedidos, productos]
  );
  const sugeridos = useMemo(
    () => sugeridosFromRecompras(recompras, productos, {
      limit: 4,
      permitido: productoPermitidoEnTiendaFarmaciaWeb,
    }),
    [recompras, productos]
  );
  let tokenResena = "";
  try { tokenResena = new URLSearchParams(window.location.search).get("resena") || ""; } catch { tokenResena = ""; }
  if (tokenResena && !cerrarResena) return (
    <div style={{maxWidth:640,margin:"32px auto",padding:"0 24px 48px"}}>
      <FormularioResenaToken token={tokenResena} />
      <button type="button" onClick={()=>{ setCerrarResena(true); setPage("cuenta"); }} style={{marginTop:20,background:"none",border:"none",color:BRAND.primary,fontWeight:700,cursor:"pointer"}}>
        Ir a mi cuenta
      </button>
    </div>
  );
  if(!user) return(
    <div style={{maxWidth:500,margin:"80px auto",padding:"0 24px",textAlign:"center"}}>
      <div style={{width:56,height:56,borderRadius:16,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:16}}>
        <User size={28} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
      </div>
      <h2 style={{color:C.dark,fontSize:22,fontWeight:800,marginBottom:16}}>Inicia sesión para ver tu cuenta</h2>
      <div style={{display:"flex",gap:12,justifyContent:"center"}}>
        <Btn onClick={()=>setPage("login")} col={BRAND.primary}>Iniciar sesión</Btn>
        <Btn onClick={()=>setPage("registro")} outline col={BRAND.primary}>Crear cuenta</Btn>
      </div>
    </div>
  );
  const eCol=e=>({pendiente:"#f59e0b",confirmado:BRAND.accent,entregado:BRAND.primary,cancelado:C.red}[e]||C.mid);
  const citaPuedeGestionar = (c) =>
    c &&
    c.estado !== "cancelada" &&
    c.estado !== "completada" &&
    c.estado !== "no_asistio" &&
    c.estado !== "en_consulta";
  const cuentaTabs = [
    { id: "pedidos", label: "Pedidos", Icon: Package },
    { id: "citas", label: "Citas", Icon: Calendar },
    { id: "canjear", label: "Canjear", Icon: Star },
    { id: "datos", label: "Mis datos", Icon: User },
  ];
  return(
    <div style={{maxWidth:900,margin:"0 auto",padding:"32px 24px"}}>
      <div style={{background:BRAND.gradient,borderRadius:16,padding:28,marginBottom:24,display:"flex",alignItems:"center",gap:20}}>
        <div style={{width:64,height:64,borderRadius:"50%",background:"rgba(255,255,255,.25)",display:"flex",alignItems:"center",justifyContent:"center",color:C.white,fontWeight:900,fontSize:26}}>{(primerNombre(user.nombre)||"C")[0].toUpperCase()}</div>
        <div style={{flex:1}}><div style={{color:C.white,fontWeight:800,fontSize:22}}>{saludoUsuario(user.nombre)}</div><div style={{color:"rgba(255,255,255,.8)",fontSize:14,marginTop:2}}>{user.telefono}</div></div>
        <div style={{textAlign:"center"}}><div style={{color:"#ffaa00",fontWeight:900,fontSize:36}}>{user.puntos||0}</div><div style={{color:"rgba(255,255,255,.8)",fontSize:13}}>puntos FarmaCapital</div><div style={{color:"rgba(255,255,255,.6)",fontSize:11}}>= ${pesosDePuntos(user.puntos)} en descuentos</div></div>
      </div>
      <nav
        aria-label="Secciones de mi cuenta"
        style={{
          display:"grid",
          gridTemplateColumns:"repeat(4,minmax(0,1fr))",
          gap:4,
          marginBottom:20,
          background:C.white,
          borderRadius:14,
          padding:6,
          border:`1px solid ${C.border}`,
        }}
      >
        {cuentaTabs.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={active ? "page" : undefined}
              style={{
                display:"flex",
                flexDirection:"column",
                alignItems:"center",
                justifyContent:"center",
                gap:6,
                minHeight:64,
                padding:"10px 6px",
                borderRadius:10,
                border:"none",
                background: active ? BRAND.primary + "12" : "transparent",
                color: active ? BRAND.primary : C.mid,
                boxShadow: active ? `inset 0 -2px 0 ${BRAND.primary}` : "none",
                fontWeight: active ? 700 : 500,
                cursor:"pointer",
                fontSize:11,
                lineHeight:1.2,
                transition:"background .15s, color .15s",
              }}
            >
              <Icon size={20} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      {tab==="pedidos" && (
        cargando ? (
          <div style={{textAlign:"center",padding:40,color:C.mid}}>Cargando pedidos...</div>
        ) : !pedidos.length ? (
          <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:40,textAlign:"center"}}>
            <div style={{width:52,height:52,borderRadius:14,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:14}}>
              <Package size={26} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
            </div>
            <div style={{color:C.mid,fontSize:15}}>Aún no tienes pedidos en FarmaCapital</div>
            <Btn onClick={()=>setPage("catalogo",{rx:false})} col={BRAND.primary} sm style={{marginTop:16}}>Hacer mi primer pedido</Btn>
          </div>
        ) : (
          <div>
            {addToCart ? (
              <div>
          <ProductosStripStyles />
          <RecompraStrip
            title="Comprar de nuevo"
            subtitle="Tus compras anteriores. Un toque y vuelven al carrito."
            empty={recompras.length === 0}
          >
            {recompras.slice(0, 8).map((r) => (
              <ProductCard
                key={r.prod.id}
                prod={r.prod}
                addToCart={addToCart}
                onClick={()=>{ setProdDetalle?.(r.prod); setPage("detalle", { productId: r.prod.id }); }}
              />
            ))}
          </RecompraStrip>
          <RecompraStrip
            title="Sugerido para ti"
            subtitle="Más de lo que sueles pedir."
            empty={sugeridos.length === 0}
          >
            {sugeridos.map((p) => (
              <ProductCard
                key={p.id}
                prod={p}
                addToCart={addToCart}
                onClick={()=>{ setProdDetalle?.(p); setPage("detalle", { productId: p.id }); }}
              />
            ))}
          </RecompraStrip>
              </div>
            ) : null}
            {pedidos.map(p=>(
        <div key={p.id} style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:20,marginBottom:12}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12}}>
            <div><div style={{color:C.dark,fontWeight:700,fontSize:15}}>Pedido #{p.id}</div><div style={{color:C.dim,fontSize:12,marginTop:2}}>{new Date(p.created_at).toLocaleDateString("es-MX",{year:"numeric",month:"long",day:"numeric"})}</div></div>
            <div style={{textAlign:"right"}}><div style={{color:BRAND.primary,fontWeight:800,fontSize:16}}>{$(p.total)}</div><Tag col={eCol(p.estado)} sm>{p.estado}</Tag></div>
          </div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>
            {(()=>{ const ep = etiquetaEstadoPagoPedido(p); return <Tag col={ep.col} sm>{ep.label}</Tag>; })()}
            {(()=>{ const el = etiquetaLogisticaPedido(p); return <Tag col={el.col} sm>{el.label}</Tag>; })()}
            {p.tipo_entrega === "envio" && feeEnvioEnCheckout(p) != null ? (
              <Tag col={BRAND.accent} sm>
                Envío {formatEnvioMoney(feeEnvioEnCheckout(p))} en el pago
              </Tag>
            ) : null}
          </div>
          {p.tipo_entrega === "envio" && feeEnvioEnCheckout(p) != null && String(p.payment_status || "").toLowerCase() !== "approved" ? (
            <div style={{marginBottom:10,padding:"10px 12px",background:"#fef3c7",border:"1px solid #fcd34d",borderRadius:8,fontSize:13,color:"#92400e",lineHeight:1.45}}>
              El envío ya está cotizado: <strong>{formatEnvioMoney(feeEnvioEnCheckout(p))}</strong>. El total de arriba incluye productos y transporte. Revísalo y toca Pagar ahora.
            </div>
          ) : null}
          {p.delivery_tracking_url ? (
            <div style={{fontSize:12,color:C.textMid,marginBottom:10}}>
              Tracking: <a href={p.delivery_tracking_url} target="_blank" rel="noreferrer" style={{color:BRAND.primary,fontWeight:700}}>Ver seguimiento</a>
            </div>
          ) : null}
          {pedidoEsBajoPedido(p) && p.estado === "pendiente" && !["authorized","approved","cancelled","canceled"].includes(String(p.payment_status || "").toLowerCase()) ? (
            <div style={{marginBottom:10}}>
              {apartarPedidoId === p.id ? (
                <ReservaTarjetaMP
                  pedidoId={p.id}
                  monto={Number(p.total || 0)}
                  email={String(user?.email || "").trim()}
                  clienteToken={getClienteToken()}
                  onReservado={()=>{ setApartarPedidoId(null); refreshPedidos(); }}
                />
              ) : (
                <Btn onClick={()=>setApartarPedidoId(p.id)} col={BRAND.primary} sm>Apartar con tarjeta</Btn>
              )}
            </div>
          ) : null}
          {!pedidoEsBajoPedido(p) && String(p.metodo_pago || "").toLowerCase() === "mercadopago" && String(p.payment_status || "").toLowerCase() !== "approved" ? (
            <div style={{marginBottom:10}}>
              {p.tipo_entrega === "envio" && !clientePuedePagarPedidoEnvio(p) ? (
                <div style={{fontSize:12,color:C.mid,lineHeight:1.45}}>Estamos cotizando el envío. En cuanto el vendedor cargue el transporte, aquí pagas productos + envío.</div>
              ) : (
                <Btn onClick={()=>pagarPedidoMercadoPago(p)} col={BRAND.primary} sm disabled={busyPayPedidoId===p.id}>
                  {busyPayPedidoId===p.id
                    ? "Abriendo pago..."
                    : `Pagar ahora ${$(p.total)}`}
                </Btn>
              )}
            </div>
          ) : null}
          <div style={{background:C.cardDark,borderRadius:10,padding:"10px 14px"}}>
            <div style={{color:C.mid,fontSize:11,fontWeight:700,marginBottom:8,textTransform:"uppercase",letterSpacing:1}}>Productos</div>
            {(p.pedido_items||[]).map((item,i)=>(<div key={i} style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{color:C.dark,fontSize:13}}>{item.productos?.nombre||"Producto"} ×{item.cantidad}</span><span style={{color:BRAND.primary,fontSize:13,fontWeight:600}}>{$(item.precio_unitario*item.cantidad)}</span></div>))}
            {feeEnvioEnCheckout(p) != null ? (
              <div style={{display:"flex",justifyContent:"space-between",marginTop:6,paddingTop:6,borderTop:`1px solid ${C.border}`}}>
                <span style={{color:C.dark,fontSize:13}}>Envío a domicilio</span>
                <span style={{color:BRAND.primary,fontSize:13,fontWeight:700}}>{formatEnvioMoney(feeEnvioEnCheckout(p))}</span>
              </div>
            ) : null}
          </div>
          <BloqueResenaPedido pedido={p} productos={productos} enviadas={misResenas} />
        </div>
            ))}
          </div>
        )
      )}
      {tab==="citas"&&(cargando?<div style={{textAlign:"center",padding:40,color:C.mid}}>Cargando citas...</div>:!citas.length?(
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:40,textAlign:"center"}}>
          <div style={{width:52,height:52,borderRadius:14,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:14}}>
            <Calendar size={26} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
          </div>
          <div style={{color:C.mid,fontSize:15}}>No tienes citas agendadas</div>
          <Btn onClick={()=>navigateToCita(setPage)} col={BRAND.primary} sm style={{marginTop:16}}>Agendar consulta médica</Btn>
        </div>
      ):citas.map(c=>{
        const ev = etiquetaEstadoCitaCliente(c);
        const pagoEv = labelEstadoPagoCita(c);
        const meds = lineasMedicamentosCita(c);
        const vit = lineasVitalsCita(c);
        const mostrarResumen = c.estado === "completada" || c.estado === "no_asistio";
        return (
        <div key={c.id} style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:20,marginBottom:12}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
            <div><div style={{color:C.dark,fontWeight:700,fontSize:15,display:"flex",alignItems:"center",gap:8}}><Stethoscope size={16} strokeWidth={2} color={BRAND.primary} aria-hidden />Consulta médica</div><div style={{color:BRAND.primary,fontWeight:700,fontSize:14,marginTop:4}}>{c.fecha} · {c.hora} hrs</div></div>
            <div style={{display:"flex",flexDirection:"column",gap:6,alignItems:"flex-end"}}>
              <Tag col={ev.col} sm>{ev.label}</Tag>
              {c.estado !== "completada" && c.estado !== "cancelada" && c.estado !== "no_asistio" && (
                <Tag col={pagoEv.col} sm>{pagoEv.label}</Tag>
              )}
            </div>
          </div>
          {c.motivo&&<div style={{background:C.cardDark,borderRadius:8,padding:"8px 12px",color:C.mid,fontSize:13}}>Motivo: {c.motivo}</div>}
          {mostrarResumen && (
            <div style={{ marginTop: 12, padding: "12px 14px", borderRadius: 10, background: C.cardDark, fontSize: 13, color: C.dark, lineHeight: 1.5 }}>
              <div style={{ fontWeight: 800, fontSize: 11, color: C.mid, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>Resumen de tu visita</div>
              {c.diagnostico ? <div style={{ marginBottom: 8 }}><strong style={{ color: C.mid }}>Diagnóstico</strong> · {c.diagnostico}</div> : null}
              {meds.length > 0 ? (
                <div style={{ marginBottom: 8 }}>
                  <div style={{ fontWeight: 700, color: C.mid, fontSize: 12, marginBottom: 4 }}>Medicación indicada</div>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {meds.map((line, i) => (
                      <li key={i} style={{ marginBottom: 2 }}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {c.notas_medico ? <div style={{ marginBottom: 8 }}><strong style={{ color: C.mid }}>Indicaciones</strong> · {c.notas_medico}</div> : null}
              {vit.length > 0 ? (
                <div>
                  <div style={{ fontWeight: 700, color: C.mid, fontSize: 12, marginBottom: 4 }}>Signos vitales</div>
                  <div>{vit.join(" · ")}</div>
                </div>
              ) : null}
              {!c.diagnostico && meds.length === 0 && !c.notas_medico && vit.length === 0 && (
                <div style={{ color: C.dim, fontSize: 12 }}>Tu médico aún no registró notas de esta consulta o no aplican a tu resumen.</div>
              )}
            </div>
          )}
          {citaPuedeGestionar(c)&&(
            <div style={{display:"flex",gap:8,marginTop:12,flexWrap:"wrap"}}>
              <Btn sm outline col={BRAND.primary} onClick={()=>reagendarCita(c)}>Reagendar</Btn>
              <Btn sm outline col={C.red} onClick={()=>cancelarCita(c)} disabled={busyCitaId===c.id}>
                {busyCitaId===c.id?"Cancelando...":"Cancelar cita"}
              </Btn>
            </div>
          )}
        </div>
        );
      }))}
      {tab==="canjear"&&(
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:24}}>
          <div style={{color:C.dark,fontWeight:700,fontSize:16,marginBottom:16}}>Tienes {user.puntos||0} puntos = ${pesosDePuntos(user.puntos)} en valor</div>
          {CANJES_PUNTOS.map((reward, i) => {
            const { pts, ben, tipo } = reward;
            const Icon = tipo === "envio" ? Truck : tipo === "consulta" ? Stethoscope : tipo === "producto" ? Star : tipo === "descuento" && i > 0 ? Gift : Pill;
            const col = tipo === "envio" ? BRAND.secondary : tipo === "consulta" ? "#f59e0b" : tipo === "producto" ? C.red : i > 0 ? BRAND.primary : BRAND.accent;
            return (
            <div key={pts} style={{display:"flex",alignItems:"center",gap:14,padding:16,borderRadius:12,border:`1px solid ${(user.puntos||0)>=pts?col+"40":C.border}`,background:(user.puntos||0)>=pts?col+"08":C.cardDark,marginBottom:10}}>
              <div style={{width:40,height:40,borderRadius:10,background:col+"15",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon size={20} strokeWidth={1.75} color={col} aria-hidden /></div>
              <div style={{flex:1}}><div style={{color:C.dark,fontWeight:700,fontSize:14}}>{ben}</div><div style={{color:col,fontSize:12,fontWeight:700,marginTop:2}}>{pts} puntos</div></div>
              <Btn sm col={col} disabled={(user.puntos||0)<pts} onClick={async()=>{
                if ((user.puntos||0)<pts) return;
                if (tipo === "consulta") {
                  try { sessionStorage.setItem("farmacapital_consulta_puntos", "1"); } catch (_) { /* noop */ }
                  navigateToCita(setPage);
                  return;
                }
                const tok = getClienteToken();
                let codigo = null;
                if (tok) {
                  try {
                    const { data } = await supabase.rpc("cliente_canjear_puntos_tienda", {
                      p_session_token: tok,
                      p_puntos: pts,
                    });
                    if (data?.success) {
                      codigo = data.codigo;
                      const nextPts = Number(data.puntos);
                      setUser((u) => {
                        const nu = { ...(u || {}), puntos: Number.isFinite(nextPts) ? nextPts : Math.max(0, (u?.puntos || 0) - pts) };
                        try { localStorage.setItem("farmacapital_user", JSON.stringify(nu)); } catch (_) { /* noop */ }
                        return nu;
                      });
                    }
                  } catch (e) {
                    console.warn("[Canje] RPC:", e);
                  }
                }
                guardarCanjeActivo({ ...reward, codigo });
                if (codigo) {
                  showToast(`Canje ${codigo}: ${ben}. Preséntalo en sucursal.`, "success");
                } else {
                  const msg = `Hola, soy ${user.nombre || "cliente"} (${user.telefono || ""}). Quiero canjear ${pts} puntos por: ${ben}.`;
                  window.open(`${CONTACTO.whatsapp_link}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
                  showToast("WhatsApp abierto para confirmar el canje en farmacia.", "info");
                }
                setPage(reward.tipo === "envio" ? "carrito" : "catalogo");
              }}>{(user.puntos||0)>=pts?(tipo==="consulta"?"Agendar consulta":"Canjear"):"Faltan "+(pts-(user.puntos||0))}</Btn>
            </div>
            );
          })}
        </div>
      )}
      {tab==="datos"&&(
        <div style={{background:C.white,borderRadius:14,border:`1px solid ${C.border}`,padding:24}}>
          {[["Nombre",user.nombre],["Teléfono",user.telefono],["Correo",user.email||"No registrado"],["Puntos",`${user.puntos||0} pts FarmaCapital`]].map(([l,v])=>(<div key={l} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:`1px solid ${C.border}`}}><span style={{color:C.mid,fontSize:13}}>{l}</span><span style={{color:C.dark,fontSize:14,fontWeight:700}}>{v}</span></div>))}
          <div style={{marginTop:16,padding:16,background:"#FBFAF8",borderRadius:10,border:`1px solid ${C.border}`}}>
            <div style={{color:C.dark,fontWeight:700,fontSize:13,marginBottom:12,display:"flex",alignItems:"center",gap:8}}>
              <Key size={15} strokeWidth={2} color={BRAND.primary} aria-hidden />
              Cambiar contraseña
            </div>
            <CambiarPwdCliente user={user}/>
          </div>
          <div style={{marginTop:16}}><Btn sm col={C.red} outline onClick={async()=>{
            const tok = getClienteToken();
            if (tok) { try { await supabase.rpc("logout_cliente", { p_session_token: tok }); } catch(e){} }
            clearClienteSession();
            setUser(null); setPage("home");
          }} style={{display:"inline-flex",alignItems:"center",gap:8}}>
            <LogOut size={14} strokeWidth={2} aria-hidden />
            Cerrar sesión
          </Btn></div>
        </div>
      )}
    </div>
  );
}

// ── APP PRINCIPAL ─────────────────────────────────────────────
export default function TiendaFarmaCapital(){
  const C = useTheme();
  const v2 = tiendaV2Activa();
  const initialResetToken = (() => {
    try { return new URLSearchParams(window.location.search).get("reset") || ""; } catch { return ""; }
  })();
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [filtroRx, setFiltroRx] = useState(() => {
    try {
      if (sessionStorage.getItem("farmacapital_rx") === "1") return true;
      return tiendaPathSuggestsReceta(window.location.pathname, window.location.search);
    } catch {
      return false;
    }
  });
  const [page,setPageRaw] = useState(() => {
    if (initialResetToken) return "reset-password";
    return tiendaPathnameToPageId(window.location.pathname) || "home";
  });
  const pageRef = useRef(page);
  pageRef.current = page;
  const catalogoScrollIntentRef = useRef("top");
  const deepLinkProductIdRef = useRef((() => {
    try { return tiendaProductIdFromSearch(window.location.search); } catch { return ""; }
  })());
  const writeTiendaHistory = (target, { replace = false, rx = false, token = "", productId = "", search = "", seccion = "", pathname = "" } = {}) => {
    const resolvedProductId = productIdParaHistorialTienda(
      target,
      productId,
      typeof window !== "undefined" ? window.location.search : "",
    );
    let path;
    if (target === "notfound") {
      path = pathname || (typeof window !== "undefined" ? window.location.pathname : "/404");
      if (!path || path === "/") path = "/404";
    } else {
      path = pageIdToTiendaPath(target, {
        rx: target === "catalogo" && rx,
        reset: target === "reset-password" ? token : undefined,
        productId: target === "detalle" ? resolvedProductId : undefined,
        search: (target === "conseguir" || target === "catalogo") ? search : undefined,
        seccion: target === "catalogo" ? seccion : undefined,
      });
    }
    const fn = replace ? window.history.replaceState : window.history.pushState;
    fn.call(window.history, { page: target, productId: target === "detalle" ? resolvedProductId : undefined }, "", path);
  };
  const setPage = (p, opts = {}) => {
    const resolved = p === "reset-password" ? "reset-password" : resolveTiendaPage(p);
    if (!resolved) return;
    let target = resolved;
    if (target === "cita" && !getClienteToken()) {
      setPostLoginPage("cita");
      target = "login";
    }
    let nextRx = filtroRx;
    if (target === "catalogo") {
      if (opts.rx === true) nextRx = true;
      if (opts.rx === false) nextRx = false;
    }
    if (nextRx !== filtroRx) setFiltroRx(nextRx);
    try {
      if (nextRx) sessionStorage.setItem("farmacapital_rx", "1");
      else sessionStorage.removeItem("farmacapital_rx");
    } catch (_) { /* noop */ }
    const fromPage = pageRef.current;
    if (fromPage === "catalogo" && target === "detalle") {
      snapshotSalidaCatalogo({
        scrollY: typeof window !== "undefined" ? window.scrollY : 0,
        productId: opts.productId,
      });
      marcarRestoreCatalogo();
    }
    if (target === "catalogo") {
      const intent = intentScrollCatalogo({ fromPage, catalogoScroll: opts.catalogoScroll });
      catalogoScrollIntentRef.current = intent;
      if (intent === "restore") marcarRestoreCatalogo();
      else limpiarRestoreCatalogo();
    } else if (target !== "detalle") {
      catalogoScrollIntentRef.current = "top";
    }
    if (target !== "catalogo" && target !== "conseguir" && target !== "detalle" && target !== "cotizar") {
      try { sessionStorage.removeItem("farmacapital_busq"); } catch (_) { /* noop */ }
      if (busqHero) setBusqHero("");
    }
    try {
      writeTiendaHistory(target, {
        rx: nextRx,
        token: resetToken,
        productId: target === "detalle" ? (opts.productId || "") : undefined,
        search: (target === "conseguir" || target === "catalogo")
          ? (opts.search != null ? opts.search : (target === "conseguir" ? (busqHero || "") : ""))
          : undefined,
        seccion: target === "catalogo" ? (opts.seccion || "") : "",
        pathname: target === "notfound" ? (opts.pathname || "") : "",
      });
    } catch {
      try { window.history.pushState({ page: target }, "", window.location.pathname); } catch (_) { /* noop */ }
    }
    setPageRaw(target);
  };
  useEffect(()=>{
    const h=(e)=>{
      let p = e.state?.page || tiendaPathnameToPageId(window.location.pathname) || "home";
      p = resolveTiendaPage(p) || (tiendaPathnameToPageId(window.location.pathname) === "notfound" ? "notfound" : "home");
      if (p === "cita" && !getClienteToken()) {
        setPostLoginPage("cita");
        p = "login";
        try { writeTiendaHistory("login", { replace: true }); } catch (_) { /* noop */ }
      }
      try {
        const rx = tiendaPathSuggestsReceta(window.location.pathname, window.location.search)
          || sessionStorage.getItem("farmacapital_rx") === "1";
        setFiltroRx(Boolean(rx && p === "catalogo"));
      } catch (_) { /* noop */ }
      if (pageRef.current === "catalogo" && p === "detalle") {
        snapshotSalidaCatalogo({
          scrollY: typeof window !== "undefined" ? window.scrollY : 0,
          productId: e.state?.productId,
        });
        marcarRestoreCatalogo();
      }
      if (p === "catalogo" && (pageRef.current === "detalle" || hayRestoreCatalogo())) {
        catalogoScrollIntentRef.current = "restore";
        marcarRestoreCatalogo();
      } else if (p === "catalogo") {
        catalogoScrollIntentRef.current = "top";
        limpiarRestoreCatalogo();
      } else {
        catalogoScrollIntentRef.current = "top";
      }
      setPageRaw(p);
    };
    window.addEventListener("popstate",h);
    try {
      const params = new URLSearchParams(window.location.search);
      const reset = params.get("reset");
      if (reset) {
        setResetToken(reset);
        setPageRaw("reset-password");
        writeTiendaHistory("reset-password", { replace: true, token: reset });
      } else {
        const id = tiendaPathnameToPageId(window.location.pathname) || "home";
        const seccionInicial = seccionVitrinaFromPath(window.location.pathname);
        const qInicial = tiendaQueryFromSearch(window.location.search);
        if (seccionInicial) {
          try { sessionStorage.setItem("farmacapital_vitrina", seccionInicial); } catch (_) { /* noop */ }
        }
        const rx = tiendaPathSuggestsReceta(window.location.pathname, window.location.search);
        if (rx) {
          setFiltroRx(true);
          try { sessionStorage.setItem("farmacapital_rx", "1"); } catch (_) { /* noop */ }
        }
        setPageRaw(id);
        // OAuth PKCE: no reescribir la URL — hay que conservar ?code= (y errores)
        // para que supabase-js pueda canjear la sesión.
        if (id === "auth-callback") {
          try {
            window.history.replaceState(
              { page: id },
              "",
              `${window.location.pathname}${window.location.search}${window.location.hash}`
            );
          } catch (_) { /* noop */ }
        } else if (id === "notfound") {
          writeTiendaHistory("notfound", { replace: true, pathname: window.location.pathname });
        } else {
          writeTiendaHistory(id, {
            replace: true,
            rx: rx && id === "catalogo",
            seccion: id === "catalogo" ? seccionInicial : "",
            productId: id === "detalle" ? deepLinkProductIdRef.current : undefined,
            search: (id === "catalogo" || id === "conseguir") ? qInicial : undefined,
          });
        }
      }
    } catch {
      try { window.history.replaceState({ page: "home" }, "", "/"); } catch (_) { /* noop */ }
    }
    return ()=>window.removeEventListener("popstate",h);
  },[]);
  useEffect(()=>{
    try {
      if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    } catch (_) { /* noop */ }
  },[]);
  useEffect(() => attachTiendaHorizontalStripWheel(), []);
  useEffect(()=>{
    const intent = catalogoScrollIntentRef.current;
    const restore = page === "catalogo" && (intent === "restore" || hayRestoreCatalogo());
    if (page === "catalogo" && intent === "results" && !restore) return undefined;
    let cancelled = false;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        if (restore) {
          aplicarPosicionCatalogo({
            y: leerScrollCatalogo(),
            productId: leerProductoCatalogo(),
          });
          return;
        }
        window.scrollTo(0, 0);
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  },[page]);
  const [cart,setCart]           = useState(() => loadStoredCart(getClienteUser()));
  const [user,setUser]           = useState(()=> getClienteUser());
  const [menuTiendaAbierto, setMenuTiendaAbierto] = useState(false);
  const cartUserIdRef = useRef(user?.id ?? null);
  const skipCartSaveRef = useRef(false);
  const [misPedidos, setMisPedidos] = useState([]);
  const [productos,setProductos] = useState([]);
  const [resenasResumen,setResenasResumen] = useState({});
  const [cargando,setCargando]   = useState(false);
  const [loadingProductos,setLoadingProductos] = useState(true);
  const [errorCatalogo,setErrorCatalogo] = useState("");
  const [prodDetalle,setProdDRaw] = useState(() => {
    try {
      const id = tiendaProductIdFromSearch(window.location.search);
      const raw = sessionStorage.getItem("farmacapital_prod_detalle");
      if (!raw) return null;
      const saved = JSON.parse(raw);
      if (saved?.id && (!id || String(saved.id) === String(id))) return saved;
    } catch (_) { /* noop */ }
    return null;
  });
  const setProdD = (p) => {
    try {
      if (p?.id) sessionStorage.setItem("farmacapital_prod_detalle", JSON.stringify(p));
      else sessionStorage.removeItem("farmacapital_prod_detalle");
    } catch (_) { /* noop */ }
    setProdDRaw(p);
  };
  const [busqHero,setBusqHero]   = useState(() => {
    try { return tiendaQueryFromSearch(window.location.search); } catch { return ""; }
  });
  useEffect(() => {
    let seccion = "";
    try {
      seccion = seccionVitrinaFromPath(window.location.pathname)
        || sessionStorage.getItem("farmacapital_vitrina")
        || "";
    } catch (_) { /* noop */ }
    aplicarDocumentMeta(metaDeRutaTienda({
      page,
      seccion,
      prod: page === "detalle" ? prodDetalle : null,
      pathname: typeof window !== "undefined" ? window.location.pathname : "",
      search: typeof window !== "undefined" ? window.location.search : "",
    }));
  }, [page, prodDetalle]);
  const [showPopup,setShowPopup] = useState(false);
  const [popupBanner,setPopupBanner] = useState(null);
  const [entregaCheckout,setEntregaCheckout] = useState("pickup");
  const [precioConsultaCfg,setPrecioConsultaCfg] = useState(CONSULTA_PRECIO_DEFAULT);
  const [placeholderProductoUrl, setPlaceholderProductoUrl] = useState("");
  const [mapaPromos, setMapaPromos] = useState(() => new Map());
  const [fetchingDeepLink, setFetchingDeepLink] = useState(false);
  const deepLinkPedidoRef = useRef("");

  useEffect(() => {
    if (page !== "detalle") return undefined;
    const id = (() => {
      try {
        return tiendaProductIdFromSearch(window.location.search) || deepLinkProductIdRef.current || "";
      } catch {
        return deepLinkProductIdRef.current || "";
      }
    })();
    const resolved = resolverFichaDeepLink({
      productId: id,
      productos,
      loading: loadingProductos,
      fetching: fetchingDeepLink,
      saved: prodDetalle,
    });
    if (resolved.status === "ready" && resolved.prod?.id) {
      if (!prodDetalle?.id || String(prodDetalle.id) !== String(resolved.prod.id)) {
        setProdD(resolved.prod);
      }
      try { writeTiendaHistory("detalle", { replace: true, productId: resolved.prod.id }); } catch (_) { /* noop */ }
      return undefined;
    }
    if (resolved.status === "loading") return undefined;
    if (id && deepLinkPedidoRef.current !== id) {
      deepLinkPedidoRef.current = id;
      let cancelled = false;
      setFetchingDeepLink(true);
      traerProductoPorId(supabase, id).then(({ data, error }) => {
        if (cancelled) return;
        setFetchingDeepLink(false);
        if (error || !data) return;
        const lista = prepararListaTienda([data]);
        const row = lista[0] || data;
        if (row?.activo === false) return;
        setProdD(row);
      }).catch(() => {
        if (!cancelled) setFetchingDeepLink(false);
      });
      return () => { cancelled = true; };
    }
    return undefined;
  }, [page, prodDetalle, productos, loadingProductos, fetchingDeepLink]);

  useEffect(() => {
    fetchPrecioConsultaConfig(supabase).then(setPrecioConsultaCfg);
  }, []);

  useEffect(() => {
    supabase
      .from("configuracion")
      .select("valor")
      .eq("clave", "placeholder_producto_url")
      .maybeSingle()
      .then(({ data }) => {
        const v = data?.valor != null ? String(data.valor).trim() : "";
        if (v) setPlaceholderProductoUrl(v);
      });
  }, []);

  // Sesión persistente en localStorage
  useEffect(()=>{
    if (user) {
      try { localStorage.setItem("farmacapital_user", JSON.stringify(user)); } catch (_) { /* noop */ }
    } else if (!getClienteToken()) {
      try { localStorage.removeItem("farmacapital_user"); } catch (_) { /* noop */ }
    }
  },[user]);

  // Cargar productos con timeout y reintentos para sobrevivir cold start de Supabase.
  // Refresh silencioso (catálogo vivo): actualiza lista/detalle/carrito, no cambia de página.
  // La vitrina completa solo baja en /conseguir. En el resto, una muestra corta para el home.
  const recargarProductosRef = useRef(async () => {});
  const loadProductosRef = useRef(async () => {});
  const vitrinaCompletaRef = useRef(page === "conseguir");
  const vitrinaCacheRef = useRef([]);
  useEffect(()=>{
    clearStaleProductosCache();
    let cancelled = false;
    let ultimaCargaCatalogo = 0;
    const MAX_INTENTOS = 4;
    const aplicarLista = (raw) => {
      // Bajo pedido: precio = ancla con MP (precio_ancla guarda el de inventario). Una sola vez aquí.
      const data = prepararListaTienda(raw);
      setProductos(data);
      setProdDRaw((prev) => {
        if (!prev?.id) return prev;
        const next = data.find((p) => String(p.id) === String(prev.id));
        if (!next) return prev;
        const merged = { ...prev, ...next };
        try { sessionStorage.setItem("farmacapital_prod_detalle", JSON.stringify(merged)); } catch (_) { /* noop */ }
        return merged;
      });
      setCart((prev) => prev.map((c) => {
        const next = data.find((p) => String(p.id) === String(c.id));
        if (!next) return c;
        return {
          ...c,
          precio: next.precio ?? c.precio,
          precio_ancla: next.precio_ancla,
          bajo_pedido: next.bajo_pedido === true,
          descuento_pct: next.descuento_pct ?? c.descuento_pct,
          stock: next.stock ?? c.stock,
          nombre: next.nombre || c.nombre,
          imagen_url: next.imagen_url ?? null,
          imagen_mobile_url: next.imagen_mobile_url ?? null,
        };
      }));
    };
    const loadProductos = async (intento = 1, { silencioso = false } = {})=>{
      try {
        const conVitrina = vitrinaCompletaRef.current || pageRef.current === "conseguir";
        const queryPromise = Promise.all([
          traerProductosActivos(supabase, { modo: "anaquel" }),
          traerProductosActivos(supabase, { modo: "vitrina", limite: conVitrina ? 0 : 24 }),
        ]);
        const timeoutPromise = new Promise((_,r)=>setTimeout(()=>r(new Error("timeout")),20000));
        const [anaquelRes, vitrinaRes] = await Promise.race([queryPromise, timeoutPromise]);
        const data = anaquelRes?.data;
        const error = anaquelRes?.error;
        const vitrina = vitrinaRes?.error ? [] : (vitrinaRes?.data || []);
        if (conVitrina && !vitrinaRes?.error) {
          vitrinaCompletaRef.current = true;
          vitrinaCacheRef.current = vitrina;
        } else if (!vitrinaCompletaRef.current) {
          vitrinaCacheRef.current = vitrina;
        }
        if (cancelled) return;
        if (error) {
          if (esErrorTimeoutCatalogo(error) && intento < MAX_INTENTOS) {
            await new Promise(r=>setTimeout(r,1500));
            return loadProductos(intento+1, { silencioso });
          }
          if (!silencioso) {
            console.error("[Tienda] productos:", error);
            setErrorCatalogo("No pudimos cargar el catálogo.");
            setLoadingProductos(false);
          }
          return;
        }
        ultimaCargaCatalogo = Date.now();
        setErrorCatalogo("");
        const lista = [...(data || []), ...vitrinaCacheRef.current];
        if (lista.length) {
          aplicarLista(lista);
        } else if (data && data.length === 0) {
          setProductos([]);
        }
        if (!silencioso) setLoadingProductos(false);
      } catch(e) {
        if (cancelled) return;
        if (esErrorTimeoutCatalogo(e) && intento < MAX_INTENTOS) { await new Promise(r=>setTimeout(r,1500)); return loadProductos(intento+1, { silencioso }); }
        if (!silencioso) {
          console.error("[Tienda] productos:", e);
          setErrorCatalogo("No pudimos cargar el catálogo.");
          setLoadingProductos(false);
        }
      }
    };
    loadProductosRef.current = loadProductos;
    recargarProductosRef.current = () => loadProductos(1, { silencioso: true });
    loadProductos();
    // Volver a la pestaña no vuelve a bajar el catálogo. Eso era egress en cada cambio de app.
    // El catálogo vivo sí refresca cuando de verdad cambia un producto.
    const onVis = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - ultimaCargaCatalogo < 15 * 60 * 1000) return;
      loadProductos(1, { silencioso: true });
    };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{ cancelled = true; document.removeEventListener("visibilitychange", onVis); };
  },[]);
  useCatalogoVivo(() => recargarProductosRef.current());

  useEffect(() => {
    if (page !== "conseguir" || vitrinaCompletaRef.current) return undefined;
    let cancel = false;
    traerProductosActivos(supabase, { modo: "vitrina" }).then((res) => {
      if (cancel || res.error) return;
      vitrinaCompletaRef.current = true;
      vitrinaCacheRef.current = res.data || [];
      setProductos((prev) => {
        const anaquel = (prev || []).filter((p) => !esBajoPedido(p));
        return [...anaquel, ...prepararListaTienda(res.data || [])];
      });
    });
    return () => { cancel = true; };
  }, [page]);

  useEffect(() => {
    let cancel = false;
    supabase.from("resenas_resumen").select("producto_id,promedio,total").then(({ data, error }) => {
      if (cancel || error || !Array.isArray(data)) return;
      const map = {};
      data.forEach((row) => {
        if (row?.producto_id != null) map[row.producto_id] = row;
      });
      setResenasResumen(map);
    });
    return () => { cancel = true; };
  }, []);

  // Popup de bienvenida / incentivo de registro: apagado por ahora.
  useEffect(()=>{
    setShowPopup(false);
    setPopupBanner(null);
  },[]);

  useEffect(()=>{
    let cancelled = false;
    const hoy = hoyISOMexico();
    Promise.all([
      supabase.from("promociones").select("id,nombre,tipo,valor,activa,fecha_inicio,fecha_fin"),
      supabase.from("promocion_productos").select("promocion_id,producto_id"),
    ]).then(([a, b]) => {
      if (cancelled) return;
      setMapaPromos(mapaPromosPorProducto(a.data, b.data, hoy));
    }).catch(() => {
      if (!cancelled) setMapaPromos(new Map());
    });
    return ()=>{ cancelled = true; };
  },[]);

  useEffect(() => {
    const nextId = user?.id ?? null;
    const prevId = cartUserIdRef.current;
    if (prevId === nextId) return;
    cartUserIdRef.current = nextId;
    if (nextId != null && prevId == null) {
      skipCartSaveRef.current = true;
      setCart((current) => mergeCartLines(loadStoredCart({ id: nextId }), current));
    } else if (nextId == null && prevId != null) {
      skipCartSaveRef.current = true;
      setCart([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (skipCartSaveRef.current) {
      skipCartSaveRef.current = false;
      return;
    }
    saveStoredCart(user, cart);
  }, [cart, user]);

  useEffect(() => {
    if (!user?.id) {
      setMisPedidos([]);
      return undefined;
    }
    const tok = getClienteToken();
    if (!tok) {
      setMisPedidos([]);
      return undefined;
    }
    let cancelled = false;
    supabase.rpc("cliente_listar_mis_pedidos", { p_session_token: tok, p_limite: 80 }).then(({ data }) => {
      if (!cancelled) setMisPedidos(Array.isArray(data) ? data : []);
    });
    return () => { cancelled = true; };
  }, [user?.id]);

  /** Devuelve false si no se agregó (para que la tarjeta no muestre «✓ Listo»). */
  const addToCart=prod=>{
    const bajoPedido = esBajoPedido(prod);
    if (!prod || !prod.activo) return false;
    if (!bajoPedido && Number(prod.stock||0) <= 0) return false;
    if (bajoPedido && ctaBajoPedido(prod) !== "encargar") return false; // vitrina → Ordenar, sin precio
    if (!productoEsVendible(prod)) {
      alert("Este producto aún no tiene precio de venta. Disponible en sucursal cuando esté capturado.");
      return false;
    }
    if (!productoPermitidoEnTiendaFarmaciaWeb(prod)) {
      alert(razonBloqueoProductoTiendaFarmacia(prod));
      return false;
    }
    if (!politicaProducto(prod).ventaEnLinea) {
      alert(politicaProducto(prod).avisoFicha || razonBloqueoProductoTiendaFarmacia(prod));
      return false;
    }
    const noMezcla = motivoNoMezclar(cart, prod);
    if (noMezcla) {
      // La tienda pública no monta ToastProvider: alert, igual que los otros bloqueos del carrito.
      alert(noMezcla);
      return false;
    }
    const maxQty = cantidadMaximaLinea(prod);
    const ya = cart.find((c) => c.id === prod.id);
    if (ya && ya.qty + 1 > maxQty) {
      if (bajoPedido) alert(`Máximo ${CANTIDAD_MAX_BAJO_PEDIDO} piezas por producto en un encargo.`);
      return false;
    }
    setCart(p=>{
      const ex=p.find(c=>c.id===prod.id);
      if (ex) {
        const nextQty = ex.qty + 1;
        if (nextQty > cantidadMaximaLinea(prod)) return p;
        return p.map(c=>c.id===prod.id?{...c,qty:nextQty}:c);
      }
      return [...p,{...prod,qty:1,precio:Number(prod.precio ?? prod.precio ?? 0)}];
    });
    return true;
  };

  const stackPaginas = useMediaQuery("(max-width: 768px)");
  /** Catálogo visible en la tienda web (sin minisuper ni cajas de granel; ver `tiendaFarmaciaCatalogo.js`). */
  const productosVistaTiendaFarmacia = useMemo(
    () => productos.filter((p) => !esServicio(p) && !productoEsCategoriaMinisuperTienda(p) && !productoEsCajaAbiertaMostrador(p)),
    [productos]
  );
  const recomprasHome = useMemo(
    () => (user?.id ? recomprasFromPedidos(misPedidos, productosVistaTiendaFarmacia) : []),
    [user?.id, misPedidos, productosVistaTiendaFarmacia]
  );
  const sugeridosHome = useMemo(
    () => sugeridosFromRecompras(recomprasHome, productosVistaTiendaFarmacia, {
      limit: 6,
      permitido: productoPermitidoEnTiendaFarmaciaWeb,
    }),
    [recomprasHome, productosVistaTiendaFarmacia]
  );

  if(cargando) return <BrandSplash subtitle="Cargando tienda…" size={52} />;

  const puntosPage=(
    <div style={{maxWidth:700,margin:"0 auto",padding:"40px 24px"}}>
      <div style={{textAlign:"center",marginBottom:40}}>
        <div style={{width:64,height:64,borderRadius:18,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:14}}>
          <Star size={32} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
        </div>
        <h1 style={{color:C.dark,fontSize:32,fontWeight:800,marginBottom:12}}>Programa Puntos FarmaCapital</h1>
        <p style={{color:C.mid,fontSize:16,lineHeight:1.7,maxWidth:500,margin:"0 auto 24px"}}>Gana puntos en cada compra y canjéalos por descuentos, envíos gratis o consultas médicas.</p>
        {user?(
          <div style={{background:BRAND.gradient,borderRadius:16,padding:24,display:"inline-flex",alignItems:"center",gap:20,marginBottom:8}}>
            <div style={{textAlign:"center"}}>
              <div style={{color:"#ffaa00",fontWeight:900,fontSize:48,lineHeight:1}}>{user.puntos||0}</div>
              <div style={{color:"rgba(255,255,255,.8)",fontSize:14}}>puntos disponibles</div>
              <div style={{color:"rgba(255,255,255,.6)",fontSize:12}}>= ${pesosDePuntos(user.puntos)} en valor</div>
            </div>
          </div>
        ):(
          <div style={{display:"flex",gap:12,justifyContent:"center"}}>
            <Btn onClick={()=>setPage("registro")} col={BRAND.primary}>Crear cuenta →</Btn>
            <Btn onClick={()=>setPage("login")} outline col={BRAND.primary}>Ya tengo cuenta</Btn>
          </div>
        )}
      </div>
      <div style={{background:C.white,borderRadius:16,border:`1px solid ${C.border}`,padding:28,marginBottom:20}}>
        <h2 style={{color:C.dark,fontSize:18,fontWeight:800,marginBottom:20}}>¿Cómo ganar puntos?</h2>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,160px),1fr))",gap:14}}>
          {[{Icon:Store,t:"Compras farmacia",d:"1 punto / $10"},{Icon:ShoppingCart,t:"Compras en línea",d:"1.5 puntos / $10"},{Icon:Stethoscope,t:"Consulta médica",d:"5 puntos"},{Icon:Cake,t:"Mes cumpleaños",d:"2× puntos"}].map(({Icon,t:title,d})=>(
            <div key={title} style={{background:"#FBFAF8",borderRadius:12,padding:16,textAlign:"center"}}>
              <div style={{width:40,height:40,borderRadius:10,background:BRAND.primary+"10",display:"inline-flex",alignItems:"center",justifyContent:"center",marginBottom:10}}>
                <Icon size={20} strokeWidth={1.75} color={BRAND.primary} aria-hidden />
              </div>
              <div style={{color:C.dark,fontWeight:700,fontSize:13,marginBottom:4}}>{title}</div>
              <div style={{color:BRAND.primary,fontSize:12,fontWeight:700}}>{d}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{background:C.white,borderRadius:16,border:`1px solid ${C.border}`,padding:28,marginBottom:20}}>
        <h2 style={{color:C.dark,fontSize:18,fontWeight:800,marginBottom:20}}>¿Qué puedes canjear?</h2>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          {CANJES_PUNTOS.map((reward, i) => {
            const { pts, ben, tipo } = reward;
            const Icon = tipo === "envio" ? Truck : tipo === "consulta" ? Stethoscope : tipo === "producto" ? Star : i > 0 ? Gift : Pill;
            const col = tipo === "envio" ? BRAND.accent : tipo === "consulta" ? "#f59e0b" : tipo === "producto" ? "#9d6fff" : i > 0 ? BRAND.primary : BRAND.secondary;
            return (
            <div key={pts} style={{display:"flex",alignItems:"center",gap:14,padding:14,borderRadius:12,border:`1px solid ${(user?.puntos||0)>=pts?col+"40":C.border}`,background:(user?.puntos||0)>=pts?col+"08":"#FBFAF8"}}>
              <div style={{width:40,height:40,borderRadius:10,background:col+"15",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                <Icon size={20} strokeWidth={1.75} color={col} aria-hidden />
              </div>
              <div style={{flex:1}}>
                <div style={{color:C.dark,fontWeight:700,fontSize:14}}>{ben}</div>
                <div style={{color:col,fontSize:12,fontWeight:700,marginTop:2}}>{pts} puntos</div>
              </div>
              {user&&<span style={{padding:"4px 12px",borderRadius:20,fontSize:11,fontWeight:700,background:(user.puntos||0)>=pts?col+"20":"#E4D9CA",color:(user.puntos||0)>=pts?col:"#9A9184"}}>{(user.puntos||0)>=pts?"Disponible":`Faltan ${pts-(user.puntos||0)}`}</span>}
            </div>
            );
          })}
        </div>
        {user&&<div style={{marginTop:16,textAlign:"center"}}><Btn onClick={()=>{ try { sessionStorage.setItem("farmacapital_cuenta_tab","canjear"); } catch (_) { /* noop */ } setPage("cuenta"); }} col={BRAND.primary}>Ir a canjear →</Btn></div>}
      </div>
      <div style={{textAlign:"center"}}><button onClick={()=>setPage("terminos-puntos")} style={{background:"none",border:"none",color:C.mid,fontSize:12,cursor:"pointer",textDecoration:"underline"}}>Ver términos del programa</button></div>
    </div>
  );

  const pages={
    home:          <Home setPage={setPage} addToCart={addToCart} productos={productosVistaTiendaFarmacia} setProdDetalle={setProdD} busqHero={busqHero} setBusqHero={setBusqHero} precioConsulta={precioConsultaCfg} loadingProductos={loadingProductos} recompras={recomprasHome} sugeridos={sugeridosHome}/>,
    catalogo:      <Catalogo addToCart={addToCart} productos={productosVistaTiendaFarmacia} setProdDetalle={setProdD} setPage={setPage} busqHero={busqHero} setBusqHero={setBusqHero} loadingProductos={loadingProductos} filtroRx={filtroRx} onClearRx={()=>setPage("catalogo",{rx:false})}/>,
    promo:         <PromocionesPage setPage={setPage}/>,
    detalle:       <DetalleProducto prod={prodDetalle} productos={productosVistaTiendaFarmacia} addToCart={addToCart} setPage={setPage} setProdDetalle={setProdD} busqHero={busqHero} setBusqHero={setBusqHero} loadingFicha={loadingProductos || fetchingDeepLink}/>,
    carrito:       <Carrito cart={cart} setCart={setCart} setPage={setPage} setEntregaGlobal={setEntregaCheckout} user={user}/>,
    checkout:      <Checkout cart={cart} setCart={setCart} setPage={setPage} user={user} setUser={setUser} entrega={entregaCheckout} catalogoProductos={productosVistaTiendaFarmacia}/>,
    cita:          <AgendarCita setPage={setPage} user={user}/>,
    login:         <Login setUser={setUser} setPage={setPage}/>,
    registro:      <Registro setUser={setUser} setPage={setPage}/>,
    "auth-callback": <AuthCallback setUser={setUser} setPage={setPage}/>,
    "reset-password": <RestablecerPassword token={resetToken} setPage={setPage}/>,
    cuenta:        <Cuenta user={user} setPage={setPage} setUser={setUser} addToCart={addToCart} productos={productosVistaTiendaFarmacia} setProdDetalle={setProdD}/>,
    puntos:        puntosPage,
    faq:           <FAQPage setPage={setPage}/>,
    privacidad:    <AvisoPrivacidad setPage={setPage}/>,
    terminos:      <TerminosCondiciones setPage={setPage}/>,
    envios:        <PoliticaEnvios setPage={setPage}/>,
    "terminos-puntos": <TerminosPuntos setPage={setPage}/>,
    tarjeta:       <FlyerFarmaCapital setPage={setPage}/>,
    cotizar:       v2
      ? <CotizarV2 setPage={setPage} user={user} textoInicial={busqHero}/>
      : <SolicitudCatalogoForm setPage={setPage} textoInicial={busqHero} user={user}/>,
    conseguir: (
      <>
        <VitrinaConseguir
          productos={productosVistaTiendaFarmacia}
          loading={loadingProductos}
          stack={stackPaginas}
          onIrAFormulario={() => {
            if (v2) { setPage("cotizar"); return; }
            document.getElementById("conseguir-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          renderProducto={(p)=>(
            <ProductCard key={p.id} prod={p} addToCart={addToCart} onClick={()=>{setProdD(p);setPage("detalle", { productId: p.id });}}/>
          )}
        />
        {v2 ? null : (
          <SolicitudCatalogoForm setPage={setPage} user={user} textoInicial={busqHero} bajoVitrina={productosVistaTiendaFarmacia.some(esBajoPedido)}/>
        )}
      </>
    ),
    pagar: <PagarPedidoInvitado />,
    notfound: <NoEncontradaV2 setPage={setPage} />,
  };

  const sinFooter=["home","tarjeta"];

  const storeTree = (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        html{-webkit-text-size-adjust:100%;}
        body{
          background:${v2 ? "#FFFFFF" : C.bg};
          font-family:${v2 ? "'Inter', Arial, sans-serif" : "var(--fc-body)"};
          color:${v2 ? "#001534" : C.dark};
          /* clip recorta X sin crear scrollport (hidden sí lo crea y traga la rueda). */
          overflow-x:clip;
          overflow-y:visible;
          overscroll-behavior-y:none;
        }
        /* Header sticky: fuera de overflow-x:hidden. clip tampoco crea scrollport. */
        main{
          overflow-x:clip;
          overflow-y:visible;
          width:100%;
          max-width:100%;
          padding-bottom:env(safe-area-inset-bottom, 0px);
        }
        .farmacapital-tienda-shell{
          overflow-x:clip;
          overflow-y:visible;
        }
        img,svg,video,canvas{max-width:100%;height:auto;}
        ::-webkit-scrollbar{width:6px;}::-webkit-scrollbar-track{background:${v2 ? "#F4F6F8" : C.bg};}::-webkit-scrollbar-thumb{background:${v2 ? "#DCE2EA" : C.border};border-radius:4px;}
        button,select{font-family:${v2 ? "inherit" : "var(--fc-body)"};}
      `}</style>

      <IntroAnimacion />
      {/* Popup bienvenida — retirado en v2 (spec 1.6). */}
      {!v2 && showPopup&&<PopupBienvenida onClose={()=>{ setShowPopup(false); try { sessionStorage.setItem("farmacapital_popup_visto","1"); } catch (_) { /* noop */ } }} setPage={setPage} precioConsulta={precioConsultaCfg} banner={popupBanner}/>}

      {v2 ? (
        <>
        <a className="fc-skip" href="#fc-contenido">Saltar al contenido</a>
        <EncabezadoV2
          page={page}
          setPage={setPage}
          cart={cart}
          user={user}
          menuAbierto={menuTiendaAbierto}
          onMenu={() => setMenuTiendaAbierto((v) => !v)}
          busqHero={busqHero}
          setBusqHero={setBusqHero}
          productos={productosVistaTiendaFarmacia}
          setProdDetalle={setProdD}
          aviso={<AvisoEnvioPorPagar user={user} setPage={setPage} />}
        />
        <MenuTienda
          abierto={menuTiendaAbierto}
          onClose={() => setMenuTiendaAbierto(false)}
          setPage={setPage}
          usuario={user}
          onLogout={async () => {
            const tok = getClienteToken();
            if (tok) { try { await supabase.rpc("logout_cliente", { p_session_token: tok }); } catch (e) { /* noop */ } }
            clearClienteSession();
            setUser(null);
            setMenuTiendaAbierto(false);
            setPage("home");
          }}
        />
        </>
      ) : (
        <Header page={page} setPage={setPage} cart={cart} user={user} setUser={setUser} busqHero={busqHero} setBusqHero={setBusqHero} productos={productosVistaTiendaFarmacia} setProdDetalle={setProdD}/>
      )}

      {(isSupabaseProductionMisconfigured || isSupabaseLocalMisconfigured) && (
        <div style={{
          background: "#fef3c7",
          borderBottom: "1px solid #f59e0b",
          color: "#92400e",
          padding: "10px 16px",
          fontSize: 13,
          lineHeight: 1.45,
          textAlign: "center",
        }}>
          {isSupabaseProductionMisconfigured
            ? "La tienda no puede conectar con la base de datos (configuración del servidor). Avísale al administrador para revisar las variables de Supabase en Vercel."
            : "Modo desarrollo sin Supabase configurado: la tienda se ve, pero catálogo y login no cargarán hasta poner REACT_APP_SUPABASE_* en .env."}
        </div>
      )}

      <div className="farmacapital-tienda-shell" style={{width:"100%",minHeight:"min-content"}}>
        <main id="fc-contenido" style={{background: v2 ? "#FFFFFF" : C.bg}}>
          {errorCatalogo && productos.length === 0 && !loadingProductos ? (
            <div role="alert" className="fc-body" style={{maxWidth:560,margin:"28px auto 0",padding:"0 24px",textAlign:"center"}}>
              <h2 style={{color:C.dark,fontSize:22,fontWeight:800,marginBottom:8}}>{errorCatalogo}</h2>
              <p style={{color:C.mid,fontSize:14,lineHeight:1.5,margin:"0 0 16px"}}>
                La consulta tardó demasiado. Puedes volver a intentarlo.
              </p>
              <Btn onClick={() => { setErrorCatalogo(""); setLoadingProductos(true); loadProductosRef.current(1, { silencioso: false }); }} col={BRAND.primary}>Reintentar</Btn>
            </div>
          ) : null}
          {pages[page]||pages.notfound}
        </main>
        {v2
          ? (page !== "tarjeta" && <PieV2 setPage={setPage} />)
          : (!sinFooter.includes(page) && <Footer setPage={setPage} />)}
      </div>
      {!v2 && <WhatsAppFloatingButton />}
    </>
  );

  return(
    <TiendaPlaceholderCtx.Provider value={placeholderProductoUrl}>
    <TiendaPromosCtx.Provider value={mapaPromos}>
    <ResenasResumenCtx.Provider value={resenasResumen}>
    {v2 ? <TiendaV2Shell>{storeTree}</TiendaV2Shell> : storeTree}
    </ResenasResumenCtx.Provider>
    </TiendaPromosCtx.Provider>
    </TiendaPlaceholderCtx.Provider>
  );
}
