import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef } from "react";
import { useMediaQuery } from "./hooks/useMediaQuery";
import { C_LIGHT } from "./constants";
import { supabase } from "./supabase";
import { logAudit, normalizeForSearch } from "./utils";
import {
  inventarioProductMatchesBusqueda,
  correccionPalabrasBusqueda,
  registrarVocabularioCatalogo,
} from "./utils/fuzzySearch";
import { findProductExactScan } from "./utils/barcodeProductLookup";
import { buscarProductos } from "./lib/busqueda/buscar";
import { cargarAliasBusqueda } from "./lib/busqueda/alias";
import { SkeletonTable, Paginador, SearchDropdown, HorizontalScrollSync } from "./ui";
import FiltroCategoriasCheck from "./components/FiltroCategoriasCheck";
import { showToast } from "./ui";
import OnboardingTour from "./components/OnboardingTour";
import { idEmpleadoUsuarios } from "./utils/usuarioId";
import ImageUploader from "./components/ImageUploader";
import GaleriaProducto from "./components/GaleriaProducto";
import PrecioOferta from "./components/PrecioOferta";
import { useImagenesPrincipales, useProductoImagenes, productoTieneFotoInventario, fotoGuardadaMandaEnTienda, invalidarImagenesProducto } from "./hooks/useProductoImagenes";
import { subirFotoProducto } from "./lib/subirFotoProducto";
import { useCatalogoVivo } from "./hooks/useCatalogoVivo";
import { avisarCatalogoCambio } from "./utils/catalogoVivo";
import {
  sugerirPrecioUnidad,
  sugerirPrecioBlister,
  aplicarReglaPrecioUnidad,
  blistersPorCaja,
  piezasDesdeBlistersPorCaja,
  piezasPorBlisterDefault,
  esEmpaqueToallasSinBlister,
  margenBrutoPct,
} from "./utils/precioUnidad";
import { auditarMargenProducto, esAlertaMargen } from "./lib/auditoriaMargenes";
import { ayudaRecargoVsMargen, resumenRecargoYMargen } from "./lib/margenMarkup";
import { productoEsVendible } from "./utils/productoVendible";
import { catalogoSinServicios, esServicio } from "./lib/servicioSalud";
import ServiciosSaludPanel from "./modules/inventario/ServiciosSaludPanel";
import {
  CATEGORIAS_PRODUCTO as CATEGORIAS,
  categoriaCanon,
  categoriaPasaFiltro,
  pasaFiltroCategorias,
  opcionesCategoriaSelect,
} from "./constants/categoriasProducto";
import {
  PRODUCTOS_POR_PAGINA,
  agruparLotesPorProducto,
  diasParaCaducar,
  enriquecerProductoConLotes,
  ejecutarConReintentoTimeout,
  esTimeoutPostgres,
  fetchLotesInventario,
  mensajeErrorGuardadoInventario,
  patchProductoSinColumnaProveedor,
  stockObjetivoAjusteInline,
  stockVisibleInventario,
} from "./lib/inventarioHubData";
import { DIAS_CADUCIDAD_ALERTA, DIAS_CADUCIDAD_CRITICO, esPorCaducar } from "./lib/caducidad";
import {
  coberturaAgotado,
  esCodigoRepetido,
  estadoAgotado,
  indiceSustanciaConStock,
  stockParaComprar,
  stockVisiblePorIdentidad,
} from "./lib/reporteReabasto";
import { claveSustancia } from "./utils/equivalentesPos";
import { fmtPrecioInventario, PASO_PRECIO_VENTA, snapPrecioVenta } from "./lib/denominacionPrecio";
import { guardarMostrarVitrina, leerMostrarVitrina, pasaVistaInventario } from "./lib/inventarioVista";
import { aplicarModoCatalogo } from "./lib/catalogoConsulta";
import { esBajoPedido } from "./lib/bajoPedido";
import {
  INV_CHECKBOX_COL_WIDTH,
  INV_COL_WIDTHS_DEFAULT,
  INV_STICKY_COL_IDS,
  invColumnPixelWidth,
  inventarioStickyStyle,
  invTablePixelWidth,
  invToolbarStickyTop,
  stickyWidthsEqual,
} from "./lib/inventarioTablaSticky";

const leerSesion = () => {
  try {
    return JSON.parse(sessionStorage.getItem("farmacapital_admin_user") || "{}");
  } catch {
    return {};
  }
};

const BRAND = { primary:"#0D1B2A", secondary:"#1E3ABA", gradient:"linear-gradient(135deg,#0D1B2A,#1E3ABA)" };
const EMPTY = {
  nombre:"", sku:"", codigo_barras:"", categoria:"Otro", precio:"", costo:"", venta_unidad:false, unidades_por_caja:"", precio_unidad:"", stock_unidades:"",
  piezas_por_blister:"", precio_blister:"", stock_blisters:"", blisters_por_caja:"",
  stock:"", stock_minimo:"", tipo:"generico", proveedor:"", lote:"",
  fecha_caducidad:"", descuento_pct:"0", activo:true, imagen_url:"", imagen_mobile_url:"",
  principio_activo:"", denominacion_generica:"", denominacion_distintiva:"",
  concentracion:"", presentacion:"", forma_farmaceutica:"",
  marca:"", ubicacion_texto:"",
};

/** PostgREST puede devolver una fila como array o como objeto según versión/cliente */
function mensajeErrorProveedor(error) {
  const msg = error?.message || String(error || "");
  if (/admin_guardar_proveedor_producto|Could not find the function|schema cache/i.test(msg)) {
    return "El proveedor se guarda en el lote. Aplica en Supabase sql/patch_admin_guardar_proveedor_producto.sql y reintenta.";
  }
  return msg;
}

function productoIdDesdeCreateRpc(data) {
  if (data == null) return null;
  const row = Array.isArray(data) ? data[0] : data;
  const raw = row?.producto_id;
  if (raw == null || raw === "") return null;
  const n = typeof raw === "number" ? raw : parseInt(String(raw), 10);
  return Number.isFinite(n) ? n : null;
}

// F4: campos lote/fecha_caducidad ya NO viven en productos; son del lote.

/** Lote activo con caducidad más próxima (PEPS). */
const loteCaducidadMasProxima = (lotes) => {
  if (!lotes?.length) return null;
  const activos = lotes.filter((l) => l.activo !== false && (l.cantidad_actual || 0) > 0);
  const pool = activos.length ? activos : lotes.filter((l) => l.activo !== false);
  if (!pool.length) return null;
  return pool
    .slice()
    .sort((a, b) => {
      if (!a.fecha_caducidad) return 1;
      if (!b.fecha_caducidad) return -1;
      return a.fecha_caducidad.localeCompare(b.fecha_caducidad);
    })[0];
};

const lotesActivosProducto = (product) => {
  if (product?.lotes_activos?.length) return product.lotes_activos;
  return (product?.lotes || []).filter((l) => l.activo !== false && (l.cantidad_actual || 0) > 0);
};

/** Lote editable para caducidad (activo con stock, o cualquier lote activo en BD). */
const resolverLoteCaducidadProducto = (product) => {
  const activos = lotesActivosProducto(product);
  const ref = loteCaducidadMasProxima(activos);
  if (ref) return ref;
  const sueltos = (product?.lotes || []).filter((l) => l.activo !== false);
  return loteCaducidadMasProxima(sueltos.length ? sueltos : null) || sueltos[0] || null;
};

async function fetchLotesPorProducto(sessionToken, { omitCosto = false } = {}) {
  if (!sessionToken) return {};
  const { data: list } = await fetchLotesInventario(sessionToken);
  const grouped = agruparLotesPorProducto(list);
  if (!omitCosto) return grouped;
  const slim = {};
  for (const [pid, lotes] of Object.entries(grouped)) {
    slim[pid] = lotes.map((l) => ({
      id: l.id,
      numero_lote: l.numero_lote,
      fecha_caducidad: l.fecha_caducidad,
      cantidad_actual: l.cantidad_actual,
      activo: l.activo,
      proveedores: l.proveedores,
      proveedor_nombre: l.proveedor_nombre,
    }));
  }
  return slim;
}

function enrichProductoConLotes(p, lotes) {
  return enriquecerProductoConLotes(p, lotes);
}

async function refetchProductoLotes(productoId) {
  const { data, error } = await supabase
    .from("productos")
    .select("id, stock, lotes(id, numero_lote, fecha_caducidad, cantidad_actual, costo_unitario, activo)")
    .eq("id", productoId)
    .single();
  if (error || !data) return null;
  return {
    ...data,
    lotes_activos: (data.lotes || []).filter((l) => l.activo !== false && (l.cantidad_actual || 0) > 0),
  };
}

async function rpcGuardarCaducidadProducto(sessionToken, productoId, fecha, loteId = null) {
  return supabase.rpc("admin_guardar_caducidad_producto", {
    p_session_token: sessionToken,
    p_producto_id: productoId,
    p_fecha_caducidad: fecha,
    p_lote_id: loteId,
  });
}

async function rpcGuardarProveedorProducto(sessionToken, productoId, proveedor) {
  return supabase.rpc("admin_guardar_proveedor_producto", {
    p_session_token: sessionToken,
    p_producto_id: productoId,
    p_proveedor: proveedor || null,
  });
}

const mkInputStyle = (C) => ({ width:"100%", padding:"8px 10px", borderRadius:7, border:`1px solid ${C.border}`, background:C.bg, color:C.text, fontSize:12, outline:"none", boxSizing:"border-box" });
const mkLabelStyle = (C) => ({ color:C.textMid, fontSize:11, fontWeight:600, marginBottom:3, display:"block" });
const mkBtnPrimary = (C) => ({ padding:"9px 18px", borderRadius:8, border:"none", cursor:"pointer", background:BRAND.gradient, color:"#fff", fontWeight:700, fontSize:12 });
const mkBtnOutline = (C) => ({ padding:"8px 16px", borderRadius:8, cursor:"pointer", fontWeight:700, fontSize:12, border:`1px solid ${C.blue}`, background:"transparent", color:C.blue });
const mkBtnGreen = (C) => ({ padding:"9px 18px", borderRadius:8, border:"none", cursor:"pointer", background:C.green, color:"#fff", fontWeight:700, fontSize:12 });
const mkBtnSecondary = (C) => ({ padding:"9px 18px", borderRadius:8, cursor:"pointer", fontWeight:700, fontSize:12, border:`1px solid ${C.border}`, background:"transparent", color:C.textMid });

/** Mes/año para control de caducidad en tabla (ej. 11/2027). */
function formatCaducidadMesAnio(fecha) {
  if (!fecha) return null;
  const s = String(fecha).slice(0, 10);
  const m = /^(\d{4})-(\d{2})/.exec(s);
  if (!m) return s;
  return `${m[2]}/${m[1]}`;
}

/**
 * Referencia del Excel mayorista (columna A del libro), guardada en `notas` como "Lista SKU origen".
 * No es el SKU FarmaCapital (`productos.sku`): es solo la ref. del distribuidor para pedidos / cruce con lista.
 */
function refListaMayoristaDesdeNotas(notas) {
  const m = String(notas ?? "").match(/Lista SKU origen:\s*([^·]+)/);
  return m ? m[1].trim() : "";
}

/** Jerarquía · línea general guardadas en import — útil para categorizar recompra (equiv. Excel G/I). */
function rubroComprasDesdeNotas(notas) {
  const s = String(notas ?? "");
  const mj = s.match(/Jerarquía:\s*([^·]+)/);
  let j = mj ? mj[1].trim() : "";
  const ml = s.match(/Línea:\s*(.+)$/);
  let ln = ml ? ml[1].trim() : "";
  if (j === "—") j = "";
  if (ln === "—") ln = "";
  const parts = [j, ln].filter(Boolean);
  return parts.length ? parts.join(" · ") : "";
}

/** Texto que parece solo concentración/dosis (mal colocado a veces en principio_activo en CSV viejos). */
function esSoloConcentracionTexto(s) {
  const t = String(s ?? "").trim();
  if (!t) return false;
  return /^(\d+(?:[.,]\d+)?\s*(?:mg|g|gr|gm|mcg|µg|ug|ml|mcl|%|iu|ui|meq)\b|\d+(?:[.,]\d+)?\s*-\s*\d+(?:[.,]\d+)?\s*(?:mg|g)?)$/i.test(t);
}

/**
 * Presentación empotrada al final del nombre en listas mayoristas (ej. "... Ad 30Comp", "... 20 Tab").
 * Solo usamos inferencia si la columna Presentación viene vacía en BD/import.
 */
function inferPresentacionDesdeNombre(nombre) {
  const s = String(nombre ?? "").trim();
  if (!s) return { nombreCorto: "", presentacion: "" };
  const patterns = [
    /\s+Ad\s+\d+\s*[Cc](?:omp|aps?)\b/i,
    /\s+\d+\s*[Cc](?:omp|aps?|aja)\b/i,
    /\s+\d+\s*[Tt]ab(?:letas)?\b/i,
    /\s+\d+\s*[Cc]aps?\b/i,
    /\s+\d+\s*(?:COMP|TAB)\b/,
  ];
  for (const re of patterns) {
    const m = s.match(new RegExp(`^(.+?)(${re.source})$`, "i"));
    if (m && m[1].trim().length >= 2) {
      return { nombreCorto: m[1].trim(), presentacion: m[2].trim() };
    }
  }
  return { nombreCorto: s, presentacion: "" };
}

function codigoBarrasLimpio(v) {
  return String(v ?? "").replace(/\D/g, "").trim();
}

function productoSinCodigoBarras(p) {
  return !codigoBarrasLimpio(p?.codigo_barras);
}

function productoSinPrecioVenta(p) {
  return !productoEsVendible(p);
}

function productoSinFoto(p) {
  return !productoTieneFotoInventario(p);
}

/** Borra la galería (producto_imagenes) para que la tienda no conserve la foto quitada. */
async function quitarFotosCatalogoProducto(productoId) {
  const t = sessionStorage.getItem("farmacapital_session_token");
  if (!t || productoId == null) return { ok: false };
  const { error } = await supabase.rpc("admin_quitar_fotos_producto", {
    p_session_token: t,
    p_producto_id: productoId,
  });
  if (!error) {
    invalidarImagenesProducto(productoId);
    avisarCatalogoCambio({ origen: "inventario", table: "producto_imagenes", productoId });
    return { ok: true };
  }
  const msg = String(error.message || error.code || "");
  if (/admin_quitar_fotos_producto|PGRST202|Could not find the function|schema cache/i.test(msg)) {
    return { ok: false, missing: true };
  }
  return { ok: false, error };
}

/** La foto recién guardada pasa a ser la principal de la galería que pinta la tienda. */
async function fijarFotoCatalogoProducto(productoId, url) {
  const t = sessionStorage.getItem("farmacapital_session_token");
  const limpia = String(url || "").trim();
  if (!t || productoId == null || !limpia) return { ok: false };
  const { error } = await supabase.rpc("admin_fijar_foto_producto", {
    p_session_token: t,
    p_producto_id: productoId,
    p_url: limpia,
  });
  if (!error) {
    invalidarImagenesProducto(productoId);
    avisarCatalogoCambio({ origen: "inventario", table: "producto_imagenes", productoId });
    return { ok: true };
  }
  const msg = String(error.message || error.code || "");
  if (/admin_fijar_foto_producto|PGRST202|Could not find the function|schema cache/i.test(msg)) {
    return { ok: false, missing: true };
  }
  return { ok: false, error };
}

/** Parte nombre/presentación y mueve dosis suelta de principio → concentración al importar CSV. */
function normalizarCamposFarmaceuticosImport(row) {
  const out = { ...row };
  let pa = String(out.principio_activo ?? "").trim();
  let conc = String(out.concentracion ?? "").trim();

  if (pa && esSoloConcentracionTexto(pa)) {
    if (!conc) out.concentracion = pa;
    out.principio_activo = null;
    pa = "";
  }

  const presStored = String(out.presentacion ?? "").trim();
  const nombre = String(out.nombre ?? "").trim();
  if (!presStored && nombre) {
    const inf = inferPresentacionDesdeNombre(nombre);
    if (inf.presentacion) {
      out.presentacion = inf.presentacion;
      out.nombre = inf.nombreCorto;
    }
  }
  return out;
}

function lineaPrincipioQuimicoTabla(p) {
  const dg = String(p.denominacion_generica ?? "").trim();
  const pa = String(p.principio_activo ?? "").trim();
  if (dg) return dg;
  if (pa && !esSoloConcentracionTexto(pa)) return pa;
  return "";
}

/** Dosis para segunda línea bajo principio (concentración o PA mal cargado como dosis). */
function lineaDosisTabla(p) {
  const c = String(p.concentracion ?? "").trim();
  const pa = String(p.principio_activo ?? "").trim();
  if (c) return c;
  if (pa && esSoloConcentracionTexto(pa)) return pa;
  return "";
}

function nombreYPresentacionTabla(p) {
  const presStored = String(p.presentacion ?? "").trim();
  const inf = inferPresentacionDesdeNombre(p.nombre);
  if (presStored) {
    return { nombre: p.nombre, presentacion: presStored };
  }
  if (inf.presentacion) {
    return { nombre: inf.nombreCorto, presentacion: inf.presentacion };
  }
  return { nombre: p.nombre, presentacion: "" };
}

const tdEllipsisStyle = {
  display: "block",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

/** Encima de th sticky (checkbox z=40, Foto/SKU ~20–25) para que no se empalmen con el buscador. */
const INV_TOOLBAR_Z_INDEX = 50;

const INV_INLINE_FIELD_PATCH = {
  sku: "sku",
  codigo_barras: "codigo_barras",
  nombre: "nombre",
  marca: "marca",
  presentacion: "presentacion",
  principio: "principio_activo",
  ubicacion: "ubicacion_texto",
  categoria: "categoria",
  tipo: "tipo",
  min: "stock_minimo",
  precio: "precio",
  costo: "costo",
  desc: "descuento_pct",
};

function InventarioEditableCell({
  C,
  productId,
  field,
  value,
  display,
  tdStyle,
  inputStyle,
  inlineEdit,
  inlineSaving,
  onStart,
  onDraft,
  onCommit,
  onCancel,
  type = "text",
  options,
  step,
  min,
  mono = false,
  selectionMode = false,
  readOnly = false,
  onCommitValue,
}) {
  const isEditing = inlineEdit?.productId === productId && inlineEdit?.field === field;
  const rowBg = tdStyle?.background;
  const selectOptions = options || [];

  if (isEditing) {
    const controlProps = {
      autoFocus: type !== "select",
      value: inlineEdit.draft,
      disabled: inlineSaving,
      onChange: (e) => {
        const v = e.target.value;
        onDraft(v);
        if (type === "select" && onCommitValue) onCommitValue(v);
      },
      onKeyDown: (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          onCommit();
        }
        if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      },
      onBlur: () => {
        if (type === "select") return;
        if (!inlineSaving) onCommit();
      },
      style: {
        ...inputStyle,
        width: "100%",
        padding: "4px 6px",
        fontSize: 11,
        fontFamily: mono ? "ui-monospace,Menlo,monospace" : undefined,
        boxSizing: "border-box",
      },
    };
    return (
      <td style={tdStyle}>
        {type === "select" ? (
          <select {...controlProps}>
            {selectOptions.map((o) => {
              const value = typeof o === "object" ? o.value : o;
              const label = typeof o === "object" ? o.label : o;
              return (
                <option key={value} value={value}>
                  {label}
                </option>
              );
            })}
          </select>
        ) : (
          <input
            type={type}
            className="farmacapital-field-input"
            step={step}
            min={min}
            inputMode={type === "number" ? "decimal" : undefined}
            {...controlProps}
          />
        )}
      </td>
    );
  }

  return (
    <td
      style={{ ...tdStyle, cursor: (selectionMode || readOnly) ? "default" : "pointer" }}
      title={readOnly ? undefined : selectionMode ? "Hay productos seleccionados — usa el menú azul arriba de la tabla" : "Clic para editar"}
      onMouseDown={(e) => {
        if (!selectionMode && !readOnly) e.preventDefault();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (selectionMode || readOnly) return;
        onStart(productId, field, value);
      }}
      onMouseEnter={(e) => {
        // Opaco: si el fondo es rgba, las columnas que pasan debajo se leen encima (scroll).
        e.currentTarget.style.background = "#dbeafe";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = rowBg || "";
      }}
    >
      {display}
    </td>
  );
}

const INV_COLUMN_DEFS = {
  foto: { label: "Foto", hint: "" },
  acciones: { label: "Acciones", hint: "Editar, lotes, activar/desactivar" },
  skuFarmaCapital: {
    label: "SKU",
    hint: "SKU FarmaCapital — identificador único (POS, ticket, código interno).",
  },
  codigoBarras: {
    label: "Cód. barras",
    hint: "EAN/UPC escaneable en POS y resurtido. Clic en la celda para editar.",
  },
  nombre: { label: "Nombre", hint: "" },
  marca: { label: "Marca", hint: "" },
  presentacion: { label: "Presentación", hint: "" },
  principio: { label: "Principio activo", hint: "" },
  ubicacion: { label: "Ubicación", hint: "" },
  categoria: { label: "Categoría", hint: "" },
  tipo: { label: "Tipo", hint: "" },
  proveedor: { label: "Proveedor", hint: "Tienda de compra del lote (Nadro, Surtidor…). Se guarda en el lote, no en la ficha." },
  stock: {
    label: "Stock",
    hint: "Piezas en lotes activos. El clic edita ese mismo número.",
  },
  min: { label: "Mín", hint: "" },
  precio: { label: "Precio", hint: "Precio de venta, de $0.50 en $0.50." },
  costo: { label: "Costo", hint: "" },
  margen: { label: "Margen", hint: "Arriba: % de lo que cobraste. Abajo: recargo sobre el costo." },
  cad: { label: "Cad.", hint: "Mes/año del lote más próximo — clic para editar" },
  agot: { label: "Agot. (días)", hint: "" },
  desc: { label: "Desc%", hint: "" },
  estado: { label: "Estado", hint: "" },
};

const INV_ICON_BTN = {
  borderRadius: 4,
  padding: "1px 4px",
  cursor: "pointer",
  fontSize: 11,
  lineHeight: 1.1,
  fontWeight: 700,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: 20,
  minHeight: 20,
  flexShrink: 0,
};

const INV_COMPACT_CELL_PAD = "4px 6px";

const INV_COLUMN_ORDER_DEFAULT = [
  "foto",
  "acciones",
  "skuFarmaCapital",
  "codigoBarras",
  "nombre",
  "marca",
  "presentacion",
  "principio",
  "ubicacion",
  "categoria",
  "tipo",
  "proveedor",
  "stock",
  "min",
  "precio",
  "costo",
  "margen",
  "cad",
  "agot",
  "desc",
  "estado",
];

function loadInvColumnOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem("farmacapital_inv_col_order") || "null");
    if (Array.isArray(saved) && saved.length) {
      const seen = new Set();
      const cleaned = [];
      for (const id of saved) {
        if (!INV_COLUMN_ORDER_DEFAULT.includes(id) || seen.has(id)) continue;
        seen.add(id);
        cleaned.push(id);
      }
      const missing = INV_COLUMN_ORDER_DEFAULT.filter((id) => !seen.has(id));
      return [...cleaned, ...missing];
    }
  } catch {
    /* noop */
  }
  return [...INV_COLUMN_ORDER_DEFAULT];
}

function reorderInvColumnOrder(order, fromId, toId) {
  if (fromId === toId) return order;
  const next = order.filter((id) => id !== fromId);
  const toIdx = next.indexOf(toId);
  if (toIdx < 0) return order;
  next.splice(toIdx, 0, fromId);
  return next;
}

