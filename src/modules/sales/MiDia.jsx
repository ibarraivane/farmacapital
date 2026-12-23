// MiDia: pantalla principal del vendedor al iniciar sesión.
// Muestra solo % y conteos (nunca montos de ventas en pesos) para no exponer
// información de negocio al personal de piso.
import { useState, useEffect, useCallback, useMemo } from "react";
import { Gauge, ShoppingCart, ClipboardList, Target, Award, Zap, Flame, Users as UsersIcon, Undo2, Printer } from "lucide-react";
import { C_LIGHT, BRAND } from "../../constants";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";
import { idEmpleadoUsuarios } from "../../utils/usuarioId";
import { saludoUsuario } from "../../utils";
import { rangoDiaCalendario } from "../../constants/turnos";
import {
  claveMetaTurno,
  calcularMultiplicador, cargarConfigMetas, escalonBono, bonosActivos,
} from "../../utils/turnosMetas";
import { fetchJornadaHoy, fetchSesionCajaAbierta } from "../../utils/cajaSesion";
import {
  resolverTurnoMiDia,
  resolverVentanaVentasMiDia,
  resolverTurnosMetaHoy,
} from "../../lib/miDiaTurno";
import { formatFolioPOS } from "../../utils/orderReceiptWhatsApp";
import { categoriaCanon } from "../../constants/categoriasProducto";
import {
  sumarVentasConServicios,
  acumularServiciosPorDia,
  ticketsTurnoDesdePedidosYServicios,
  filasServicioDesdeSnapshot,
} from "../../lib/serviciosEnMetas";
import TicketVenta from "../../components/tickets/TicketVenta";
import { printTicket, downloadTicketPdf80mm } from "../../utils/printTicket";
import { printServicioTicket } from "../../utils/servicioTicket";
import { printDevolucionTicket } from "../../utils/devolucionTicket";
import { configRowsToMap, mergeFarmaciaConfig } from "../../constants/farmaciaFiscal";
import { parseRpcJsonArray } from "../../utils/rpcJson";
import { usePedidoTicketUrl } from "../../hooks/usePedidoTicketUrl";

const C = C_LIGHT;

