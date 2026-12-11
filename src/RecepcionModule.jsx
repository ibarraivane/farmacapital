import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import PagoTicketModal from "./modules/recepcion/PagoTicketModal";
import { ScanLine, History, ArrowLeft, AlertTriangle, ShieldCheck } from "lucide-react";
import { C_LIGHT, BRAND } from "./constants";
import { supabase } from "./supabase";
import { AyudaDesplegable, showToast } from "./ui";
import { useMediaQuery } from "./hooks/useMediaQuery";
import {
  barcodeDigitsMatch,
  findProductExactScan,
  looksLikeBarcodeInput,
  looksLikeInternalSku,
  normalizeBarcodeRaw,
} from "./utils/barcodeProductLookup";
import { etiquetaCaducidadMMAA, formatCaducidadMesAnio, parseCaducidadMMAA } from "./lib/caducidad";
import { fetchProductosPaginados } from "./lib/inventarioHubData";
import { catalogoSinServicios } from "./lib/servicioSalud";
import {
  desgloseAltaRecepcion,
  payloadAltaRecepcion,
  precioSugeridoAltaRecepcion,
} from "./lib/recepcionAlta";
import { partirNombreMostrador } from "./lib/nombreMostrador";
import { fmtPrecioVenta } from "./lib/preciosReferencia";
import { costoSugeridoRecepcion, mensajeErrorRecepcion } from "./lib/recepcionCosto";
import { parseTicketCsv } from "./lib/recepcionTicketCsv";
import { prepararRenglonesPackAPiezas } from "./lib/recepcionPackPiezas";
import { normalizeProveedorCompra } from "./lib/ultimaCompra";
import {
  recepcionEsTicketDocumento,
  resolverEscaneoRecepcion,
  recepcionItemVerdeSinStock,
  recepcionItemsVerdeSinStock,
  pedidoEsperaEntrada,
  formatoFechaRecepcionTicket,
  eanPistolaListo,
  esSerialTerminalPoint,
} from "./lib/recepcionScan";
import { subirFotoProducto } from "./lib/subirFotoProducto";
import { $ as fmt, getSessionToken, esErrorSesionEmpleado } from "./utils";
import { notifySesionEmpleadoInvalida } from "./utils/sesionEmpleadoAuth";
import { setBloqueaReloadApp } from "./utils/appUpdate";
import { avisarCatalogoCambio } from "./utils/catalogoVivo";
import { useCatalogoVivo } from "./hooks/useCatalogoVivo";
import { productoTieneFotoInventario } from "./hooks/useProductoImagenes";
import RecepcionHistorial from "./components/RecepcionHistorial";
import { avisarRecibirActualizado } from "./lib/recibirBadge";
import PorAutorizarPanel from "./modules/recepcion/PorAutorizarPanel";

const PRODUCTOS_SELECT_RECIBIR =
  "id,nombre,sku,codigo_barras,descripcion,activo,costo,precio,tipo,imagen_url,imagen_mobile_url";

function sessionTok() {
  const tok = getSessionToken();
  if (!tok) notifySesionEmpleadoInvalida();
  return tok;
}

function unwrapJson(data) {
  if (data == null) return null;
  if (typeof data === "string") {
    try { return JSON.parse(data); } catch { return null; }
  }
  return data;
}

function etiquetaProveedorLista(nombre) {
  const n = String(nombre || "").trim();
  if (!n) return "Sin proveedor";
  if (/cityfarma/i.test(n)) return "Farma City";
  if (/farmalive|farmalife/i.test(n)) return "Farmalive";
  return n;
}

function ticketMatchScan(t, raw) {
  const codigo = normalizeBarcodeRaw(raw) || String(raw || "").trim();
  if (!t || !codigo) return false;
  const codes = Array.isArray(t.codigos) ? t.codigos : [];
  if (codes.some((c) => c && barcodeDigitsMatch(codigo, c))) return true;
  if (t.folio && String(t.folio).replace(/\D/g, "") === codigo.replace(/\D/g, "") && codigo.length >= 4) return true;
  return false;
}

const inpBase = (C, extra = {}) => ({
  width: "100%",
  boxSizing: "border-box",
  padding: "12px 14px",
  borderRadius: 10,
  border: `1px solid ${C.border}`,
  background: C.card,
  color: C.text,
  fontSize: 16,
  outline: "none",
  ...extra,
});

const inpAlta = (C, extra = {}) => inpBase(C, {
  background: "#ffffff",
  color: "#0f172a",
  colorScheme: "light",
  WebkitTextFillColor: "#0f172a",
  caretColor: "#0f172a",
  ...extra,
});

const labelS = (C) => ({
  color: C.textMid,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: 0.4,
  textTransform: "uppercase",
  display: "block",
  marginBottom: 6,
});