const descargarPlantilla = () => {
  const headers = [
    "SKU", "Codigo_Barras", "Nombre", "Categoria", "Tipo", "Stock", "Stock_Minimo",
    "Precio_Venta", "Costo", "Proveedor", "Lote", "Fecha_Caducidad",
    "Descuento_Porcentaje",
    "Marca_Comercial", "Principio_Activo", "Concentracion", "Presentacion",
    "Contenido_Caja", "Linea_Comercial", "Grupo_Farmacologico", "Jerarquia",
    "SKU_Casa_Saba", "Stock_Maximo", "Notas"
  ];
  const ejemplo = [
    ["FAR001","7501234567890","Paracetamol 500mg","Analgésico","generico","50","10","12.00","6.00","Casa Saba","L2024-01","2026-12-31","0",
     "ACETAFEN","Paracetamol","500MG","TABLETA","10 TABLETAS","ANALGESICOS","ANALGESICO/ANTIPIRETICO","MEDICAMENTOS","162","30",""],
    ["FAR002","7509876543210","Omeprazol 20mg","Gastro","generico","30","5","20.00","10.00","Marzam","L2024-02","2026-06-30","0",
     "OMEZOL","Omeprazol","20MG","CAPSULA","14 CAPSULAS","ESTOMACALES (GASTRO)","PROTECTOR GASTRICO","MEDICAMENTOS","523","15",""],
  ];
  const csv = [headers, ...ejemplo].map(r=>r.map(v=>`"${v}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url; a.download="plantilla_inventario_farmacapital.csv";
  a.click(); URL.revokeObjectURL(url);
};

/** RFC4180 simplificado: respeta comas dentro de `"..."`. */
function splitCsvLine(line) {
  const result = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (inQuotes) {
      if (c === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

/**
 * Cabecera CSV → clave estable sin tildes ni puntuación extra (ej. Excel "Presentación" → presentacion).
 * Sin esto, headerSet.has("presentacion") falla si el archivo trae "presentación".
 */
function normCsvHeader(h) {
  let s = String(h ?? "")
    .replace(/"/g, "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/\./g, " ");
  s = s.replace(/[^a-z0-9]+/g, " ");
  s = s.trim().replace(/\s+/g, "_");
  return s;
}

/** Cabeceras CSV que no deben pasarse como JSON plano a create_producto_secure (van en metaPatch). */
const CSV_META_HEADER_KEYS = new Set([
  "marca",
  "marca_comercial",
  "presentacion",
  "presentacion_completada",
  "principio_activo",
  "principio_activo_completado",
  "ubicacion",
  "ubicacion_texto",
  "notas",
  "jerarquia",
  "grupo_articulos",
  "rubro",
  "linea_general",
  "linea",
  "ref_lista_mayorista",
  "lista_sku_origen",
  "sku_lista",
  "ref_lista",
  "sku_casa_saba",
  "linea_comercial",
  "concentracion",
]);

const CSV_FIELD_ALIASES = {
  marca: ["marca", "marca_comercial"],
  presentacion: ["presentacion", "presentacion_completada"],
  principio_activo: ["principio_activo", "principio_activo_completado"],
  ubicacion_texto: ["ubicacion", "ubicacion_texto"],
  concentracion: ["concentracion"],
};

function csvPick(row, ...aliases) {
  for (const a of aliases) {
    const key = normCsvHeader(a);
    const raw = row[key];
    if (raw == null) continue;
    const s = String(raw).trim();
    if (s !== "") return s;
  }
  return "";
}

const CSV_REF_LISTA_ALIASES = [
  "ref_lista_mayorista",
  "lista_sku_origen",
  "sku_lista",
  "ref_lista",
  "sku_casa_saba",
];

/** Construye parche JSON para admin_editar_producto según columnas presentes en el CSV. */
function csvMetaPatchFromHeaders(row, headerSet) {
  const patch = {};
  if (!headerSet || headerSet.size === 0) return patch;

  for (const [field, aliases] of Object.entries(CSV_FIELD_ALIASES)) {
    const present = aliases.some((a) => headerSet.has(normCsvHeader(a)));
    if (!present) continue;
    const val = csvPick(row, ...aliases);
    patch[field] = val === "" ? null : val;
  }

  const refAliasesNorm = CSV_REF_LISTA_ALIASES.map((a) => normCsvHeader(a));
  const hasRefCol = refAliasesNorm.some((k) => headerSet.has(k));
  const refVal = csvPick(row, ...CSV_REF_LISTA_ALIASES);

  const rubKeysNorm = ["jerarquia", "grupo_articulos", "rubro", "linea_general", "linea", "linea_comercial"];
  const hasRubCols = rubKeysNorm.some((k) => headerSet.has(k));

  const notasPieces = [];
  if (hasRefCol && refVal) notasPieces.push(`Lista SKU origen: ${refVal}`);

  if (headerSet.has("notas")) {
    const raw = csvPick(row, "notas");
    if (raw) notasPieces.push(raw);
  } else if (hasRubCols) {
    const jer = csvPick(row, "rubro", "grupo_articulos", "jerarquia");
    const lin = csvPick(row, "linea_general", "linea_comercial", "linea");
    if (jer) notasPieces.push(`Jerarquía: ${jer}`);
    if (lin) notasPieces.push(`Línea: ${lin}`);
  }

  const wantNotasPatch =
    headerSet.has("notas") ||
    hasRefCol ||
    hasRubCols;

  if (wantNotasPatch) {
    patch.notas = notasPieces.length ? notasPieces.join(" · ") : null;
  }

  return patch;
}

function rowSinMetaCsv(row) {
  const o = { ...row };
  for (const k of CSV_META_HEADER_KEYS) {
    delete o[k];
  }
  return o;
}

const parsearCSV = (texto) => {
  const lineas = texto.trim().split("\n").map(l=>l.trim()).filter(Boolean);
  if(lineas.length<2) return {ok:false,msg:"El archivo está vacío",rows:[]};
  
  const normalizar = (s) => s
    .replace(/"/g, "").trim().toLowerCase().replace(/ /g, "_")
    .replace(/[áàä]/g, "a").replace(/[éèë]/g, "e")
    .replace(/[íìï]/g, "i").replace(/[óòö]/g, "o")
    .replace(/[úùü]/g, "u").replace(/ñ/g, "n")
    .replace(/%/g, "_porcentaje");
  
  const headers = lineas[0].split(",").map(normalizar);
  
  const parseLine = (line) => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
      else current += ch;
    }
    result.push(current.trim());
    return result.map(v => v.replace(/^"|"$/g, ""));
  };
  
  const rows = [];
  const errores = [];
  for(let i=1; i<lineas.length; i++){
    const vals = parseLine(lineas[i]);
    const row = {};
    headers.forEach((h,j)=>{ row[h] = (vals[j]||"").trim(); });
    if(!row.nombre) { errores.push(`Fila ${i+1}: Nombre requerido`); continue; }

    const raw = {
      sku:           row.sku || null,
      codigo_barras: row.codigo_barras || row.codigo_de_barras || null,
      nombre:        row.nombre,
      categoria:     row.categoria || "Otro",
      tipo:          row.tipo || "generico",
      stock:         parseInt(row.stock) || 0,
      stock_minimo:  parseInt(row.stock_minimo) || 0,
      precio:        snapPrecioVenta(row.precio_venta || row.precio) || 0,
      costo:         parseFloat(row.costo) || 0,
      proveedor:     row.proveedor || null,
      lote:          row.lote || null,
      fecha_caducidad: row.fecha_caducidad || null,
      descuento_pct: parseFloat(row.descuento_porcentaje || row.descuento_pct) || 0,
      activo: true,
      // Extras
      marca_comercial:     row.marca_comercial || null,
      principio_activo:    row.principio_activo || null,
      concentracion:       row.concentracion || null,
      presentacion:        row.presentacion || null,
      contenido_caja:      row.contenido_caja || null,
      linea_comercial:     row.linea_comercial || null,
      grupo_farmacologico: row.grupo_farmacologico || null,
      jerarquia:           row.jerarquia || null,
      sku_casa_saba:       row.sku_casa_saba || null,
      stock_maximo:        parseInt(row.stock_maximo) || null,
      notas:               row.notas || null,
    };
    rows.push(normalizarCamposFarmaceuticosImport(raw));
  }
  return {ok:rows.length>0, msg:errores.length?`${errores.length} errores`:null, rows};
};

const exportarCSV = (productos) => {
  const headers = [
    "SKU", "Codigo_Barras", "Nombre", "Categoria", "Tipo", "Stock", "Stock_Minimo",
    "Precio_Venta", "Costo", "Proveedor", "Lote", "Fecha_Caducidad",
    "Descuento_Porcentaje",
    "Marca_Comercial", "Principio_Activo", "Concentracion", "Presentacion",
    "Contenido_Caja", "Linea_Comercial", "Grupo_Farmacologico", "Jerarquia",
    "SKU_Casa_Saba", "Margen_Sobre_Venta", "Recargo_Sobre_Costo", "Stock_Maximo", "Notas"
  ];
  const rows = catalogoSinServicios(productos).map(p => {
    const m = resumenRecargoYMargen(p.precio, p.costo);
    return [
    p.sku||"", p.codigo_barras||"", p.nombre||"", p.categoria||"", p.tipo||"generico",
    p.stock??0, p.stock_minimo??0,
    parseFloat(p.precio||0).toFixed(2), parseFloat(p.costo||0).toFixed(2),
    p.proveedor||"", p.lote||p.min_lote||"", p.fecha_caducidad||p.min_caducidad_lotes||"",
    p.descuento_pct||0,
    p.marca_comercial||"", p.principio_activo||"", p.concentracion||"",
    p.presentacion||"", p.contenido_caja||"", p.linea_comercial||"",
    p.grupo_farmacologico||"", p.jerarquia||"", p.sku_casa_saba||"",
    m.margenLabel, m.recargoLabel, p.stock_maximo||"", p.notas||""
    ];
  });
  const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(",")).join("\n");
  const blob = new Blob(["\uFEFF"+csv], { type:"text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; 
  a.download = `inventario_farmacapital_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
};

/**
 * Fotos ya disponibles en el catálogo para este producto (Rappi, distribuidor,
 * propias). Se pasan con las flechas y cualquiera se puede promover a foto
 * principal sin salir del formulario.
 *
 * Elegir una foto solo propone la URL: se guarda con el producto.
 * Si la ficha ya no tiene foto, estas no salen en la tienda; «Borrarlas»
 * las quita también de la galería.
 */
function FotosDelCatalogo({ productoId, imagenActual, onElegir, C }) {
  const [ocultas, setOcultas] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const { imagenes, cargando } = useProductoImagenes(ocultas ? null : productoId, "");
  const [verTodas, setVerTodas] = useState(false);
  useEffect(() => { setOcultas(false); }, [productoId]);

  if (!productoId || cargando || imagenes.length === 0) return null;

  const actual = String(imagenActual || "").trim();
  const sinFotoPublicada = !actual;
  const visible = verTodas ? imagenes : imagenes.slice(0, 1);

  const borrarGaleria = async () => {
    if (!window.confirm("¿Borrar estas fotos? Dejan de salir en la tienda.")) return;
    setBorrando(true);
    try {
      const res = await quitarFotosCatalogoProducto(productoId);
      if (res.ok) {
        setOcultas(true);
        showToast("Fotos quitadas de la tienda", "info");
        return;
      }
      if (res.error) showToast(res.error.message || "No se pudieron borrar", "error");
    } finally {
      setBorrando(false);
    }
  };

  return (
    <div style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 8 }}>
        <label style={{ color: C.textMid, fontSize: 11, fontWeight: 700 }}>
          🖼️ OTRAS FOTOS DEL CATÁLOGO ({imagenes.length})
        </label>
        {sinFotoPublicada ? (
          <button
            type="button"
            onClick={borrarGaleria}
            disabled={borrando}
            style={{ background: "none", border: "none", color: C.red, fontSize: 11, fontWeight: 700, cursor: "pointer", padding: 0 }}
          >
            {borrando ? "Borrando…" : "Borrarlas"}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setVerTodas((v) => !v)}
          style={{ background: "none", border: "none", color: C.blue, fontSize: 11, fontWeight: 700, cursor: "pointer", padding: 0 }}
        >
          {verTodas ? "Ocultar" : "Ver galería"}
        </button>
      </div>

      {sinFotoPublicada ? (
        <div style={{ fontSize: 11, color: C.textMid, lineHeight: 1.45, marginBottom: 8 }}>
          La tienda no muestra estas fotos mientras la de arriba esté vacía.
        </div>
      ) : null}

      {verTodas && (
        <div style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 10, padding: 10 }}>
          <GaleriaProducto imagenes={visible} alt="" maxAlto={220} iconoVacio={48} />
        </div>
      )}

      {verTodas && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          {imagenes.map((url) => (
            <button
              key={url}
              type="button"
              onClick={() => onElegir(url)}
              title={url === actual ? "Ya es la foto principal" : "Usar como foto principal"}
              style={{
                width: 56,
                height: 56,
                padding: 2,
                borderRadius: 8,
                cursor: "pointer",
                background: "#fff",
                border: url === actual ? `2px solid ${C.blue}` : `1px solid ${C.border}`,
              }}
            >
              <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductoModal({ initial, onClose, onSaved, onEditarCaducidad, onRecibirMercancia, onCaducidadSaved }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnOutline = mkBtnOutline(C);
  const btnGreen = mkBtnGreen(C);
  const loteCadRef = useMemo(() => {
    if (!initial?.id) return null;
    return resolverLoteCaducidadProducto(initial);
  }, [initial]);
  const [form, setForm]     = useState(() => {
    const base = {
      ...(initial || EMPTY),
      imagen_url: (initial || EMPTY).imagen_url || "",
      imagen_mobile_url: (initial || EMPTY).imagen_mobile_url || "",
      _focusBarcode: Boolean(initial?._focusBarcode),
    };
    for (const k of ["nombre", "sku", "codigo_barras", "proveedor", "lote"]) {
      if (base[k] == null) base[k] = "";
    }
    if (initial?.id != null) base.stock = stockVisibleInventario(initial);
    const blistersCaja = blistersPorCaja(base.unidades_por_caja, base.piezas_por_blister);
    base.blisters_por_caja = blistersCaja >= 2 ? String(blistersCaja) : "";
    return base;
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [caducidadLote, setCaducidadLote] = useState(() => loteCadRef?.fecha_caducidad || "");
  const [cadSaving, setCadSaving] = useState(false);
  const [subiendoFotoCam, setSubiendoFotoCam] = useState(false);
  const barcodeRef = useRef(null);
  const fotoCamRef = useRef(null);
  useEffect(() => {
    setCaducidadLote(loteCadRef?.fecha_caducidad || "");
  }, [loteCadRef?.id, loteCadRef?.fecha_caducidad]);
  useEffect(() => {
    if (form._focusBarcode) {
      barcodeRef.current?.focus();
    }
  }, [form._focusBarcode, form.id]);

  const guardarCaducidadLote = async (fecha, { quitar = false } = {}) => {
    const prev = loteCadRef?.fecha_caducidad || null;
    const next = quitar ? null : (fecha || null);
    if (!quitar && !next) {
      if (!prev) return;
      if (!window.confirm("¿Quitar la fecha de caducidad de este lote?")) {
        setCaducidadLote(prev);
        return;
      }
      return guardarCaducidadLote(null, { quitar: true });
    }
    if (!quitar && prev === next) return;
    if (quitar && !prev) {
      setCaducidadLote("");
      return;
    }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      setCaducidadLote(loteCadRef?.fecha_caducidad || "");
      return;
    }
    if (quitar && prev === null) return;
    setCadSaving(true);
    try {
      const loteId = loteCadRef?.id ?? resolverLoteCaducidadProducto(initial)?.id ?? null;
      const { data: resp, error } = await rpcGuardarCaducidadProducto(tok, initial.id, next, loteId);
      if (error) {
        showToast(error.message, "error");
        setCaducidadLote(loteCadRef?.fecha_caducidad || "");
        return;
      }
      if (!resp?.success) {
        showToast("No se pudo guardar la caducidad.", "error");
        setCaducidadLote(loteCadRef?.fecha_caducidad || "");
        return;
      }
      const msg = resp.accion === "quitar"
        ? "Fecha de caducidad eliminada"
        : resp.accion === "crear_referencia"
          ? "Caducidad guardada (lote de referencia, sin stock)"
          : resp.accion === "crear"
            ? `Lote creado (${resp.cantidad ?? form.stock} pza.) con caducidad`
            : "Caducidad actualizada";
      showToast(msg, "success");
      if (quitar) setCaducidadLote("");
      await onCaducidadSaved?.();
    } finally {
      setCadSaving(false);
    }
  };

  const quitarCaducidadLote = async () => {
    if (!caducidadLote && !loteCadRef?.fecha_caducidad) return;
    if (!window.confirm("¿Quitar la fecha de caducidad de este lote?")) return;
    await guardarCaducidadLote(null, { quitar: true });
  };

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const validate = () => {
    const e = {};
    if (!(form.nombre ?? "").trim())                           e.nombre       = "Requerido";
    const precioVenta = snapPrecioVenta(form.precio);
    if (precioVenta == null || precioVenta <= 0) e.precio = "Debe ser mayor a $0, de $0.50 en $0.50";
    if (!form.costo||parseFloat(form.costo)<0)         e.costo        = "Debe ser 0 o mayor";
    if (form.stock === "" || form.stock === null)       e.stock        = "Requerido";
    const cb = codigoBarrasLimpio(form.codigo_barras);
    if (cb && (cb.length < 8 || cb.length > 14)) {
      e.codigo_barras = "Usa 8–14 dígitos (EAN/UPC)";
    }
    if (form.venta_unidad) {
      const upc = parseInt(form.unidades_por_caja, 10) || 0;
      const bRaw = String(form.blisters_por_caja ?? "").trim();
      const ppb = bRaw === "" ? 0 : piezasDesdeBlistersPorCaja(upc, bRaw);
      const stockB = parseInt(form.stock_blisters, 10) || 0;
      if (bRaw !== "" && bRaw !== "0" && ppb < 2) {
        e.blisters_por_caja = "La caja tiene que partirse en blisters enteros (al menos 2).";
      }
      if ((bRaw === "" || bRaw === "0") && stockB > 0) {
        e.blisters_por_caja = "Hay blisters disponibles. Indica cuántos trae la caja o deja ese stock en 0.";
      }
    }
    return e;
  };
  const handleSave = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    try {
      const stockInt = parseInt(form.stock) || 0;
      const costoNum = parseFloat(form.costo) || 0;

      // Campos del producto (sin stock/costo que viajan al lote en el alta)
      const proveedorTxt = (form.proveedor ?? "").trim() || null;
      const productoFields = aplicarReglaPrecioUnidad({
        nombre: (form.nombre ?? "").trim(),
        sku: (form.sku ?? "").trim() || null,
        codigo_barras: codigoBarrasLimpio(form.codigo_barras) || null,
        categoria: form.categoria,
        precio: snapPrecioVenta(form.precio),
        costo: costoNum,
        stock_minimo: form.stock_minimo !== "" ? parseInt(form.stock_minimo) : 0,
        tipo: form.tipo,
        descuento_pct: parseFloat(form.descuento_pct) || 0,
        principio_activo: (form.principio_activo ?? "").trim() || null,
        denominacion_generica: (form.denominacion_generica ?? "").trim() || null,
        denominacion_distintiva: (form.denominacion_distintiva ?? "").trim() || null,
        concentracion: (form.concentracion ?? "").trim() || null,
        presentacion: (form.presentacion ?? "").trim() || null,
        forma_farmaceutica: (form.forma_farmaceutica ?? "").trim() || null,
        marca: (form.marca ?? "").trim() || null,
        ubicacion_texto: (form.ubicacion_texto ?? "").trim() || null,
        activo: form.activo,
        venta_unidad: form.venta_unidad || false,
        unidades_por_caja: form.venta_unidad ? parseInt(form.unidades_por_caja) || 0 : 0,
        precio_unidad: form.venta_unidad ? form.precio_unidad : 0,
        stock_unidades: form.venta_unidad ? parseInt(form.stock_unidades) || 0 : 0,
        piezas_por_blister: form.venta_unidad
          ? piezasDesdeBlistersPorCaja(form.unidades_por_caja, form.blisters_por_caja)
          : 0,
        precio_blister: form.venta_unidad ? form.precio_blister : 0,
        stock_blisters: form.venta_unidad ? parseInt(form.stock_blisters, 10) || 0 : 0,
      });

      const sesion = leerSesion();
      await idEmpleadoUsuarios(sesion);

      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) {
        showToast("Sesión expirada. Inicia sesión de nuevo.", "error");
        return;
      }

      let err;
      const urlNow = (form.imagen_url || "").trim();
      if (form.id) {
        const patch = patchProductoSinColumnaProveedor({
          ...productoFields,
          costo: costoNum,
          imagen_url: urlNow || null,
          imagen_mobile_url: urlNow || null,
        });
        const { error: editErr } = await supabase.rpc("admin_editar_producto", {
          p_session_token: tok,
          p_producto_id: form.id,
          p_patch: patch,
        });
        err = editErr;
        if (!err) {
          const { error: provErr } = await rpcGuardarProveedorProducto(tok, form.id, proveedorTxt);
          if (provErr) err = provErr;
        }
        // Solo si tocaron la casilla: la lista puede no traer la columna y no hay que apagarla.
        if (!err && form._bajoPedidoTocado) {
          const { error: bpErr } = await supabase.rpc("admin_set_bajo_pedido_producto", {
            p_session_token: tok,
            p_producto_id: form.id,
            p_bajo_pedido: Boolean(form.bajo_pedido),
          });
          if (bpErr) err = bpErr;
        }
        if (!err && stockInt !== stockVisibleInventario(initial)) {
          const { error: adjErr } = await supabase.rpc("adjust_stock_secure", {
            p_session_token: tok,
            p_producto_id: form.id,
            p_nuevo_stock: stockObjetivoAjusteInline(initial, stockInt),
            p_motivo: "Edición manual desde Inventario",
          });
          if (adjErr) err = adjErr;
        }
      } else {
        const pdata = {
          ...productoFields,
          costo: costoNum,
          ...(urlNow ? { imagen_url: urlNow, imagen_mobile_url: urlNow } : {}),
        };
        const { data: created, error: rpcErr } = await supabase.rpc("create_producto_secure", {
          p_session_token: tok,
          p_producto_data: pdata,
          p_cantidad_inicial: stockInt,
          p_numero_lote: (form.lote ?? "").trim() || null,
          p_fecha_caducidad: form.fecha_caducidad || null,
          p_costo_unitario: costoNum || null,
        });
        err = rpcErr;
        if (!err && proveedorTxt) {
          const newId = productoIdDesdeCreateRpc(created);
          if (newId != null) {
            const { error: provErr } = await rpcGuardarProveedorProducto(tok, newId, proveedorTxt);
            if (provErr) err = provErr;
          }
        }
        if (!err && form._bajoPedidoTocado && form.bajo_pedido) {
          const newId = productoIdDesdeCreateRpc(created);
          if (newId != null) {
            const { error: bpErr } = await supabase.rpc("admin_set_bajo_pedido_producto", {
              p_session_token: tok,
              p_producto_id: newId,
              p_bajo_pedido: true,
            });
            if (bpErr) err = bpErr;
          }
        }
      }
      if (err) {
        showToast("Error al guardar: " + mensajeErrorProveedor(err), "error");
        return;
      }
      if (form.id && !urlNow) {
        const galeria = await quitarFotosCatalogoProducto(form.id);
        if (galeria.error) {
          showToast("Guardado, pero la foto de la tienda no se pudo quitar: " + (galeria.error.message || ""), "error");
        }
      } else if (form.id && urlNow && fotoGuardadaMandaEnTienda({ imagen_url: urlNow, imagen_mobile_url: urlNow })) {
        const galeria = await fijarFotoCatalogoProducto(form.id, urlNow);
        if (galeria.error) {
          showToast("Guardado, pero la tienda sigue con la foto anterior: " + (galeria.error.message || ""), "error");
        }
      }
      if (form.id) {
        logAudit(sesion, "EDITAR_PRODUCTO", "productos", form.id, {
          nombre: form.nombre, precio: form.precio, costo: form.costo, stock: form.stock
        });
      } else {
        logAudit(sesion, "CREAR_PRODUCTO", "productos", "nuevo", {
          nombre: form.nombre, precio: form.precio
        });
      }
      onSaved({
        id: form.id || null,
        ...productoFields,
        costo: costoNum,
        stock: stockInt,
        proveedor: proveedorTxt,
        imagen_url: urlNow || null,
        imagen_mobile_url: urlNow || null,
      });
    } catch (unexpected) {
      console.error("ProductoModal guardar:", unexpected);
      showToast("Error al guardar: " + (unexpected?.message || String(unexpected)), "error");
    } finally {
      setSaving(false);
    }
  };
  const field = (label, key, type="text", required=false) => (
    <div style={{ marginBottom:12 }}>
      <label style={labelStyle}>{label}{required&&<span style={{color:C.red}}> *</span>}</label>
      <input type={type} value={form[key]} onChange={e=>set(key,e.target.value)}
        style={{...inputStyle, borderColor:errors[key]?C.red:C.border}}/>
      {errors[key]&&<span style={{color:C.red,fontSize:10}}>{errors[key]}</span>}
    </div>
  );

  const upcVenta = parseInt(form.unidades_por_caja, 10) || 0;
  const piezasCaja = piezasDesdeBlistersPorCaja(upcVenta, form.blisters_por_caja);
  const blistersVenta = blistersPorCaja(upcVenta, piezasCaja || form.piezas_por_blister);
  const costoPieza = upcVenta > 0 && form.costo !== "" ? (parseFloat(form.costo) || 0) / upcVenta : 0;
  const costoBlister = blistersVenta >= 2 && form.costo !== "" ? (parseFloat(form.costo) || 0) / blistersVenta : 0;
  const precioPiezaRaw = parseFloat(form.precio_unidad);
  const precioPieza = Number.isFinite(precioPiezaRaw) && precioPiezaRaw > 0 ? precioPiezaRaw : 0;
  const minPrecioPieza = upcVenta > 0
    ? sugerirPrecioUnidad(form.precio, form.costo, upcVenta, form.categoria, form.tipo)
    : 0;
  const margenPiezaPct = precioPieza > 0 && costoPieza > 0 ? margenBrutoPct(precioPieza, costoPieza) : null;
  const margenCajaPct = form.precio && form.costo ? margenBrutoPct(form.precio, form.costo) : null;
  const precioBlisterRaw = parseFloat(form.precio_blister);
  const precioBlister = Number.isFinite(precioBlisterRaw) && precioBlisterRaw > 0 ? Math.ceil(precioBlisterRaw) : 0;
  const minPrecioBlister = blistersVenta >= 2
    ? sugerirPrecioBlister(form.precio, form.costo, upcVenta, piezasCaja || form.piezas_por_blister, form.categoria, form.tipo)
    : 0;
  const margenBlisterPct = precioBlister > 0 && costoBlister > 0 ? margenBrutoPct(precioBlister, costoBlister) : null;
  const inputBlister = {
    ...inputStyle,
    background: "#ffffff",
    color: "#0f172a",
    colorScheme: "light",
    WebkitTextFillColor: "#0f172a",
    caretColor: "#0f172a",
  };
  const margenPiezaColor = precioPieza > 0 && precioPieza < minPrecioPieza
    ? C.amber
    : margenPiezaPct != null && margenCajaPct != null && margenPiezaPct >= margenCajaPct
      ? C.green
      : C.textMid;

  return (
    <div style={{position:"fixed",inset:0,background:"#00000099",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:C.card,border:`1px solid ${C.borderHi}`,borderRadius:14,width:"min(680px,95vw)",maxHeight:"90vh",overflowY:"auto",padding:28,boxShadow:"0 24px 60px #00000088"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <h2 style={{margin:0,color:C.text,fontSize:16,fontWeight:800}}>{form.id?"✏️ Editar producto":"➕ Nuevo producto"}</h2>
          <button onClick={onClose} style={{background:"none",border:"none",color:C.textMid,fontSize:20,cursor:"pointer"}}>✕</button>
        </div>
        <div style={{marginBottom:16,padding:14,background:C.bg,borderRadius:10,border:`1px solid ${C.border}`}}>
          <label style={{color:C.textMid,fontSize:11,fontWeight:700,display:"block",marginBottom:8}}>📷 FOTO DEL PRODUCTO</label>
          <ImageUploader
            bucket="productos"
            currentUrl={form.imagen_url}
            onUploaded={(url)=>setForm((f)=>({...f,imagen_url:url,imagen_mobile_url:url}))}
            onRemoved={()=>{
              setForm((f)=>({...f,imagen_url:"",imagen_mobile_url:""}));
              if(form.id){
                const t=sessionStorage.getItem("farmacapital_session_token");
                if(t){
                  supabase.rpc("admin_editar_producto",{p_session_token:t,p_producto_id:form.id,p_patch:{imagen_url:"",imagen_mobile_url:""}})
                    .then(async ({error})=>{
                      if(error){ showToast(error.message,"error"); return; }
                      const galeria = await quitarFotosCatalogoProducto(form.id);
                      if (galeria.error) showToast(galeria.error.message, "error");
                      else showToast("Imagen quitada en la tienda", "info");
                    });
                }
              }
            }}
            aspectRatio="1:1"
            filenamePrefix={(form.sku||form.nombre||"prod").toString()}
            size="medium"
          />
          {!(form.imagen_url || form.imagen_mobile_url) && (
            <div style={{marginTop:10}}>
              <input
                ref={fotoCamRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{display:"none"}}
                onChange={async (e)=>{
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setSubiendoFotoCam(true);
                  try {
                    const t = sessionStorage.getItem("farmacapital_session_token") || "";
                    const { publicUrl } = await subirFotoProducto({
                      supabase,
                      sessionToken: t,
                      productoId: form.id || null,
                      file,
                      sku: form.sku || form.nombre || "prod",
                    });
                    setForm((f)=>({...f, imagen_url: publicUrl, imagen_mobile_url: publicUrl}));
                    if (form.id) invalidarImagenesProducto(form.id);
                    showToast("✅ Foto guardada", "success");
                  } catch (err) {
                    showToast(err?.message || "No se pudo subir la foto", "error");
                  } finally {
                    setSubiendoFotoCam(false);
                    if (fotoCamRef.current) fotoCamRef.current.value = "";
                  }
                }}
              />
              <button
                type="button"
                disabled={subiendoFotoCam}
                onClick={()=>fotoCamRef.current?.click()}
                style={{
                  ...btnSecondary,
                  padding:"8px 12px",
                  fontSize:12,
                  fontWeight:700,
                  cursor: subiendoFotoCam ? "wait" : "pointer",
                }}
              >
                {subiendoFotoCam ? "Subiendo…" : "📷 Tomar foto"}
              </button>
            </div>
          )}
          <div style={{fontSize:11,color:C.textDim,marginTop:8,lineHeight:1.4}}>
            💡 También puedes pegar URL abajo si prefieres. Bucket <code style={{background:C.card,padding:"1px 4px",borderRadius:4}}>productos</code> · <code style={{background:C.card,padding:"1px 4px",borderRadius:4}}>sql/storage_buckets.sql</code>
          </div>
          <FotosDelCatalogo
            productoId={form.id}
            imagenActual={form.imagen_url}
            onElegir={(url)=>setForm((f)=>({...f,imagen_url:url,imagen_mobile_url:url}))}
            C={C}
          />
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 18px"}}>
          <div>
            {field("Nombre","nombre","text",true)}
            {field("SKU FarmaCapital","sku")}
            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Código de barras</label>
              <input
                ref={barcodeRef}
                value={form.codigo_barras || ""}
                onChange={(e) => set("codigo_barras", e.target.value.replace(/[^\d]/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSave();
                  }
                }}
                placeholder="Escanea o escribe EAN (750…)"
                inputMode="numeric"
                autoComplete="off"
                style={{
                  ...inputStyle,
                  ...(errors.codigo_barras ? { borderColor: C.red } : {}),
                  fontFamily: "ui-monospace,Menlo,monospace",
                }}
              />
              {errors.codigo_barras ? (
                <div style={{ color: C.red, fontSize: 11, marginTop: 4 }}>{errors.codigo_barras}</div>
              ) : null}
              {productoSinCodigoBarras(form) ? (
                <div style={{ fontSize: 11, color: C.amber, marginTop: 6, fontWeight: 600 }}>
                  Sin código de barras — no se puede escanear en POS hasta capturarlo.
                </div>
              ) : (
                <div style={{ fontSize: 11, color: C.textDim, marginTop: 6, lineHeight: 1.45 }}>
                  Escanea el EAN/UPC de la caja con la pistola (POS, resurtido y recepción usan este número).
                </div>
              )}
            </div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Categoría</label>
              <select value={form.categoria} onChange={e=>set("categoria",e.target.value)} style={{...inputStyle}}>
                {CATEGORIAS.map(c=><option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Tipo</label>
              <select value={form.tipo} onChange={e=>set("tipo",e.target.value)} style={{...inputStyle}}>
                <option value="generico">Genérico</option>
                <option value="marca">Patente</option>
              </select>
            </div>
            {field("Proveedor","proveedor")}
            {field("Principio activo","principio_activo")}
            {field("Marca comercial","marca")}
            {field("Denominación genérica","denominacion_generica")}
            {field("Denominación distintiva / marca clínica","denominacion_distintiva")}
            {!form.id && field("Lote inicial","lote")}
            {!form.id && field("Fecha de caducidad (lote inicial)","fecha_caducidad","date")}
            {form.id && (() => {
              const activos = initial?.lotes_activos
                ?? (initial?.lotes || []).filter((l) => l.activo !== false && (l.cantidad_actual || 0) > 0);
              const diasProx = diasParaCaducar(caducidadLote || loteCadRef?.fecha_caducidad);
              const multiLotes = activos.length > 1;
              return (
                <div style={{ marginBottom: 12, padding: "12px 14px", background: C.blueDim, borderRadius: 8, fontSize: 11, color: C.blue, lineHeight: 1.5 }}>
                  <label style={{ ...labelStyle, color: C.blue, marginBottom: 6 }}>
                    Fecha de caducidad
                    {loteCadRef?.numero_lote ? (
                      <span style={{ fontWeight: 400, color: C.textMid }}> · Lote {loteCadRef.numero_lote}</span>
                    ) : null}
                  </label>
                  {loteCadRef ? (
                    <>
                      <input
                        type="date"
                        value={caducidadLote}
                        disabled={cadSaving}
                        onChange={(e) => setCaducidadLote(e.target.value)}
                        onBlur={(e) => guardarCaducidadLote(e.target.value || null)}
                        style={{
                          ...inputStyle,
                          marginBottom: 8,
                          color: diasProx !== null && diasProx <= DIAS_CADUCIDAD_ALERTA ? C.red : C.text,
                          fontWeight: caducidadLote ? 600 : 400,
                        }}
                      />
                      {caducidadLote ? (
                        <div style={{ color: C.textMid, marginBottom: 8 }}>
                          {diasProx !== null && diasProx < 0
                            ? "Vencido"
                            : `Caducidad: ${formatCaducidadMesAnio(caducidadLote) || caducidadLote}`}
                        </div>
                      ) : (
                        <div style={{ color: C.textMid, marginBottom: 8 }}>Sin fecha de caducidad</div>
                      )}
                      {(caducidadLote || loteCadRef?.fecha_caducidad) ? (
                        <button
                          type="button"
                          disabled={cadSaving}
                          style={{ ...btnOutline, padding: "5px 10px", fontSize: 11, marginBottom: 8, borderColor: C.red, color: C.red }}
                          onClick={quitarCaducidadLote}
                        >
                          Quitar fecha
                        </button>
                      ) : null}
                      {multiLotes && onEditarCaducidad ? (
                        <button
                          type="button"
                          style={{ ...btnOutline, padding: "5px 10px", fontSize: 11, marginBottom: 8 }}
                          onClick={() => onEditarCaducidad(initial)}
                        >
                          Ver {activos.length} lotes
                        </button>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <div style={{ color: C.textMid, marginBottom: 8 }}>
                        {(parseInt(form.stock, 10) || 0) > 0
                          ? <>Hay {form.stock} pza. en stock pero sin lote PEPS. Al elegir fecha se crea el lote <strong>sin cambiar cantidad ni precio</strong>.</>
                          : <>Sin stock ni lote. Al elegir fecha se crea un lote de referencia <strong>(0 pza.)</strong> — usa <strong>Recibir mercancía</strong> cuando entren unidades.</>}
                      </div>
                      <input
                        type="date"
                        value={caducidadLote}
                        disabled={cadSaving}
                        onChange={(e) => setCaducidadLote(e.target.value)}
                        onBlur={(e) => guardarCaducidadLote(e.target.value || null)}
                        style={{
                          ...inputStyle,
                          marginBottom: 8,
                          fontWeight: caducidadLote ? 600 : 400,
                        }}
                      />
                    </>
                  )}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {loteCadRef && onEditarCaducidad && !multiLotes ? (
                      <button
                        type="button"
                        style={{ ...btnOutline, padding: "6px 12px", fontSize: 11 }}
                        onClick={() => onEditarCaducidad(initial)}
                      >
                        📅 Más lotes
                      </button>
                    ) : null}
                    {onRecibirMercancia && (
                      <button
                        type="button"
                        style={{ ...btnGreen, padding: "6px 12px", fontSize: 11 }}
                        onClick={() => onRecibirMercancia(initial)}
                      >
                        📦 Recibir mercancía
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
          <div>
            <div style={{ marginBottom: 12 }}>
              <label style={labelStyle}>Precio de venta<span style={{ color: C.red }}> *</span></label>
              <input
                type="number"
                className="farmacapital-field-input"
                min="0"
                step={PASO_PRECIO_VENTA}
                inputMode="decimal"
                value={form.precio}
                onChange={(e) => set("precio", e.target.value)}
                style={{
                  ...inputStyle,
                  background: "#ffffff",
                  color: "#0f172a",
                  WebkitTextFillColor: "#0f172a",
                  caretColor: "#0f172a",
                  colorScheme: "light",
                  borderColor: errors.precio ? C.red : C.border,
                }}
              />
              <div style={{ fontSize: 10, color: C.textDim, marginTop: 4 }}>De $0.50 en $0.50.</div>
              {errors.precio && <span style={{ color: C.red, fontSize: 10 }}>{errors.precio}</span>}
            </div>
            {field("Costo","costo","number",true)}
            {(() => {
              const ay = ayudaRecargoVsMargen(form.costo);
              return (
            <div style={{marginBottom:12,padding:"8px 10px",background:C.blueDim,borderRadius:8,fontSize:11,color:C.blue,lineHeight:1.45}}>
              <strong>+60% / +25%</strong> es recargo sobre el costo, no el margen.
              {" "}Genérico +60% = margen {ay.genericoMargenPct}%. Patente +25% = margen {ay.patenteMargenPct}%.
              <br />
              {ay.usoEjemplo ? "Ej. costo $250" : `Costo $${ay.costo.toFixed(2)}`}
              {": "}→ ${ay.genericoPrecio} (genérico) o ${ay.patentePrecio} (patente).
              {" "}Para 30% de margen real: ${ay.margen30Precio}.
            </div>
              );
            })()}
            {field("Stock actual","stock","number",true)}
            {field("Stock mínimo","stock_minimo","number")}
            {field("Descuento %","descuento_pct","number")}
            {Number(form.descuento_pct) > 0 && Number(form.precio) > 0 && (
              <div style={{marginBottom:12,padding:"10px 12px",background:C.card,border:`1px solid ${C.border}`,borderRadius:8}}>
                <div style={{fontSize:10,fontWeight:800,color:C.textMid,marginBottom:6,letterSpacing:0.3}}>ASÍ LO VE EL CLIENTE EN LA TIENDA</div>
                <PrecioOferta prod={{ precio: form.precio, descuento_pct: form.descuento_pct }} size="sm" />
              </div>
            )}
            {field("Concentración","concentracion")}
            {field("Presentación","presentacion")}
            {field("Forma farmacéutica","forma_farmaceutica")}
            {field("Ubicación física (anaquel/cajón/zona)","ubicacion_texto")}
            <div style={{marginBottom:12,display:"flex",alignItems:"center",gap:10}}>
              <input type="checkbox" id="activo_chk" checked={form.activo}
                onChange={e=>set("activo",e.target.checked)} style={{width:16,height:16,cursor:"pointer"}}/>
              <label htmlFor="activo_chk" style={{...labelStyle,margin:0,cursor:"pointer"}}>Producto activo</label>
            </div>
            <div style={{marginBottom:12}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <input type="checkbox" id="bajo_pedido_chk" checked={Boolean(form.bajo_pedido)}
                  onChange={e=>setForm(f=>({...f,bajo_pedido:e.target.checked,_bajoPedidoTocado:true}))}
                  style={{width:16,height:16,cursor:"pointer"}}/>
                <label htmlFor="bajo_pedido_chk" style={{...labelStyle,margin:0,cursor:"pointer"}}>Bajo pedido (vitrina «Te lo conseguimos»)</label>
              </div>
              {form.bajo_pedido && (
                <div style={{fontSize:11,color:C.textDim,marginTop:4,lineHeight:1.45}}>
                  Stock 0, sin lote ni caducidad. En la vitrina no se publica precio: el cliente toca «Ordenar» y se cotiza. El costo de mayoreo se guarda aparte.
                  {(Number(form.stock)||0) > 0 ? <strong style={{color:C.red}}> Tiene existencia: si está en anaquel, no lo marques.</strong> : null}
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{marginTop:16,padding:16,borderRadius:10,border:`1px solid ${C.border}`,background:C.cardDark}}>
          <label style={{...labelStyle,fontSize:12,fontWeight:700}}>O URL de imagen (opcional)</label>
          <input type="url" value={form.imagen_url||""} onChange={e=>setForm(f=>({...f,imagen_url:e.target.value,imagen_mobile_url:e.target.value}))}
            placeholder="https://..." style={{...inputStyle,fontSize:12}}/>
        </div>

        {/* ── Venta por unidad suelta ── */}
        <div style={{marginTop:16,padding:16,borderRadius:10,border:`1px solid ${C.border}`,background:C.cardDark}}>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:form.venta_unidad?14:0}}>
            <input type="checkbox" id="venta_unidad_chk" checked={form.venta_unidad||false}
              onChange={e=>{
                const on=e.target.checked;
                setForm((f) => {
                  if (!on) return { ...f, venta_unidad: false };
                  const upc = parseInt(f.unidades_por_caja, 10) || 1;
                  const next = {
                    ...f,
                    venta_unidad: true,
                    precio_unidad: sugerirPrecioUnidad(f.precio, f.costo, upc, f.categoria, f.tipo),
                  };
                  // Toallas C/8 no son blisters de medicina (Naturella/Saba).
                  if (esEmpaqueToallasSinBlister(next)) {
                    next.piezas_por_blister = 0;
                    next.blisters_por_caja = "";
                    next.precio_blister = 0;
                    return next;
                  }
                  const ppb = piezasPorBlisterDefault(upc);
                  const bpc = blistersPorCaja(upc, ppb);
                  if (bpc >= 2) {
                    next.piezas_por_blister = ppb;
                    next.blisters_por_caja = String(bpc);
                    next.precio_blister = sugerirPrecioBlister(
                      f.precio, f.costo, upc, ppb, f.categoria, f.tipo,
                    );
                  }
                  return next;
                });
              }} style={{width:16,height:16,cursor:"pointer"}}/>
            <label htmlFor="venta_unidad_chk" style={{...labelStyle,margin:0,cursor:"pointer",fontSize:13,fontWeight:700}}>
              💊 Permite venta por unidad suelta (caja abierta)
            </label>
          </div>
          {form.venta_unidad&&(
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12,marginTop:12}}>
              <div>
                <label style={labelStyle}>Unidades por caja</label>
                <input type="number" min="1" value={form.unidades_por_caja}
                  onChange={e=>{
                    const raw = e.target.value;
                    const u = parseInt(raw, 10) || 1;
                    setForm((f) => {
                      const ppb = piezasDesdeBlistersPorCaja(u, f.blisters_por_caja);
                      const next = {
                        ...f,
                        unidades_por_caja: raw,
                        precio_unidad: sugerirPrecioUnidad(f.precio, f.costo, u, f.categoria, f.tipo),
                        piezas_por_blister: ppb || "",
                      };
                      if (ppb >= 2) {
                        next.precio_blister = sugerirPrecioBlister(f.precio, f.costo, u, ppb, f.categoria, f.tipo);
                      }
                      return next;
                    });
                  }}
                  style={inputStyle} placeholder="20"/>
              </div>
              <div>
                <label style={labelStyle}>
                  Precio por unidad ($)
                  {margenPiezaPct != null ? (
                    <span style={{ color: margenPiezaColor, fontSize: 10, fontWeight: 700, marginLeft: 6 }}>
                      · margen {margenPiezaPct}%
                    </span>
                  ) : null}
                </label>
                <input
                  type="number"
                  className="farmacapital-field-input"
                  min="0"
                  step={PASO_PRECIO_VENTA}
                  inputMode="decimal"
                  value={form.precio_unidad}
                  onChange={(e) => set("precio_unidad", e.target.value)}
                  placeholder="1.50"
                  style={inputBlister}
                />
                <div style={{ color: C.textDim, fontSize: 9, marginTop: 2, lineHeight: 1.45 }}>
                  De $0.50 en $0.50
                  {precioPieza > 0 ? <> · {fmtPrecioInventario(precioPieza)}</> : null}
                  {" · "}
                  {costoPieza > 0 ? <>Costo/pieza ${costoPieza.toFixed(2)}</> : "Indicá costo y unidades/caja"}
                  {precioPieza > 0 && minPrecioPieza > 0 && precioPieza < minPrecioPieza
                    ? <> · sugerido ${minPrecioPieza} (se guarda el que indiques)</>
                    : margenCajaPct != null
                      ? <> · margen caja {margenCajaPct}%</>
                      : null}
                </div>
              </div>
              <div>
                <label style={labelStyle}>Stock unidades sueltas</label>
                <input type="number" min="0" value={form.stock_unidades}
                  onChange={e=>set("stock_unidades",e.target.value)}
                  style={inputStyle} placeholder="0"/>
              </div>
              <div>
                <label style={labelStyle}>Blisters por caja</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.blisters_por_caja ?? ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, "");
                    setForm((f) => {
                      const ppb = piezasDesdeBlistersPorCaja(f.unidades_por_caja, raw);
                      const next = { ...f, blisters_por_caja: raw, piezas_por_blister: ppb || "" };
                      if (ppb >= 2) {
                        next.precio_blister = sugerirPrecioBlister(
                          f.precio, f.costo, f.unidades_por_caja, ppb, f.categoria, f.tipo,
                        );
                      } else {
                        next.precio_blister = "";
                      }
                      return next;
                    });
                  }}
                  className="farmacapital-field-input"
                  style={{ ...inputBlister, borderColor: errors.blisters_por_caja ? C.red : C.border }}
                  placeholder="8"
                />
                {errors.blisters_por_caja
                  ? <span style={{ color: C.red, fontSize: 10 }}>{errors.blisters_por_caja}</span>
                  : piezasCaja >= 2
                    ? <div style={{ color: C.textDim, fontSize: 9, marginTop: 2 }}>{piezasCaja} piezas por blister. Vacío = solo pieza.</div>
                    : <div style={{ color: C.textDim, fontSize: 9, marginTop: 2 }}>Vacío = abrir la caja en piezas, sin blister.</div>}
              </div>
              <div>
                <label style={labelStyle}>
                  Precio por blister ($)
                  {margenBlisterPct != null ? (
                    <span style={{ color: C.textMid, fontSize: 10, fontWeight: 700, marginLeft: 6 }}>
                      · margen {margenBlisterPct}%
                    </span>
                  ) : null}
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  value={form.precio_blister ?? ""}
                  onChange={(e) => set("precio_blister", e.target.value)}
                  className="farmacapital-field-input"
                  style={inputBlister}
                  placeholder="45"
                  readOnly={blistersVenta < 2}
                />
                <div style={{ color: C.textDim, fontSize: 9, marginTop: 2, lineHeight: 1.45 }}>
                  {costoBlister > 0 ? <>Costo/blister ${costoBlister.toFixed(2)}</> : "Indicá los blisters por caja"}
                  {precioBlister > 0 && minPrecioBlister > 0 && precioBlister < minPrecioBlister
                    ? <> · sugerido ${minPrecioBlister} (se guarda el que indiques)</>
                    : null}
                </div>
              </div>
              <div>
                <label style={labelStyle}>Blisters disponibles</label>
                <input
                  type="number"
                  min="0"
                  value={form.stock_blisters ?? ""}
                  onChange={(e) => set("stock_blisters", e.target.value)}
                  className="farmacapital-field-input"
                  style={inputBlister}
                  placeholder="0"
                  readOnly={blistersVenta < 2}
                />
                {piezasCaja >= 2 && (parseInt(form.stock_unidades, 10) || 0) >= piezasCaja ? (
                  <div style={{ color: C.textDim, fontSize: 9, marginTop: 2 }}>
                    Las {parseInt(form.stock_unidades, 10)} piezas sueltas arman {Math.floor((parseInt(form.stock_unidades, 10) || 0) / piezasCaja)} blisters.
                  </div>
                ) : null}
              </div>
              <div style={{gridColumn:"1/-1",background:C.blueDim,borderRadius:8,padding:"8px 12px",fontSize:11,color:C.blue}}>
                💡 SKU unidad: <strong>{(form.sku||"PROD")+"-UNIT"}</strong> ·
                Sugerido: <strong>{upcVenta ? fmtPrecioInventario(minPrecioPieza) : "—"}</strong>/unidad (puedes poner menos)
                {blistersVenta >= 2 ? (
                  <> · blister: <strong>${minPrecioBlister || precioBlister || "—"}</strong> ({blistersVenta}/caja)</>
                ) : null}
                {margenPiezaPct != null && margenCajaPct != null ? (
                  <> · margen pieza <strong style={{ color: margenPiezaColor }}>{margenPiezaPct}%</strong> vs caja {margenCajaPct}%</>
                ) : null}
              </div>
            </div>
          )}
        </div>

        <div style={{display:"flex",justifyContent:"flex-end",gap:10,marginTop:8}}>
          <button style={btnSecondary} onClick={onClose}>Cancelar</button>
          <button style={btnPrimary} onClick={handleSave} disabled={saving}>{saving?"Guardando…":"💾 Guardar"}</button>
        </div>
      </div>
    </div>
  );
}

function RecibirModal({ productos, onClose, onReceived, initialProductId = null }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnSecondary = mkBtnSecondary(C);
  const btnGreen = mkBtnGreen(C);
  const [busq,     setBusq]    = useState("");
  const [selId,    setSelId]   = useState(initialProductId ? String(initialProductId) : "");
  const [cantidad, setCantidad]= useState("");
  const [lote,     setLote]    = useState("");
  const [caducidad,setCaduc]   = useState("");
  const [costo,    setCosto]   = useState("");
  const [proveedor,setProv]    = useState("");
  const [saving,   setSaving]  = useState(false);
  const [error,    setError]   = useState("");
  const busqRef = useRef(null);
  const cantidadRef = useRef(null);
  const caducidadRef = useRef(null);

  useEffect(() => {
    if (initialProductId) {
      setSelId(String(initialProductId));
      cantidadRef.current?.focus();
    } else {
      busqRef.current?.focus();
    }
  }, [initialProductId]);

  const prodsFilt = useMemo(
    () => buscarProductos(productos, busq, { modo: "inventario", soloActivos: true }),
    [productos, busq]
  );
  const selProd = productos.find((p) => p.id === parseInt(selId, 10));

  const resetScanForm = () => {
    setSelId("");
    setBusq("");
    setCantidad("");
    setLote("");
    setCaduc("");
    setError("");
    setTimeout(() => busqRef.current?.focus(), 40);
  };

  const selectProduct = (p) => {
    if (!p) return;
    setSelId(String(p.id));
    setBusq(p.nombre);
    setError("");
    if (p.costo != null && p.costo !== "" && !costo) setCosto(String(p.costo));
    setTimeout(() => cantidadRef.current?.focus(), 40);
  };

  const trySelectFromScan = (raw) => {
    const trimmed = raw.trim();
    if (!trimmed) return false;
    const exact = findProductExactScan(productos, trimmed);
    if (exact) {
      selectProduct(exact);
      return true;
    }
    if (prodsFilt.length === 1) {
      selectProduct(prodsFilt[0]);
      return true;
    }
    return false;
  };

  const handleRecibir = async () => {
    if (!selId) { setError("Escanea o selecciona un producto"); return; }
    if (!cantidad || parseInt(cantidad, 10) <= 0) { setError("Cantidad inválida"); return; }
    setSaving(true);
    setError("");
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) { setSaving(false); setError("Sesión expirada."); return; }
    const { error: err } = await supabase.rpc("receive_merchandise_secure", {
      p_session_token: tok,
      p_producto_id: selProd.id,
      p_cantidad: parseInt(cantidad, 10),
      p_numero_lote: lote.trim() || null,
      p_fecha_caducidad: caducidad || null,
      p_costo_unitario: costo ? parseFloat(costo) : null,
      p_proveedor: proveedor.trim() || null,
    });
    setSaving(false);
    if (err) { setError("Error: " + err.message); return; }
    showToast(`✅ +${cantidad} · ${selProd.nombre}`, "success");
    resetScanForm();
    onReceived?.();
  };

  return (
    <div style={{position:"fixed",inset:0,background:"#00000099",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:C.card,border:`1px solid ${C.borderHi}`,borderRadius:14,width:"min(520px,95vw)",maxHeight:"90vh",overflowY:"auto",padding:28,boxShadow:"0 24px 60px #00000088"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
          <div>
            <h2 style={{margin:0,color:C.text,fontSize:16,fontWeight:800}}>📦 Resurtir / Recibir</h2>
            <div style={{color:C.textMid,fontSize:11,marginTop:4}}>Escanea código de barras → cantidad → caducidad → Enter</div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" style={{background:"none",border:"none",color:C.textMid,fontSize:20,cursor:"pointer"}}>✕</button>
        </div>
        <div style={{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:8,padding:"8px 12px",marginBottom:14,fontSize:11,color:"#1e40af",lineHeight:1.5}}>
          La pistola USB escribe aquí como teclado. Si el producto no existe, regístralo en <strong>Nuevo producto</strong> con su código de barras.
        </div>
        <div style={{marginBottom:12}}>
          <label style={labelStyle}>Escanear o buscar producto <span style={{color:C.red}}>*</span></label>
          <input
            ref={busqRef}
            value={busq}
            onChange={(e) => { setBusq(e.target.value); setSelId(""); setError(""); }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (trySelectFromScan(busq)) return;
              if (prodsFilt.length > 1) {
                setError("Varios resultados — elige uno de la lista o escanea el código exacto de la caja.");
                return;
              }
              setError("Producto no encontrado. Agrégalo al catálogo con su código de barras.");
            }}
            placeholder="🔫 Código de barras, SKU o nombre…"
            style={{...inputStyle, fontSize:16}}
          />
        </div>
        {busq && !selProd && prodsFilt.length > 0 && (
          <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,marginBottom:12,maxHeight:160,overflowY:"auto"}}>
            {prodsFilt.slice(0, 8).map((p) => (
              <div
                key={p.id}
                role="button"
                tabIndex={0}
                onClick={() => selectProduct(p)}
                onKeyDown={(e) => { if (e.key === "Enter") selectProduct(p); }}
                style={{padding:"8px 12px",cursor:"pointer",color:C.text,fontSize:12,borderBottom:`1px solid ${C.border}`}}
                onMouseEnter={(e) => { e.currentTarget.style.background = C.blueDim; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; }}
              >
                <strong>{p.nombre}</strong>
                {p.codigo_barras ? (
                  <span style={{color:C.textMid,marginLeft:8,fontFamily:"monospace",fontSize:10}}>{p.codigo_barras}</span>
                ) : null}
                <span style={{color:C.textMid,marginLeft:8}}>Stock: <strong style={{color:C.amber}}>{p.stock}</strong></span>
              </div>
            ))}
          </div>
        )}
        {selProd && (
          <div style={{background:C.blueDim,border:`1px solid ${C.blue}30`,borderRadius:8,padding:"10px 14px",marginBottom:16}}>
            <div style={{color:C.blue,fontWeight:700,fontSize:13}}>{selProd.nombre}</div>
            <div style={{color:C.textMid,fontSize:11,marginTop:4}}>
              {selProd.codigo_barras ? <>Cód. barras: <strong style={{fontFamily:"monospace"}}>{selProd.codigo_barras}</strong> · </> : null}
              Stock actual: <strong style={{color:C.amber}}>{selProd.stock}</strong>
              {selProd.stock_minimo ? ` · Mínimo: ${selProd.stock_minimo}` : ""}
              {selProd.min_caducidad_lotes ? ` · Próx. caduca: ${selProd.min_caducidad_lotes}` : ""}
            </div>
          </div>
        )}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0 16px"}}>
          <div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Cantidad a recibir <span style={{color:C.red}}>*</span></label>
              <input
                ref={cantidadRef}
                type="number"
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    caducidadRef.current?.focus();
                  }
                }}
                min="1"
                placeholder="0"
                style={{...inputStyle, fontSize:16}}
              />
            </div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Nuevo lote</label>
              <input value={lote} onChange={(e) => setLote(e.target.value)} placeholder="Ej. L-20250101 (opcional)" style={inputStyle}/>
            </div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Fecha de caducidad</label>
              <input
                ref={caducidadRef}
                type="date"
                value={caducidad}
                onChange={(e) => setCaduc(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && selId && cantidad) {
                    e.preventDefault();
                    handleRecibir();
                  }
                }}
                style={inputStyle}
              />
            </div>
          </div>
          <div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Nuevo costo unitario</label>
              <input
                type="number"
                value={costo}
                onChange={(e) => setCosto(e.target.value)}
                placeholder={selProd ? `Actual: $${selProd.costo}` : "$0.00"}
                style={inputStyle}
              />
            </div>
            <div style={{marginBottom:12}}>
              <label style={labelStyle}>Proveedor</label>
              <input value={proveedor} onChange={(e) => setProv(e.target.value)} placeholder="Nadro, Marzam…" style={inputStyle}/>
            </div>
            {selProd && cantidad && parseInt(cantidad, 10) > 0 && (
              <div style={{background:C.greenDim,border:`1px solid ${C.green}30`,borderRadius:8,padding:"10px 14px",marginTop:4}}>
                <div style={{color:C.textMid,fontSize:10,fontWeight:700}}>NUEVO STOCK</div>
                <div style={{color:C.green,fontWeight:800,fontSize:22}}>{(selProd.stock || 0) + parseInt(cantidad, 10)}</div>
                <div style={{color:C.textMid,fontSize:10}}>({selProd.stock} + {cantidad})</div>
              </div>
            )}
          </div>
        </div>
        {error && <div style={{color:C.red,fontSize:12,marginBottom:8}}>{error}</div>}
        <div style={{display:"flex",justifyContent:"flex-end",gap:10,marginTop:12}}>
          <button type="button" style={btnSecondary} onClick={onClose}>Cerrar</button>
          <button type="button" style={btnGreen} onClick={handleRecibir} disabled={saving || !selId || !cantidad}>
            {saving ? "Guardando…" : "📦 Registrar entrada"}
          </button>
        </div>
      </div>
    </div>
  );
}

function BulkImagesModal({ open, onClose, productos, onComplete }) {
  const C = C_LIGHT;
  const [files, setFiles] = useState([]);
  const [results, setResults] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });

  if (!open) return null;

  const normToken = (s) =>
    String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .trim();

  const handleFiles = (e) => {
    const selected = Array.from(e.target.files || []);
    setFiles(selected);
    setResults([]);
  };

  const procesarTodas = async () => {
    if (!files.length) return;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    setUploading(true);
    setProgress({ current: 0, total: files.length });
    const res = [];
    const bySku = new Map();
    const byNombre = new Map();
    for (const p of productos || []) {
      const skuKey = normToken(p?.sku);
      if (skuKey && !bySku.has(skuKey)) bySku.set(skuKey, p);
      const nombreKey = normToken(p?.nombre);
      if (!nombreKey) continue;
      const arr = byNombre.get(nombreKey) || [];
      arr.push(p);
      byNombre.set(nombreKey, arr);
    }

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setProgress({ current: i + 1, total: files.length });

      const nombreArchivo = file.name.replace(/\.[^/.]+$/, "");
      const token = normToken(nombreArchivo);
      let producto = bySku.get(token) || null;
      let ambiguous = false;
      let matchBy = producto ? "sku" : "";

      if (!producto) {
        const exactByName = byNombre.get(token) || [];
        if (exactByName.length === 1) {
          producto = exactByName[0];
          matchBy = "nombre";
        } else if (exactByName.length > 1) {
          ambiguous = true;
        }
      }

      if (!producto && !ambiguous) {
        const candidates = (productos || []).filter((p) => {
          const skuKey = normToken(p?.sku);
          const nombreKey = normToken(p?.nombre);
          return (skuKey && token.includes(skuKey)) || (nombreKey && token.includes(nombreKey));
        });
        if (candidates.length === 1) {
          producto = candidates[0];
          matchBy = "aprox";
        } else if (candidates.length > 1) {
          ambiguous = true;
        }
      }

      if (!producto) {
        res.push({
          archivo: file.name,
          status: "no_match",
          mensaje: ambiguous
            ? "Coincidencia ambigua (varios productos). Renombra con SKU exacto."
            : "Sin coincidencia por SKU o nombre",
        });
        setResults([...res]);
        continue;
      }

      try {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
        const safeSku = String(producto.sku).toLowerCase().replace(/[^a-z0-9-]/g, "-");
        const fileName = `${safeSku}-${Date.now()}-${i}.${ext}`;

        const { error: upErr } = await supabase.storage
          .from("productos")
          .upload(fileName, file, { upsert: false, cacheControl: "3600" });

        if (upErr) throw upErr;

        const { data: pub } = supabase.storage.from("productos").getPublicUrl(fileName);
        const publicUrl = pub.publicUrl;

        const { error: updErr } = await supabase.rpc("admin_editar_producto", {
          p_session_token: tok,
          p_producto_id: producto.id,
          p_patch: { imagen_url: publicUrl, imagen_mobile_url: publicUrl },
        });

        if (updErr) throw updErr;

        res.push({
          archivo: file.name,
          status: "ok",
          producto: producto.nombre,
          sku: producto.sku,
          matchBy,
        });
      } catch (e) {
        res.push({
          archivo: file.name,
          status: "error",
          mensaje: e.message || String(e),
        });
      }
      setResults([...res]);
    }

    setUploading(false);
    onComplete?.();
  };

  const exitosas = results.filter((r) => r.status === "ok").length;
  const sinMatch = results.filter((r) => r.status === "no_match").length;
  const errores = results.filter((r) => r.status === "error").length;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1100,
        padding: 20,
      }}
    >
      <div
        style={{
          background: C.card,
          borderRadius: 14,
          width: "min(700px, 95vw)",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: 28,
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 20 }}>
          <h3 style={{ margin: 0, color: C.text, fontSize: 18, fontWeight: 800 }}>🖼️ Carga masiva de fotos</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            style={{ background: "none", border: "none", fontSize: 22, cursor: "pointer", color: C.textMid }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            background: C.blueDim,
            border: `1px solid ${C.blue}30`,
            borderRadius: 10,
            padding: "12px 16px",
            marginBottom: 16,
            fontSize: 12,
            color: C.blue,
            lineHeight: 1.6,
          }}
        >
          📋 <strong>Cómo funciona:</strong>
          <br />
          1. Mejor práctica: nombra cada archivo con el SKU (ej: <code>par-500.jpg</code>, <code>ome-20.png</code>)
          <br />
          2. Selecciona todas las imágenes a la vez
          <br />
          3. También intenta por nombre del producto si no encuentra SKU (sin mayúsculas/acentos)
          <br />
          4. Si hay varias coincidencias, te pedirá renombrar con SKU exacto
          <br />
          5. Se usa Storage <code>productos</code> y RPC <code>admin_editar_producto</code>
        </div>

        <input
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFiles}
          disabled={uploading}
          style={{
            width: "100%",
            padding: 16,
            border: `2px dashed ${C.border}`,
            borderRadius: 10,
            background: C.bg,
            cursor: "pointer",
            marginBottom: 16,
            boxSizing: "border-box",
          }}
        />

        {files.length > 0 && !uploading && results.length === 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ color: C.text, fontWeight: 700, marginBottom: 8 }}>📁 {files.length} archivo(s) seleccionado(s)</div>
            <button
              type="button"
              onClick={procesarTodas}
              style={{
                width: "100%",
                padding: 14,
                borderRadius: 10,
                border: "none",
                background: BRAND.primary,
                color: "#fff",
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              🚀 Procesar todas las fotos
            </button>
          </div>
        )}

        {uploading && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ color: C.text, marginBottom: 8 }}>
              Procesando {progress.current} de {progress.total}...
            </div>
            <div style={{ background: C.border, borderRadius: 6, height: 12, overflow: "hidden" }}>
              <div
                style={{
                  width: `${progress.total ? (progress.current / progress.total) * 100 : 0}%`,
                  height: "100%",
                  background: BRAND.primary,
                  transition: "width 0.3s",
                }}
              />
            </div>
          </div>
        )}

        {results.length > 0 && (
          <div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 8,
                marginBottom: 16,
              }}
            >
              <div style={{ background: C.greenDim, padding: "10px 12px", borderRadius: 8, textAlign: "center" }}>
                <div style={{ color: C.green, fontSize: 22, fontWeight: 800 }}>{exitosas}</div>
                <div style={{ color: C.green, fontSize: 11 }}>✅ Subidas OK</div>
              </div>
              <div style={{ background: C.amberDim, padding: "10px 12px", borderRadius: 8, textAlign: "center" }}>
                <div style={{ color: C.amber, fontSize: 22, fontWeight: 800 }}>{sinMatch}</div>
                <div style={{ color: C.amber, fontSize: 11 }}>⚠️ Sin SKU</div>
              </div>
              <div style={{ background: C.redDim, padding: "10px 12px", borderRadius: 8, textAlign: "center" }}>
                <div style={{ color: C.red, fontSize: 22, fontWeight: 800 }}>{errores}</div>
                <div style={{ color: C.red, fontSize: 11 }}>❌ Errores</div>
              </div>
            </div>

            <div style={{ maxHeight: 300, overflowY: "auto", border: `1px solid ${C.border}`, borderRadius: 8 }}>
              {results.map((r, i) => (
                <div
                  key={`${r.archivo}-${i}`}
                  style={{
                    padding: "8px 12px",
                    borderBottom: i < results.length - 1 ? `1px solid ${C.border}` : "none",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontSize: 12,
                  }}
                >
                  <span style={{ fontSize: 16 }}>{r.status === "ok" ? "✅" : r.status === "no_match" ? "⚠️" : "❌"}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: C.text, fontWeight: 600 }}>{r.archivo}</div>
                    {r.producto && (
                      <div style={{ color: C.green, fontSize: 11 }}>
                        → {r.producto} ({r.sku})
                      </div>
                    )}
                    {r.mensaje && (
                      <div style={{ color: r.status === "no_match" ? C.amber : C.red, fontSize: 11 }}>{r.mensaje}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!uploading && (
          <button
            type="button"
            onClick={onClose}
            style={{
              marginTop: 16,
              width: "100%",
              padding: 12,
              borderRadius: 8,
              border: `1px solid ${C.border}`,
              background: "transparent",
              color: C.textMid,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cerrar
          </button>
        )}
      </div>
    </div>
  );
}

/** Modal: aplicar los mismos campos a varios productos vía admin_editar_producto */
function BulkEditProductosModal({ count, onClose, onApplied }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnSecondary = mkBtnSecondary(C);
  const [categoria, setCategoria] = useState("");
  const [tipo, setTipo] = useState("");
  const [descuento, setDescuento] = useState("");
  const [stockMin, setStockMin] = useState("");
  const [activo, setActivo] = useState("");
  const [busy, setBusy] = useState(false);

  const aplicar = async () => {
    const patch = {};
    if (categoria) patch.categoria = categoria;
    if (tipo) patch.tipo = tipo;
    if (descuento.trim() !== "") {
      const d = parseFloat(descuento);
      if (Number.isNaN(d) || d < 0 || d > 100) {
        showToast("Descuento debe ser un % entre 0 y 100.", "error");
        return;
      }
      patch.descuento_pct = d;
    }
    if (stockMin.trim() !== "") {
      const s = parseInt(stockMin, 10);
      if (Number.isNaN(s) || s < 0) {
        showToast("Stock mínimo inválido.", "error");
        return;
      }
      patch.stock_minimo = s;
    }
    if (activo === "si") patch.activo = true;
    if (activo === "no") patch.activo = false;

    if (Object.keys(patch).length === 0) {
      showToast("Elige al menos un campo para actualizar.", "warning");
      return;
    }
    setBusy(true);
    try {
      await onApplied(patch);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,.45)",
        backdropFilter: "blur(4px)",
        zIndex: 1000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        style={{
          background: C.card,
          borderRadius: 14,
          width: "min(480px, 95vw)",
          maxHeight: "90vh",
          overflowY: "auto",
          padding: 24,
          boxShadow: "0 20px 60px rgba(15,45,110,.15)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <h3 style={{ margin: 0, color: C.text, fontSize: 16, fontWeight: 800 }}>✏️ Edición en lote</h3>
          <button type="button" disabled={busy} onClick={onClose} style={{ background: "none", border: "none", color: C.textMid, fontSize: 20, cursor: busy ? "default" : "pointer" }}>
            ✕
          </button>
        </div>
        <p style={{ margin: "0 0 16px", color: C.textMid, fontSize: 12, lineHeight: 1.5 }}>
          Se aplicará a <strong style={{ color: C.text }}>{count}</strong> producto(s). Solo completa los campos que quieras cambiar; el resto se mantiene igual en cada producto.
        </p>
        <div style={{ display: "grid", gap: 12 }}>
          <div>
            <label style={labelStyle}>Categoría</label>
            <select value={categoria} onChange={(e) => setCategoria(e.target.value)} style={inputStyle}>
              <option value="">— Sin cambiar —</option>
              {CATEGORIAS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Tipo</label>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={inputStyle}>
              <option value="">— Sin cambiar —</option>
              <option value="generico">Genérico</option>
              <option value="marca">Patente</option>
            </select>
          </div>
          <div>
            <label style={labelStyle}>Descuento % (sobre precio de lista)</label>
            <input value={descuento} onChange={(e) => setDescuento(e.target.value)} placeholder="Ej. 15 (vacío = no cambiar)" style={inputStyle} inputMode="decimal" />
          </div>
          <div>
            <label style={labelStyle}>Stock mínimo</label>
            <input value={stockMin} onChange={(e) => setStockMin(e.target.value)} placeholder="Vacío = no cambiar" style={inputStyle} inputMode="numeric" />
          </div>
          <div>
            <label style={labelStyle}>Estado en catálogo</label>
            <select value={activo} onChange={(e) => setActivo(e.target.value)} style={inputStyle}>
              <option value="">— Sin cambiar —</option>
              <option value="si">Activar</option>
              <option value="no">Desactivar (ocultar)</option>
            </select>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
          <button type="button" disabled={busy} onClick={onClose} style={{ ...btnSecondary, flex: 1, minWidth: 120 }}>
            Cancelar
          </button>
          <button type="button" disabled={busy} onClick={aplicar} style={{ ...btnPrimary, flex: 1, minWidth: 120, opacity: busy ? 0.7 : 1 }}>
            {busy ? "Aplicando…" : `Aplicar a ${count}`}
          </button>
        </div>
      </div>
    </div>
  );
}

function renderInventarioColumnCell(colId, ctx) {
  const {
    C,
    BRAND: BR,
    p,
    fotoCatalogoDe,
    stickyRowBg,
    inlineCellProps,
    invColWidthStyle,
    inventarioStickyStyleFor,
    abrirEdicionProducto,
    setModalLotes,
    liquidar,
    desactivar,
    reactivar,
    eliminarUno,
    btnSecondary,
    bajo,
    cubierto,
    inact,
    mgn,
    mgnRecargo,
    mgnCol,
    marcaDisp,
    nombreTabla,
    detalleNombre,
    presDisp,
    presInferida,
    provDisp,
    principioLine,
    dosisLine,
    cbDisp,
    sinCb,
    proxCad,
    dias,
    nearCad,
    estadoAgot,
    coberturaInfo,
    onAbrirProductoId,
    onMarcarResurtir,
    modoConsulta: modoConsultaCtx,
  } = ctx;

  const sticky = (extra = {}) => inventarioStickyStyleFor(colId, { header: false, bg: stickyRowBg, ...extra });
  const w = (id) => invColWidthStyle(id);
  const {
    inlineEdit,
    inlineSaving,
    selectionMode,
    inputStyle,
    onStart,
    onDraft,
    onCommit,
    onCancel,
    onQuitarCad,
  } = inlineCellProps;

  // La miniatura sigue a la ficha. Sin imagen_url no se usa la galería suelta.
  const fotoMiniatura = productoTieneFotoInventario(p)
    ? (String(p.imagen_url || "").trim() || fotoCatalogoDe?.(p.id) || "")
    : "";

  switch (colId) {
    case "foto":
      return (
        <td
          key={colId}
          style={{
            padding: INV_COMPACT_CELL_PAD,
            borderBottom: `1px solid ${C.border}`,
            verticalAlign: "middle",
            cursor: "pointer",
            ...sticky(),
          }}
          title="Clic para editar foto y más campos"
          onClick={() => abrirEdicionProducto(p)}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 4,
              background: fotoMiniatura ? `url(${fotoMiniatura}) center/cover` : C.bg,
              border: `1px solid ${C.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
            }}
          >
            {!fotoMiniatura ? "📷" : null}
          </div>
        </td>
      );
    case "acciones":
      return (
        <td
          key={colId}
          style={{
            padding: INV_COMPACT_CELL_PAD,
            borderBottom: `1px solid ${C.border}`,
            whiteSpace: "nowrap",
            verticalAlign: "middle",
            background: stickyRowBg,
            ...w("acciones"),
            ...sticky(),
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "nowrap", overflow: "hidden", maxWidth: "100%" }}>
          <button
            type="button"
            onClick={() => abrirEdicionProducto(p)}
            style={{
              ...INV_ICON_BTN,
              background: C.blueDim,
              border: `1px solid ${C.blue}30`,
              color: C.blue,
            }}
            title="Editar"
          >
            ✏️
          </button>
          <button
            type="button"
            onClick={() => setModalLotes(p)}
            style={{
              ...INV_ICON_BTN,
              background: "#f1f5f9",
              border: `1px solid ${C.border}`,
              color: C.textMid,
              fontSize: 10,
            }}
            title="Lotes"
          >
            📦{(p.lotes_activos || []).length}
          </button>
          {p.min_caducidad_lotes && esPorCaducar(diasParaCaducar(p.min_caducidad_lotes)) && (
            <button
              type="button"
              onClick={() => liquidar(p)}
              style={{ ...INV_ICON_BTN, ...btnSecondary, color: C.red, borderColor: C.red, background: C.redDim }}
              title="Liquidar"
            >
              🏷️
            </button>
          )}
          {p.activo ? (
            <>
              <button
                type="button"
                onClick={() => desactivar(p.id)}
                title="Desactivar (ocultar)"
                style={{ ...INV_ICON_BTN, background: C.redDim, border: `1px solid ${C.red}30`, color: C.red }}
              >
                🔴
              </button>
              <button
                type="button"
                onClick={() => eliminarUno(p)}
                title="Eliminar del catálogo"
                style={{ ...INV_ICON_BTN, background: C.redDim, border: `1px solid ${C.red}50`, color: C.red }}
              >
                🗑️
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => reactivar(p.id)}
              style={{ ...INV_ICON_BTN, background: C.greenDim, border: `1px solid ${C.green}30`, color: C.green }}
              title="Reactivar"
            >
              ✅
            </button>
          )}
          </div>
        </td>
      );
    case "skuFarmaCapital":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="sku"
          value={p.sku || ""}
          mono
          display={<span style={tdEllipsisStyle}>{p.sku || "—"}</span>}
          tdStyle={{
            padding: "6px 8px 6px 6px",
            color: C.textMid,
            borderBottom: `1px solid ${C.border}`,
            fontFamily: "ui-monospace,Menlo,monospace",
            fontSize: 11,
            textAlign: "left",
            verticalAlign: "middle",
            background: stickyRowBg,
            ...w("skuFarmaCapital"),
            ...sticky(),
          }}
        />
      );
    case "codigoBarras":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="codigo_barras"
          value={p.codigo_barras || ""}
          mono
          display={
            sinCb ? (
              <span style={{ color: C.blue, fontWeight: 700, fontSize: 10 }}>+ Agregar código</span>
            ) : (
              <span style={{ fontFamily: "ui-monospace,Menlo,monospace", fontSize: 11, color: C.textMid, ...tdEllipsisStyle }} title={cbDisp}>
                {cbDisp}
              </span>
            )
          }
          tdStyle={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, verticalAlign: "middle", background: stickyRowBg, ...w("codigoBarras") }}
          readOnly={false}
        />
      );
    case "nombre": {
      const sustLine = (coberturaInfo?.sustitutos || []).filter((s) => s.relacion !== "ninguna");
      const topSust = sustLine.slice(0, 2);
      const extraSust = Math.max(0, sustLine.length - 2);
      const sinSustancia = !claveSustancia(p);
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="nombre"
          value={p.nombre || ""}
          display={
            <span style={{ display: "block", minWidth: 0 }}>
              <span
                style={{ ...tdEllipsisStyle, whiteSpace: "normal", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontWeight: 600, color: inact ? C.textDim : C.text }}
                title={nombreTabla}
              >
                {nombreTabla}
              </span>
              {detalleNombre ? (
                <span style={{ display: "block", marginTop: 2, fontSize: 10, fontWeight: 600, color: C.textDim, ...tdEllipsisStyle }} title={detalleNombre}>
                  {detalleNombre}
                </span>
              ) : null}
              {sinSustancia && estadoAgot ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); if (!modoConsultaCtx) abrirEdicionProducto(p); }}
                  style={{
                    marginTop: 4, padding: "2px 8px", borderRadius: 6, border: "none", cursor: modoConsultaCtx ? "default" : "pointer",
                    background: "#e2e8f0", color: "#475569", fontSize: 10, fontWeight: 700,
                  }}
                  title={modoConsultaCtx ? "Sin principio activo" : "Editar ficha para cargar sustancia"}
                >
                  sin sustancia
                </button>
              ) : null}
              {topSust.length > 0 && (estadoAgot === "cubierto" || coberturaInfo?.nivel === "otra_dosis") ? (
                <div style={{ marginTop: 4, fontSize: 10, color: C.textMid, lineHeight: 1.35 }}>
                  🔁 Hay:{" "}
                  {topSust.map((s, i) => (
                    <span key={s.id}>
                      {i > 0 ? " · " : null}
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onAbrirProductoId?.(s.id); }}
                        style={{ background: "none", border: "none", padding: 0, color: C.blue, fontWeight: 700, cursor: "pointer", fontSize: 10 }}
                      >
                        {s.nombre} ({s.piezas})
                      </button>
                    </span>
                  ))}
                  {extraSust > 0 ? ` y ${extraSust} más` : ""}
                </div>
              ) : null}
              {!modoConsultaCtx && estadoAgot === "comprar" ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onMarcarResurtir?.(p, { no_resurtir: true, siempre_tener: null }); }}
                  style={{ marginTop: 4, padding: "2px 8px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.card, color: C.textMid, fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                >
                  No resurtir
                </button>
              ) : null}
              {!modoConsultaCtx && estadoAgot === "no_resurtir" ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onMarcarResurtir?.(p, { no_resurtir: false, siempre_tener: null }); }}
                  style={{ marginTop: 4, padding: "2px 8px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.card, color: C.textMid, fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                >
                  Volver a resurtir
                </button>
              ) : null}
              {!modoConsultaCtx && estadoAgot === "cubierto" ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onMarcarResurtir?.(p, { no_resurtir: null, siempre_tener: true }); }}
                  style={{ marginTop: 4, padding: "2px 8px", borderRadius: 6, border: `1px solid ${C.amber}55`, background: C.amberDim, color: C.amber, fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                >
                  Siempre tener
                </button>
              ) : null}
              {!modoConsultaCtx && p.siempre_tener && estadoAgot === "comprar" ? (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onMarcarResurtir?.(p, { no_resurtir: null, siempre_tener: false }); }}
                  style={{ marginTop: 4, marginLeft: 4, padding: "2px 8px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.card, color: C.textMid, fontSize: 10, fontWeight: 700, cursor: "pointer" }}
                >
                  Quitar siempre tener
                </button>
              ) : null}
            </span>
          }
          tdStyle={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, verticalAlign: "middle", background: stickyRowBg, ...w("nombre"), ...sticky() }}
        />
      );
    }
    case "marca":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="marca"
          value={p.marca || ""}
          display={<span style={tdEllipsisStyle}>{marcaDisp || "—"}</span>}
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("marca") }}
        />
      );
    case "presentacion":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="presentacion"
          value={p.presentacion || presInferida || ""}
          display={<span style={tdEllipsisStyle}>{presDisp}</span>}
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("presentacion") }}
        />
      );
    case "principio":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="principio"
          value={p.principio_activo || lineaPrincipioQuimicoTabla(p) || ""}
          display={
            <>
              <span style={{ ...tdEllipsisStyle, display: "block" }}>{principioLine || "—"}</span>
              {dosisLine ? <span style={{ display: "block", fontSize: 10, color: C.textDim, marginTop: 2 }}>{dosisLine}</span> : null}
            </>
          }
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("principio") }}
        />
      );
    case "ubicacion":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="ubicacion"
          value={p.ubicacion_texto || ""}
          display={<span style={{ fontSize: 11, fontWeight: 700, color: p.ubicacion_texto ? C.blue : C.textDim }}>{p.ubicacion_texto || "Sin ubicación"}</span>}
          tdStyle={{ padding: "8px 12px", color: C.text, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("ubicacion") }}
        />
      );
    case "categoria":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="categoria"
          value={p.categoria || "Otro"}
          type="select"
          options={opcionesCategoriaSelect(p.categoria || "Otro")}
          display={p.categoria}
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("categoria") }}
        />
      );
    case "tipo":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="tipo"
          value={p.tipo || "generico"}
          type="select"
          options={[{ value: "generico", label: "Genérico" }, { value: "marca", label: "Patente" }]}
          display={
            <span style={{ padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700, background: p.tipo === "marca" ? "#9d6fff18" : C.blueDim, color: p.tipo === "marca" ? "#9d6fff" : C.blue }}>
              {p.tipo === "marca" || p.tipo === "patente" ? "Patente" : "Genérico"}
            </span>
          }
          tdStyle={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("tipo") }}
        />
      );
    case "proveedor":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="proveedor"
          value={p.proveedor || ""}
          display={<span style={tdEllipsisStyle}>{provDisp || "—"}</span>}
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("proveedor") }}
        />
      );
    case "stock":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="stock"
          value={String(stockVisibleInventario(p))}
          type="number"
          display={<span style={{ fontWeight: 700, color: bajo ? C.amber : cubierto ? C.textMid : C.green }}>{stockVisibleInventario(p)}{(Number(p.stock_unidades) > 0 || Number(p.stock_blisters) > 0) ? ` · abierta ${Number(p.stock_unidades) || 0} pzas` : ""}</span>}
          tdStyle={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("stock") }}
        />
      );
    case "min":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="min"
          value={String(p.stock_minimo ?? 0)}
          type="number"
          display={p.stock_minimo ?? 0}
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("min") }}
        />
      );
    case "precio":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="precio"
          value={String(parseFloat(p.precio || 0))}
          type="number"
          step={PASO_PRECIO_VENTA}
          min="0"
          display={
            productoSinPrecioVenta(p) ? (
              <span style={{ color: C.red, fontWeight: 700, fontSize: 10 }}>No vendible</span>
            ) : (
              fmtPrecioInventario(p.precio)
            )
          }
          tdStyle={{ padding: "8px 12px", color: C.text, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("precio") }}
        />
      );
    case "costo":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="costo"
          value={String(parseFloat(p.costo || 0))}
          type="number"
          display={`$${parseFloat(p.costo || 0).toFixed(2)}`}
          tdStyle={{ padding: "8px 12px", color: C.textMid, borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("costo") }}
        />
      );
    case "margen": {
      const audit = auditarMargenProducto(p);
      const recargo = ctx.mgnRecargo;
      return (
        <td key={colId} style={{ padding: "8px 12px", fontWeight: 700, borderBottom: `1px solid ${C.border}`, color: mgnCol, background: stickyRowBg, ...w("margen") }}>
          {mgn}
          {recargo && recargo !== "—" ? (
            <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.8 }}>+{recargo} costo</div>
          ) : null}
          {audit.accion === "bajar" && audit.sugerido != null ? (
            <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.85 }}>sugerido ${audit.sugerido}</div>
          ) : null}
          {audit.accion === "bajo_costo" ? (
            <div style={{ fontSize: 10, fontWeight: 600, opacity: 0.85 }}>bajo costo</div>
          ) : null}
        </td>
      );
    }
    case "cad": {
      const loteRef = resolverLoteCaducidadProducto(p);
      const puedeCad = true;
      const isEditingCad = inlineEdit?.productId === p.id && inlineEdit?.field === "cad";
      const tdCad = {
        padding: "8px 12px",
        borderBottom: `1px solid ${C.border}`,
        whiteSpace: "nowrap",
        background: stickyRowBg,
        ...w("cad"),
      };
      if (isEditingCad) {
        const cadMeta = inlineEdit.meta || {};
        const puedeQuitar = Boolean(inlineEdit.draft || loteRef?.fecha_caducidad);
        return (
          <td style={tdCad}>
            <div style={{ display: "flex", gap: 4, alignItems: "center", flexWrap: "nowrap" }}>
              <input
                type="date"
                autoFocus
                disabled={inlineSaving}
                value={inlineEdit.draft}
                onChange={(e) => onDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    onCommit();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    onCancel();
                  }
                }}
                onBlur={() => {
                  if (!inlineSaving) onCommit();
                }}
                style={{
                  ...inputStyle,
                  flex: 1,
                  minWidth: 0,
                  padding: "4px 6px",
                  fontSize: 11,
                  boxSizing: "border-box",
                }}
              />
              {puedeQuitar ? (
                <button
                  type="button"
                  title="Quitar fecha de caducidad"
                  disabled={inlineSaving}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onQuitarCad?.(p.id, cadMeta)}
                  style={{
                    padding: "2px 7px",
                    borderRadius: 6,
                    border: `1px solid ${C.red}`,
                    background: "#fff",
                    color: C.red,
                    fontWeight: 700,
                    fontSize: 12,
                    lineHeight: 1.2,
                    cursor: inlineSaving ? "not-allowed" : "pointer",
                    flexShrink: 0,
                  }}
                >
                  ×
                </button>
              ) : null}
            </div>
          </td>
        );
      }
      const multiLotes = (p.lotes_activos || []).length > 1;
      return (
        <td
          key={colId}
          style={{
            ...tdCad,
            cursor: selectionMode || !puedeCad ? "default" : "pointer",
          }}
          title={
            !loteRef
              ? (p.stock ?? 0) > 0
                ? `Stock ${p.stock} sin lote PEPS — clic para asignar caducidad (crea lote sin sumar unidades)`
                : "Sin lote — clic para asignar caducidad (lote de referencia 0 pza.)"
              : `${loteRef.fecha_caducidad || "Sin fecha"} · Lote ${loteRef.numero_lote || "—"}${
                  multiLotes ? " (más próximo; otros en 📦 Lotes)" : ""
                } · Clic para editar`
          }
          onClick={(e) => {
            e.stopPropagation();
            if (selectionMode || !puedeCad) return;
            onStart(p.id, "cad", loteRef?.fecha_caducidad || "", { loteId: loteRef?.id ?? null });
          }}
          onMouseEnter={(e) => {
            if (!selectionMode && puedeCad) e.currentTarget.style.background = "#eff6ff";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = stickyRowBg;
          }}
        >
          {proxCad ? (
            <span style={{ color: nearCad ? C.red : dias !== null && dias <= 60 ? C.amber : C.textMid, fontWeight: nearCad ? 700 : 500, fontSize: 11 }}>
              {dias !== null && dias < 0 ? "Vencido" : formatCaducidadMesAnio(proxCad)}
            </span>
          ) : loteRef ? (
              <span style={{ color: C.amber, fontWeight: 600, fontSize: 11 }}>Sin fecha</span>
            ) : (p.stock ?? 0) > 0 ? (
              <span style={{ color: C.blue, fontWeight: 600, fontSize: 11 }}>+ Cad.</span>
            ) : (
              "—"
            )}
        </td>
      );
    }
    case "agot":
      return (
        <td key={colId} style={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("agot") }}>
          {(() => {
            if (!p.stock || !p.stock_minimo) return "—";
            const ventaDiaria = Math.max(p.stock_minimo * 0.15, 0.5);
            const diasAgot = Math.floor(p.stock / ventaDiaria);
            const col = diasAgot < 7 ? C.red : diasAgot < 15 ? C.amber : C.green;
            return <span style={{ color: col, fontWeight: 700, fontSize: 11 }}>~{diasAgot}d</span>;
          })()}
        </td>
      );
    case "desc":
      return (
        <InventarioEditableCell
          key={colId}
          {...inlineCellProps}
          productId={p.id}
          field="desc"
          value={String(p.descuento_pct ?? 0)}
          type="number"
          display={p.descuento_pct > 0 ? <span style={{ color: C.amber, fontWeight: 700 }}>{p.descuento_pct}%</span> : "—"}
          tdStyle={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("desc") }}
        />
      );
    case "estado":
      return (
        <td key={colId} style={{ padding: "8px 12px", borderBottom: `1px solid ${C.border}`, background: stickyRowBg, ...w("estado") }}>
          <span style={{ padding: "2px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700, background: p.activo ? C.greenDim : C.redDim, color: p.activo ? C.green : C.red }}>
            {p.activo ? "Activo" : "Inactivo"}
          </span>
        </td>
      );
    default:
      return null;
  }
}

const INV_COLS_OCULTAS_CONSULTA = ["costo", "margen", "acciones", "precio", "desc"];

export default function InventarioModule({ modoConsulta = false, conTabsHub = true, onIrARecibir, onIrAReabasto }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnOutline = mkBtnOutline(C);
  const btnGreen = mkBtnGreen(C);
  const btnSecondary = mkBtnSecondary(C);
  const isMobileInv = useMediaQuery("(max-width: 768px)");
  const tarjetasInv = useMediaQuery("(max-width: 760px)");
  /** Foto principal del catálogo para los productos sin imagen_url propia. */
  const fotoCatalogoDe = useImagenesPrincipales();
  const [productos,       setProductos]       = useState([]);
  const [loading,         setLoading]         = useState(true);
  const [busqueda,        setBusqueda]        = useState("");
  const [buscarFocusNonce, setBuscarFocusNonce] = useState(0);
  const [verInactivos,    setVerInactivos]    = useState(false);
  /** Suplementos y dermatología (vitrina). Apagados: no distorsionan el medicamento del anaquel. */
  const [mostrarVitrina, setMostrarVitrina] = useState(() => leerMostrarVitrina(
    typeof localStorage !== "undefined" ? localStorage : null
  ));
  const [filtroCategorias, setFiltroCategorias] = useState([]);
  const [filtroAlerta,    setFiltroAlerta]    = useState("todos");
  /** Subfiltro de Agotados: comprar | cubierto | nunca_surtido | no_resurtir */
  const [filtroAgotadoSub, setFiltroAgotadoSub] = useState("comprar");
  const [senalesCompra, setSenalesCompra] = useState(null);
  const senalesCompraRef = useRef(null);
  const [modal,           setModal]           = useState(null);
  const [modalRecibir,    setModalRecibir]    = useState(false);
  const [recibirPresetId, setRecibirPresetId] = useState(null);
  const [modalImportar,   setModalImportar]   = useState(false);
  const [importando,      setImportando]      = useState(false);
  /** Progreso durante confirmarImport (RPC en lotes). */
  const [importProgress,  setImportProgress]  = useState(null);
  /** Si true: solo `create`; filas con SKU ya en catálogo se omiten (no actualiza). */
  const [importCsvSoloNuevos, setImportCsvSoloNuevos] = useState(false);
  const [importResult,    setImportResult]    = useState(null);
  const [paginaInv, setPaginaInv] = useState(1);
  const [modalLotes, setModalLotes] = useState(null);
  const [loteCadSaving, setLoteCadSaving] = useState(null);
  const [modalBulkImages, setModalBulkImages] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [modalBulkEdit, setModalBulkEdit] = useState(false);
  const [showColumnSizer, setShowColumnSizer] = useState(false);
  const [colOrder, setColOrder] = useState(loadInvColumnOrder);
  const colOrderVisible = useMemo(
    () => (modoConsulta ? colOrder.filter((id) => !INV_COLS_OCULTAS_CONSULTA.includes(id)) : colOrder),
    [colOrder, modoConsulta]
  );
  const [colDragId, setColDragId] = useState(null);
  const [colWidths, setColWidths] = useState(() => {
    try {
      const raw = JSON.parse(localStorage.getItem("farmacapital_inv_col_widths") || "{}");
      const merged = { ...INV_COL_WIDTHS_DEFAULT, ...raw };
      // El default viejo (118+) dejaba un hueco entre el basurero y el SKU.
      if (!raw.acciones || Number(raw.acciones) >= 118) merged.acciones = INV_COL_WIDTHS_DEFAULT.acciones;
      return merged;
    } catch {
      return { ...INV_COL_WIDTHS_DEFAULT };
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("farmacapital_inv_col_widths", JSON.stringify(colWidths));
    } catch {
      /* noop */
    }
  }, [colWidths]);

  useEffect(() => {
    try {
      localStorage.setItem("farmacapital_inv_col_order", JSON.stringify(colOrder));
    } catch {
      /* noop */
    }
  }, [colOrder]);

  const tableRef = useRef(null);
  const [measuredStickyWidths, setMeasuredStickyWidths] = useState(null);
  const tablePixelWidth = useMemo(
    () => invTablePixelWidth(colOrderVisible, colWidths, { hasCheckbox: !modoConsulta }),
    [colOrderVisible, colWidths, modoConsulta]
  );

  const inventarioStickyStyleFor = useCallback(
    (colId, opts) => inventarioStickyStyle(colId, colOrderVisible, colWidths, {
      ...opts,
      hasCheckbox: !modoConsulta,
      measuredWidths: measuredStickyWidths,
    }),
    [colOrderVisible, colWidths, modoConsulta, measuredStickyWidths]
  );

  const invColWidthStyle = useCallback(
    (id) => {
      const w = invColumnPixelWidth(id, colWidths);
      return { width: w, minWidth: w, maxWidth: w, boxSizing: "border-box", overflow: "hidden" };
    },
    [colWidths]
  );

  useLayoutEffect(() => {
    if (loading) return;
    const table = tableRef.current;
    if (!table) return;
    const next = {};
    table.querySelectorAll("thead [data-inv-col]").forEach((el) => {
      const id = el.getAttribute("data-inv-col");
      if (!id) return;
      next[id] = el.offsetWidth;
    });
    if (!Object.keys(next).length) return;
    setMeasuredStickyWidths((prev) => (stickyWidthsEqual(prev, next) ? prev : next));
  }, [colOrderVisible, colWidths, modoConsulta, loading, tablePixelWidth]);

  const headerSelectAllRef = useRef(null);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const clearSelection = useCallback(() => setSelectedIds([]), []);
  const toggleSelectId = useCallback((id) => {
    setInlineEdit(null);
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }, []);

  // N8: Resetear página al cambiar filtros
  useEffect(()=>{ setPaginaInv(1); },[filtroCategorias,filtroAlerta,busqueda,verInactivos,mostrarVitrina]);
  useEffect(()=>{ clearSelection(); },[filtroCategorias,filtroAlerta,busqueda,verInactivos,mostrarVitrina,clearSelection]);

  const alternarVitrina = useCallback(() => {
    setMostrarVitrina((v) => {
      const next = !v;
      guardarMostrarVitrina(typeof localStorage !== "undefined" ? localStorage : null, next);
      return next;
    });
  }, []);
  const INV_POR_PAG = 50;

  const procesarArchivo = (file) => {
    const reader = new FileReader();
    reader.onload = e => {
      const texto = e.target.result;
      const result = parsearCSV(texto);
      if(!result.ok && result.rows.length===0){
        setImportResult({error: result.msg||"No se pudieron leer productos del archivo. Verifica el formato."});
      } else {
        setImportResult(result);
      }
    };
    reader.onerror = () => setImportResult({error:"Error al leer el archivo."});
    reader.readAsText(file, "UTF-8");
  };

  /** Varias RPC en paralelo; secuencial era ~550× RTT y parecía “colgado”. */
  const IMPORT_RPC_CONCURRENCY = 8;
  const IMPORT_SKU_LOOKUP_CHUNK = 120;

  const confirmarImport = async () => {
    if (!importResult?.rows?.length) return;
    const rows = importResult.rows;
    const total = rows.length;
    setImportando(true);
    setImportProgress({ cur: 0, total });
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      setImportando(false);
      setImportProgress(null);
      showToast("Sesión expirada.", "error");
      return;
    }

    /** SKU / código de barras → id para filas que ya existen. */
    const skuList = [...new Set(rows.map((r) => (r.sku || "").trim()).filter(Boolean))];
    const cbList = [...new Set(rows.map((r) => (r.codigo_barras || "").trim()).filter(Boolean))];
    const skuToId = new Map();
    const cbToId = new Map();
    try {
      for (let s = 0; s < skuList.length; s += IMPORT_SKU_LOOKUP_CHUNK) {
        const chunk = skuList.slice(s, s + IMPORT_SKU_LOOKUP_CHUNK);
        const { data, error: qErr } = await supabase
          .from("productos")
          .select("id, sku")
          .in("sku", chunk);
        if (qErr) {
          console.error("Import: lookup SKU", qErr);
          showToast(`No se pudo consultar productos existentes: ${qErr.message}`, "error");
          setImportando(false);
          setImportProgress(null);
          return;
        }
        for (const p of data || []) {
          if (p.sku) skuToId.set(String(p.sku).trim(), p.id);
        }
      }
      for (let s = 0; s < cbList.length; s += IMPORT_SKU_LOOKUP_CHUNK) {
        const chunk = cbList.slice(s, s + IMPORT_SKU_LOOKUP_CHUNK);
        const { data, error: qErr } = await supabase
          .from("productos")
          .select("id, codigo_barras")
          .in("codigo_barras", chunk);
        if (qErr) {
          console.error("Import: lookup código de barras", qErr);
          showToast(`No se pudo consultar códigos de barras: ${qErr.message}`, "error");
          setImportando(false);
          setImportProgress(null);
          return;
        }
        for (const p of data || []) {
          if (p.codigo_barras) cbToId.set(String(p.codigo_barras).trim(), p.id);
        }
      }
    } catch (e) {
      console.error(e);
      showToast("Error al preparar importación.", "error");
      setImportando(false);
      setImportProgress(null);
      return;
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;
    let err = 0;
    try {
      const runRow = async (row) => {
        const {
          stock,
          lote,
          fecha_caducidad,
          costo,
          codigo_barras,
          marca_comercial,
          principio_activo,
          concentracion,
          presentacion,
          contenido_caja,
          linea_comercial,
          grupo_farmacologico,
          jerarquia,
          sku_casa_saba,
          stock_maximo,
          notas,
          ...resto
        } = row;
        const skuKey = (resto.sku || "").trim();
        const cbKey = (codigo_barras || "").trim();
        const existingId = skuKey ? skuToId.get(skuKey) : (cbKey ? cbToId.get(cbKey) : null);
        const cbNorm = cbKey || null;
        const extrasPatch = {
          marca_comercial: marca_comercial || null,
          marca: marca_comercial || null,
          principio_activo: principio_activo || null,
          concentracion: concentracion || null,
          presentacion: presentacion || null,
          contenido_caja: contenido_caja || null,
          linea_comercial: linea_comercial || null,
          grupo_farmacologico: grupo_farmacologico || null,
          jerarquia: jerarquia || null,
          sku_casa_saba: sku_casa_saba || null,
          stock_maximo: Number.isFinite(Number(stock_maximo)) ? Number(stock_maximo) : null,
          notas: notas || null,
        };

        if (existingId && importCsvSoloNuevos) {
          return "skip";
        }

        if (existingId) {
          const patch = {
            nombre: resto.nombre,
            sku: skuKey || null,
            codigo_barras: cbNorm,
            categoria: resto.categoria,
            tipo: resto.tipo,
            precio: resto.precio,
            costo: costo != null && costo !== "" ? Number(costo) : null,
            stock_minimo: resto.stock_minimo,
            descuento_pct: resto.descuento_pct,
            activo: resto.activo !== false,
            ...extrasPatch,
          };
          const { error: edErr } = await supabase.rpc("admin_editar_producto", {
            p_session_token: tok,
            p_producto_id: existingId,
            p_patch: patchProductoSinColumnaProveedor(patch),
          });
          if (edErr) {
            console.error("Import actualizar:", edErr);
            return "err";
          }
          if (resto.proveedor) {
            const { error: provErr } = await rpcGuardarProveedorProducto(tok, existingId, resto.proveedor);
            if (provErr) {
              console.error("Import proveedor:", provErr);
              return "err";
            }
          }
          const stockNum = parseInt(stock, 10) || 0;
          if (stockNum > 0) {
            const { error: recvErr } = await supabase.rpc("receive_merchandise_secure", {
              p_session_token: tok,
              p_producto_id: existingId,
              p_cantidad: stockNum,
              p_numero_lote: lote || null,
              p_fecha_caducidad: fecha_caducidad || null,
              p_costo_unitario: costo != null && costo !== "" ? Number(costo) : null,
              p_proveedor: resto.proveedor || null,
            });
            if (recvErr) {
              console.error("Import recepción:", recvErr);
              return "err";
            }
          }
          return "upd";
        }

        const { data: respCreacion, error: rpcErr } = await supabase.rpc("create_producto_secure", {
          p_session_token: tok,
          p_producto_data: patchProductoSinColumnaProveedor({ ...resto, codigo_barras: cbNorm, costo: costo ?? null, ...extrasPatch }),
          p_cantidad_inicial: stock || 0,
          p_numero_lote: lote || null,
          p_fecha_caducidad: fecha_caducidad || null,
          p_costo_unitario: costo ?? null,
        });
        if (rpcErr) {
          console.error("Import alta:", rpcErr);
          return "err";
        }
        const newId = productoIdDesdeCreateRpc(respCreacion);
        if (newId != null) {
          if (resto.proveedor) {
            const { error: provErr } = await rpcGuardarProveedorProducto(tok, newId, resto.proveedor);
            if (provErr) {
              console.error("Import alta (proveedor):", provErr);
              return "err";
            }
          }
          const { error: metaErr } = await supabase.rpc("admin_editar_producto", {
            p_session_token: tok,
            p_producto_id: newId,
            p_patch: extrasPatch,
          });
          if (metaErr) {
            console.error("Import alta (campos extendidos):", metaErr);
            return "err";
          }
        }
        return "new";
      };

      for (let i = 0; i < rows.length; i += IMPORT_RPC_CONCURRENCY) {
        const slice = rows.slice(i, i + IMPORT_RPC_CONCURRENCY);
        const outcomes = await Promise.all(slice.map((row) => runRow(row)));
        for (const o of outcomes) {
          if (o === "new") created++;
          else if (o === "upd") updated++;
          else if (o === "skip") skipped++;
          else err++;
        }
        const cur = Math.min(i + slice.length, total);
        setImportProgress({ cur, total });
      }
    } finally {
      setImportando(false);
      setImportProgress(null);
      setModalImportar(false);
      setImportResult(null);
      await fetchProductos();
      avisarCatalogoCambio({ origen: "inventario-import" });
      if (err > 0) {
        const tail = importCsvSoloNuevos ? ` · ${skipped} omitidos` : "";
        showToast(
          `Listo: ${created} nuevos${importCsvSoloNuevos ? "" : `, ${updated} actualizados`}.${tail} · ${err} error(es). Revisa la consola.`,
          "warning"
        );
      } else if (importCsvSoloNuevos) {
        showToast(
          `✅ ${created} producto(s) nuevo(s). ${skipped} fila(s) con SKU FarmaCapital ya en catálogo (omitidas).`,
          created > 0 ? "success" : "info"
        );
      } else if (updated > 0 && created === 0) {
        showToast(`✅ ${updated} productos actualizados desde CSV (ya existían por SKU FarmaCapital)`, "success");
      } else if (created > 0 && updated === 0) {
        showToast(`✅ ${created} productos dados de alta`, "success");
      } else {
        showToast(`✅ ${created} nuevos · ${updated} actualizados`, "success");
      }
    }
  };

  const liquidar = async (prod) => {
    const pct = window.prompt(`¿Qué % de descuento aplicar para liquidar "${prod.nombre}"?\nPrecio actual: $${prod.precio}`, "30");
    if (!pct || isNaN(pct) || parseFloat(pct)<=0 || parseFloat(pct)>=100) return;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { error } = await supabase.rpc("admin_editar_producto", {
      p_session_token: tok,
      p_producto_id: prod.id,
      p_patch: { descuento_pct: parseFloat(pct) },
    });
    if (error) { showToast("Error al liquidar: "+error.message, "error"); return; }
    const precioBase = parseFloat(prod.precio) || 0;
    const conDto = Math.max(0, precioBase * (1 - parseFloat(pct) / 100));
    showToast(`✅ ${prod.nombre} liquidado con ${pct}% desc. · Precio ref. ~$${conDto.toFixed(2)}`, "success");
    fetchProductos();
    avisarCatalogoCambio({ origen: "inventario" });
  };

  const incluirVitrinaConsulta = mostrarVitrina || filtroAlerta === "bajo_pedido";

  const fetchSenalesCompra = useCallback(async (tok) => {
    if (!tok) {
      senalesCompraRef.current = null;
      setSenalesCompra(null);
      return null;
    }
    try {
      const { data, error } = await supabase.rpc("empleado_senales_compra", { p_session_token: tok });
      if (error) throw error;
      const map = data && typeof data === "object" ? data : {};
      senalesCompraRef.current = map;
      setSenalesCompra(map);
      return map;
    } catch (e) {
      console.warn("[Inventario] empleado_senales_compra:", e?.message || e);
      // Mejor mostrar de más que esconder un faltante.
      senalesCompraRef.current = null;
      setSenalesCompra(null);
      return null;
    }
  }, []);

  const fetchProductos = useCallback(async (opts) => {
    const silencioso = !!(opts && typeof opts === "object" && opts.silencioso);
    if (!silencioso) setLoading(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    // Señales de compra van con el catálogo (no en cada render).
    fetchSenalesCompra(tok);
    const stripCosto = (p) => {
      if (!p || typeof p !== "object") return p;
      const next = { ...p };
      delete next.costo;
      if (Array.isArray(next.lotes)) {
        next.lotes = next.lotes.map((l) => {
          if (!l || typeof l !== "object") return l;
          const sl = { ...l };
          delete sl.costo_unitario;
          delete sl.costo;
          return sl;
        });
      }
      return next;
    };

    const traerConsultaVendedor = async () => {
      // El RPC arma el catálogo entero (vitrina incluida). Solo si el interruptor está prendido.
      if (tok && incluirVitrinaConsulta) {
        const { data, error } = await supabase.rpc("empleado_listar_productos_con_lotes_pos", {
          p_session_token: tok,
        });
        if (!error && data != null) {
          const list = Array.isArray(data) ? data : [];
          return { data: list.map(stripCosto), error: null, conLotes: true };
        }
        if (error) console.warn("[Inventario] RPC consulta vendedor:", error.message);
      }
      const filas = [];
      for (let desde = 0; ; desde += PRODUCTOS_POR_PAGINA) {
        let q = supabase
          .from("productos")
          .select("id,nombre,sku,codigo_barras,categoria,stock,stock_minimo,activo,marca,presentacion,principio_activo,forma_farmaceutica,precio,bajo_pedido,tipo")
          .eq("activo", true)
          .order("nombre")
          .order("id");
        if (!incluirVitrinaConsulta) q = aplicarModoCatalogo(q, "anaquel");
        const { data, error } = await q.range(desde, desde + PRODUCTOS_POR_PAGINA - 1);
        if (error) return { data: null, error, conLotes: false };
        filas.push(...(data || []).map(stripCosto));
        if ((data || []).length < PRODUCTOS_POR_PAGINA) break;
      }
      return { data: filas, error: null, conLotes: false };
    };

    const traerTodos = async () => {
      const filas = [];
      for (let desde = 0; ; desde += PRODUCTOS_POR_PAGINA) {
        let q = supabase
          .from("productos")
          .select("*")
          .order("nombre")
          .order("id")
          .range(desde, desde + PRODUCTOS_POR_PAGINA - 1);
        if (!verInactivos) q = q.eq("activo", true);
        if (!incluirVitrinaConsulta) q = aplicarModoCatalogo(q, "anaquel");
        const { data, error } = await q;
        if (error) return { data: null, error };
        filas.push(...(data || []));
        if ((data || []).length < PRODUCTOS_POR_PAGINA) break;
      }
      return { data: filas, error: null };
    };

    if (modoConsulta) {
      const { data, error, conLotes } = await traerConsultaVendedor();
      if (error) {
        if (!silencioso) {
          showToast("No se pudo cargar el inventario: " + error.message, "error");
          setProductos([]);
          setLoading(false);
        }
        return null;
      }
      let lotesByProducto = {};
      if (!conLotes) lotesByProducto = await fetchLotesPorProducto(tok, { omitCosto: true });
      const enriched = (data || []).filter((p) => !esServicio(p)).map((p) => enrichProductoConLotes(p, p.lotes || lotesByProducto[p.id]));
      setProductos(enriched);
      if (!silencioso) setLoading(false);
      return enriched;
    }

    const [{ data, error }, lotesByProducto] = await Promise.all([
      traerTodos(),
      fetchLotesPorProducto(tok, { omitCosto: false }),
    ]);
    if (error) {
      if (!silencioso) {
        showToast("No se pudo cargar el inventario: " + error.message, "error");
        setProductos([]);
        setLoading(false);
      }
      return null;
    }
    const enriched = (data || []).map((p) => enrichProductoConLotes(p, lotesByProducto[p.id]));
    let serviciosExtra = [];
    const { data: serviciosRows, error: serviciosErr } = await supabase
      .from("productos")
      .select("id,sku,nombre,precio,activo,tipo,categoria,descripcion")
      .eq("tipo", "servicio")
      .order("nombre");
    if (!serviciosErr && Array.isArray(serviciosRows)) serviciosExtra = serviciosRows;
    const idsServicio = new Set(serviciosExtra.map((s) => String(s.id)));
    const sinServicio = enriched.filter((p) => !esServicio(p) && !idsServicio.has(String(p.id)));
    const serviciosMerged = serviciosExtra.map((s) => {
      const prev = enriched.find((p) => String(p.id) === String(s.id));
      return prev ? { ...prev, ...s, tipo: "servicio" } : { ...s, tipo: "servicio" };
    });
    const lista = [...sinServicio, ...serviciosMerged];
    setProductos(lista);
    if (!silencioso) setLoading(false);
    return lista;
  }, [verInactivos, modoConsulta, incluirVitrinaConsulta, fetchSenalesCompra]);

  const [aliasVer, setAliasVer] = useState(0);
  useEffect(() => {
    let vivo = true;
    cargarAliasBusqueda(supabase, sessionStorage.getItem("farmacapital_session_token")).then((filas) => {
      if (vivo && filas) setAliasVer((v) => v + 1);
    });
    return () => { vivo = false; };
  }, []);

  const catalogoListoRef = useRef(false);
  useEffect(() => {
    let vivo = true;
    fetchProductos(catalogoListoRef.current ? { silencioso: true } : undefined).finally(() => {
      if (vivo) catalogoListoRef.current = true;
    });
    return () => { vivo = false; };
  }, [fetchProductos]);

  // Tras guardar, el realtime vuelve a pedir TODO el catálogo. Con esto la
  // pantalla que acaba de grabar no espera esa descarga: pinta el renglón y
  // ignora el eco unos segundos. Las otras terminales sí se refrescan.
  const silencioCatalogoRef = useRef(0);
  const edicionInlineAbiertaRef = useRef(false);
  const callarCatalogoLocal = useCallback(() => {
    silencioCatalogoRef.current = Date.now() + 8000;
  }, []);
  const pintarProductoLocal = useCallback((id, patch) => {
    if (id == null || !patch) return;
    setProductos((prev) => prev.map((p) => (
      String(p.id) === String(id) ? { ...p, ...patch } : p
    )));
  }, []);
  useCatalogoVivo(() => {
    if (Date.now() < silencioCatalogoRef.current) return;
    // Mientras la celda está abierta, no bajar todos los lotes: esa lectura
    // se queda con la sesión y el guardado del precio muere por timeout.
    if (edicionInlineAbiertaRef.current) return;
    fetchProductos({ silencioso: true });
  });

  const stockPorIdentidad = useMemo(() => stockVisiblePorIdentidad(productos), [productos]);
  const indiceSust = useMemo(
    () => indiceSustanciaConStock(productos, stockPorIdentidad),
    [productos, stockPorIdentidad],
  );
  const estadoAgotadoPorId = useMemo(() => {
    const m = new Map();
    for (const p of productos || []) {
      const raw = senalesCompra
        ? (senalesCompra[p.id] ?? senalesCompra[String(p.id)])
        : null;
      // Si el RPC falló / aún no llega: [true, 1] para no esconder faltantes.
      const senal = raw || [true, 1];
      const est = estadoAgotado(p, { stockPorIdentidad, indice: indiceSust, senal });
      if (est) m.set(String(p.id), est);
    }
    return m;
  }, [productos, stockPorIdentidad, indiceSust, senalesCompra]);

  // Al escribir en Agotados se busca en las cuatro pastillas: un agotado cubierto
  // por equivalente no debe parecer que "no está agotado".
  const buscaEnTodosAgotados = filtroAlerta === "agotados" && busqueda.trim().length >= 2;

  const poolSinBusqueda = useMemo(() => productos.filter(p => {
    if (!pasaVistaInventario(p, { mostrarVitrina, filtroAlerta })) return false;
    const cat = filtroAlerta === "servicios" ? true : pasaFiltroCategorias(p, filtroCategorias);
    const dias = diasParaCaducar(p.min_caducidad_lotes);
    const cubierto = esCodigoRepetido(p, stockPorIdentidad);
    const piezas = stockParaComprar(p, stockPorIdentidad);
    const estAg = estadoAgotadoPorId.get(String(p.id));
    const alerta =
      filtroAlerta === "todos"            ? true :
      filtroAlerta === "agotados"         ? (buscaEnTodosAgotados ? !!estAg : estAg === filtroAgotadoSub) :
      filtroAlerta === "bajo_stock"       ? (!p.bajo_pedido && !p.no_resurtir && !cubierto && piezas > 0 && piezas <= (p.stock_minimo??0)) :
      filtroAlerta === "bajo_pedido"      ? (p.bajo_pedido === true) :
      filtroAlerta === "por_caducar"      ? esPorCaducar(dias) :
      filtroAlerta === "sin_codigo_barras" ? productoSinCodigoBarras(p) :
      filtroAlerta === "sin_precio" ? productoSinPrecioVenta(p) :
      filtroAlerta === "sin_foto" ? productoSinFoto(p) :
      filtroAlerta === "margen_alto" ? esAlertaMargen(auditarMargenProducto(p)) :
      true;
    return cat && alerta;
  }), [productos, filtroCategorias, filtroAlerta, filtroAgotadoSub, buscaEnTodosAgotados, stockPorIdentidad, mostrarVitrina, estadoAgotadoPorId]);

  const filtradosTodosInv = useMemo(() => {
    const q = busqueda.trim();
    let list;
    if (!q) list = poolSinBusqueda;
    else if (q.length < 2) {
      registrarVocabularioCatalogo(poolSinBusqueda);
      list = poolSinBusqueda.filter((p) => inventarioProductMatchesBusqueda(p, busqueda));
    }
    else {
      list = buscarProductos(poolSinBusqueda, busqueda, {
        modo: "inventario",
        soloActivos: false,
        desempateNombre: true,
      });
    }
    // Por comprar: ventas 90d desc, luego última venta desc.
    if (filtroAlerta === "agotados" && filtroAgotadoSub === "comprar") {
      list = [...list].sort((a, b) => {
        const sa = (senalesCompra?.[a.id] ?? senalesCompra?.[String(a.id)]) || [false, 0, null];
        const sb = (senalesCompra?.[b.id] ?? senalesCompra?.[String(b.id)]) || [false, 0, null];
        const va = Number(sa[1]) || 0;
        const vb = Number(sb[1]) || 0;
        if (vb !== va) return vb - va;
        const da = sa[2] ? String(sa[2]) : "";
        const db = sb[2] ? String(sb[2]) : "";
        return db.localeCompare(da);
      });
    }
    return list;
    // aliasVer: repite la búsqueda cuando llegan los sinónimos (se cargan aparte del catálogo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolSinBusqueda, busqueda, aliasVer, filtroAlerta, filtroAgotadoSub, senalesCompra]);

  const correccionInv = useMemo(
    () => correccionPalabrasBusqueda(poolSinBusqueda, busqueda),
    [poolSinBusqueda, busqueda]
  );
  const filtrados = filtradosTodosInv.slice((paginaInv-1)*INV_POR_PAG, paginaInv*INV_POR_PAG);

  useEffect(() => {
    const el = headerSelectAllRef.current;
    if (!el) return;
    if (filtrados.length === 0) {
      el.indeterminate = false;
      return;
    }
    const all = filtrados.every((p) => selectedSet.has(p.id));
    const some = filtrados.some((p) => selectedSet.has(p.id));
    el.indeterminate = some && !all;
  }, [filtrados, selectedSet]);

  const toggleSelectAllOnPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const pageIds = filtrados.map((p) => p.id);
      const allIn = pageIds.length > 0 && pageIds.every((id) => next.has(id));
      if (allIn) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return [...next];
    });
  };

  const selectAllFiltered = () => {
    setSelectedIds(filtradosTodosInv.map((p) => p.id));
  };

  const catalogoConteo = useMemo(
    () => productos.filter((p) => !esServicio(p) && (
      mostrarVitrina || !esBajoPedido(p) || (Number(p.stock) || 0) > 0
    )),
    [productos, mostrarVitrina]
  );
  const nVitrina = productos.filter((p) => esBajoPedido(p)).length;
  const activos    = catalogoConteo.filter(p => p.activo).length;
  // Agotados = solo lo que hay que comprar (cubiertos / nunca surtidos / no resurtir van en pastillas).
  const conteoAgotados = useMemo(() => {
    const c = { comprar: 0, cubierto: 0, nunca_surtido: 0, no_resurtir: 0 };
    for (const est of estadoAgotadoPorId.values()) {
      if (c[est] != null) c[est] += 1;
    }
    return c;
  }, [estadoAgotadoPorId]);
  const agotadosInv = conteoAgotados.comprar;
  const bajoStock  = productos.filter(p => !esServicio(p) && p.activo && !p.bajo_pedido && !p.no_resurtir && !esCodigoRepetido(p, stockPorIdentidad) && stockParaComprar(p, stockPorIdentidad) > 0 && stockParaComprar(p, stockPorIdentidad) <= (p.stock_minimo??0)).length;
  const nServiciosSalud = productos.filter((p) => esServicio(p)).length;
  const porCaducar = catalogoConteo.filter(p => esPorCaducar(diasParaCaducar(p.min_caducidad_lotes))).length;
  const sinCodigoBarras = catalogoConteo.filter(p => p.activo && productoSinCodigoBarras(p)).length;
  const sinPrecioVenta = catalogoConteo.filter(p => p.activo && productoSinPrecioVenta(p)).length;
  const sinFoto = catalogoConteo.filter(p => p.activo && productoSinFoto(p)).length;
  const margenAlto = catalogoConteo.filter(p => p.activo && esAlertaMargen(auditarMargenProducto(p))).length;
  const inactivos  = catalogoConteo.filter(p => !p.activo).length;

  const abrirEdicionProducto = useCallback((p, { focusBarcode = false } = {}) => {
    setModal({ ...p, _focusBarcode: focusBarcode });
  }, []);

  const abrirProductoPorId = useCallback((id) => {
    const p = productos.find((x) => String(x.id) === String(id));
    if (p) abrirEdicionProducto(p);
  }, [productos, abrirEdicionProducto]);

  const marcarResurtir = useCallback(async (p, { no_resurtir, siempre_tener }) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok || !p?.id) return;
    const prev = { no_resurtir: !!p.no_resurtir, siempre_tener: !!p.siempre_tener };
    const next = {
      no_resurtir: no_resurtir == null ? prev.no_resurtir : !!no_resurtir,
      siempre_tener: siempre_tener == null ? prev.siempre_tener : !!siempre_tener,
    };
    // Las dos marcas se excluyen entre sí (como en el RPC).
    if (next.no_resurtir) next.siempre_tener = false;
    if (next.siempre_tener) next.no_resurtir = false;
    callarCatalogoLocal();
    pintarProductoLocal(p.id, next);
    const deshacer = () => {
      callarCatalogoLocal();
      pintarProductoLocal(p.id, prev);
      showToast("Cambio deshecho", "info");
    };
    try {
      const { data, error } = await supabase.rpc("admin_marcar_resurtir", {
        p_session_token: tok,
        p_producto_id: p.id,
        p_no_resurtir: no_resurtir,
        p_siempre_tener: siempre_tener,
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.error || "No se pudo marcar");
      const label = next.no_resurtir
        ? "Marcado: no resurtir"
        : next.siempre_tener
          ? "Marcado: siempre tener"
          : "Marca quitada";
      showToast(
        <span style={{ display: "inline-flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span>{label}</span>
          <button
            type="button"
            onClick={deshacer}
            style={{
              border: "none", background: "transparent", color: "#1E3ABA",
              fontWeight: 800, fontSize: 12, cursor: "pointer", textDecoration: "underline", padding: 0,
            }}
          >
            Deshacer
          </button>
        </span>,
        "success",
      );
    } catch (e) {
      pintarProductoLocal(p.id, prev);
      showToast(e?.message || "No se pudo marcar", "error");
    }
  }, [callarCatalogoLocal, pintarProductoLocal]);

  const abrirLotesDesdeEdicion = useCallback((p) => {
    if (!p?.id) return;
    setModal(null);
    const fresh = productos.find((x) => x.id === p.id) || p;
    setModalLotes(fresh);
  }, [productos]);

  const abrirRecibirDesdeEdicion = useCallback((p) => {
    if (!p?.id) return;
    setModal(null);
    setRecibirPresetId(p.id);
    setModalRecibir(true);
  }, []);

  const refrescarProductoEnEdicion = useCallback(async () => {
    const enriched = await fetchProductos();
    if (!modal?.id || !enriched) return enriched;
    const fresh = enriched.find((x) => x.id === modal.id);
    if (fresh) setModal((m) => (m?.id === fresh.id ? { ...fresh, _focusBarcode: m._focusBarcode } : m));
    return enriched;
  }, [fetchProductos, modal?.id]);

  const [inlineEdit, setInlineEdit] = useState(null);
  const [inlineSaving, setInlineSaving] = useState(false);
  useEffect(() => {
    edicionInlineAbiertaRef.current = Boolean(inlineEdit) || inlineSaving;
  }, [inlineEdit, inlineSaving]);

  const cancelInlineEdit = useCallback(() => {
    setInlineEdit(null);
  }, []);

  const guardarCampoInline = useCallback(async (product, field, rawDraft, meta = null) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return false;
    }
    const draft = String(rawDraft ?? "").trim();

    if (modoConsulta && field !== "cad" && field !== "codigo_barras") {
      showToast("En este perfil solo puedes corregir código de barras y caducidad.", "error");
      return false;
    }

    if (esServicio(product) && field !== "nombre" && field !== "precio") {
      showToast("Un servicio de salud solo cambia nombre, precio y si está activo.", "warning");
      return false;
    }

    if (field === "cad") {
      const quitar = Boolean(meta?.quitar);
      const fecha = quitar ? null : (draft || null);
      const loteId = meta?.loteId ?? resolverLoteCaducidadProducto(product)?.id ?? null;
      const lote = loteId ? (product.lotes || []).find((l) => l.id === loteId) : null;
      const prev = lote?.fecha_caducidad || null;
      if (!fecha) {
        if (!prev) return true;
        if (!quitar && !window.confirm("¿Quitar la fecha de caducidad de este lote?")) return false;
        const { data: resp, error } = await ejecutarConReintentoTimeout(() =>
          rpcGuardarCaducidadProducto(tok, product.id, null, loteId)
        );
        if (error) {
          showToast(mensajeErrorGuardadoInventario(error), "error");
          return false;
        }
        if (!resp?.success) {
          showToast("No se pudo quitar la caducidad.", "error");
          return false;
        }
        callarCatalogoLocal();
        pintarProductoLocal(product.id, {
          min_caducidad_lotes: null,
          lotes: (product.lotes || []).map((l) => (
            l.id === loteId ? { ...l, fecha_caducidad: null } : l
          )),
        });
        avisarCatalogoCambio({ origen: "inventario" });
        showToast("Fecha de caducidad eliminada", "success");
        return true;
      }
      if (prev === fecha) return true;
      const { data: resp, error } = await ejecutarConReintentoTimeout(() =>
        rpcGuardarCaducidadProducto(tok, product.id, fecha, loteId)
      );
      if (error) {
        showToast(mensajeErrorGuardadoInventario(error), "error");
        return false;
      }
      if (!resp?.success) {
        showToast("No se pudo guardar la caducidad.", "error");
        return false;
      }
      callarCatalogoLocal();
      pintarProductoLocal(product.id, {
        min_caducidad_lotes: fecha,
        lotes: (product.lotes || []).map((l) => (
          l.id === loteId ? { ...l, fecha_caducidad: fecha } : l
        )),
      });
      avisarCatalogoCambio({ origen: "inventario" });
      showToast(
        resp.accion === "crear_referencia"
          ? "Caducidad guardada (lote de referencia, sin stock)"
          : resp.accion === "crear"
            ? `Lote creado (${resp.cantidad ?? product.stock} pza.) con caducidad`
            : "Caducidad actualizada",
        "success"
      );
      return true;
    }

    if (field === "proveedor") {
      const next = draft || null;
      const prev = (product.proveedor || "").trim() || null;
      if ((next || "") === (prev || "")) return true;
      const { data: resp, error } = await ejecutarConReintentoTimeout(() =>
        rpcGuardarProveedorProducto(tok, product.id, next)
      );
      if (error) {
        showToast(
          esTimeoutPostgres(error.message) ? mensajeErrorGuardadoInventario(error) : mensajeErrorProveedor(error),
          "error"
        );
        return false;
      }
      if (resp && resp.success === false) {
        showToast(resp.error || "No se pudo guardar el proveedor.", "error");
        return false;
      }
      callarCatalogoLocal();
      pintarProductoLocal(product.id, { proveedor: next });
      avisarCatalogoCambio({ origen: "inventario" });
      showToast("Proveedor guardado en el lote", "success");
      return true;
    }

    if (field === "stock") {
      const n = parseInt(draft, 10);
      if (Number.isNaN(n) || n < 0) {
        showToast("Stock inválido.", "error");
        return false;
      }
      if (n === stockVisibleInventario(product)) return true;
      const { error } = await ejecutarConReintentoTimeout(() => supabase.rpc("adjust_stock_secure", {
        p_session_token: tok,
        p_producto_id: product.id,
        p_nuevo_stock: stockObjetivoAjusteInline(product, n),
        p_motivo: "Edición inline inventario",
      }));
      if (error) {
        showToast(mensajeErrorGuardadoInventario(error), "error");
        return false;
      }
      callarCatalogoLocal();
      pintarProductoLocal(product.id, { stock: n, stock_peps: n });
      avisarCatalogoCambio({ origen: "inventario" });
      showToast("Stock actualizado", "success");
      return true;
    }

    const patchKey = INV_INLINE_FIELD_PATCH[field];
    if (!patchKey) return false;

    let patchValue;
    if (field === "codigo_barras") {
      patchValue = codigoBarrasLimpio(draft) || null;
      if (!patchValue || patchValue.length < 8 || patchValue.length > 14) {
        showToast("Usa 8–14 dígitos (EAN/UPC).", "error");
        return false;
      }
      if (modoConsulta) {
        const { data, error } = await ejecutarConReintentoTimeout(() => supabase.rpc("empleado_guardar_codigo_barras", {
          p_session_token: tok,
          p_producto_id: product.id,
          p_codigo_barras: patchValue,
        }));
        if (error) {
          showToast(mensajeErrorGuardadoInventario(error), "error");
          return false;
        }
        if (!data?.success) {
          showToast(data?.error || "No se pudo guardar el código.", "error");
          return false;
        }
        callarCatalogoLocal();
        pintarProductoLocal(product.id, { codigo_barras: patchValue });
        avisarCatalogoCambio({ origen: "inventario" });
        showToast("Código de barras guardado", "success");
        return true;
      }
    } else if (field === "precio") {
      const n = snapPrecioVenta(draft);
      if (n == null) {
        showToast("Precio inválido. El paso es de $0.50.", "error");
        return false;
      }
      patchValue = n;
    } else if (field === "costo") {
      const n = parseFloat(draft);
      if (Number.isNaN(n) || n < 0) {
        showToast("Costo inválido.", "error");
        return false;
      }
      patchValue = n;
    } else if (field === "min") {
      const n = parseInt(draft, 10);
      if (Number.isNaN(n) || n < 0) {
        showToast("Stock mínimo inválido.", "error");
        return false;
      }
      patchValue = n;
    } else if (field === "desc") {
      const n = parseFloat(draft);
      if (Number.isNaN(n) || n < 0 || n >= 100) {
        showToast("Descuento % inválido (0–99).", "error");
        return false;
      }
      patchValue = n;
    } else if (field === "nombre") {
      if (!draft) {
        showToast("El nombre no puede quedar vacío.", "error");
        return false;
      }
      patchValue = draft;
    } else if (field === "categoria") {
      patchValue = categoriaCanon(draft) || "Otro";
    } else {
      patchValue = draft || null;
    }

    const currentRaw = product[patchKey];
    const currentNorm =
      currentRaw == null || currentRaw === ""
        ? ""
        : typeof patchValue === "number"
          ? Number(currentRaw)
          : String(currentRaw);
    if (currentNorm === patchValue || (patchValue == null && !currentNorm)) return true;

    const { error } = await ejecutarConReintentoTimeout(() => supabase.rpc("admin_editar_producto", {
      p_session_token: tok,
      p_producto_id: product.id,
      p_patch: { [patchKey]: patchValue },
    }));
    if (error) {
      showToast(mensajeErrorGuardadoInventario(error), "error");
      return false;
    }
    callarCatalogoLocal();
    pintarProductoLocal(product.id, { [patchKey]: patchValue });
    avisarCatalogoCambio({ origen: "inventario" });
    showToast("Guardado", "success");
    return true;
  }, [modoConsulta, callarCatalogoLocal, pintarProductoLocal]);

  const commitInlineEdit = useCallback(async (draftOverride) => {
    if (!inlineEdit || inlineSaving) return;
    edicionInlineAbiertaRef.current = true;
    callarCatalogoLocal();
    const product = productos.find((x) => x.id === inlineEdit.productId);
    if (!product) {
      cancelInlineEdit();
      return;
    }
    const draft = typeof draftOverride === "string" ? draftOverride : inlineEdit.draft;
    setInlineSaving(true);
    try {
      const ok = await guardarCampoInline(product, inlineEdit.field, draft, inlineEdit.meta);
      if (ok) {
        cancelInlineEdit();
      } else if (inlineEdit.field === "cad") {
        const loteId = inlineEdit.meta?.loteId ?? resolverLoteCaducidadProducto(product)?.id ?? null;
        const lote = loteId ? (product.lotes || []).find((l) => l.id === loteId) : null;
        setInlineEdit((prev) => (prev ? { ...prev, draft: lote?.fecha_caducidad || "" } : prev));
      }
    } finally {
      setInlineSaving(false);
    }
  }, [inlineEdit, inlineSaving, productos, guardarCampoInline, cancelInlineEdit, callarCatalogoLocal]);

  const quitarCaducidadInline = useCallback(async (productId, meta = null) => {
    if (inlineSaving) return;
    const product = productos.find((x) => x.id === productId);
    if (!product) return;
    if (!window.confirm("¿Quitar la fecha de caducidad de este lote?")) return;
    edicionInlineAbiertaRef.current = true;
    callarCatalogoLocal();
    setInlineSaving(true);
    try {
      const ok = await guardarCampoInline(product, "cad", "", { ...(meta || {}), quitar: true });
      if (ok) cancelInlineEdit();
    } finally {
      setInlineSaving(false);
    }
  }, [inlineSaving, productos, guardarCampoInline, cancelInlineEdit, callarCatalogoLocal]);

  const startInlineEdit = useCallback((productId, field, rawValue, meta = null) => {
    edicionInlineAbiertaRef.current = true;
    setInlineEdit({
      productId,
      field,
      draft: rawValue == null || rawValue === "" ? "" : String(rawValue),
      meta,
    });
  }, []);

  const selectionMode = selectedIds.length > 0;

  const inlineCellProps = {
    C,
    inputStyle,
    inlineEdit,
    inlineSaving,
    selectionMode,
    readOnly: modoConsulta,
    onStart: startInlineEdit,
    onDraft: (v) => setInlineEdit((prev) => (prev ? { ...prev, draft: v } : prev)),
    onCommit: commitInlineEdit,
    onCommitValue: commitInlineEdit,
    onCancel: cancelInlineEdit,
    onQuitarCad: quitarCaducidadInline,
  };

  const esErrorFkProducto = (msg) =>
    /foreign key|movimientos_inventario|pedido_items|compra_items|violates foreign key/i.test(
      String(msg || "")
    );

  /** Si el DELETE duro choca con kardex/FKs, oculta el producto (activo=false). */
  const softDeleteProductoFallback = async (tok, id) => {
    const { data: resp, error } = await supabase.rpc("admin_toggle_producto", {
      p_session_token: tok,
      p_producto_id: id,
      p_activo: false,
    });
    if (error || !resp?.success) {
      return { ok: false, error: error?.message || "No se pudo ocultar el producto." };
    }
    return { ok: true, softDeleted: true, motivo: "referencias_fk" };
  };

  const eliminarProducto = async (id, { confirmMsg } = {}) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return { ok: false };
    }
    if (
      confirmMsg != null &&
      !window.confirm(
        confirmMsg ||
          "¿Eliminar este producto? Si tiene historial (ventas, compras o movimientos de inventario) solo se ocultará."
      )
    ) {
      return { ok: false, cancelled: true };
    }
    const { data: resp, error } = await supabase.rpc("admin_eliminar_producto", {
      p_session_token: tok,
      p_producto_id: id,
    });
    if (error) {
      if (esErrorFkProducto(error.message)) {
        const soft = await softDeleteProductoFallback(tok, id);
        if (soft.ok) return soft;
        showToast(`Error al eliminar: ${soft.error || error.message}`, "error");
        return { ok: false, error: soft.error || error.message };
      }
      showToast(`Error al eliminar: ${error.message}`, "error");
      return { ok: false, error: error.message };
    }
    if (!resp?.success) {
      showToast("No se pudo eliminar el producto.", "error");
      return { ok: false };
    }
    return { ok: true, softDeleted: !!resp.soft_deleted, motivo: resp.motivo || null };
  };

  const desactivar = async (id) => {
    if (!window.confirm("¿Desactivar este producto? (se oculta del catálogo activo)")) return;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const { data: resp, error } = await supabase.rpc("admin_toggle_producto", {
      p_session_token: tok, p_producto_id: id, p_activo: false,
    });
    if (error) {
      showToast(`Error: ${error.message}`, "error");
      return;
    }
    if (!resp?.success) {
      showToast("No se pudo desactivar el producto.", "error");
      return;
    }
    showToast("Producto desactivado. Activa «Ver inactivos» para verlo.", "success");
    fetchProductos();
  };
  const eliminarUno = async (p) => {
    const result = await eliminarProducto(p.id, {
      confirmMsg: `¿Eliminar «${p.nombre || "producto"}»? Si tiene historial (ventas, compras o inventario) solo se ocultará.`,
    });
    if (!result.ok) return;
    if (result.softDeleted) {
      showToast("Producto ocultado (tiene historial). Activa «Ver inactivos» para verlo.", "success");
    } else {
      showToast("✅ Producto eliminado", "success");
    }
    fetchProductos();
  };
  const reactivar = async (id) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { error } = await supabase.rpc("admin_toggle_producto", {
      p_session_token: tok, p_producto_id: id, p_activo: true,
    });
    if (error) showToast("Error: "+error.message, "error");
    fetchProductos();
  };

  const toggleServicioActivo = async (p) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const next = p.activo === false;
    const { data: resp, error } = await supabase.rpc("admin_toggle_producto", {
      p_session_token: tok,
      p_producto_id: p.id,
      p_activo: next,
    });
    if (error) {
      showToast(error.message, "error");
      return;
    }
    if (resp && resp.success === false) {
      showToast("No se pudo actualizar el servicio.", "error");
      return;
    }
    callarCatalogoLocal();
    pintarProductoLocal(p.id, { activo: next });
    avisarCatalogoCambio({ origen: "inventario" });
    showToast(
      next
        ? "Servicio activado. El POS lo muestra en Atención."
        : "Servicio desactivado. El POS ya no lo ofrece.",
      "success"
    );
  };

  const aplicarEdicionLote = async (patch) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const ids = [...selectedIds];
    let ok = 0;
    let err = 0;
    for (const id of ids) {
      const { error } = await supabase.rpc("admin_editar_producto", {
        p_session_token: tok,
        p_producto_id: id,
        p_patch: patch,
      });
      if (error) err++;
      else ok++;
    }
    setModalBulkEdit(false);
    clearSelection();
    fetchProductos();
    if (err) {
      showToast(`Actualizados ${ok} de ${ids.length}. ${err} error(es).`, err === ids.length ? "error" : "warning");
    } else {
      showToast(`✅ ${ok} producto(s) actualizado(s)`, "success");
    }
  };

  const bulkDesactivar = async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const ids = [...selectedIds];
    const targets = productos.filter((p) => ids.includes(p.id) && p.activo);
    if (!targets.length) {
      showToast("Ninguno de los seleccionados está activo.", "info");
      return;
    }
    if (!window.confirm(`¿Desactivar ${targets.length} producto(s)?`)) return;
    let ok = 0;
    let err = 0;
    for (const p of targets) {
      const { error } = await supabase.rpc("admin_toggle_producto", {
        p_session_token: tok,
        p_producto_id: p.id,
        p_activo: false,
      });
      if (error) err++;
      else ok++;
    }
    clearSelection();
    fetchProductos();
    if (err) {
      showToast(`Desactivados ${ok}. ${err} error(es).`, "warning");
    } else {
      showToast(`✅ ${ok} producto(s) desactivado(s)`, "success");
    }
  };

  const bulkReactivar = async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const ids = [...selectedIds];
    const targets = productos.filter((p) => ids.includes(p.id) && !p.activo);
    if (!targets.length) {
      showToast("Ninguno de los seleccionados está inactivo.", "info");
      return;
    }
    if (!window.confirm(`¿Reactivar ${targets.length} producto(s)?`)) return;
    let ok = 0;
    let err = 0;
    for (const p of targets) {
      const { error } = await supabase.rpc("admin_toggle_producto", {
        p_session_token: tok,
        p_producto_id: p.id,
        p_activo: true,
      });
      if (error) err++;
      else ok++;
    }
    clearSelection();
    fetchProductos();
    if (err) {
      showToast(`Reactivados ${ok}. ${err} error(es).`, "warning");
    } else {
      showToast(`✅ ${ok} producto(s) reactivado(s)`, "success");
    }
  };

  const bulkEliminar = async () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (
      !window.confirm(
        `¿Eliminar ${ids.length} producto(s)? Los que tienen historial (ventas, compras o inventario) solo se ocultarán.`
      )
    ) {
      return;
    }
    let ok = 0;
    let soft = 0;
    let err = 0;
    let lastError = "";
    for (const id of ids) {
      const result = await eliminarProducto(id);
      if (result.cancelled) return;
      if (result.ok) {
        ok++;
        if (result.softDeleted) soft++;
      } else {
        err++;
        if (result.error) lastError = result.error;
      }
    }
    clearSelection();
    fetchProductos();
    if (err) {
      showToast(
        `Procesados ${ok} de ${ids.length}. ${err} error(es).${lastError ? ` ${lastError}` : ""}`,
        err === ids.length ? "error" : "warning"
      );
    } else if (soft > 0 && soft === ok) {
      showToast(
        `✅ ${ok} producto(s) ocultado(s) (tenían historial). Activa «Ver inactivos» si necesitas verlos.`,
        "success"
      );
    } else if (soft > 0) {
      showToast(`✅ ${ok - soft} eliminado(s), ${soft} ocultado(s) por historial`, "success");
    } else {
      showToast(`✅ ${ok} producto(s) eliminado(s)`, "success");
    }
  };

  const abrirLotesSeleccion = () => {
    if (selectedIds.length !== 1) {
      showToast("Selecciona un solo producto para ver sus lotes.", "warning");
      return;
    }
    const p = productos.find((x) => x.id === selectedIds[0]);
    if (p) setModalLotes(p);
  };

  const actualizarCaducidadLote = useCallback(async (loteId, fecha, productoId) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const quitar = !fecha;
    setLoteCadSaving(loteId);
    try {
      const { data: resp, error } = await ejecutarConReintentoTimeout(() => supabase.rpc("admin_editar_lote", {
        p_session_token: tok,
        p_lote_id: loteId,
        p_fecha_caducidad: fecha || null,
        p_numero_lote: null,
        p_quitar_caducidad: quitar,
      }));
      if (error) {
        showToast(mensajeErrorGuardadoInventario(error), "error");
        return;
      }
      if (!resp?.success) {
        showToast("No se pudo guardar la caducidad.", "error");
        return;
      }
      const refreshed = await fetchProductos();
      const p = refreshed?.find((x) => x.id === productoId);
      if (p) setModalLotes(p);
      showToast(quitar ? "Fecha de caducidad eliminada" : "Caducidad actualizada", "success");
    } finally {
      setLoteCadSaving(null);
    }
  }, [fetchProductos]);

  const abrirEdicionSeleccion = () => {
    if (selectedIds.length === 1) {
      const p = productos.find((x) => x.id === selectedIds[0]);
      if (p) abrirEdicionProducto(p);
      return;
    }
    setModalBulkEdit(true);
  };

  /* Margen lateral del módulo. La barra sticky y la tabla lo anulan con margen
     negativo para medir lo mismo de ancho (antes la tabla quedaba 24 px más
     angosta por lado que la barra de arriba). */
  const invPad = isMobileInv ? 12 : 24;

  return (
    <div style={{padding:invPad,background:C.bg,minHeight:"100dvh",fontFamily:"var(--fc-body)"}}>

      <div
        style={{
          position: "sticky",
          top: invToolbarStickyTop({ isMobile: isMobileInv, conTabsHub }),
          zIndex: INV_TOOLBAR_Z_INDEX,
          background: C.bg,
          margin: `0 -${invPad}px`,
          padding: `0 ${invPad}px 12px`,
          borderBottom: `1px solid ${C.border}`,
          boxShadow: "0 6px 20px rgba(15,23,42,.06)",
        }}
      >
      {selectionMode && !modoConsulta && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            alignItems: "center",
            marginBottom: 12,
            padding: "12px 14px",
            background: C.card,
            border: `1px solid rgba(0, 82, 204, 0.35)`,
            borderRadius: 10,
            boxShadow: "0 4px 14px rgba(15, 45, 110, 0.06)",
          }}
        >
          <span style={{ fontWeight: 800, color: C.text, marginRight: 4 }}>
            {selectedIds.length} seleccionado{selectedIds.length !== 1 ? "s" : ""}
          </span>
          <span style={{ fontSize: 11, color: C.textMid, marginRight: 8 }}>
            Edita desde aquí · quita la selección (✕) para editar celdas sueltas
          </span>
          <button
            type="button"
            style={{ ...btnPrimary, padding: "8px 14px", fontSize: 12 }}
            onClick={abrirEdicionSeleccion}
          >
            {selectedIds.length === 1 ? "✏️ Editar producto" : "✏️ Editar en lote"}
          </button>
          {selectedIds.length === 1 && (
            <button type="button" style={{ ...btnOutline, padding: "8px 12px", fontSize: 12 }} onClick={abrirLotesSeleccion}>
              📦 Lotes
            </button>
          )}
          <button
            type="button"
            style={{ ...btnOutline, padding: "8px 12px", fontSize: 12, color: C.amber, borderColor: C.amber }}
            onClick={() => {
              const pct = window.prompt(`% de descuento a aplicar a ${selectedIds.length} producto(s) (0–99)`, "15");
              if (pct == null || pct === "") return;
              const n = parseFloat(pct);
              if (Number.isNaN(n) || n <= 0 || n >= 100) {
                showToast("Porcentaje inválido.", "error");
                return;
              }
              aplicarEdicionLote({ descuento_pct: n });
            }}
          >
            🏷️ Descuento %
          </button>
          <button type="button" style={{ ...btnOutline, padding: "8px 12px", fontSize: 12, color: C.red, borderColor: C.red }} onClick={bulkDesactivar}>
            🔴 Desactivar
          </button>
          <button type="button" style={{ ...btnOutline, padding: "8px 12px", fontSize: 12, color: C.green, borderColor: C.green }} onClick={bulkReactivar}>
            ✅ Reactivar
          </button>
          <button
            type="button"
            style={{ ...btnSecondary, padding: "8px 12px", fontSize: 12, color: C.red, borderColor: C.red, background: C.redDim }}
            onClick={bulkEliminar}
          >
            🗑️ Eliminar
          </button>
          <button type="button" style={{ ...btnSecondary, padding: "8px 10px", fontSize: 11, marginLeft: "auto" }} onClick={clearSelection} title="Quitar selección">
            ✕ Quitar selección
          </button>
        </div>
      )}
      <div style={{
        display:"flex",
        flexDirection:isMobileInv?"column":"row",
        justifyContent:"space-between",
        alignItems:isMobileInv?"stretch":"center",
        marginBottom:16,
        flexWrap:isMobileInv?"nowrap":"wrap",
        gap:12,
        paddingTop: 4,
      }}>
        <div style={{ minWidth: 0 }}>
          <h1 style={{margin:0,color:C.text,fontSize:20,fontWeight:800}}>▤ Inventario</h1>
          <p style={{margin:"4px 0 0",color:C.textMid,fontSize:12}}>
            {modoConsulta
              ? "Toca el código de barras o la caducidad para corregirlos. El precio se consulta en el POS."
              : "Clic en cualquier celda para editar · ↔ Columnas para ordenar y ajustar anchos"}
          </p>
        </div>
        <div style={isMobileInv ? {
          display:"grid",
          gridTemplateColumns:"1fr 1fr",
          gap:8,
          width:"100%",
        } :         {display:"flex", gap:8, flexWrap:"wrap" }}>
          {modoConsulta && onIrARecibir && (
            <button type="button" style={{...btnPrimary, ...(isMobileInv ? { gridColumn:"1 / -1", padding:"11px 16px", fontSize:13 } : {})}} onClick={onIrARecibir}>
              📦 Recibir cajas
            </button>
          )}
          {!modoConsulta && (
            <>
          <button data-tour="inv-agregar" style={{...btnPrimary, ...(isMobileInv ? { gridColumn:"1 / -1", padding:"11px 16px", fontSize:13 } : {})}} onClick={()=>setModal(EMPTY)}>
            ➕ Nuevo producto
          </button>
          <button style={btnOutline} onClick={() => (onIrARecibir ? onIrARecibir() : setModalRecibir(true))}>
            {isMobileInv ? "📦 Ir a Recibir" : "📦 Ir a Recibir"}
          </button>
          <button style={btnOutline} onClick={()=>{ setImportResult(null); setImportCsvSoloNuevos(false); setModalImportar(true); }}>
            {isMobileInv ? "📥 Importar" : "📥 Importar CSV"}
          </button>
          <button style={btnOutline} onClick={()=>setModalBulkImages(true)}>
            {isMobileInv ? "🖼️ Masivo" : "🖼️ Cargar fotos masivo"}
          </button>
          <button style={btnOutline} onClick={descargarPlantilla}>📋 Plantilla</button>
          {filtroAlerta !== "servicios" && (
          <button style={btnOutline} onClick={()=>exportarCSV(catalogoSinServicios(filtradosTodosInv))}>
            ⬇ Exportar CSV
          </button>
          )}
            </>
          )}
        </div>
      </div>

      <div style={{display:"flex",gap:12,marginBottom:14,flexWrap:"wrap"}}>
        {[
          {label:"Activos",     val:activos,    col:C.blue,  click:()=>{ setFiltroAlerta("todos"); setFiltroCategorias([]); setBusqueda(""); setVerInactivos(false); setBuscarFocusNonce((n) => n + 1); }, on: filtroAlerta==="todos" && filtroCategorias.length===0 && !busqueda && !verInactivos},
          {label:"Agotados",    val:agotadosInv, col:C.red, click:()=>{ if (filtroAlerta==="agotados") setFiltroAlerta("todos"); else { setFiltroAlerta("agotados"); setFiltroAgotadoSub("comprar"); } }, on: filtroAlerta==="agotados"},
          {label:"Bajo stock",  val:bajoStock,  col:C.amber, click:()=>setFiltroAlerta(filtroAlerta==="bajo_stock"?"todos":"bajo_stock"), on: filtroAlerta==="bajo_stock"},
          {label:"Por caducar", val:porCaducar, col:C.red,   click:()=>setFiltroAlerta(filtroAlerta==="por_caducar"?"todos":"por_caducar"), on: filtroAlerta==="por_caducar"},
          {label:"Sin cód. barras", val:sinCodigoBarras, col:C.blue, click:()=>setFiltroAlerta(filtroAlerta==="sin_codigo_barras"?"todos":"sin_codigo_barras"), on: filtroAlerta==="sin_codigo_barras"},
          ...(!modoConsulta ? [
            {label:"Sin foto", val:sinFoto, col:C.amber, click:()=>setFiltroAlerta(filtroAlerta==="sin_foto"?"todos":"sin_foto"), on: filtroAlerta==="sin_foto"},
            {label:"Sin precio", val:sinPrecioVenta, col:C.red, click:()=>setFiltroAlerta(filtroAlerta==="sin_precio"?"todos":"sin_precio"), on: filtroAlerta==="sin_precio"},
            {label:"Margen raro", val:margenAlto, col:C.red, click:()=>setFiltroAlerta(filtroAlerta==="margen_alto"?"todos":"margen_alto"), on: filtroAlerta==="margen_alto"},
            {label:"Servicios de salud", val:nServiciosSalud, col:C.teal, click:()=>{ setFiltroAlerta(filtroAlerta==="servicios"?"todos":"servicios"); setFiltroCategorias([]); setBusqueda(""); }, on: filtroAlerta==="servicios"},
            {label:"Inactivos",   val:inactivos,  col:C.textMid, click:()=>{ setVerInactivos(true); setFiltroAlerta("todos"); }, on: !!verInactivos},
          ] : []),
        ].map(s=>(
          <button key={s.label} type="button" onClick={s.click} style={{
            background:s.on ? `${s.col}14` : C.card,
            border:`1.5px solid ${s.on ? s.col : C.border}`,borderRadius:10,
            padding:"10px 18px",minWidth:110,cursor:"pointer",textAlign:"left"}}
            onMouseEnter={e=>{e.currentTarget.style.border=`1.5px solid ${s.col}`;}}
            onMouseLeave={e=>{e.currentTarget.style.border=`1.5px solid ${s.on ? s.col : C.border}`;}}>
            <div style={{color:s.col,fontWeight:800,fontSize:22}}>{s.val}</div>
            <div style={{color:C.textMid,fontSize:11}}>{s.label}</div>
          </button>
        ))}
      </div>

      {filtroAlerta === "agotados" && (
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          {[
            { id: "comprar", label: `🚨 Por comprar (${conteoAgotados.comprar})` },
            { id: "cubierto", label: `🔁 Cubiertos por equivalente (${conteoAgotados.cubierto})` },
            { id: "nunca_surtido", label: `💤 Nunca surtidos (${conteoAgotados.nunca_surtido})` },
            { id: "no_resurtir", label: `⛔ No resurtir (${conteoAgotados.no_resurtir})` },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => { setFiltroAgotadoSub(pill.id); if (buscaEnTodosAgotados) setBusqueda(""); }}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                border: `1.5px solid ${!buscaEnTodosAgotados && filtroAgotadoSub === pill.id ? C.red : C.border}`,
                background: !buscaEnTodosAgotados && filtroAgotadoSub === pill.id ? C.redDim : C.card,
                color: !buscaEnTodosAgotados && filtroAgotadoSub === pill.id ? C.red : C.textMid,
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              {pill.label}
            </button>
          ))}
          {buscaEnTodosAgotados ? (
            <span style={{ alignSelf: "center", fontSize: 12, color: C.textMid }}>
              Buscando en todos los agotados
            </span>
          ) : null}
        </div>
      )}

      <div style={{
        display:"flex", flexWrap:"wrap", gap:10, marginBottom:12, fontSize:11, color:C.textMid,
      }}>
        <span style={{padding:"4px 10px",borderRadius:8,background:C.amberDim,color:C.amber,fontWeight:600}}>
          🟡 Fondo ámbar = stock bajo (≤ mínimo)
        </span>
        <span style={{padding:"4px 10px",borderRadius:8,background:C.redDim,color:C.red,fontWeight:600}}>
          🔴 Fondo rojo = caduca en ≤{DIAS_CADUCIDAD_ALERTA} días
        </span>
        <span style={{padding:"4px 10px",borderRadius:8,background:C.bg,border:`1px solid ${C.border}`}}>
          Sin color = normal · Tenue = inactivo
        </span>
        {!mostrarVitrina && filtroAlerta !== "bajo_pedido" && (
        <span style={{padding:"4px 10px",borderRadius:8,background:"#fffbeb",color:"#92400e",fontWeight:600}}>
          Suplementos y dermatología apagados{nVitrina > 0 ? ` (${nVitrina.toLocaleString("es-MX")})` : ""}. No se borran: siguen en «Te lo conseguimos».
        </span>
        )}
        {!modoConsulta && (
        <span style={{padding:"4px 10px",borderRadius:8,background:"#eff6ff",color:C.blue}}>
          📊 Referencias de mercado: Inventario → «Referencias de precio»
        </span>
        )}
        {!modoConsulta && filtroAlerta === "margen_alto" && (
        <span style={{padding:"4px 10px",borderRadius:8,background:"#fef2f2",color:C.red,fontWeight:600}}>
          PVP muy arriba del costo. Si el costo se ve irreal (jabón a $4), revisa el ticket: a veces se partió entre las piezas.
        </span>
        )}
        {!modoConsulta && onIrAReabasto && (filtroAlerta === "bajo_stock" || filtroAlerta === "agotados") && (
        <button type="button" onClick={onIrAReabasto} style={{
          padding:"4px 10px",borderRadius:8,border:"none",cursor:"pointer",
          background:"#fef3c7",color:C.amber,fontWeight:700,
        }}>
          Reporte de agotados y pedidos por surtidor → Reabasto
        </button>
        )}
      </div>

      <div data-tour="inv-buscar" style={{display:"flex",flexDirection:"column",gap:10,marginBottom:0}}>
        <SearchDropdown
          value={busqueda}
          onChange={setBusqueda}
          onSelect={(p) => setBusqueda(p.codigo_barras || p.sku || p.nombre)}
          autoFocus
          focusNonce={buscarFocusNonce}
          placeholder="🔍 Nombre, SKU FarmaCapital, marca, principio, presentación…"
          items={
            filtroAlerta === "servicios"
              ? productos.filter(esServicio)
              : (mostrarVitrina || filtroAlerta === "bajo_pedido"
                ? productos.filter((p) => !esServicio(p))
                : catalogoConteo)
          }
          labelKey="nombre"
          subKey="sku"
          searchMode="inventario"
          badgeKey={filtroAlerta === "servicios" ? null : "stock"}
          badgeCol="#1E3ABA"
          style={{width:"100%",maxWidth:"100%"}}
          emptyMsg="Sin productos"
        />
        <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center"}}>
        <FiltroCategoriasCheck
          categorias={CATEGORIAS}
          value={filtroCategorias}
          onChange={setFiltroCategorias}
          style={{ ...inputStyle, maxWidth: 220 }}
        />
        <select value={filtroAlerta} onChange={e=>setFiltroAlerta(e.target.value)} style={{...inputStyle,maxWidth:180}}>
          <option value="todos">Todas las alertas</option>
          <option value="agotados">🚨 Agotados</option>
          <option value="bajo_stock">⚠ Bajo stock</option>
          <option value="bajo_pedido">📦 Bajo pedido (vitrina)</option>
          <option value="por_caducar">⏰ Por caducar ({DIAS_CADUCIDAD_ALERTA}d)</option>
          <option value="sin_codigo_barras">🏷️ Sin código de barras</option>
          <option value="sin_foto">🖼 Sin foto</option>
          {!modoConsulta && <option value="sin_precio">Sin precio de venta</option>}
          {!modoConsulta && <option value="margen_alto">Margen raro (PVP vs costo)</option>}
          {!modoConsulta && <option value="servicios">Servicios de salud</option>}
        </select>
        <label
          title="Prender o apagar en esta pantalla. No se borran del catálogo ni de «Te lo conseguimos»."
          onClick={alternarVitrina}
          style={{display:"flex",alignItems:"center",gap:7,cursor:"pointer",color:C.textMid,fontSize:12,fontWeight:600}}
        >
          <div
            role="switch"
            aria-checked={mostrarVitrina}
            aria-label="Suplementos y dermatología"
            style={{width:36,height:20,borderRadius:10,cursor:"pointer",
              background:mostrarVitrina?C.blue:C.border,position:"relative",transition:"background .2s"}}
          >
            <div style={{position:"absolute",top:3,left:mostrarVitrina?18:3,width:14,height:14,borderRadius:"50%",background:C.card,transition:"left .2s"}}/>
          </div>
          Suplementos y dermatología
        </label>
        {!modoConsulta && (
        <label style={{display:"flex",alignItems:"center",gap:7,cursor:"pointer",color:C.textMid,fontSize:12,fontWeight:600}}>
          <div onClick={()=>setVerInactivos(v=>!v)} style={{width:36,height:20,borderRadius:10,cursor:"pointer",
            background:verInactivos?C.blue:C.border,position:"relative",transition:"background .2s"}}>
            <div style={{position:"absolute",top:3,left:verInactivos?18:3,width:14,height:14,borderRadius:"50%",background:C.card,transition:"left .2s"}}/>
          </div>
          Ver inactivos
        </label>
        )}
        {(filtroCategorias.length>0||filtroAlerta!=="todos"||busqueda)&&(
          <button onClick={()=>{setFiltroCategorias([]);setFiltroAlerta("todos");setBusqueda(""); setBuscarFocusNonce((n) => n + 1);}}
            style={{...btnSecondary,padding:"7px 12px",fontSize:11}}>✕ Limpiar filtros</button>
        )}
        {filtrados.length > 0 && !modoConsulta && (
          <>
            <button type="button" onClick={toggleSelectAllOnPage} style={{ ...btnSecondary, padding: "7px 10px", fontSize: 11 }}>
              ☑ Esta página
            </button>
            {filtradosTodosInv.length > filtrados.length && (
              <button type="button" onClick={selectAllFiltered} style={{ ...btnOutline, padding: "7px 10px", fontSize: 11 }}>
                ☑ Todos los filtrados ({filtradosTodosInv.length})
              </button>
            )}
            {selectedIds.length > 0 && (
              <button type="button" onClick={clearSelection} style={{ ...btnSecondary, padding: "7px 10px", fontSize: 11 }}>
                Quitar selección ({selectedIds.length})
              </button>
            )}
          </>
        )}
        <span style={{color:C.textMid,fontSize:11,marginLeft:"auto"}}>
          {filtrados.length} en página · {filtradosTodosInv.length} filtrado{filtradosTodosInv.length !== 1 ? "s" : ""}
        </span>
        </div>
        {!modoConsulta && (
        <div style={{display:"flex",gap:8,alignItems:"center",marginTop:8,flexWrap:"wrap"}}>
          <button
            type="button"
            onClick={() => setShowColumnSizer((v) => !v)}
            style={{ ...btnSecondary, padding:"6px 10px", fontSize:11 }}
          >
            ↔ Columnas
          </button>
          <button
            type="button"
            onClick={() => setColWidths({ ...INV_COL_WIDTHS_DEFAULT })}
            style={{ ...btnSecondary, padding:"6px 10px", fontSize:11 }}
          >
            Restablecer anchos
          </button>
          <button
            type="button"
            onClick={() => setColOrder([...INV_COLUMN_ORDER_DEFAULT])}
            style={{ ...btnSecondary, padding:"6px 10px", fontSize:11 }}
          >
            Restablecer orden
          </button>
        </div>
        )}
        {showColumnSizer && !modoConsulta && (
          <div style={{
            marginTop: 8,
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            padding: "10px 12px",
          }}>
            <div style={{ fontSize: 11, color: C.textMid, marginBottom: 10 }}>
              Arrastra las filas para ordenar columnas. Los cambios se guardan en este navegador.
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 14 }}>
              {colOrder.map((colId) => {
                const def = INV_COLUMN_DEFS[colId];
                if (!def) return null;
                const dragging = colDragId === colId;
                return (
                  <div
                    key={colId}
                    draggable
                    onDragStart={() => setColDragId(colId)}
                    onDragEnd={() => setColDragId(null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (colDragId && colDragId !== colId) {
                        setColOrder((prev) => reorderInvColumnOrder(prev, colDragId, colId));
                      }
                      setColDragId(null);
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: `1px solid ${dragging ? BRAND.secondary : C.border}`,
                      background: dragging ? "rgba(30, 58, 138, 0.06)" : C.bg,
                      cursor: "grab",
                      userSelect: "none",
                    }}
                  >
                    <span style={{ color: C.textDim, fontSize: 14, lineHeight: 1 }} aria-hidden>⠿</span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: C.text, flex: 1 }}>{def.label}</span>
                    <span style={{ fontSize: 10, color: C.textDim }}>{INV_STICKY_COL_IDS.includes(colId) ? "Fija al scroll" : ""}</span>
                  </div>
                );
              })}
            </div>
            <div style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
              gap: 10,
            }}>
            {[
              ["acciones", "Acciones", 88, 140],
              ["codigoBarras", "Cód. barras", 100, 180],
              ["nombre", "Nombre", 200, 420],
              ["marca", "Marca", 90, 240],
              ["presentacion", "Presentación", 110, 260],
              ["principio", "Principio activo", 130, 320],
              ["ubicacion", "Ubicación", 120, 280],
              ["categoria", "Categoría", 100, 220],
              ["proveedor", "Proveedor", 100, 240],
            ].map(([key, label, min, max]) => (
              <label key={key} style={{display:"block",fontSize:11,color:C.textMid}}>
                <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                  <span>{label}</span>
                  <strong style={{color:C.text}}>{colWidths[key]}px</strong>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  step="2"
                  value={colWidths[key]}
                  onChange={(e)=>setColWidths((p)=>({...p,[key]: Number(e.target.value)}))}
                  style={{width:"100%"}}
                />
              </label>
            ))}
            </div>
          </div>
        )}
      </div>

      </div>

      {correccionInv?.corregida && (
        <div style={{
          marginBottom:14,padding:"10px 12px",borderRadius:10,
          background:"rgba(15,45,110,.08)",border:"1px solid rgba(15,45,110,.25)",
          fontSize:12,color:C.text,lineHeight:1.5,
        }}>
          <span style={{fontWeight:800,color:BRAND.primary}}>¿Quisiste decir? </span>
          <button type="button" onClick={() => setBusqueda(correccionInv.corregida)} style={{
            background:"none",border:"none",padding:0,cursor:"pointer",
            color:BRAND.primary,fontWeight:700,textDecoration:"underline",fontSize:"inherit",
          }}>{correccionInv.corregida}</button>
        </div>
      )}

      {loading ? (
        <SkeletonTable rows={8} cols={12}/>
      ) : filtroAlerta === "servicios" && !modoConsulta ? (
        <ServiciosSaludPanel
          servicios={filtradosTodosInv}
          onGuardar={guardarCampoInline}
          onToggleActivo={toggleServicioActivo}
        />
      ) : (
        <>
        {tarjetasInv ? (
          <div data-tour="inv-tarjetas" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtrados.map((p) => {
              const stock = Number(p.stock) || 0;
              const precio = Number(p.precio) || 0;
              return (
                <article
                  key={p.id}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border}`,
                    borderRadius: 12,
                    padding: 12,
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    {!modoConsulta ? (
                      <input
                        type="checkbox"
                        checked={selectedSet.has(p.id)}
                        onChange={() => toggleSelectId(p.id)}
                        aria-label={`Seleccionar ${p.nombre}`}
                        style={{ width: 18, height: 18, marginTop: 2, accentColor: BRAND.primary }}
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => { if (!modoConsulta) abrirEdicionProducto(p); }}
                      style={{ flex: 1, textAlign: "left", background: "none", border: "none", padding: 0, cursor: "pointer", font: "inherit" }}
                    >
                      <div style={{ fontWeight: 800, color: C.text, fontSize: 15, lineHeight: 1.3 }}>{p.nombre}</div>
                      <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>{p.sku || "Sin SKU"}{p.codigo_barras ? ` · ${p.codigo_barras}` : ""}</div>
                    </button>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 13 }}>
                    <span style={{ fontWeight: 800, color: stock <= 0 ? C.red : C.text }}>{stock} en stock</span>
                    <span style={{ fontWeight: 800, color: C.text }}>${precio.toFixed(2)}</span>
                  </div>
                  {p.presentacion || p.concentracion ? (
                    <div style={{ color: C.textMid, fontSize: 12 }}>{[p.concentracion, p.presentacion].filter(Boolean).join(" · ")}</div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : (
        <HorizontalScrollSync data-tour="inv-tabla" style={{ margin: `0 -${invPad}px`, width: `calc(100% + ${2 * invPad}px)`, maxWidth: "none" }}>
          <table
            ref={tableRef}
            className="fc-inv-tabla"
            style={{
              width: tablePixelWidth,
              minWidth: tablePixelWidth,
              tableLayout: "fixed",
              borderCollapse: "separate",
              borderSpacing: 0,
              fontSize: 12,
            }}
          >
            <colgroup>
              {!modoConsulta && <col style={{ width: INV_CHECKBOX_COL_WIDTH }} />}
              {colOrderVisible.map((id) => (
                <col key={id} style={{ width: invColumnPixelWidth(id, colWidths) }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {!modoConsulta && (
                <th
                  data-inv-col="checkbox"
                  style={{
                  padding: "8px 4px",
                  textAlign: "center",
                  color: C.textMid,
                  fontWeight: 700,
                  borderBottom: `1px solid ${C.border}`,
                  verticalAlign: "middle",
                  position: "sticky",
                  left: 0,
                  width: INV_CHECKBOX_COL_WIDTH,
                  minWidth: INV_CHECKBOX_COL_WIDTH,
                  maxWidth: INV_CHECKBOX_COL_WIDTH,
                  boxSizing: "border-box",
                  overflow: "hidden",
                  zIndex: 40,
                  background: C.card,
                }}>
                  <input
                    ref={headerSelectAllRef}
                    type="checkbox"
                    checked={filtrados.length > 0 && filtrados.every((p) => selectedSet.has(p.id))}
                    onChange={toggleSelectAllOnPage}
                    aria-label="Seleccionar todos en esta página"
                    style={{ width: 14, height: 14, cursor: "pointer", accentColor: BRAND.primary }}
                  />
                </th>
                )}
                {colOrderVisible.map((colId) => {
                  const col = INV_COLUMN_DEFS[colId];
                  if (!col) return null;
                  const compactHead = colId === "foto" || colId === "acciones";
                  return (
                  <th
                    key={colId}
                    data-inv-col={colId}
                    title={col.hint || undefined}
                    style={{
                      padding: compactHead ? "8px 6px" : "10px 12px",
                      textAlign: "left",
                      color: C.textMid,
                      fontWeight: 700,
                      background: C.card,
                      borderBottom: `1px solid ${C.border}`,
                      whiteSpace: "nowrap",
                      cursor: col.hint ? "help" : undefined,
                      verticalAlign: "middle",
                      ...invColWidthStyle(colId),
                      ...inventarioStickyStyleFor(colId, { header: true, bg: C.card }),
                    }}
                  >
                    {col.label}
                  </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {filtrados.length===0&&(
                <tr><td colSpan={colOrderVisible.length + (modoConsulta ? 0 : 1)} style={{textAlign:"center",padding:32,color:C.textMid}}>
                  Sin productos{busqueda?` para "${busqueda}"`:""}{modoConsulta ? "." : ". Agrega el primero con ➕"}
                </td></tr>
              )}
              {filtrados.map((p,_rowIdx)=>{
                const cubierto = esCodigoRepetido(p, stockPorIdentidad);
                const piezasRow = stockParaComprar(p, stockPorIdentidad);
                const bajo    = p.activo && !p.no_resurtir && !cubierto && piezasRow > 0 && piezasRow <= (p.stock_minimo??0);
                const inact   = !p.activo;
                const proxCad = p.min_caducidad_lotes || resolverLoteCaducidadProducto(p)?.fecha_caducidad;
                const dias    = diasParaCaducar(proxCad);
                const nearCad = esPorCaducar(dias);
                const mgnRes  = resumenRecargoYMargen(p.precio, p.costo);
                const mgn     = mgnRes.margenLabel;
                const mgnRecargo = mgnRes.recargoLabel;
                const auditMgn = auditarMargenProducto(p);
                const mgnCol  = auditMgn.accion === "bajar" || auditMgn.accion === "bajo_costo"
                  ? C.red
                  : auditMgn.accion === "revisar_costo"
                    ? C.amber
                    : (mgnRes.recargoPct != null && mgnRes.recargoPct >= 25 ? C.green : C.amber);
                const marcaDisp = (p.marca || "").trim();
                const { nombre: nombreTabla, presentacion: presInferida } = nombreYPresentacionTabla(p);
                const presDisp = presInferida || "—";
                const detalleNombre = [
                  presDisp !== "—" ? presDisp : "",
                  String(p.concentracion || "").trim(),
                ].filter(Boolean).join(" · ");
                const provDisp = (p.proveedor || "").trim();
                const principioLine = lineaPrincipioQuimicoTabla(p);
                const dosisLine = lineaDosisTabla(p);
                const cbDisp = codigoBarrasLimpio(p.codigo_barras);
                const sinCb = !cbDisp;
                const stickyRowBg = bajo ? C.amberDim : nearCad ? C.redDim : C.bg;
                const estadoAgot = filtroAlerta === "agotados" ? (estadoAgotadoPorId.get(String(p.id)) || null) : null;
                const coberturaInfo = estadoAgot
                  ? coberturaAgotado(p, indiceSust)
                  : null;
                const rowCtx = {
                  C,
                  BRAND,
                  p,
                  fotoCatalogoDe,
                  stickyRowBg,
                  inlineCellProps,
                  invColWidthStyle,
                  inventarioStickyStyleFor,
                  abrirEdicionProducto,
                  setModalLotes,
                  liquidar,
                  desactivar,
                  reactivar,
                  eliminarUno,
                  btnSecondary,
                  bajo,
                  cubierto,
                  inact,
                  mgn,
                  mgnRecargo,
                  mgnCol,
                  marcaDisp,
                  nombreTabla,
                  detalleNombre,
                  presDisp,
                  presInferida,
                  provDisp,
                  principioLine,
                  dosisLine,
                  cbDisp,
                  sinCb,
                  proxCad,
                  dias,
                  nearCad,
                  estadoAgot,
                  coberturaInfo,
                  onAbrirProductoId: abrirProductoPorId,
                  onMarcarResurtir: marcarResurtir,
                  modoConsulta,
                };
                return (
                  <tr key={p.id} className="farmacapital-table-row" style={{opacity:inact?0.45:1,background:bajo?C.amberDim:nearCad?C.redDim:"transparent"}}>
                    {!modoConsulta && (
                    <td style={{
                      padding: "4px 4px",
                      borderBottom: `1px solid ${C.border}`,
                      textAlign: "center",
                      verticalAlign: "middle",
                      position: "sticky",
                      left: 0,
                      width: INV_CHECKBOX_COL_WIDTH,
                      minWidth: INV_CHECKBOX_COL_WIDTH,
                      maxWidth: INV_CHECKBOX_COL_WIDTH,
                      boxSizing: "border-box",
                      overflow: "hidden",
                      zIndex: 20,
                      background: stickyRowBg,
                    }}>
                      <input
                        type="checkbox"
                        checked={selectedSet.has(p.id)}
                        onChange={() => toggleSelectId(p.id)}
                        aria-label={`Seleccionar ${p.nombre}`}
                        style={{ width: 14, height: 14, cursor: "pointer", accentColor: BRAND.primary }}
                      />
                    </td>
                    )}
                    {colOrderVisible.map((colId) => renderInventarioColumnCell(colId, rowCtx))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </HorizontalScrollSync>
        )}
        <Paginador
          total={filtradosTodosInv.length}
          porPagina={INV_POR_PAG}
          pagina={paginaInv}
          setPagina={setPaginaInv}
        />
        </>
      )}

      {modal!==null && !modoConsulta && (
        <ProductoModal
          key={modal.id ?? "nuevo"}
          initial={modal}
          onClose={() => setModal(null)}
          onSaved={(saved) => {
            setModal(null);
            if (saved?.id) {
              callarCatalogoLocal();
              pintarProductoLocal(saved.id, saved);
              avisarCatalogoCambio({ origen: "inventario" });
              return;
            }
            fetchProductos();
            avisarCatalogoCambio({ origen: "inventario" });
          }}
          onEditarCaducidad={modal.id ? abrirLotesDesdeEdicion : undefined}
          onRecibirMercancia={modal.id ? abrirRecibirDesdeEdicion : undefined}
          onCaducidadSaved={modal.id ? refrescarProductoEnEdicion : undefined}
        />
      )}
      {modalBulkImages && (
        <BulkImagesModal
          open={modalBulkImages}
          onClose={()=>setModalBulkImages(false)}
          productos={productos}
          onComplete={fetchProductos}
        />
      )}
      {modalBulkEdit && selectedIds.length > 0 && (
        <BulkEditProductosModal
          count={selectedIds.length}
          onClose={() => setModalBulkEdit(false)}
          onApplied={aplicarEdicionLote}
        />
      )}
      {modalLotes&&(
        <div style={{position:"fixed",inset:0,background:"rgba(15,23,42,.45)",backdropFilter:"blur(4px)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}
          onClick={e=>e.target===e.currentTarget&&setModalLotes(null)}>
          <div style={{background:C.card,borderRadius:14,width:"min(720px,95vw)",maxHeight:"85vh",overflowY:"auto",padding:24,boxShadow:"0 20px 60px rgba(15,45,110,.15)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div>
                <h3 style={{margin:0,color:C.text,fontSize:15,fontWeight:800}}>📦 Lotes de {modalLotes.nombre}</h3>
                <div style={{color:C.textMid,fontSize:11,marginTop:2}}>
                  Stock total: <strong style={{color:C.blue}}>{modalLotes.stock}</strong>
                  {` · ${(modalLotes.lotes_activos||[]).length} lote(s) activo(s)`}
                </div>
              </div>
              <button onClick={()=>setModalLotes(null)} style={{background:"none",border:"none",color:C.textMid,fontSize:20,cursor:"pointer"}}>✕</button>
            </div>
            {((modalLotes.lotes||[]).filter((l) => l.activo !== false)).length===0 ? (
              <div style={{textAlign:"center",padding:40,color:C.textMid,fontSize:13}}>
                Este producto no tiene lotes. Asigna caducidad en la ficha del producto o usa <strong>📦 Recibir mercancía</strong>.
              </div>
            ) : (
              <>
              <p style={{ margin: "0 0 10px", fontSize: 11, color: C.textMid }}>
                Edita la fecha de caducidad de cada lote. Los cambios se guardan al salir del campo.
              </p>
              <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                <thead>
                  <tr style={{background:C.cardDark}}>
                    {["Lote","Caducidad","Días","Cantidad","Costo unit."].map(h=>(
                      <th key={h} style={{padding:"8px 12px",textAlign:"left",color:C.textMid,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(modalLotes.lotes||[])
                    .filter((l) => l.activo !== false)
                    .slice()
                    .sort((a,b)=>{
                      if(!a.fecha_caducidad) return 1;
                      if(!b.fecha_caducidad) return -1;
                      return a.fecha_caducidad.localeCompare(b.fecha_caducidad);
                    })
                    .map((l,i)=>{
                      const dias = diasParaCaducar(l.fecha_caducidad);
                      const col  = dias===null?C.textMid:dias<0?C.red:dias<=DIAS_CADUCIDAD_CRITICO?C.red:dias<=DIAS_CADUCIDAD_ALERTA?C.amber:C.green;
                      const saving = loteCadSaving === l.id;
                      return (
                        <tr key={l.id} style={{background:i%2===0?"transparent":"#f8fafc"}}>
                          <td style={{padding:"8px 12px",color:C.text,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{l.numero_lote||"—"}</td>
                          <td style={{padding:"8px 12px",borderBottom:`1px solid ${C.border}`}}>
                            <input
                              key={`${l.id}-${l.fecha_caducidad || "none"}`}
                              type="date"
                              defaultValue={l.fecha_caducidad || ""}
                              disabled={saving}
                              onBlur={(e) => {
                                const next = e.target.value || null;
                                if ((l.fecha_caducidad || null) === next) return;
                                if (!next && l.fecha_caducidad) {
                                  if (!window.confirm("¿Quitar la fecha de caducidad de este lote?")) {
                                    e.target.value = l.fecha_caducidad || "";
                                    return;
                                  }
                                }
                                actualizarCaducidadLote(l.id, next, modalLotes.id);
                              }}
                              style={{
                                ...inputStyle,
                                padding: "4px 8px",
                                fontSize: 11,
                                color: col,
                                fontWeight: 600,
                                minWidth: 130,
                              }}
                            />
                          </td>
                          <td style={{padding:"8px 12px",borderBottom:`1px solid ${C.border}`}}>
                            {dias===null?"—":<span style={{padding:"2px 8px",borderRadius:20,fontSize:10,fontWeight:700,background:col+"20",color:col}}>{dias<0?"Vencido":dias===0?"Hoy":`${dias}d`}</span>}
                          </td>
                          <td style={{padding:"8px 12px",color:C.blue,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{l.cantidad_actual}</td>
                          <td style={{padding:"8px 12px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>${parseFloat(l.costo_unitario||0).toFixed(2)}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
              </>
            )}
          </div>
        </div>
      )}
      {modalRecibir&&(
        <RecibirModal
          productos={productos}
          initialProductId={recibirPresetId}
          onClose={() => { setModalRecibir(false); setRecibirPresetId(null); }}
          onReceived={() => { fetchProductos(); setRecibirPresetId(null); }}
        />
      )}

      {/* Modal Importar CSV */}
      {modalImportar&&(
        <div style={{position:"fixed",inset:0,background:"rgba(15,23,42,.45)",backdropFilter:"blur(4px)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}
          onClick={(e)=>{
            if (importando) return;
            if (e.target===e.currentTarget) { setModalImportar(false); setImportResult(null); setImportProgress(null); setImportCsvSoloNuevos(false); }
          }}>
          <div style={{background:C.card,borderRadius:14,width:"min(580px,95vw)",maxHeight:"90vh",overflowY:"auto",padding:28,boxShadow:"0 20px 60px rgba(15,45,110,.15)"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
              <h2 style={{margin:0,color:C.text,fontSize:16,fontWeight:800}}>📥 Importar productos desde CSV</h2>
              <button onClick={()=>{setModalImportar(false);setImportResult(null);setImportProgress(null);setImportCsvSoloNuevos(false);}} style={{background:"none",border:"none",color:C.textMid,fontSize:22,cursor:"pointer"}}>✕</button>
            </div>
            <div style={{background:"#eff6ff",border:"1px solid #bfdbfe",borderRadius:10,padding:14,marginBottom:16}}>
              <div style={{color:"#1d4ed8",fontWeight:700,fontSize:13,marginBottom:8}}>📋 Instrucciones</div>
              <ol style={{color:"#1d4ed8",fontSize:12,paddingLeft:18,lineHeight:1.8,margin:0}}>
                <li>Descarga la plantilla con el botón de abajo</li>
                <li>Ábrela en Excel o Google Sheets</li>
                <li>Agrega tus productos (una fila por producto). Incluye <strong>Codigo_Barras</strong> (EAN de la caja) cuando lo tengas.</li>
                <li>Guarda como CSV (separado por comas)</li>
                <li>Sube el archivo aquí</li>
                <li style={{marginTop:6}}><strong>SKU FarmaCapital</strong> o <strong>Codigo_Barras</strong> identifican productos existentes para actualizar o recibir stock.</li>
                <li>En productos ya registrados, la columna <strong>Stock</strong> es la <strong>cantidad a recibir</strong> (nuevo lote PEPS), no el total deseado.</li>
              </ol>
            </div>
            <button onClick={descargarPlantilla} style={{width:"100%",padding:"10px",borderRadius:8,border:"1px solid #0D1B2A",background:"#eff6ff",color:"#0D1B2A",fontWeight:700,fontSize:13,cursor:"pointer",marginBottom:16,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
              📋 Descargar plantilla Excel/CSV
            </button>
            <div style={{border:"2px dashed #e2e8f0",borderRadius:10,padding:24,textAlign:"center",marginBottom:16,cursor:"pointer",background:C.cardDark}}
              onClick={()=>document.getElementById("csv_input").click()}
              onDragOver={e=>{e.preventDefault();e.currentTarget.style.borderColor="#0D1B2A";}}
              onDragLeave={e=>{e.currentTarget.style.borderColor="#e2e8f0";}}
              onDrop={e=>{e.preventDefault();e.currentTarget.style.borderColor="#e2e8f0";const f=e.dataTransfer.files[0];if(f)procesarArchivo(f);}}>
              <div style={{fontSize:36,marginBottom:8}}>📄</div>
              <div style={{color:C.text,fontWeight:700,fontSize:14,marginBottom:4}}>Arrastra tu archivo CSV aquí</div>
              <div style={{color:C.textMid,fontSize:12}}>o haz clic para seleccionar · .csv o .txt</div>
              <input id="csv_input" type="file" accept=".csv,.txt" style={{display:"none"}}
                onChange={e=>{const f=e.target.files[0];if(f)procesarArchivo(f);e.target.value="";}}/>
            </div>
            {importResult&&(
              <div>
                {importResult.error?(
                  <div style={{background:"#fee2e2",border:"1px solid #fca5a5",borderRadius:8,padding:12,marginBottom:12,color:"#dc2626",fontSize:13}}>❌ {importResult.error}</div>
                ):(
                  <div>
                    <div style={{background:"#dcfce7",border:"1px solid #86efac",borderRadius:8,padding:12,marginBottom:12}}>
                      <div style={{color:"#16a34a",fontWeight:700,fontSize:13}}>✅ {importResult.rows.length} productos listos para importar</div>
                      {importResult.msg&&<div style={{color:"#16a34a",fontSize:11,marginTop:4}}>⚠️ {importResult.msg}</div>}
                    </div>
                    <div style={{maxHeight:200,overflowY:"visible",border:`1px solid ${C.border}`,borderRadius:8,marginBottom:16}}>
                      <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
                        <thead><tr style={{background:C.cardDark}}>
                          {["Nombre","SKU","Cód. barras","Stock","Precio","Caducidad"].map(h=><th key={h} style={{padding:"6px 10px",textAlign:"left",color:C.textMid,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{h}</th>)}
                        </tr></thead>
                        <tbody>
                          {importResult.rows.slice(0,20).map((r,i)=>(
                            <tr key={i} style={{background:i%2===0?"transparent":"#f8fafc"}}>
                              <td style={{padding:"5px 10px",color:C.text,fontWeight:600,borderBottom:`1px solid ${C.border}`}}>{r.nombre}</td>
                              <td style={{padding:"5px 10px",color:C.textMid,borderBottom:`1px solid ${C.border}`,fontFamily:"monospace"}}>{r.sku||"—"}</td>
                              <td style={{padding:"5px 10px",color:C.textMid,borderBottom:`1px solid ${C.border}`,fontFamily:"monospace",fontSize:10}}>{r.codigo_barras||"—"}</td>
                              <td style={{padding:"5px 10px",color:"#1E3ABA",fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{r.stock}</td>
                              <td style={{padding:"5px 10px",color:"#16a34a",fontWeight:700,borderBottom:`1px solid ${C.border}`}}>${r.precio}</td>
                              <td style={{padding:"5px 10px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{r.fecha_caducidad||"—"}</td>
                            </tr>
                          ))}
                          {importResult.rows.length>20&&<tr><td colSpan={6} style={{padding:"6px 10px",color:C.textDim,fontSize:10,textAlign:"center"}}>...y {importResult.rows.length-20} más</td></tr>}
                        </tbody>
                      </table>
                    </div>
                    <label style={{display:"flex",alignItems:"flex-start",gap:10,marginBottom:14,cursor:"pointer",fontSize:12,color:C.text,lineHeight:1.45}}>
                      <input type="checkbox" checked={importCsvSoloNuevos} onChange={(e)=>setImportCsvSoloNuevos(e.target.checked)} style={{marginTop:3}} />
                      <span>
                        <strong>Solo productos nuevos</strong> — solo dan de alta filas cuyo <strong>SKU FarmaCapital</strong> <em>aún no</em> está en el catálogo. Las que ya existen se omiten (no cambian precio ni stock).
                        <span style={{display:"block",color:C.textMid,fontSize:11,marginTop:4}}>
                          Desmarcado: fusionar lista — crea nuevos y actualiza precio/stock de los que ya tenían ese SKU FarmaCapital.
                        </span>
                      </span>
                    </label>
                    <button onClick={confirmarImport} disabled={importando}
                      style={{width:"100%",padding:"12px",borderRadius:8,border:"none",background:"linear-gradient(135deg,#0D1B2A,#1E3ABA)",color:"#fff",fontWeight:700,fontSize:14,cursor:"pointer",opacity: importando ? 0.85 : 1}}>
                      {importando && importProgress
                        ? `Importando… ${importProgress.cur}/${importProgress.total}`
                        : importando
                          ? `Importando… (${importResult.rows.length} productos)`
                          : "✅ Confirmar importación"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      <OnboardingTour tourId="inv" />
    </div>
  );
}