const fmtMoney = (n) =>
  `$${parseFloat(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtAfectacionCorta = (n) => {
  const v = parseFloat(n || 0);
  if (!v) return fmtMoney(0);
  return `${v > 0 ? "−" : "+"}${fmtMoney(Math.abs(v))}`;
};

function sumAfectacion(list) {
  return (Array.isArray(list) ? list : []).reduce((a, d) => {
    const v = parseFloat(d?.afectacion_neta ?? d?.afectacionNeta ?? 0);
    return a + (Number.isFinite(v) ? v : 0);
  }, 0);
}

function resumenLineasDev(d) {
  const devuelve = Array.isArray(d?.devuelve)
    ? d.devuelve
    : Array.isArray(d?.devueltos) ? d.devueltos : [];
  const lleva = Array.isArray(d?.se_lleva)
    ? d.se_lleva
    : Array.isArray(d?.entregados) ? d.entregados : [];
  const nom = (it) => it?.nombre || it?.producto_nombre || "Producto";
  const left = devuelve.map(nom).filter(Boolean).join(", ") || "—";
  const right = lleva.map(nom).filter(Boolean).join(", ");
  return right ? `${left} → ${right}` : left;
}

const fmtFechaLargaEs = (d) => {
  const meses = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const dias  = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
  return `${dias[d.getDay()]} ${d.getDate()} de ${meses[d.getMonth()]}`;
};
const fmtHora = (d) => d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });

function ProgressBar({ pct, col, height = 14 }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div style={{ width: "100%", height, background: C.border + "70", borderRadius: height / 2, overflow: "hidden" }}>
      <div style={{
        width: `${clamped}%`, height: "100%",
        background: col,
        borderRadius: height / 2,
        transition: "width .5s ease",
      }} />
    </div>
  );
}

function KpiCell({ icon, value, label, col, onClick, expanded }) {
  const interactive = typeof onClick === "function";
  const style = {
    background: expanded ? C.blueDim : C.card,
    border: expanded ? `1.5px solid ${col || C.blue}` : `1px solid ${C.border}`,
    borderRadius: 12,
    padding: "16px 14px",
    display: "flex",
    flexDirection: "column",
    gap: 6,
    width: "100%",
    textAlign: "left",
    font: "inherit",
    color: "inherit",
    cursor: interactive ? "pointer" : "default",
    boxSizing: "border-box",
  };
  const inner = (
    <>
      <div style={{ fontSize: 22 }} aria-hidden="true">{icon}</div>
      <div style={{ color: col || C.text, fontWeight: 800, fontSize: 22, lineHeight: 1 }}>{value}</div>
      <div style={{ color: C.textMid, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.4 }}>{label}</div>
      {interactive && (
        <div style={{ color: col || C.blue, fontSize: 10, fontWeight: 700, marginTop: 2 }}>
          {expanded ? "Ocultar lista" : "Toca para ver los tickets"}
        </div>
      )}
    </>
  );
  if (!interactive) return <div style={style}>{inner}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={!!expanded}
      aria-controls="midia-tickets-turno"
      style={style}
    >
      {inner}
    </button>
  );
}

function TicketsTurnoList({ tickets, onReimprimir, reimprimiendoId }) {
  return (
    <section
      id="midia-tickets-turno"
      aria-label="Tickets de tu turno"
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        padding: "16px 18px",
        marginBottom: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
        <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 1.5 }}>
          TUS TICKETS · REIMPRIMIR
        </div>
        <div style={{ color: C.textMid, fontSize: 11 }}>Sin totales en la lista · puedes volver a imprimir</div>
      </div>
      {!tickets.length ? (
        <p style={{ margin: 0, color: C.textMid, fontSize: 13 }}>Aún no registras tickets en este turno.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {tickets.map((t) => {
            const busy = reimprimiendoId === t.id;
            return (
              <li
                key={t.id}
                style={{
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: "12px 14px",
                  background: C.bg,
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                    <div style={{ color: C.text, fontWeight: 800, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>
                      {t.folioLabel || formatFolioPOS(t.pedidoId)}
                    </div>
                    <div style={{ color: C.textMid, fontSize: 12, fontVariantNumeric: "tabular-nums", marginTop: 2 }}>
                      {t.created_at ? fmtHora(new Date(t.created_at)) : "—"}
                      {t.esServicio ? " · servicio" : ""}
                      {t.conCliente ? " · con cliente" : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReimprimir?.(t)}
                    disabled={busy || !onReimprimir}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: `1px solid ${C.purple || BRAND.primary}40`,
                      background: "#ede9fe",
                      color: C.purple || BRAND.primary,
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: busy ? "wait" : "pointer",
                      opacity: busy ? 0.7 : 1,
                      flexShrink: 0,
                    }}
                  >
                    <Printer size={14} strokeWidth={2.3} aria-hidden />
                    {busy ? "Cargando…" : "Reimprimir"}
                  </button>
                </div>
                {t.items.length === 0 ? (
                  <div style={{ color: C.textMid, fontSize: 13 }}>Sin artículos en este ticket.</div>
                ) : (
                  <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                    {t.items.map((it, i) => (
                      <li key={`${t.id}-${i}`} style={{ color: C.text, fontSize: 13, lineHeight: 1.35 }}>
                        <span style={{ fontWeight: 800, fontVariantNumeric: "tabular-nums", marginRight: 6 }}>{it.cantidad}×</span>
                        {it.nombre}
                        {it.lote ? (
                          <span style={{ color: C.textMid, fontSize: 12 }}> · Lote {it.lote}</span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DevolucionesTurnoList({ items, onReimprimir, reimprimiendoId }) {
  const list = Array.isArray(items) ? items : [];
  return (
    <section
      aria-label="Devoluciones de tu turno"
      style={{
        background: C.card,
        border: `1px solid ${C.border}`,
        borderRadius: 14,
        padding: "16px 18px",
        marginBottom: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
        <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 1.5 }}>
          DEVOLUCIONES DE MI TURNO
        </div>
        <div style={{ color: C.textMid, fontSize: 11 }}>{list.length} registro{list.length === 1 ? "" : "s"}</div>
      </div>
      {!list.length ? (
        <p style={{ margin: 0, color: C.textMid, fontSize: 13 }}>Sin devoluciones atendidas en este turno.</p>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {list.map((d) => {
            const id = d.id ?? d.devolucion_id;
            const busy = reimprimiendoId === id;
            const af = parseFloat(d.afectacion_neta ?? d.afectacionNeta ?? 0);
            return (
              <li
                key={id || d.folio}
                style={{
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: "12px 14px",
                  background: C.bg,
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: "1 1 160px" }}>
                    <div style={{ color: C.text, fontWeight: 800, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>
                      {d.folio || (id != null ? `DEV-${id}` : "DEV")}
                    </div>
                    <div style={{ color: C.textMid, fontSize: 12, marginTop: 2, fontVariantNumeric: "tabular-nums" }}>
                      {d.created_at || d.fecha ? fmtHora(new Date(d.created_at || d.fecha)) : "—"}
                      {" · "}
                      <span style={{ color: af > 0 ? C.red : af < 0 ? C.green : C.textMid, fontWeight: 700 }}>
                        {fmtAfectacionCorta(af)}
                      </span>
                    </div>
                    <div style={{ color: C.text, fontSize: 13, marginTop: 6, lineHeight: 1.35 }}>
                      {resumenLineasDev(d)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReimprimir?.(d)}
                    disabled={busy || !onReimprimir || id == null}
                    title="Reimprimir ticket"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 12px",
                      borderRadius: 8,
                      border: `1px solid ${C.border}`,
                      background: C.card,
                      color: C.textMid,
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: busy ? "wait" : "pointer",
                      opacity: busy ? 0.7 : 1,
                      flexShrink: 0,
                    }}
                  >
                    <Printer size={14} strokeWidth={2.3} aria-hidden />
                    {busy ? "…" : "🖨"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Logro({ icon: Icon, titulo, sub, col }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 12,
      padding: "12px 14px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 10,
    }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10, display: "grid", placeItems: "center",
        background: (col || BRAND.primary) + "18", color: col || BRAND.primary,
      }}>
        <Icon size={18} strokeWidth={2.3} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>{titulo}</div>
        {sub && <div style={{ color: C.textMid, fontSize: 11.5, marginTop: 1 }}>{sub}</div>}
      </div>
    </div>
  );
}

function BotonGrande({ icon: Icon, titulo, sub, onClick, primary = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        background: primary ? BRAND.primary : C.card,
        color: primary ? "#fff" : C.text,
        border: primary ? "none" : `1px solid ${C.border}`,
        borderRadius: 14, padding: "22px 20px", cursor: "pointer", textAlign: "left",
        display: "flex", flexDirection: "column", gap: 10, minHeight: 110,
        boxShadow: primary ? "0 4px 12px rgba(0,82,204,.25)" : "0 1px 3px rgba(0,0,0,.04)",
        transition: "transform .1s, box-shadow .2s",
      }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; }}
    >
      <Icon size={26} strokeWidth={2.1} />
      <div>
        <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: 0.3 }}>{titulo}</div>
        {sub && <div style={{ fontSize: 12, opacity: primary ? 0.9 : 0.7, marginTop: 2 }}>{sub}</div>}
      </div>
    </button>
  );
}

export default function MiDia({ usuario, setPage }) {
  const [now, setNow] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    ventasTurno: 0, metaTurno: 0, tickets: 0, ticketsProducto: 0, itemsTotales: 0,
    ticketsConDosItems: 0, ticketsConCliente: 0,
    ventasMes: 0, metaMes: 0,
    diasTrabajados: 0, diasCumplidos: 0, rachaActual: 0,
    categoriaTop: null, totalUnidadesCategoriaTop: 0,
    citasEnEspera: 0,
    bonosOn: false,
    ticketsTurno: [],
    devTurno: [],
    devMes: { n: 0, afectacion_neta: 0 },
    devDeMisVentas: [],
    afectacionTurno: 0,
    netoTurno: 0,
    afectacionMes: 0,
    netoMes: 0,
  });
  const [jornada, setJornada] = useState(null);
  const [estadoTurno, setEstadoTurno] = useState({ turno: null, cubreAmbos: false, fuente: null });
  const [verTickets, setVerTickets] = useState(false);
  const [ticketReprint, setTicketReprint] = useState(null);
  const [reimprimiendoId, setReimprimiendoId] = useState(null);
  const [reimprimiendoDevId, setReimprimiendoDevId] = useState(null);
  const [farmaciaConfig, setFarmaciaConfig] = useState(() => mergeFarmaciaConfig({}));

  useEffect(() => {
    supabase.from("configuracion").select("clave,valor").then(({ data }) => {
      if (data?.length) setFarmaciaConfig(mergeFarmaciaConfig(configRowsToMap(data)));
    });
  }, []);

  const { ticketUrl: reprintTicketUrl, loading: reprintTicketUrlLoading } = usePedidoTicketUrl(
    ticketReprint?.venta?.id,
    Boolean(ticketReprint)
  );

  const mapItemsBasico = useCallback((items) =>
    parseRpcJsonArray(items).map((i) => ({
      nombre: i.productos?.nombre || "Producto",
      qty: i.cantidad,
      precio: i.precio_unitario,
    })), []);

  const reimprimirTicket = useCallback(async (t) => {
    if (!t) return;
    if (t.esServicio) {
      printServicioTicket(t.servicio || {
        folio: t.folioLabel,
        created_at: t.created_at,
        total_cobrado: t.total,
        metodo_pago: t.metodoPago,
      }, farmaciaConfig);
      return;
    }
    if (!t.pedidoId) {
      showToast("Este ticket no tiene folio de venta para reimprimir.", "warning");
      return;
    }
    setReimprimiendoId(t.id);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) throw new Error("Sesión expirada");
      const { data: items, error } = await supabase.rpc("empleado_listar_pedido_items_basico", {
        p_session_token: tok,
        p_pedido_id: t.pedidoId,
      });
      if (error) throw new Error(error.message);
      const productos = mapItemsBasico(items);
      if (!productos.length) {
        showToast("No se encontraron artículos para este ticket.", "warning");
        return;
      }
      setTicketReprint({
        venta: {
          id: t.pedidoId,
          folio: t.folioLabel || formatFolioPOS(t.pedidoId),
          total: t.total ?? productos.reduce((a, p) => a + (Number(p.precio) || 0) * (Number(p.qty) || 0), 0),
          created_at: t.created_at,
          metodo_pago: t.metodoPago || "Efectivo",
        },
        productos,
        cliente: null,
        metodoPago: t.metodoPago || "Efectivo",
      });
    } catch (e) {
      showToast(e.message || "No se pudo cargar el ticket", "error");
    } finally {
      setReimprimiendoId(null);
    }
  }, [farmaciaConfig, mapItemsBasico]);

  const reimprimirDevolucion = useCallback(async (d) => {
    const id = d?.id ?? d?.devolucion_id;
    if (id == null) {
      showToast("Esta devolución no tiene id para reimprimir.", "warning");
      return;
    }
    setReimprimiendoDevId(id);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) throw new Error("Sesión expirada");
      const { data: ticket, error } = await supabase.rpc("empleado_devolucion_ticket", {
        p_session_token: tok,
        p_devolucion_id: id,
      });
      if (error || !ticket) throw error || new Error("sin ticket");
      printDevolucionTicket(ticket, farmaciaConfig);
    } catch (e) {
      showToast(e?.message || "No se pudo imprimir el ticket", "error");
    } finally {
      setReimprimiendoDevId(null);
    }
  }, [farmaciaConfig]);

  // Reloj vivo (solo para la hora visible).
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const cargarDatos = useCallback(async () => {
    if (!usuario) return;
    setLoading(true);
    try {
      const empleadoId = await idEmpleadoUsuarios(usuario);
      if (!empleadoId) {
        showToast("Tu usuario no está vinculado a un empleado. Contacta al admin.", "warning");
        setLoading(false);
        return;
      }

      const hoy = new Date();
      const [{ jornada: j }, { sesion: sesionCaja }] = await Promise.all([
        fetchJornadaHoy(),
        fetchSesionCajaAbierta(),
      ]);
      setJornada(j);
      // Quien abre caja trabaja ese turno. El perfil RH no recorta tickets.
      const sesionActiva = sesionCaja?.abierta ? sesionCaja : null;
      const resTurno = resolverTurnoMiDia({
        jornada: j,
        sesionCaja: sesionActiva,
        usuario,
        now: hoy,
      });
      const turnoCaja = resTurno.turno;
      const cubreAmbos = resTurno.cubreAmbos;
      setEstadoTurno({ turno: turnoCaja, cubreAmbos, fuente: resTurno.fuente });
      const { turnos: turnosMeta } = resolverTurnosMetaHoy({
        jornada: j,
        sesionCaja: sesionActiva,
        usuario,
        now: hoy,
      });
      const diaRango = rangoDiaCalendario(hoy);
      const ventana = resolverVentanaVentasMiDia({
        sesionCaja: sesionActiva,
        diaRango: { inicio: diaRango.inicio, fin: diaRango.fin },
        hoyAncla: hoy,
        turno: turnoCaja,
        cubreAmbos,
      });
      const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1).toISOString();

      const tok = sessionStorage.getItem("farmacapital_session_token");
      const [configMap, snapRes] = await Promise.all([
        cargarConfigMetas(),
        tok
          ? supabase.rpc("empleado_midia_snapshot", {
              p_session_token: tok,
              p_empleado_id: empleadoId,
              p_turno_start: ventana.inicio,
              p_turno_end: ventana.fin,
              p_mes_start: inicioMes,
              p_fecha_citas: hoy.toISOString().slice(0, 10),
            })
          : Promise.resolve({ data: null, error: { message: "sin sesión" } }),
      ]);

      if (snapRes?.error) {
        console.warn("[MiDia] snapshot:", snapRes.error.message || snapRes.error);
        showToast(snapRes.error.message || "No se pudieron cargar tus ventas de hoy.", "error");
      }

      const snap = snapRes?.data || {};
      const pedTurno = snap.ped_turno || [];
      const pedMes = snap.ped_mes || [];
      const srvTurno = filasServicioDesdeSnapshot(snap, "turno");
      const srvMes = filasServicioDesdeSnapshot(snap, "mes");
      const citasEspera = typeof snap.citas_espera === "number" ? snap.citas_espera : 0;

      // Meta $ = turnos que sí abrió (caja), no el horario de RH.
      const cubreAmbosMeta = cubreAmbos || !!j?.cubre_ambos;
      const multTurno = calcularMultiplicador(hoy, configMap);
      let metaTurno = 0;
      const listaTurnos = turnosMeta.length
        ? turnosMeta
        : (cubreAmbosMeta ? ["matutino", "vespertino"] : (turnoCaja ? [turnoCaja] : []));
      const vistas = new Set();
      listaTurnos.forEach((t) => {
        const clave = claveMetaTurno(hoy, t);
        if (vistas.has(clave)) return;
        vistas.add(clave);
        metaTurno += parseFloat(configMap[clave] || 0);
      });
      metaTurno = Math.round(metaTurno * multTurno);

      // ── KPIs del turno (tickets = productos + servicios; % meta suma ambos).
      const ventasPedTurno = pedTurno.reduce((a, p) => a + parseFloat(p.total || 0), 0);
      const ventasTurno = sumarVentasConServicios(ventasPedTurno, srvTurno);
      const ticketsProducto = pedTurno.length;
      const tickets = ticketsProducto + srvTurno.length;
      const itemsTotales = pedTurno.reduce((a, p) => a + (p.pedido_items || []).reduce((b, i) => b + (i.cantidad || 0), 0), 0);
      // Cruzada / prod / cliente: solo tickets de producto.
      const ticketsConDosItems = pedTurno.filter((p) => (p.pedido_items || []).length >= 2).length;
      const ticketsConCliente = pedTurno.filter((p) => p.cliente_id != null).length;

      // ── Categoría top del vendedor en el turno (para logro).
      const catCount = new Map();
      pedTurno.forEach((p) => (p.pedido_items || []).forEach((it) => {
        const cat = categoriaCanon(it.productos?.categoria) || null;
        if (!cat) return;
        catCount.set(cat, (catCount.get(cat) || 0) + (it.cantidad || 0));
      }));
      let categoriaTop = null;
      let totalUnidadesCategoriaTop = 0;
      catCount.forEach((v, k) => { if (v > totalUnidadesCategoriaTop) { categoriaTop = k; totalUnidadesCategoriaTop = v; } });

      // ── Mes: agrupar ventas por día (pedidos + servicios) vs meta del día.
      const ventasPorDia = new Map();
      pedMes.forEach((p) => {
        const d = new Date(p.created_at);
        const k = d.toISOString().slice(0, 10);
        ventasPorDia.set(k, (ventasPorDia.get(k) || 0) + parseFloat(p.total || 0));
      });
      acumularServiciosPorDia(ventasPorDia, srvMes);
      const diasTrabajados = ventasPorDia.size;
      let diasCumplidos = 0;
      let rachaActual = 0;
      // Iterar de hoy hacia atrás para calcular racha.
      const fechasOrdenadas = [...ventasPorDia.keys()].sort(); // asc
      const diaMeta = (d) => {
        // meta del día = meta matutino + meta vespertino (combinada), con ajuste por fecha.
        const claveM = claveMetaTurno(d, "matutino");
        const claveV = claveMetaTurno(d, "vespertino");
        // En sábado AM/PM son distintas; en L-V también. En domingo ambas apuntan a la misma.
        const mm = parseFloat(configMap[claveM] || 0);
        const mv = claveV === claveM ? 0 : parseFloat(configMap[claveV] || 0);
        const mult = calcularMultiplicador(d, configMap);
        return Math.round((mm + mv) * mult);
      };
      fechasOrdenadas.forEach((k) => {
        const v = ventasPorDia.get(k);
        const m = diaMeta(new Date(k + "T12:00:00"));
        if (m > 0 && v >= m) diasCumplidos++;
      });
      // Racha: desde el día más reciente hacia atrás, cuenta días consecutivos cumpliendo meta.
      for (let i = fechasOrdenadas.length - 1; i >= 0; i--) {
        const k = fechasOrdenadas[i];
        const v = ventasPorDia.get(k);
        const m = diaMeta(new Date(k + "T12:00:00"));
        if (m > 0 && v >= m) rachaActual++;
        else break;
      }

      const ventasPedMes = pedMes.reduce((a, p) => a + parseFloat(p.total || 0), 0);
      const ventasMes = sumarVentasConServicios(ventasPedMes, srvMes);
      const metaMes = parseFloat(configMap.meta_ventas_mes || 0);

      // Devoluciones: cuentan a quien las atiende. afectacion_neta > 0 resta al día.
      const devTurno = Array.isArray(snap.dev_turno) ? snap.dev_turno
        : Array.isArray(snap.devTurno) ? snap.devTurno : [];
      const devMesRaw = snap.dev_mes || snap.devMes || {};
      const afectacionTurno = sumAfectacion(devTurno);
      const afectacionMes = Number.isFinite(parseFloat(devMesRaw.afectacion_neta ?? devMesRaw.afectacionNeta))
        ? parseFloat(devMesRaw.afectacion_neta ?? devMesRaw.afectacionNeta)
        : 0;
      const netoTurno = ventasTurno - afectacionTurno;
      const netoMes = ventasMes - afectacionMes;
      const devDeMisVentas = Array.isArray(snap.dev_de_mis_ventas)
        ? snap.dev_de_mis_ventas
        : Array.isArray(snap.devDeMisVentas) ? snap.devDeMisVentas : [];

      setData({
        ventasTurno, metaTurno, tickets, ticketsProducto, itemsTotales,
        ticketsConDosItems, ticketsConCliente,
        ventasMes, metaMes,
        diasTrabajados, diasCumplidos, rachaActual,
        categoriaTop, totalUnidadesCategoriaTop,
        citasEnEspera: citasEspera,
        bonosOn: bonosActivos(configMap),
        ticketsTurno: ticketsTurnoDesdePedidosYServicios(pedTurno, srvTurno),
        devTurno,
        devMes: {
          n: Number(devMesRaw.n ?? devMesRaw.count ?? 0) || 0,
          afectacion_neta: afectacionMes,
        },
        devDeMisVentas,
        afectacionTurno,
        netoTurno,
        afectacionMes,
        netoMes,
      });
    } catch (e) {
      console.warn("[MiDia] cargarDatos:", e?.message || e);
    }
    setLoading(false);
  }, [usuario]);

  useEffect(() => { cargarDatos(); }, [cargarDatos]);

  // ── Realtime: pedidos y pagos de servicio del vendedor refrescan el % de meta.
  useEffect(() => {
    if (!usuario?.id) return;
    let channel;
    let cancelled = false;
    (async () => {
      const empleadoId = await idEmpleadoUsuarios(usuario);
      if (!empleadoId || cancelled) return;
      channel = supabase
        .channel(`mi-dia-${empleadoId}`)
        .on("postgres_changes", {
          event: "*", schema: "public", table: "pedidos",
          filter: `atendido_por=eq.${empleadoId}`,
        }, () => { cargarDatos(); })
        .on("postgres_changes", {
          event: "*", schema: "public", table: "pagos_servicio",
          filter: `atendido_por=eq.${empleadoId}`,
        }, () => { cargarDatos(); })
        .subscribe();
    })();
    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [usuario, cargarDatos]);

  // ── Derivados (meta usa neto = ventas − afectación de devoluciones atendidas)
  const pctDia = data.metaTurno > 0 ? Math.round((data.netoTurno / data.metaTurno) * 100) : 0;
  const pctMes = data.metaMes > 0 ? Math.round((data.netoMes / data.metaMes) * 100) : 0;
  const faltaDia = Math.max(0, 100 - pctDia);
  // Prod/cruzada/cliente solo sobre tickets de producto.
  const denomProducto = data.ticketsProducto > 0 ? data.ticketsProducto : 0;
  const prodPorTicket = denomProducto > 0 ? (data.itemsTotales / denomProducto) : 0;
  const pctCruzada = denomProducto > 0 ? Math.round((data.ticketsConDosItems / denomProducto) * 100) : 0;
  const pctPuntos = denomProducto > 0 ? Math.round((data.ticketsConCliente / denomProducto) * 100) : 0;
  const escalon = data.bonosOn ? escalonBono(pctMes) : null;
  const escalonSiguiente = useMemo(() => {
    if (!escalon) return escalonBono(70);
    if (escalon.clave === "bono_70_89")  return { clave: "bono_90_99",   label: "90-99%" };
    if (escalon.clave === "bono_90_99")  return { clave: "bono_100_109", label: "100-109%" };
    if (escalon.clave === "bono_100_109")return { clave: "bono_110_plus",label: "110% o más" };
    return null;
  }, [escalon]);

  const colorPctDia = pctDia >= 100 ? C.green : pctDia >= 70 ? C.amber : C.red;
  const colorPctMes = pctMes >= 100 ? C.green : pctMes >= 70 ? C.amber : C.red;

  const logros = useMemo(() => {
    const out = [];
    if (data.rachaActual >= 3) {
      out.push({
        icon: Flame,
        col: C.red,
        titulo: `🔥 ${data.rachaActual} días consecutivos cumpliendo meta`,
        sub: "Racha activa. Mantén el ritmo.",
      });
    }
    if (data.categoriaTop && data.totalUnidadesCategoriaTop >= 3) {
      out.push({
        icon: Award,
        col: C.purple,
        titulo: `Líder en ${data.categoriaTop}`,
        sub: `${data.totalUnidadesCategoriaTop} unidades vendidas en el turno.`,
      });
    }
    if (pctPuntos >= 60 && data.ticketsProducto >= 3) {
      out.push({
        icon: UsersIcon,
        col: C.blue,
        titulo: "Cliente primero",
        sub: `${pctPuntos}% de tus tickets vinculados a un cliente registrado.`,
      });
    }
    if (data.tickets >= 20) {
      out.push({
        icon: Zap,
        col: C.amber,
        titulo: "Atención en ráfaga",
        sub: `${data.tickets} tickets en el turno.`,
      });
    }
    return out;
  }, [data, pctPuntos]);

  const saludo = saludoUsuario(usuario?.nombre);
  const turnoLabel = (estadoTurno.cubreAmbos || jornada?.cubre_ambos)
      ? "hoy cubres ambos turnos"
      : estadoTurno.turno === "matutino"
        ? (estadoTurno.fuente === "caja" || estadoTurno.fuente === "cobertura"
          ? "caja matutina abierta"
          : "turno matutino")
        : estadoTurno.turno === "vespertino"
          ? (estadoTurno.fuente === "caja" || estadoTurno.fuente === "cobertura"
            ? "caja vespertina abierta"
            : "turno vespertino")
          : "abre caja para empezar tu turno";

  return (
    <div style={{ padding: 24, maxWidth: 1100, margin: "0 auto", background: C.bg, minHeight: "100dvh", fontFamily: "var(--fc-body)" }}>

      {/* ── SECCIÓN 1: SALUDO ─────────────────────────────── */}
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, color: C.text, fontSize: 22, fontWeight: 800 }}>
          👋 {saludo}
          <span style={{ color: C.textMid, fontWeight: 600, fontSize: 16 }}> · {turnoLabel}</span>
        </h1>
        <p style={{ margin: "6px 0 0", color: C.textMid, fontSize: 13, textTransform: "capitalize" }}>
          📅 {fmtFechaLargaEs(now)} · {fmtHora(now)}
        </p>
      </div>

      {/* ── SECCIÓN 2: META DEL DÍA ───────────────────────── */}
      <div style={{
        background: `linear-gradient(135deg, ${BRAND.primary}, ${BRAND.secondary})`,
        color: "#fff", borderRadius: 16, padding: "26px 28px", marginBottom: 18,
        boxShadow: "0 6px 20px rgba(0,82,204,.25)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <Target size={20} strokeWidth={2.3} />
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 1.5, opacity: 0.9 }}>TU META DE HOY</div>
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 12 }}>
          <div style={{ fontSize: 54, fontWeight: 800, lineHeight: 1 }}>{pctDia}%</div>
          {data.metaTurno > 0 && (
            <div style={{ fontSize: 13, opacity: 0.85 }}>
              del objetivo del turno · neto de hoy
            </div>
          )}
        </div>
        <div style={{ background: "rgba(255,255,255,.25)", height: 14, borderRadius: 7, overflow: "hidden", marginBottom: 14 }}>
          <div style={{ width: `${Math.min(100, pctDia)}%`, height: "100%", background: "#fff", borderRadius: 7, transition: "width .5s ease" }} />
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, opacity: 0.95, marginBottom: 10, fontVariantNumeric: "tabular-nums" }}>
          Ventas {fmtMoney(data.ventasTurno)}
          {" · "}
          Devoluciones {data.afectacionTurno < 0
            ? `+${fmtMoney(Math.abs(data.afectacionTurno))}`
            : `−${fmtMoney(data.afectacionTurno)}`}
          {" · "}
          Neto {fmtMoney(data.netoTurno)}
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.95 }}>
          {data.metaTurno === 0
            ? "No hay meta configurada para este turno todavía."
            : pctDia >= 100 ? "¡Meta cumplida! Todo lo extra es impulso del mes."
            : pctDia >= 70  ? `¡Vas muy bien! Faltan ${faltaDia}% para cumplir.`
            : pctDia >= 40  ? `Vamos a medio camino — ${faltaDia}% para la meta.`
                            : `Arrancando el turno. ${faltaDia}% para la meta.`}
          {jornada?.cubre_ambos && (
            <div style={{ fontSize: 12, opacity: 0.9, marginTop: 8 }}>
              Hoy cubres ambos turnos: la meta suma matutino + vespertino. Al cortar uno, abre el siguiente.
            </div>
          )}
        </div>
      </div>

      {/* ── SECCIÓN 3: KPIs DEL TURNO ─────────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))", gap: 12, marginBottom: 20 }}>
        <KpiCell
          icon="🎫"
          value={data.tickets}
          label="Tickets"
          col={C.blue}
          expanded={verTickets}
          onClick={() => setVerTickets((v) => !v)}
        />
        <KpiCell icon="💊" value={prodPorTicket.toFixed(1)}            label="Prod/Ticket"    col={C.purple}/>
        <KpiCell icon="🤝" value={`${pctCruzada}%`}                    label="Venta cruzada"  col={C.teal}/>
        <KpiCell icon="⭐" value={`${pctPuntos}%`}                     label="Con cliente"    col={C.green}/>
      </div>

      {verTickets && (
        <TicketsTurnoList
          tickets={data.ticketsTurno || []}
          onReimprimir={reimprimirTicket}
          reimprimiendoId={reimprimiendoId}
        />
      )}

      <DevolucionesTurnoList
        items={data.devTurno || []}
        onReimprimir={reimprimirDevolucion}
        reimprimiendoId={reimprimiendoDevId}
      />

      {(data.devDeMisVentas || []).length > 0 && (
        <div style={{
          marginBottom: 18, padding: "10px 14px", borderRadius: 10,
          background: C.amberDim || `${C.amber}18`, border: `1px solid ${C.amber}40`,
          color: C.textMid, fontSize: 12, lineHeight: 1.45,
        }}>
          {(data.devDeMisVentas || []).length === 1
            ? "Hay 1 devolución sobre una venta tuya atendida por otra persona."
            : `Hay ${data.devDeMisVentas.length} devoluciones sobre ventas tuyas atendidas por otra persona.`}
          {" "}No restan de tu meta (cuentan a quien las atiende).
        </div>
      )}

      {/* ── SECCIÓN 4: TU MES ─────────────────────────────── */}
      <div style={{
        background: C.card, border: `1px solid ${C.border}`, borderRadius: 14,
        padding: "20px 22px", marginBottom: 18,
      }}>
        <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 1.5, marginBottom: 10 }}>
          📅 TU MES · DÍA {now.getDate()}
        </div>
        {data.diasTrabajados > 0 ? (
          <div style={{ color: C.text, fontSize: 14, marginBottom: 10 }}>
            Cumpliste <strong>{data.diasCumplidos}</strong> de <strong>{data.diasTrabajados}</strong> días
            trabajados {data.diasTrabajados > 0 ? `(${Math.round((data.diasCumplidos / data.diasTrabajados) * 100)}%)` : ""}.
          </div>
        ) : (
          <div style={{ color: C.textMid, fontSize: 13, marginBottom: 10 }}>
            Sin registros este mes todavía.
          </div>
        )}

        {(data.devMes?.n > 0 || data.afectacionMes !== 0) && (
          <div style={{ color: C.textMid, fontSize: 12, marginBottom: 10, fontVariantNumeric: "tabular-nums" }}>
            Neto del mes: {fmtMoney(data.netoMes)}
            {data.devMes?.n > 0 ? ` · ${data.devMes.n} devolución${data.devMes.n === 1 ? "" : "es"} atendida${data.devMes.n === 1 ? "" : "s"}` : ""}
          </div>
        )}

        {data.metaMes > 0 && (
          <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6, fontSize: 12, color: C.textMid, fontWeight: 700 }}>
              <span>META MENSUAL (NETO)</span>
              <span style={{ color: colorPctMes, fontSize: 16 }}>{pctMes}%</span>
            </div>
            <ProgressBar pct={pctMes} col={colorPctMes} />
          </>
        )}

        {data.bonosOn && escalon ? (
          <div style={{ marginTop: 14, padding: "12px 14px", background: C.greenDim, border: `1px solid ${C.green}40`, borderRadius: 10 }}>
            <div style={{ color: C.greenDark, fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
              🎁 Bono proyectado: escalón {escalon.label}
            </div>
            {escalonSiguiente && (
              <div style={{ color: C.textMid, fontSize: 12 }}>
                Si cierras fuerte los últimos días puedes subir al escalón <strong>{escalonSiguiente.label}</strong>.
              </div>
            )}
          </div>
        ) : data.bonosOn && data.metaMes > 0 ? (
          <div style={{ marginTop: 14, padding: "12px 14px", background: C.amberDim, border: `1px solid ${C.amber}40`, borderRadius: 10, fontSize: 12, color: C.textMid }}>
            Aún no alcanzas el primer escalón de bono (70%). Cada venta suma.
          </div>
        ) : null}
      </div>

      {/* ── SECCIÓN 5: LOGROS ─────────────────────────────── */}
      {logros.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 1.5, marginBottom: 10 }}>
            🏆 TUS LOGROS
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))", gap: 10 }}>
            {logros.map((l, i) => <Logro key={i} {...l} />)}
          </div>
        </div>
      )}

      {/* ── SECCIÓN 6: BOTONES DE ACCIÓN ──────────────────── */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))", gap: 14 }}>
        <BotonGrande
          icon={ShoppingCart}
          titulo="IR A VENDER"
          sub="Abrir Punto de Venta"
          primary
          onClick={() => setPage && setPage("pos")}
        />
        <BotonGrande
          icon={ClipboardList}
          titulo="LISTA DE ESPERA"
          sub={data.citasEnEspera > 0 ? `${data.citasEnEspera} paciente${data.citasEnEspera !== 1 ? "s" : ""} aguardando` : "Sin pacientes en espera"}
          onClick={() => setPage && setPage("pos", { posTab: "consultas" })}
        />
        <BotonGrande
          icon={Undo2}
          titulo="DEVOLUCIÓN"
          sub="Con el folio del ticket o el celular del cliente"
          onClick={() => setPage && setPage("dev")}
        />
      </div>

      {loading && (
        <div style={{ position: "fixed", right: 16, bottom: 16, padding: "6px 12px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 8, fontSize: 11, color: C.textMid, pointerEvents: "none", touchAction: "manipulation" }}>
          <Gauge size={12} style={{ verticalAlign: "middle", marginRight: 6 }} /> Cargando datos…
        </div>
      )}

      {ticketReprint && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.6)", backdropFilter: "blur(4px)", zIndex: 500, display: "flex", alignItems: "center", justifyContent: "center", padding: "max(12px, env(safe-area-inset-top, 0px)) max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-bottom, 0px)) max(12px, env(safe-area-inset-left, 0px))", boxSizing: "border-box" }}
          onClick={(e) => e.target === e.currentTarget && setTicketReprint(null)}
        >
          <div style={{ background: C.card, borderRadius: 16, width: "min(380px, 100%)", maxHeight: "min(90dvh, 92vh)", overflowY: "auto", WebkitOverflowScrolling: "touch", boxShadow: "0 24px 80px rgba(0,82,204,.2)", minWidth: 0 }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", justifyContent: "space-between", alignItems: "center", background: "linear-gradient(135deg,#7c3aed,#9d6fff)", borderRadius: "16px 16px 0 0" }}>
              <div style={{ color: "#fff", fontWeight: 800, fontSize: 15 }}>🖨️ Reimprimir {ticketReprint.venta.folio || `#${ticketReprint.venta.id}`}</div>
              <button type="button" onClick={() => setTicketReprint(null)} style={{ background: "rgba(255,255,255,.2)", border: "none", color: "#fff", width: 28, height: 28, borderRadius: "50%", cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>
            <div style={{ padding: 16, background: "#f8fafc", display: "flex", justifyContent: "center", borderBottom: "1px solid #e2e8f0", maxHeight: "60vh", overflowY: "visible" }}>
              <div style={{ background: C.card, boxShadow: "0 2px 12px rgba(0,0,0,.1)", borderRadius: 4, padding: 4 }}>
                <TicketVenta
                  venta={ticketReprint.venta}
                  productos={ticketReprint.productos}
                  cliente={ticketReprint.cliente}
                  metodoPago={ticketReprint.metodoPago}
                  config={farmaciaConfig}
                  ticketUrl={reprintTicketUrl}
                />
              </div>
            </div>
            <div style={{ padding: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => printTicket("farmacapital-ticket")}
                disabled={reprintTicketUrlLoading}
                style={{ flex: "2 1 160px", minHeight: 44, padding: "11px", borderRadius: 10, border: "none", background: "linear-gradient(135deg,#7c3aed,#9d6fff)", color: "#fff", fontWeight: 800, fontSize: 14, cursor: "pointer", opacity: reprintTicketUrlLoading ? 0.65 : 1 }}
              >
                {reprintTicketUrlLoading ? "Preparando QR…" : "🖨️ Imprimir"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await downloadTicketPdf80mm("farmacapital-ticket", {
                      folio: ticketReprint?.venta?.folio || ticketReprint?.venta?.id,
                    });
                  } catch (e) {
                    console.error("[MiDia] PDF 80 mm:", e);
                  }
                }}
                disabled={reprintTicketUrlLoading}
                style={{ flex: "2 1 140px", minHeight: 44, padding: "11px", borderRadius: 10, border: "1px solid #7c3aed", background: "#ede9fe", color: "#7c3aed", fontWeight: 800, fontSize: 14, cursor: "pointer", opacity: reprintTicketUrlLoading ? 0.65 : 1 }}
              >
                📄 PDF 80 mm
              </button>
              <button
                type="button"
                onClick={() => setTicketReprint(null)}
                style={{ flex: "1 1 120px", minHeight: 44, padding: "11px", borderRadius: 10, border: "1px solid #e2e8f0", background: "transparent", color: "#475569", fontWeight: 700, fontSize: 14, cursor: "pointer" }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