function normProv(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function nombresProveedorUnicos(proveedores) {
  const seen = new Set();
  const out = [];
  for (const p of proveedores || []) {
    const n = String(p?.nombre || "").trim();
    if (!n) continue;
    const k = normProv(n);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(n);
  }
  return out.sort((a, b) => a.localeCompare(b, "es"));
}

/** Texto libre + sugerencias del catálogo. No usa datalist nativo (el globo negro del OS). */
function ProveedorCombo({ id, value, onChange, onCommit, proveedores, C, style }) {
  const [open, setOpen] = useState(false);
  const opts = useMemo(() => nombresProveedorUnicos(proveedores), [proveedores]);
  const q = normProv(value);
  const filtered = q ? opts.filter((n) => normProv(n).includes(q)) : opts;
  const exacto = q && opts.some((n) => normProv(n) === q);
  const show = open && filtered.length > 0 && !(exacto && filtered.length === 1);

  const elegir = (n) => {
    onChange(n);
    setOpen(false);
    onCommit?.(n);
  };

  return (
    <div style={{ position: "relative" }}>
      <input
        id={id}
        value={value}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        placeholder="Nadro, Marzam…"
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setTimeout(() => setOpen(false), 140);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onCommit?.(value);
            setOpen(false);
          }
        }}
        style={style}
      />
      {show && (
        <div
          role="listbox"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "100%",
            marginTop: 4,
            zIndex: 30,
            background: C.card,
            border: `1px solid ${C.border}`,
            borderRadius: 10,
            boxShadow: "0 8px 24px rgba(15,23,42,0.10)",
            overflow: "hidden",
            maxHeight: 220,
          }}
        >
          {filtered.slice(0, 8).map((n) => (
            <button
              key={n}
              type="button"
              role="option"
              onMouseDown={(e) => { e.preventDefault(); elegir(n); }}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                border: "none",
                background: "transparent",
                padding: "10px 12px",
                color: C.text,
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              {n}
            </button>
          ))}
          {q && !exacto && (
            <div style={{ padding: "8px 12px", color: C.textDim, fontSize: 11, borderTop: `1px solid ${C.border}` }}>
              Enter deja “{value.trim()}” como proveedor nuevo
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function RecepcionModule({ ocultarMontos = false, puedeAutorizar = false }) {
  const C = C_LIGHT;
  const isMobile = useMediaQuery("(max-width: 768px)");
  const scanRef = useRef(null);
  const qtyRef = useRef(null);
  const cadRef = useRef(null);
  const costoRef = useRef(null);
  const altaNombreRef = useRef(null);
  const pdfRef = useRef(null);
  const csvRef = useRef(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [doc, setDoc] = useState(null);
  const [pagoTicket, setPagoTicket] = useState(null);
  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);

  const [proveedor, setProveedor] = useState("");
  const [folio, setFolio] = useState("");
  const [totalTicket, setTotalTicket] = useState("");

  const [scan, setScan] = useState("");
  const [qty, setQty] = useState("");
  const [cad, setCad] = useState("");
  const [costo, setCosto] = useState("");
  const [altaNombre, setAltaNombre] = useState("");
  const [altaMarca, setAltaMarca] = useState("");
  const [altaPresentacion, setAltaPresentacion] = useState("");
  const [altaPrincipio, setAltaPrincipio] = useState("");
  const [altaTipo, setAltaTipo] = useState("generico");
  const [pendiente, setPendiente] = useState(null);
  const [errorLinea, setErrorLinea] = useState("");
  const [codigoCopiado, setCodigoCopiado] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [pendientes, setPendientes] = useState([]);
  const [listaScan, setListaScan] = useState("");
  const listaScanRef = useRef(null);
  const fotoCamRef = useRef(null);
  const scanIdleRef = useRef(null);
  /** Ticket que ya trajo renglones (PDF/CSV o pedido vivo): la pistola no inventa líneas. */
  const ticketListaRef = useRef(false);
  /** "recibir" captura el ticket; "historia" solo consulta lo ya comprado; "autorizar" (admin) revisa antes de que entre al inventario. */
  const [vista, setVista] = useState("recibir");
  const [porAutorizar, setPorAutorizar] = useState(0);
  useEffect(() => {
    if (!puedeAutorizar) return undefined;
    let vivo = true;
    supabase.rpc("admin_recepcion_por_autorizar_conteo", { p_session_token: getSessionToken() })
      .then(({ data, error }) => { if (vivo && !error) setPorAutorizar(Number(data) || 0); });
    return () => { vivo = false; };
  }, [puedeAutorizar, vista]);

  useEffect(() => {
    setBloqueaReloadApp(!!doc || !!pendiente, "recibir");
    return () => setBloqueaReloadApp(false, "recibir");
  }, [doc, pendiente]);

  const aplicarDoc = useCallback((raw) => {
    const d = unwrapJson(raw);
    const rec = d?.recepcion ?? (d?.id ? d : null);
    setDoc(rec);
    if (rec) {
      setProveedor(rec.proveedor || "");
      setFolio(rec.folio || "");
      setTotalTicket(rec.total_ticket != null ? String(rec.total_ticket) : "");
    }
    return rec;
  }, []);

  const cargarLista = useCallback(async () => {
    const tok = sessionTok();
    if (!tok) return;
    const { data, error } = await supabase.rpc("recepcion_listar_abiertas", { p_session_token: tok });
    if (error) {
      const msg = error.message || "";
      if (esErrorSesionEmpleado(msg)) {
        /* el guard global manda al login */
      } else if (/does not exist|schema cache|listar_abiertas/i.test(msg)) {
        showToast("Falta correr sql/patch_recepcion_lista_pendientes_20260821.sql en Supabase.", "error");
        setPendientes([]);
      } else {
        showToast("No se pudieron listar tickets: " + msg, "error");
      }
      return;
    }
    const raw = unwrapJson(data);
    setPendientes(Array.isArray(raw) ? raw.filter(pedidoEsperaEntrada) : []);
  }, []);

  const cargar = useCallback(async () => {
    setLoading(true);
    const tok = sessionTok();
    if (!tok) {
      setLoading(false);
      showToast("Sesión expirada.", "error");
      return;
    }
    const [provRes, prodRes] = await Promise.all([
      supabase.rpc("empleado_listar_proveedores_catalogo", { p_session_token: tok }),
      fetchProductosPaginados({
        select: PRODUCTOS_SELECT_RECIBIR,
        activosSolo: true,
        order: "nombre",
        incluirVitrina: true,
      }),
    ]);
    await cargarLista();
    const prov = unwrapJson(provRes.data);
    setProveedores(Array.isArray(prov) ? prov : []);
    if (prodRes.error) {
      showToast("Catálogo no cargó: " + prodRes.error.message, "warning");
      setProductos([]);
    } else {
      setProductos(catalogoSinServicios(prodRes.data || []));
    }
    setLoading(false);
  }, [cargarLista]);

  useEffect(() => { cargar(); }, [cargar]);

  const pendienteRef = useRef(pendiente);
  pendienteRef.current = pendiente;
  const refrescarCatalogoRecepcion = useCallback(async () => {
    if (pendienteRef.current) return;
    const tok = sessionTok();
    if (!tok) return;
    const prodRes = await fetchProductosPaginados({
      select: PRODUCTOS_SELECT_RECIBIR,
      activosSolo: true,
      order: "nombre",
      incluirVitrina: true,
    });
    if (!prodRes.error) setProductos(catalogoSinServicios(prodRes.data || []));
    await cargarLista();
  }, [cargarLista]);
  useCatalogoVivo(refrescarCatalogoRecepcion, { pausado: () => !!pendienteRef.current });

  useEffect(() => () => {
    if (scanIdleRef.current) {
      clearTimeout(scanIdleRef.current);
      scanIdleRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (vista !== "recibir") return;
    if (!loading && doc && !pendiente) {
      try { scanRef.current?.focus(); } catch (_) { /* Safari */ }
    }
  }, [loading, doc, pendiente, vista]);

  const rpcError = (err, fallback) => {
    const msg = mensajeErrorRecepcion(err?.message ? err : { message: fallback });
    if (/does not exist|schema cache|cargar_renglones|confirmar_item|listar_abiertas|abrir_existente/i.test(err?.message || "")) {
      showToast("Falta correr sql/patch_recepcion_lista_pendientes_20260821.sql en Supabase.", "error");
      return;
    }
    showToast(msg, "error");
  };

  const empezar = async (e) => {
    e?.preventDefault();
    const tok = sessionTok();
    if (!tok) return;
    const folioN = folio.trim();
    if (!proveedor.trim() || !folioN) {
      showToast("Pon la tienda y el folio del ticket.", "warning");
      return;
    }
    const ya = pendientes.find((t) => folioN && String(t.folio || "").trim() === folioN && (t.renglones || 0) > 0);
    if (ya) {
      await abrirPendiente(ya.id);
      return;
    }
    setSaving(true);
    const total = totalTicket.trim() === "" ? null : Number(String(totalTicket).replace(/,/g, ""));
    const { data, error } = await supabase.rpc("recepcion_abrir", {
      p_session_token: tok,
      p_proveedor: proveedor.trim() || null,
      p_folio: folioN || null,
      p_total_ticket: Number.isFinite(total) ? total : null,
    });
    setSaving(false);
    if (error) { rpcError(error, "No se pudo empezar la recepción"); return; }
    aplicarDoc(data);
    ticketListaRef.current = false;
    setTimeout(() => scanRef.current?.focus(), 40);
  };

  const cargarRenglones = async (renglones, meta = {}) => {
    if (!renglones?.length) {
      showToast("El ticket no trajo renglones.", "warning");
      return;
    }
    // Packs de sobres (Optims, H&S, etc.): el ticket trae 1 exhibidor;
    // aquí se abren a piezas y se cuelga el EAN de la pieza si ya está en catálogo.
    const renglonesListos = prepararRenglonesPackAPiezas(renglones, productos);
    const tok = sessionTok();
    if (!tok) return;
    setSubiendo(true);
    let recId = doc?.id;
    if (!recId) {
      const total = meta.total != null ? Number(meta.total) : (totalTicket.trim() === "" ? null : Number(String(totalTicket).replace(/,/g, "")));
      const { data, error } = await supabase.rpc("recepcion_abrir", {
        p_session_token: tok,
        p_proveedor: (meta.proveedor || proveedor).trim() || null,
        p_folio: (meta.folio || folio).trim() || null,
        p_total_ticket: Number.isFinite(total) ? total : null,
      });
      if (error) {
        setSubiendo(false);
        rpcError(error, "No se pudo abrir la recepción");
        return;
      }
      const rec = aplicarDoc(data);
      recId = rec?.id;
    } else if (meta.folio || meta.proveedor || meta.total != null) {
      await supabase.rpc("recepcion_guardar_cabecera", {
        p_session_token: tok,
        p_recepcion_id: recId,
        p_proveedor: (meta.proveedor || proveedor).trim() || null,
        p_folio: (meta.folio || folio).trim() || null,
        p_total_ticket: meta.total != null ? Number(meta.total) : (totalTicket.trim() === "" ? null : Number(String(totalTicket).replace(/,/g, ""))),
      });
    }
    const { data, error } = await supabase.rpc("recepcion_cargar_renglones", {
      p_session_token: tok,
      p_recepcion_id: recId,
      p_items: renglonesListos,
    });
    setSubiendo(false);
    if (error) {
      rpcError(error, "No se cargó el ticket");
      return;
    }
    aplicarDoc(data);
    ticketListaRef.current = true;
    const n = renglonesListos.length;
    const packs = renglonesListos.filter((r) => r.piezas_por_empaque).length;
    showToast(
      packs
        ? `${n} renglón${n === 1 ? "" : "es"} · ${packs} pack${packs === 1 ? "" : "s"} abierto${packs === 1 ? "" : "s"} a pieza. Escanea y pon MMAA.`
        : `${n} renglón${n === 1 ? "" : "es"} del ticket. Escanea cada caja y pon MMAA.`,
      "success",
    );
    setTimeout(() => scanRef.current?.focus(), 40);
  };

  const onCsvFile = async (file) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseTicketCsv(text);
    if (parsed.proveedor) setProveedor(normalizeProveedorCompra(parsed.proveedor));
    if (parsed.folio) setFolio(parsed.folio);
    if (parsed.total != null) setTotalTicket(String(parsed.total));
    await cargarRenglones(parsed.renglones, parsed);
  };

  const onPdfFile = async (file) => {
    if (!file) return;
    setSubiendo(true);
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    const b64 = btoa(binary);
    const tok = sessionTok();
    try {
      const resp = await fetch("/api/inventarioProcesarPdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          session_token: tok,
          archivo_base64: b64,
          solo_extraer: true,
          proveedor: proveedor.trim() || undefined,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setSubiendo(false);
        showToast(json.error || "No se pudo leer el PDF", "error");
        return;
      }
      if (json.proveedor) setProveedor(normalizeProveedorCompra(json.proveedor));
      if (json.folio) setFolio(String(json.folio));
      if (json.total != null) setTotalTicket(String(json.total));
      await cargarRenglones(json.renglones || [], {
        folio: json.folio,
        proveedor: normalizeProveedorCompra(json.proveedor) || json.proveedor,
        total: json.total,
      });
    } catch (e) {
      setSubiendo(false);
      showToast(e.message || "Error leyendo PDF", "error");
    }
  };

  const guardarCabecera = async (patch = {}) => {
    if (!doc?.id) return;
    const tok = sessionTok();
    const total = totalTicket.trim() === "" ? null : Number(String(totalTicket).replace(/,/g, ""));
    const prov = patch.proveedor !== undefined ? patch.proveedor : proveedor;
    const { data, error } = await supabase.rpc("recepcion_guardar_cabecera", {
      p_session_token: tok,
      p_recepcion_id: doc.id,
      p_proveedor: String(prov || "").trim() || null,
      p_folio: folio.trim() || null,
      p_total_ticket: Number.isFinite(total) ? total : null,
    });
    if (error) rpcError(error, "No se guardó la cabecera");

    else aplicarDoc(data);
  };

  const copiarCodigo = async (codigo) => {
    try {
      await navigator.clipboard.writeText(String(codigo || ""));
      setCodigoCopiado(String(codigo || ""));
      setTimeout(() => setCodigoCopiado(""), 2000);
    } catch {
      showToast("Copia el código a mano: " + codigo, "info");
    }
  };

  const resetLinea = () => {
    setScan("");
    setQty("");
    setCad("");
    setCosto("");
    setAltaNombre("");
    setAltaMarca("");
    setAltaPresentacion("");
    setAltaPrincipio("");
    setAltaTipo("generico");
    setPendiente(null);
    setErrorLinea("");
    setTimeout(() => scanRef.current?.focus(), 30);
  };

  const parchearFotoProductoLocal = (productoId, publicUrl) => {
    const pid = productoId;
    setProductos((prev) => prev.map((p) => (
      p.id === pid ? { ...p, imagen_url: publicUrl, imagen_mobile_url: publicUrl } : p
    )));
    setPendiente((p) => {
      if (!p?.producto || p.producto.id !== pid) return p;
      return {
        ...p,
        producto: { ...p.producto, imagen_url: publicUrl, imagen_mobile_url: publicUrl },
      };
    });
  };

  const onTomarFotoProducto = async (file) => {
    if (!file) return;
    const prod = pendiente?.producto;
    const productoId = prod?.id;
    if (!productoId) {
      showToast("Primero da de alta el producto para poder guardar la foto.", "warning");
      return;
    }
    const tok = sessionTok();
    if (!tok) return;
    setSubiendoFoto(true);
    try {
      const { publicUrl } = await subirFotoProducto({
        supabase,
        sessionToken: tok,
        productoId,
        file,
        sku: prod?.sku || pendiente?.codigo,
      });
      parchearFotoProductoLocal(productoId, publicUrl);
      showToast("✅ Foto guardada", "success");
      avisarCatalogoCambio({ origen: "recibir-foto" });
    } catch (e) {
      showToast(e?.message || "No se pudo subir la foto", "error");
    } finally {
      setSubiendoFoto(false);
      if (fotoCamRef.current) fotoCamRef.current.value = "";
    }
  };

  const abrirPorCodigoLista = async (raw) => {
    const codigo = normalizeBarcodeRaw(raw) || String(raw || "").trim();
    setListaScan("");
    if (!codigo) return;
    const hits = pendientes.filter((t) => ticketMatchScan(t, codigo));
    if (hits.length === 1) {
      await abrirPendiente(hits[0].id);
      return;
    }
    if (hits.length > 1) {
      showToast("Ese código está en más de un ticket. Toca la tarjeta.", "warning");
      return;
    }
    showToast("Esa caja no está en un ticket pendiente. Toca la tarjeta o captura el ticket abajo.", "warning");
  };

  const abrirPendiente = async (id) => {
    const tok = sessionTok();
    if (!tok || !id) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("recepcion_abrir_existente", {
      p_session_token: tok,
      p_recepcion_id: id,
    });
    setSaving(false);
    if (error) {
      rpcError(error, "No se pudo abrir el ticket");
      return;
    }
    const rec = aplicarDoc(data);
    const lista = Array.isArray(rec?.items) ? rec.items : [];
    ticketListaRef.current = lista.length > 0 || recepcionEsTicketDocumento(lista);
    setTimeout(() => scanRef.current?.focus(), 40);
  };

  const elegirCarga = async (id) => {
    if (doc?.id === id) {
      setTimeout(() => scanRef.current?.focus(), 40);
      return;
    }
    resetLinea();
    await abrirPendiente(id);
  };

  const volverALista = async () => {
    setDoc(null);
    setProveedor("");
    setFolio("");
    setTotalTicket("");
    ticketListaRef.current = false;
    resetLinea();
    await cargarLista();
    avisarRecibirActualizado();
  };

  const resolverScan = (raw) => {
    const codigo = normalizeBarcodeRaw(raw) || String(raw || "").trim();
    if (!codigo) return null;
    const exact = findProductExactScan(productos, codigo);
    if (exact) {
      return { codigo, producto: exact, pendienteAlta: false };
    }
    if (looksLikeBarcodeInput(codigo) || /^\d{8,}$/.test(codigo)) {
      return { codigo, producto: null, pendienteAlta: true };
    }
    return { codigo, producto: null, pendienteAlta: false, noEncontrado: !looksLikeInternalSku(codigo) };
  };

  const abrirRenglon = (it, codigoOverride) => {
    if (!it) return;
    if (it.confirmado && it.fecha_caducidad) {
      setErrorLinea("Ya está en este ticket.");
      return;
    }
    try { scanRef.current?.blur(); } catch (_) { /* Safari */ }
    const codigo = codigoOverride || it.codigo_escaneado || it.sku || "";
    const nombreSnap = String(it.nombre || "").trim();
    const prodCat = it.producto_id
      ? productos.find((p) => p.id === it.producto_id)
      : findProductExactScan(productos, codigo);
    const costoAuto = costoSugeridoRecepcion({ item: it, producto: prodCat });
    setErrorLinea("");
    setPendiente({
      codigo,
      producto: {
        id: it.producto_id || prodCat?.id,
        nombre: it.nombre || prodCat?.nombre,
        sku: it.sku || prodCat?.sku,
        costo: prodCat?.costo,
        precio: it.precio ?? prodCat?.precio,
        tipo: it.tipo || prodCat?.tipo,
        imagen_url: prodCat?.imagen_url || "",
        imagen_mobile_url: prodCat?.imagen_mobile_url || "",
      },
      pendienteAlta: it.pendiente_alta,
      itemId: it.id,
      loteDistinto: it.lote_distinto,
      numeroLote: it.numero_lote,
      lotesPiso: it.lotes_piso,
    });
    setScan(codigo);
    setQty(String(it.cantidad || 1));
    setCosto(costoAuto != null ? String(costoAuto) : "");
    // Ticket PDF/CSV ya trae descripción en nombre_snapshot: precargar el alta.
    // Antes el input quedaba vacío y parecía que "no llenamos el nombre".
    if (it.pendiente_alta && nombreSnap) {
      const parted = partirNombreMostrador(nombreSnap);
      setAltaNombre(parted.nombre || nombreSnap);
      setAltaPresentacion(parted.presentacion || "");
      setAltaMarca("");
      setAltaPrincipio("");
    } else {
      setAltaNombre("");
      setAltaPresentacion("");
      setAltaMarca("");
      setAltaPrincipio("");
    }
    setTimeout(() => {
      if (it.pendiente_alta && !nombreSnap) altaNombreRef.current?.focus();
      else cadRef.current?.focus();
    }, 30);
  };

  const tomarScan = (raw) => {
    const codigo = normalizeBarcodeRaw(raw) || String(raw || "").trim();
    if (!codigo) return;
    const items = doc?.items || [];
    const esTicket = ticketListaRef.current || recepcionEsTicketDocumento(items);
    const hit = resolverEscaneoRecepcion({
      items,
      codigo,
      productos,
      esTicketDocumento: esTicket,
    });

    if (hit.tipo === "ya_confirmado") {
      setScan("");
      setErrorLinea("Ya está en este ticket.");
      return;
    }
    if (hit.tipo === "fuera") {
      setScan("");
      if (hit.motivo === "serial_point" || esSerialTerminalPoint(codigo)) {
        setErrorLinea("Eso es el serial de la terminal Point, no un producto. Escanea el código de barras de la caja.");
      } else {
        setErrorLinea("Ese beep no está en este ticket. Toca el renglón gris de esa caja y teclea MMAA.");
      }
      return;
    }
    if (hit.tipo === "gris") {
      abrirRenglon(hit.item, hit.codigo);
      return;
    }

    const r = resolverScan(raw);
    if (!r) return;
    if (r.noEncontrado && !r.pendienteAlta) {
      setErrorLinea("Producto no encontrado. Escanea el código de la caja.");
      setScan("");
      return;
    }
    try { scanRef.current?.blur(); } catch (_) { /* Safari */ }
    setErrorLinea("");
    setPendiente(r);
    setScan(r.codigo);
    const costoAuto = costoSugeridoRecepcion({ producto: r.producto });
    setCosto(costoAuto != null ? String(costoAuto) : "");
    if (r.pendienteAlta) {
      const snap = String(r.producto?.nombre || "").trim();
      const parted = partirNombreMostrador(snap);
      setAltaNombre(parted.nombre || snap);
      setAltaPresentacion(parted.presentacion || "");
      setAltaMarca(String(r.producto?.marca || "").trim());
      setAltaPrincipio(String(r.producto?.principio_activo || "").trim());
    } else {
      setAltaNombre("");
      setAltaPresentacion("");
      setAltaMarca("");
      setAltaPrincipio("");
    }
    setTimeout(() => {
      if (r.pendienteAlta && !String(r.producto?.nombre || "").trim()) {
        altaNombreRef.current?.focus();
      } else {
        qtyRef.current?.focus();
      }
    }, 30);
  };

  const cancelScanIdle = () => {
    if (scanIdleRef.current) {
      clearTimeout(scanIdleRef.current);
      scanIdleRef.current = null;
    }
  };

  const programarScanPistola = (raw) => {
    cancelScanIdle();
    const codigo = normalizeBarcodeRaw(raw);
    if (looksLikeInternalSku(codigo)) {
      /* SKU interno: disparar igual que EAN completo */
    } else if (esSerialTerminalPoint(codigo)) {
      /* Serial Point: avisar al soltar beep, no dejarlo pegado en el recuadro */
    } else if (!eanPistolaListo(codigo)) {
      return;
    }
    scanIdleRef.current = setTimeout(() => {
      scanIdleRef.current = null;
      tomarScan(codigo);
    }, 140);
  };

  const onScanKey = (e) => {
    if (e.key !== "Enter" && e.key !== "Tab") return;
    e.preventDefault();
    cancelScanIdle();
    tomarScan(e.currentTarget.value);
  };

  const onQtyKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); resetLinea(); return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    const n = parseInt(qty, 10);
    if (!n || n <= 0) { setErrorLinea("Cantidad"); return; }
    cadRef.current?.focus();
  };

  const onQtyChange = (val) => {
    if (looksLikeBarcodeInput(val)) {
      setQty("");
      tomarScan(val);
      return;
    }
    setQty(val.replace(/[^\d]/g, "").slice(0, 5));
  };

  const onCostoChange = (val) => {
    if (looksLikeBarcodeInput(val)) {
      setCosto("");
      tomarScan(val);
      return;
    }
    // un punto, dos decimales; la pistola nunca escribe aquí
    const limpio = val.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
    const [ent, dec] = limpio.split(".");
    setCosto(dec === undefined ? ent.slice(0, 7) : `${ent.slice(0, 7)}.${dec.slice(0, 2)}`);
  };

  const onCadChange = (val) => {
    if (looksLikeBarcodeInput(val)) {
      setCad("");
      tomarScan(val);
      return;
    }
    setCad(val.replace(/\D/g, "").slice(0, 6));
  };

  const guardarLinea = async () => {
    if (!doc?.id || !pendiente) return;
    const n = parseInt(qty, 10);
    if (!n || n <= 0) { setErrorLinea("Pon la cantidad"); qtyRef.current?.focus(); return; }
    const iso = parseCaducidadMMAA(cad);
    if (!iso) { setErrorLinea("Caducidad MMAA — ej. 0629"); cadRef.current?.focus(); return; }
    const costoN = costo.trim() === "" ? null : Number(costo);
    if (costoN != null && (!Number.isFinite(costoN) || costoN <= 0)) {
      setErrorLinea("El costo tiene que ser un número mayor que cero");
      costoRef.current?.focus();
      return;
    }
    setSaving(true);
    setErrorLinea("");
    const tok = sessionTok();
    if (pendiente.pendienteAlta && !pendiente.producto?.id) {
      const nombre = altaNombre.trim();
      if (!nombre) {
        setSaving(false);
        setErrorLinea("Pon el nombre del producto");
        return;
      }
      const itemRow = (doc?.items || []).find((i) => i.id === pendiente.itemId);
      const codigoAlta = String(itemRow?.codigo_escaneado || pendiente.codigo || "").trim();
      const pdata = payloadAltaRecepcion({
        nombre,
        codigo: codigoAlta,
        tipo: altaTipo,
        costo: costoN,
        marca: altaMarca,
        presentacion: altaPresentacion,
        principio_activo: altaPrincipio,
      });
      if (!pdata.precio || !pdata.costo) {
        setSaving(false);
        setErrorLinea("El costo de la factura es obligatorio para darlo de alta");
        return;
      }
      const { data: created, error: altaErr } = await supabase.rpc("create_producto_secure", {
        p_session_token: tok,
        p_producto_data: pdata,
        p_cantidad_inicial: 0,
        p_numero_lote: null,
        p_fecha_caducidad: null,
        p_costo_unitario: costoN,
      });
      if (altaErr) {
        setSaving(false);
        setErrorLinea(altaErr.message || "No se pudo dar de alta. Hazlo como gerente en Catálogo.");
        return;
      }
      const nuevo = Array.isArray(created) ? created[0] : created;
      if (nuevo?.producto_id) {
        const altaProd = {
          id: nuevo.producto_id,
          nombre: pdata.nombre,
          sku: pdata.sku,
          codigo_barras: pdata.codigo_barras,
          activo: true,
          costo: pdata.costo,
          tipo: pdata.tipo,
          imagen_url: "",
          imagen_mobile_url: "",
        };
        setProductos((prev) => [...prev, altaProd]);
        setPendiente((p) => (p ? {
          ...p,
          producto: { ...(p.producto || {}), ...altaProd },
        } : p));
      }
    }
    let data;
    let error;
    if (pendiente.itemId) {
      ({ data, error } = await supabase.rpc("recepcion_confirmar_item", {
        p_session_token: tok,
        p_item_id: pendiente.itemId,
        p_fecha_caducidad: iso,
        p_cantidad: n,
        p_costo: costoN,
      }));
    } else {
      ({ data, error } = await supabase.rpc("recepcion_agregar_item", {
        p_session_token: tok,
        p_recepcion_id: doc.id,
        p_codigo: pendiente.codigo,
        p_cantidad: n,
        p_fecha_caducidad: iso,
        p_costo: costoN,
      }));
    }
    setSaving(false);
    if (error) { setErrorLinea(mensajeErrorRecepcion(error)); return; }
    const applied = aplicarDoc(data);
    const huerfanos = recepcionItemsVerdeSinStock(applied?.items);
    if (huerfanos.length > 0) {
      showToast(
        `${huerfanos.length} renglón${huerfanos.length === 1 ? "" : "es"} quedó confirmado pero SIN entrar a inventario. Toca Guardar lo confirmado o avisa al dueño.`,
        "warning",
      );
    } else {
      avisarCatalogoCambio({ origen: "recibir" });
    }
    resetLinea();
  };

  const onCostoKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); resetLinea(); return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    guardarLinea();
  };

  const onCadKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); resetLinea(); return; }
    if (e.key !== "Enter") return;
    e.preventDefault();
    guardarLinea();
  };

  const quitar = async (itemId) => {
    const tok = sessionTok();
    const { data, error } = await supabase.rpc("recepcion_quitar_item", {
      p_session_token: tok,
      p_item_id: itemId,
    });
    if (error) rpcError(error, "No se pudo quitar");
    else aplicarDoc(data);
    scanRef.current?.focus();
  };

  const descartar = async () => {
    if (!doc?.id) return;
    if (!window.confirm("¿Borrar este borrador? No se crea stock.")) return;
    const tok = sessionTok();
    const { error } = await supabase.rpc("recepcion_descartar", {
      p_session_token: tok,
      p_recepcion_id: doc.id,
    });
    if (error) { rpcError(error, "No se pudo descartar"); return; }
    showToast("Borrador descartado", "info");
    await volverALista();
  };

  const cerrar = async () => {
    if (!doc?.id) return;
    const lista = Array.isArray(doc.items) ? doc.items : [];
    const anaquelSinCad = lista.filter((i) => i.lote_id && !i.fecha_caducidad).length;
    const grisPendiente = lista.filter((i) => !i.pendiente_alta && !i.confirmado).length;
    const confirmadosOk = lista.filter((i) => i.confirmado && i.fecha_caducidad).length;
    if (anaquelSinCad > 0) {
      showToast(`Faltan ${anaquelSinCad} caducidad(es) de cajas ya en anaquel. Escanea cada una y teclea MMAA (ej. 0629).`, "warning");
      return;
    }
    if (confirmadosOk === 0) {
      showToast("Escanea cada caja y teclea caducidad MMAA antes de cerrar.", "warning");
      return;
    }
    const noRegistrados = lista.filter((i) => i.pendiente_alta);
    if (noRegistrados.length > 0) {
      const detalle = noRegistrados.map((i) => `  · ${i.codigo_escaneado} × ${i.cantidad}`).join("\n");
      const seguir = window.confirm(
        `OJO: ${noRegistrados.length} producto(s) aún no están en catálogo y NO van a entrar a stock:\n\n${detalle}\n\n` +
        "No los des de alta en Inventario → Catálogo. Quédate en Recibir: escanea cada caja y teclea caducidad MMAA.\n\n" +
        "¿Cerrar de todos modos y dejar esas piezas fuera del inventario?",
      );
      if (!seguir) return;
    }
    const yaEnAnaquel = lista.some((i) => i.lote_id);
    const verdesSinStock = recepcionItemsVerdeSinStock(lista);
    let msg;
    if (grisPendiente > 0) {
      msg = `Hay ${grisPendiente} sin escanear. ¿Mandar a autorizar las ${confirmadosOk} confirmadas y dejar ${grisPendiente} pendiente${grisPendiente === 1 ? "" : "s"} en Recibir?`;
    } else if (verdesSinStock.length > 0) {
      msg = `Hay ${verdesSinStock.length} confirmado${verdesSinStock.length === 1 ? "" : "s"} sin lote en anaquel. ¿Entrar ese stock a Inventario/POS ahora?`;
    } else if (yaEnAnaquel) {
      msg = "¿Cerrar? Se guardan las caducidades de caja. No se vuelve a sumar lo que ya está en anaquel.";
    } else {
      msg = `¿Cerrar recepción de ${confirmadosOk} renglón${confirmadosOk === 1 ? "" : "es"}? Se manda a "Por autorizar": entra al inventario y al POS cuando un administrador lo autorice.`;
    }
    if (!window.confirm(msg)) return;
    const tok = sessionTok();
    setSaving(true);
    await guardarCabecera();
    const { data, error } = await supabase.rpc("recepcion_cerrar", {
      p_session_token: tok,
      p_recepcion_id: doc.id,
    });
    setSaving(false);
    if (error) { rpcError(error, "No se pudo cerrar"); return; }
    const applied = aplicarDoc(data);
    avisarCatalogoCambio({ origen: "recibir-cerrar" });
    const siguenHuerfanos = recepcionItemsVerdeSinStock(applied?.items);
    if (siguenHuerfanos.length > 0) {
      showToast(
        `${siguenHuerfanos.length} renglón${siguenHuerfanos.length === 1 ? "" : "es"} confirmado sin lote: falta correr el SQL de reparación en Supabase (patch_recepcion_verde_sin_stock). El ticket sigue abierto.`,
        "warning",
      );
      return;
    }
    try {
      await fetch("/api/inventarioProcesarPdf?type=ultima-compra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_token: tok, recepcion_id: applied?.id || doc.id }),
      });
    } catch {
      /* la columna se puede rellenar después; el stock ya entró */
    }
    const estado = applied?.estado;
    const siguenPendientes = (applied?.sin_confirmar || 0) > 0 && estado === "borrador";
    if (!siguenPendientes) {
      const totalTicket = Number(applied?.total_ticket ?? doc?.total_ticket ?? String(totalTicket).replace(",", ".")) || null;
      setPagoTicket({
        id: applied?.id || doc.id,
        proveedor: applied?.proveedor || doc?.proveedor || proveedor,
        folio: applied?.folio || doc?.folio || null,
        total: totalTicket,
      });
    }
    if (siguenPendientes) {
      showToast(`Lo confirmado se mandó a autorizar. Quedan ${applied.sin_confirmar} pendiente${applied.sin_confirmar === 1 ? "" : "s"} en Recibir.`, "warning");
      return;
    }
    if (estado === "pendiente_alta") {
      showToast(`Enviado a autorizar. ${applied.pendientes_alta} código(s) no están en catálogo — quedan pendientes de alta.`, "warning");
    } else {
      const quedan = pendientes.filter((t) => t.id !== doc.id).length;
      showToast(
        quedan > 0
          ? "Guardado. Toca el siguiente proveedor."
          : `Enviado a autorizar · ${applied?.piezas || 0} pzas. Entra al inventario cuando lo autoricen.`,
        "success",
      );
    }
    setDoc(null);
    setProveedor("");
    setFolio("");
    setTotalTicket("");
    ticketListaRef.current = false;
    resetLinea();
    await cargarLista();
    avisarRecibirActualizado();
  };

  const items = Array.isArray(doc?.items)
    ? [...doc.items].sort((a, b) => Number(!!a.confirmado) - Number(!!b.confirmado) || Number(b.id) - Number(a.id))
    : [];
  const anaquelSinCad = items.filter((i) => i.lote_id && !i.fecha_caducidad).length;
  const sinRegistrar = items.filter((i) => i.pendiente_alta);
  const grisPendiente = items.filter((i) => !i.pendiente_alta && !i.confirmado).length;
  const confirmadosOk = items.filter((i) => i.confirmado && i.fecha_caducidad).length;
  const verdesSinStock = recepcionItemsVerdeSinStock(items);
  const puedeCerrar = confirmadosOk > 0 && anaquelSinCad === 0;
  const cadPreview = etiquetaCaducidadMMAA(cad);
  const costoAnterior = pendiente?.itemId
    ? Number((doc?.items || []).find((i) => i.id === pendiente.itemId)?.costo_estimado)
    : Number(pendiente?.producto?.costo);
  const costoTecleado = costo.trim() === "" ? null : Number(costo);
  const costoCambia = Number.isFinite(costoAnterior) && costoAnterior > 0
    && costoTecleado != null && Number.isFinite(costoTecleado)
    && Math.abs(costoTecleado - costoAnterior) > 0.005;
  const ticketNum = totalTicket.trim() === "" ? null : Number(String(totalTicket).replace(/,/g, ""));
  const estimado = Number(doc?.subtotal_estimado) || 0;

  const tabBar = (
    <div style={{ display: "flex", gap: 6, borderBottom: `1px solid ${C.border}`, marginBottom: 16 }}>
      {[
        { id: "recibir", label: "Recibir", Icon: ScanLine },
        { id: "historia", label: "Historia", Icon: History },
        ...(puedeAutorizar ? [{ id: "autorizar", label: "Por autorizar", Icon: ShieldCheck, badge: porAutorizar }] : []),
      ].map(({ id, label, Icon, badge }) => {
        const activo = vista === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setVista(id)}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              padding: "9px 14px", marginBottom: -1,
              background: "transparent", border: "none",
              borderBottom: `2px solid ${activo ? BRAND.primary : "transparent"}`,
              color: activo ? BRAND.primary : C.textMid,
              fontWeight: 700, fontSize: 13, cursor: "pointer",
            }}
          >
            <Icon size={15} strokeWidth={2.1} />
            {label}
            {badge > 0 ? (
              <span style={{ minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9, background: C.red, color: "#fff", fontSize: 11, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                {badge}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );

  if (vista === "autorizar" && puedeAutorizar) {
    return (
      <div style={{ padding: isMobile ? "12px 16px 32px" : "18px 24px 40px", maxWidth: 1280 }}>
        <div style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0, color: C.text, fontSize: 20, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
            <ScanLine size={22} strokeWidth={2.2} /> Recibir
          </h2>
        </div>
        {tabBar}
        <PorAutorizarPanel onConteo={setPorAutorizar} />
      </div>
    );
  }

  if (vista === "historia") {
    return (
      <div style={{ padding: isMobile ? "12px 16px 32px" : "18px 24px 40px", maxWidth: 1180 }}>
        <div style={{ marginBottom: 16 }}>
          <h2 style={{ margin: 0, color: C.text, fontSize: 20, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
            <ScanLine size={22} strokeWidth={2.2} /> Recibir
          </h2>
          <AyudaDesplegable>
            Todo lo que has comprado, ticket por ticket. Cada columna es una entrada; el color dice si esa vez salió más barato o más caro que la compra anterior.
          </AyudaDesplegable>
        </div>
        {tabBar}
        <RecepcionHistorial ocultarMontos={ocultarMontos} />
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 28, color: C.textMid }}>Cargando recepción…</div>
    );
  }

  return (
    <div style={{ padding: isMobile ? "12px 16px 32px" : "18px 24px 40px", maxWidth: 720 }}>
      <input ref={pdfRef} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPdfFile(f); }} />
      <input ref={csvRef} type="file" accept=".csv,text/csv,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onCsvFile(f); }} />
      <div style={{ marginBottom: 16 }}>
        {doc ? (
          <div>
            <button
              type="button"
              onClick={volverALista}
              disabled={saving}
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                margin: "0 0 10px", padding: "8px 2px",
                border: "none", background: "transparent",
                color: C.text, fontWeight: 700, fontSize: 14,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              <ArrowLeft size={18} strokeWidth={2.2} />
              Tickets
            </button>
            <div>
              <h2 style={{ margin: 0, color: C.text, fontSize: 20, fontWeight: 800, letterSpacing: -0.3 }}>
                {etiquetaProveedorLista(doc.proveedor)}
              </h2>
              <p style={{ margin: "4px 0 0", color: C.textMid, fontSize: 13 }}>
                {doc.folio ? `Folio ${doc.folio}` : "Sin folio"}
                {" · "}escanea la caja o toca el renglón gris para grabarlo
              </p>
              <div style={{ color: C.text, fontWeight: 800, fontSize: 14, letterSpacing: -0.3, marginTop: 8 }}>
                {doc.renglones || 0} renglones · {(doc.items || []).filter((i) => i.confirmado).length} ok
                {(doc.sin_confirmar > 0) ? ` · ${doc.sin_confirmar} sin caducidad` : ""}
              </div>
              {formatoFechaRecepcionTicket(doc.fecha) ? (
                <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>
                  {formatoFechaRecepcionTicket(doc.fecha)}
                </div>
              ) : null}
              {ticketNum != null && Number.isFinite(ticketNum) && !ocultarMontos && (
                <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>
                  estimado {fmt(estimado)} de {fmt(ticketNum)} del ticket
                </div>
              )}
            </div>
          </div>
        ) : (
          <div>
            <h2 style={{ margin: 0, color: C.text, fontSize: 20, fontWeight: 800, display: "flex", alignItems: "center", gap: 8 }}>
              <ScanLine size={22} strokeWidth={2.2} /> Recibir
            </h2>
            <AyudaDesplegable>
              Si hay un pedido vivo, tócalo (sale el nombre de la tienda). Si son pocas piezas, llena el ticket abajo y escanea.
            </AyudaDesplegable>
          </div>
        )}
      </div>

      {!doc && tabBar}

      {pendientes.length > 0 && !doc && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(158px, 1fr))",
            gap: 8,
            marginBottom: 16,
          }}
        >
          {pendientes.map((t) => {
            const activo = doc?.id === t.id;
            const cajas = t.renglones || 0;
            const fechaTicket = formatoFechaRecepcionTicket(t.fecha);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => elegirCarga(t.id)}
                disabled={saving}
                style={{
                  minWidth: 0,
                  width: "100%",
                  textAlign: "left",
                  background: activo ? `${BRAND.primary}14` : C.card,
                  border: `2px solid ${activo ? BRAND.primary : C.border}`,
                  borderRadius: 12,
                  padding: "12px 14px",
                  cursor: "pointer",
                }}
              >
                <div style={{ color: activo ? BRAND.primary : C.text, fontWeight: 800, fontSize: 16 }}>
                  {etiquetaProveedorLista(t.proveedor)}
                </div>
                <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>
                  {cajas} {cajas === 1 ? "caja" : "cajas"}
                </div>
                {fechaTicket ? (
                  <div style={{ color: C.textMid, fontSize: 12, marginTop: 2 }}>
                    {fechaTicket}
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {!doc && pendientes.length === 0 && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: isMobile ? 20 : 24, color: C.textMid, fontSize: 13, lineHeight: 1.5, marginBottom: 16 }}>
          No hay pedidos vivos esperando entrada. Para un ticket chico, captura proveedor y folio abajo.
        </div>
      )}

      {!doc && (
        <form onSubmit={empezar} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: isMobile ? 16 : 22 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", marginBottom: 6 }}>
            Ticket que no está en la lista
          </div>
          <div style={{ color: C.text, fontWeight: 800, marginBottom: 6, fontSize: 15 }}>Entrada manual</div>
          <p style={{ margin: "0 0 14px", color: C.textMid, fontSize: 13, lineHeight: 1.45 }}>
            Pocas piezas: pon la tienda, el folio y empieza a escanear. No hace falta PDF.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr 1fr", gap: 12 }}>
            <div>
              <label style={labelS(C)} htmlFor="rc-prov">Proveedor</label>
              <ProveedorCombo
                id="rc-prov"
                value={proveedor}
                onChange={setProveedor}
                onCommit={(n) => setProveedor(normalizeProveedorCompra(n) || n)}
                proveedores={proveedores}
                C={C}
                style={inpBase(C)}
              />
            </div>
            <div>
              <label style={labelS(C)} htmlFor="rc-folio">Folio del ticket</label>
              <input id="rc-folio" value={folio} onChange={(e) => setFolio(e.target.value)} placeholder="440393" autoComplete="off" style={inpBase(C)} />
            </div>
            {!ocultarMontos && (
            <div>
              <label style={labelS(C)} htmlFor="rc-total">Total del ticket</label>
              <input
                id="rc-total"
                inputMode="decimal"
                value={totalTicket}
                onChange={(e) => setTotalTicket(e.target.value)}
                placeholder="9120.00"
                autoComplete="off"
                style={inpBase(C)}
              />
            </div>
            )}
          </div>
          <button
            type="submit"
            disabled={saving || subiendo}
            style={{
              marginTop: 16, padding: "12px 20px", borderRadius: 10, border: "none",
              background: BRAND.gradient, color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer",
              width: isMobile ? "100%" : "auto",
            }}
          >
            {saving ? "Abriendo…" : "Empezar a escanear"}
          </button>
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button type="button" disabled={subiendo} onClick={() => pdfRef.current?.click()} style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              {subiendo ? "Leyendo…" : "Subir PDF"}
            </button>
            <button type="button" disabled={subiendo} onClick={() => csvRef.current?.click()} style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              Subir CSV
            </button>
          </div>
          <div style={{ color: C.textDim, fontSize: 12, marginTop: 8, lineHeight: 1.45 }}>
            PDF/CSV es opcional (ticket largo). La caducidad siempre sale de la caja.
          </div>
        </form>
      )}

      {doc && (
        <div>
          <div style={{ background: C.card, border: `1px solid ${pendiente ? C.blue : C.border}`, borderRadius: 14, padding: 16, marginBottom: 16 }}>
            <label style={labelS(C)} htmlFor="rc-scan">Código de barras</label>
            <input
              id="rc-scan"
              ref={scanRef}
              value={scan}
              onChange={(e) => {
                setScan(e.target.value);
                setErrorLinea("");
                programarScanPistola(e.target.value);
              }}
              onKeyDown={onScanKey}
              placeholder="Pistola aquí"
              autoComplete="off"
              autoCapitalize="off"
              readOnly={!!pendiente}
              style={inpBase(C, { fontFamily: "ui-monospace, monospace", fontWeight: 700, letterSpacing: 0.4 })}
            />

            {pendiente && (
              <div style={{ marginTop: 12 }}>
                {pendiente.pendienteAlta ? (
                  <div style={{
                    background: C.redDim, border: "2px solid #fca5a5",
                    borderRadius: 10, padding: "12px 14px", marginBottom: 12,
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#b91c1c", fontWeight: 900, fontSize: 15 }}>
                      <AlertTriangle size={18} />
                      Este producto NO está registrado
                    </div>
                    <div style={{ color: C.text, fontSize: 13, lineHeight: 1.45, marginTop: 8 }}>
                      Nombre de mostrador (sin C/24 ni ml), marca o principio, cantidad y caducidad de la caja. El stock entra aquí, no en Catálogo.
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <label style={labelS(C)} htmlFor="rc-alta-nombre">Nombre</label>
                      <input
                        id="rc-alta-nombre"
                        className="farmacapital-field-input"
                        ref={altaNombreRef}
                        value={altaNombre}
                        onChange={(e) => setAltaNombre(e.target.value)}
                        onBlur={() => {
                          const parted = partirNombreMostrador(altaNombre, { presentacion: altaPresentacion });
                          if (parted.nombre && parted.nombre !== altaNombre) setAltaNombre(parted.nombre);
                          if (!altaPresentacion && parted.presentacion) setAltaPresentacion(parted.presentacion);
                        }}
                        placeholder="Antiflu-Des · Ibuprofeno 400 mg"
                        autoComplete="off"
                        style={inpAlta(C)}
                      />
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <label style={labelS(C)} htmlFor="rc-alta-marca">Marca</label>
                      <input
                        id="rc-alta-marca"
                        className="farmacapital-field-input"
                        value={altaMarca}
                        onChange={(e) => setAltaMarca(e.target.value)}
                        placeholder="Como en la caja"
                        autoComplete="off"
                        style={inpAlta(C)}
                      />
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <label style={labelS(C)} htmlFor="rc-alta-pres">Presentación</label>
                      <input
                        id="rc-alta-pres"
                        className="farmacapital-field-input"
                        value={altaPresentacion}
                        onChange={(e) => setAltaPresentacion(e.target.value)}
                        placeholder="24 cápsulas · 40 ml"
                        autoComplete="off"
                        style={inpAlta(C)}
                      />
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <label style={labelS(C)} htmlFor="rc-alta-principio">Principio activo</label>
                      <input
                        id="rc-alta-principio"
                        className="farmacapital-field-input"
                        value={altaPrincipio}
                        onChange={(e) => setAltaPrincipio(e.target.value)}
                        placeholder="Si es genérico o lo dice la caja"
                        autoComplete="off"
                        style={inpAlta(C)}
                      />
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <label style={labelS(C)} htmlFor="rc-alta-tipo">Tipo</label>
                      <select
                        id="rc-alta-tipo"
                        className="farmacapital-field-select"
                        value={altaTipo}
                        onChange={(e) => setAltaTipo(e.target.value)}
                        style={inpAlta(C)}
                      >
                        <option value="generico">Genérico · +60% al costo</option>
                        <option value="marca">Patente · +25% al costo</option>
                      </select>
                      <div style={{ color: C.textMid, fontSize: 11, marginTop: 4, lineHeight: 1.4 }}>
                        {(() => {
                          const d = desgloseAltaRecepcion(costo, altaTipo);
                          if (!d) return "El costo de la factura arma el precio de venta.";
                          return `Venta sugerida ${fmtPrecioVenta(d.precio)} (+${d.recargoPct}% al costo · margen real ${d.margenPct}%).`;
                        })()}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                      <code style={{
                        fontFamily: "ui-monospace, monospace", fontSize: 15, fontWeight: 800, letterSpacing: 0.5,
                        background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, padding: "6px 10px", color: C.text,
                      }}>
                        {pendiente.codigo}
                      </code>
                      <button
                        type="button"
                        onClick={() => copiarCodigo(pendiente.codigo)}
                        style={{
                          padding: "7px 12px", borderRadius: 8, border: `1px solid ${C.border}`,
                          background: C.card, color: C.textMid, fontWeight: 700, fontSize: 12, cursor: "pointer",
                        }}
                      >
                        {codigoCopiado === pendiente.codigo ? "Copiado ✓" : "Copiar código"}
                      </button>
                      {pendiente.producto?.id && !productoTieneFotoInventario(pendiente.producto) && (
                        <button
                          type="button"
                          disabled={subiendoFoto}
                          onClick={() => fotoCamRef.current?.click()}
                          style={{
                            padding: "7px 12px", borderRadius: 8, border: `1px solid ${C.border}`,
                            background: C.card, color: C.text, fontWeight: 700, fontSize: 12, cursor: "pointer",
                          }}
                        >
                          {subiendoFoto ? "Subiendo…" : "📷 Tomar foto"}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ background: C.blueDim, borderRadius: 10, padding: "10px 12px", marginBottom: 12 }}>
                    <div style={{ fontWeight: 800, color: C.text, fontSize: 15 }}>
                      {pendiente.producto?.nombre || "No está en el catálogo"}
                    </div>
                    <div style={{ color: C.textMid, fontSize: 12, marginTop: 2, fontFamily: "ui-monospace, monospace" }}>
                      {pendiente.codigo}
                      {pendiente.numeroLote ? ` · lote ticket ${pendiente.numeroLote}` : ""}
                    </div>
                    {pendiente.loteDistinto && (
                      <div style={{ color: "#b45309", fontSize: 12, fontWeight: 700, marginTop: 6 }}>
                        Lote distinto al de anaquel{Array.isArray(pendiente.lotesPiso) && pendiente.lotesPiso.length ? ` (piso: ${pendiente.lotesPiso.filter(Boolean).join(", ")})` : ""}. Confirma caducidad de esta caja.
                      </div>
                    )}
                    {(pendiente.producto?.precio || precioSugeridoAltaRecepcion(costo, pendiente.producto?.tipo)) ? (
                      <div style={{ color: C.textMid, fontSize: 12, fontWeight: 600, marginTop: 6 }}>
                        Venta {fmtPrecioVenta(pendiente.producto?.precio || precioSugeridoAltaRecepcion(costo, pendiente.producto?.tipo))} — corrobora. La caducidad sale de la caja.
                      </div>
                    ) : null}
                    {pendiente.producto?.id && !productoTieneFotoInventario(pendiente.producto) && (
                      <div style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          disabled={subiendoFoto}
                          onClick={() => fotoCamRef.current?.click()}
                          style={{
                            padding: "7px 12px", borderRadius: 8, border: `1px solid ${C.border}`,
                            background: C.card, color: C.text, fontWeight: 700, fontSize: 12, cursor: "pointer",
                          }}
                        >
                          {subiendoFoto ? "Subiendo…" : "📷 Tomar foto"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
                <input
                  ref={fotoCamRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: "none" }}
                  onChange={(e) => onTomarFotoProducto(e.target.files?.[0])}
                />
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(112px, 1fr))", gap: 10 }}>
                  <div>
                    <label style={labelS(C)} htmlFor="rc-qty">Cantidad</label>
                    <input
                      id="rc-qty"
                      ref={qtyRef}
                      inputMode="numeric"
                      value={qty}
                      onChange={(e) => onQtyChange(e.target.value)}
                      onKeyDown={onQtyKey}
                      placeholder="12"
                      autoComplete="off"
                      style={inpBase(C)}
                    />
                  </div>
                  <div>
                    <label style={labelS(C)} htmlFor="rc-cad">Caducidad MMAA</label>
                    <input
                      id="rc-cad"
                      ref={cadRef}
                      inputMode="numeric"
                      value={cad}
                      onChange={(e) => onCadChange(e.target.value)}
                      onKeyDown={onCadKey}
                      placeholder="0629"
                      autoComplete="off"
                      style={inpBase(C, { fontFamily: "ui-monospace, monospace" })}
                    />
                    {cadPreview ? (
                      <div style={{ color: C.greenDark || C.green, fontSize: 12, fontWeight: 700, marginTop: 4 }}>{cadPreview}</div>
                    ) : (
                      <div style={{ color: C.textDim, fontSize: 11, marginTop: 4 }}>Cuatro dígitos: mes y año de la caja</div>
                    )}
                  </div>
                  <div>
                    <label style={labelS(C)} htmlFor="rc-costo">Costo por pieza</label>
                    <input
                      id="rc-costo"
                      ref={costoRef}
                      inputMode="decimal"
                      value={costo}
                      onChange={(e) => onCostoChange(e.target.value)}
                      onKeyDown={onCostoKey}
                      placeholder="13.61"
                      autoComplete="off"
                      style={inpBase(C)}
                    />
                    <div style={{ color: costoCambia ? "#b45309" : C.textDim, fontSize: 11, fontWeight: costoCambia ? 700 : 400, marginTop: 4 }}>
                      {costoCambia
                        ? `Antes ${fmt(costoAnterior)} — se guarda el nuevo`
                        : costo.trim()
                          ? "Ya viene del ticket o del catálogo. Corrobora si la factura dice otro."
                          : "Si la factura trae costo, escríbelo. La caducidad sí o sí sale de la caja."}
                    </div>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <button type="button" onClick={resetLinea} style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${C.border}`, background: "transparent", color: C.textMid, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={guardarLinea}
                    disabled={saving}
                    style={{
                      flex: 1, padding: "10px 14px", borderRadius: 8,
                      border: pendiente.pendienteAlta ? "1px solid #fca5a5" : "none",
                      background: pendiente.pendienteAlta ? C.card : BRAND.gradient,
                      color: pendiente.pendienteAlta ? "#b91c1c" : "#fff",
                      fontWeight: 800, fontSize: 13, cursor: "pointer",
                    }}
                  >
                    {saving
                      ? "Guardando…"
                      : pendiente.pendienteAlta
                        ? "Dar de alta y guardar renglón"
                        : "Guardar renglón"}
                  </button>
                </div>
              </div>
            )}
            {errorLinea && <div style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 10 }}>{errorLinea}</div>}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
            {items.length === 0 && (
              <div style={{ color: C.textMid, fontSize: 13, padding: "20px 8px", textAlign: "center" }}>
                Escanea cada caja. Pon cantidad y caducidad MMAA.
              </div>
            )}
            {items.map((it) => {
              const ok = it.confirmado && it.fecha_caducidad;
              const verdeMentira = recepcionItemVerdeSinStock(it);
              const activo = pendiente?.itemId === it.id;
              const prodItem = it.producto_id
                ? productos.find((p) => p.id === it.producto_id)
                : findProductExactScan(productos, it.codigo_escaneado || it.sku || "");
              const sinFoto = Boolean(prodItem) && !productoTieneFotoInventario(prodItem);
              const bg = it.pendiente_alta
                ? C.amberDim
                : verdeMentira
                  ? "#fef3c7"
                  : ok
                    ? C.greenDim
                    : activo
                      ? `${BRAND.primary}14`
                      : "#f1f5f9";
              const border = it.pendiente_alta
                ? "#f5d78a"
                : verdeMentira
                  ? "#f59e0b"
                  : ok
                    ? "#86efac"
                    : activo
                      ? BRAND.primary
                      : C.border;
              return (
              <div
                key={it.id}
                style={{
                  display: "flex",
                  alignItems: "stretch",
                  gap: 4,
                  background: bg,
                  border: `1px solid ${border}`,
                  borderRadius: 12,
                }}
              >
                <button
                  type="button"
                  onClick={() => abrirRenglon(it)}
                  style={{
                    flex: 1, minWidth: 0, textAlign: "left",
                    display: "flex", alignItems: "center", gap: 10,
                    padding: "10px 12px",
                    border: "none", background: "transparent",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ color: C.text, fontWeight: 700, fontSize: 14, lineHeight: 1.3, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <span>{it.nombre}</span>
                      {sinFoto && (
                        <span style={{
                          fontSize: 10, fontWeight: 800, color: "#92400e",
                          background: "#fef3c7", border: "1px solid #fcd34d",
                          borderRadius: 999, padding: "2px 7px",
                        }}>
                          📷 sin foto
                        </span>
                      )}
                    </div>
                    <div style={{ color: C.textMid, fontSize: 11, marginTop: 2 }}>
                      {it.pendiente_alta ? "Pendiente de alta" : (it.sku || "")}
                      {it.numero_lote ? ` · lote ${it.numero_lote}` : ""}
                      {verdeMentira
                        ? " · CONFIRMADO SIN STOCK — toca Guardar lo confirmado"
                        : ok
                          ? ` · cad ${formatCaducidadMesAnio(it.fecha_caducidad)}${it.revision_estado === "pendiente" && !it.lote_id ? " · por autorizar" : ""}`
                          : " · toca para grabar · falta caducidad"}
                      {it.lote_distinto && !ok ? " · lote distinto al piso" : ""}
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 16, color: C.text, fontVariantNumeric: "tabular-nums" }}>
                    {it.cantidad}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${it.nombre}`}
                  onClick={() => quitar(it.id)}
                  style={{ border: "none", background: "transparent", color: C.textDim, cursor: "pointer", fontSize: 18, padding: "4px 10px" }}
                >
                  ×
                </button>
              </div>
              );
            })}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {sinRegistrar.length > 0 && (
              <div style={{ background: C.redDim, border: "2px solid #fca5a5", borderRadius: 10, padding: "12px 14px", color: C.text, fontSize: 13, lineHeight: 1.45 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#b91c1c", fontWeight: 900, marginBottom: 6 }}>
                  <AlertTriangle size={16} />
                  {sinRegistrar.length} producto{sinRegistrar.length === 1 ? "" : "s"} sin registrar en catálogo
                </div>
                No vayas a Inventario → Catálogo. Quédate aquí: escanea cada caja y teclea la caducidad (MMAA).
                Si cierras así, esas piezas <u>no entran a stock</u>:
                <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, marginTop: 8, color: C.textMid }}>
                  {sinRegistrar.map((i) => `${i.codigo_escaneado} × ${i.cantidad}`).join("  ·  ")}
                </div>
              </div>
            )}
            {anaquelSinCad > 0 && (
              <div style={{ background: C.amberDim, border: `1px solid #f5d78a`, borderRadius: 10, padding: "12px 14px", color: C.text, fontSize: 13, lineHeight: 1.45 }}>
                {anaquelSinCad} caja{anaquelSinCad === 1 ? "" : "s"} ya en anaquel sin MMAA. Escanea cada una y teclea la caducidad (ej. 0629). No se puede cerrar hasta entonces: si no, el sistema no sabe qué caduca primero.
              </div>
            )}
            {anaquelSinCad === 0 && grisPendiente > 0 && confirmadosOk > 0 && (
              <div style={{ background: "#f1f5f9", border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 14px", color: C.textMid, fontSize: 13, lineHeight: 1.45 }}>
                {grisPendiente} sin pistola. Puedes recibir lo confirmado y dejar el resto pendiente aquí, o quitar con × lo que no llegó.
              </div>
            )}
            {verdesSinStock.length > 0 && (
              <div style={{ background: "#fef3c7", border: "1px solid #f59e0b", borderRadius: 10, padding: "12px 14px", color: "#92400e", fontSize: 13, lineHeight: 1.45, fontWeight: 700 }}>
                {verdesSinStock.length} confirmado{verdesSinStock.length === 1 ? "" : "s"} sin lote: se ven listos pero NO están en Inventario/POS. Toca Guardar lo confirmado para meter el stock.
              </div>
            )}
            <button
              type="button"
              onClick={cerrar}
              disabled={saving || !puedeCerrar}
              style={{
                flex: 1, minWidth: 200, padding: "14px 18px", borderRadius: 10, border: "none",
                background: puedeCerrar ? BRAND.gradient : C.border,
                color: "#fff", fontWeight: 800, fontSize: 15, cursor: puedeCerrar ? "pointer" : "not-allowed",
              }}
            >
              {saving
                ? "Guardando…"
                : anaquelSinCad > 0
                  ? `Faltan ${anaquelSinCad} caducidad${anaquelSinCad === 1 ? "" : "es"}`
                  : confirmadosOk === 0
                    ? "Escanea para guardar"
                    : verdesSinStock.length > 0
                      ? "Meter stock a Inventario"
                      : grisPendiente > 0
                        ? "Guardar lo confirmado"
                        : "Guardar"}
            </button>
          </div>
        </div>
      )}
      <PagoTicketModal ticket={pagoTicket} onClose={() => setPagoTicket(null)} />
    </div>
  );
}
