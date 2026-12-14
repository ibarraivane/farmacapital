import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { hoyISOMexico } from "../../lib/fecha";
import {
  CLAVE_ESTADO,
  CLAVE_EXTRAS,
  HORARIO_MEDICO_TEXTO,
  armarDiapositivas,
  cuandoPromos,
  escucharPantalla,
  estadoMedico,
  formatoPesos,
  leerGuardado,
  nombreMedicoPantalla,
  relojMexico,
} from "../../lib/pantallaCliente";

/**
 * Pantalla del cliente: /pantalla-cliente
 * Se abre en el segundo monitor, en el mismo Chrome donde está el POS. Siempre dividida:
 * - Izquierda, grande: videos, banners y promos del día, en rotación.
 * - Abajo a la izquierda: el médico, su horario y si está disponible.
 * - Derecha: el reflejo de la caja (productos, total, con cuánto paga y su cambio).
 * No pide sesión: solo lee los banners públicos y lo que el POS de esta computadora le manda.
 *
 * Si la pantalla está de pie (más alta que ancha) usa el diseño vertical 1080×1920:
 * video arriba, promos del miércoles, la cuenta compacta y el médico abajo.
 * Se puede forzar con ?modo=vertical o ?modo=horizontal.
 */

const W = 1920;
const H = 1080;
const VW = 1080;
const VH = 1920;
const T = {
  tinta: "#001534",
  azul: "#054ABC",
  azulClaro: "#9EC0FF",
  verde: "#02A158",
  verdeOscuro: "#017A43",
  gris: "#4A5566",
  grisClaro: "#5B6472",
  fondo: "#F2F5F9",
  borde: "#DDE3EB",
};
const SEG_IMAGEN = 9000;
const SEG_GRACIAS = 10000;
const CLAVE_BANNERS = "farmacapital_pantalla_cliente_banners";
const REFRESCO_BANNERS = 10 * 60 * 1000;

function Logo({ claro = false, size = 44 }) {
  const color = claro ? "#FFFFFF" : T.azul;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
        <rect x="16" y="2" width="12" height="40" rx="3" fill={color} />
        <rect x="2" y="16" width="40" height="12" rx="3" fill={color} />
        <path d="M6 30 C 16 40, 32 38, 40 24" stroke={T.verde} strokeWidth="6" fill="none" strokeLinecap="round" />
      </svg>
      <div style={{ fontSize: size * 0.68, fontWeight: 800, letterSpacing: -0.5, color: claro ? "#FFFFFF" : T.tinta }}>FarmaCapital</div>
    </div>
  );
}

function modoForzado() {
  try {
    const m = new URLSearchParams(window.location.search).get("modo");
    return m === "vertical" || m === "horizontal" ? m : null;
  } catch (_) {
    return null;
  }
}

/** Vertical si la ventana es más alta que ancha (o si la URL lo fuerza). */
function useVertical() {
  const calc = () => {
    const f = modoForzado();
    if (f) return f === "vertical";
    return window.innerHeight > window.innerWidth;
  };
  const [v, setV] = useState(calc);
  useEffect(() => {
    const on = () => setV(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return v;
}

function useEscala(ancho, alto) {
  const calc = () => Math.min(window.innerWidth / ancho, window.innerHeight / alto) || 1;
  const [escala, setEscala] = useState(calc);
  useEffect(() => {
    const on = () => setEscala(calc());
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ancho, alto]);
  return escala;
}

/** Banners públicos (activos). Guarda copia para arrancar sin internet. */
function useBanners() {
  const [banners, setBanners] = useState(() => leerGuardado(CLAVE_BANNERS) || []);
  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      const cols = "id,titulo,slot,activo,orden,imagen_url,video_url,vigente_desde,vigente_hasta";
      let { data, error } = await supabase.from("banners").select(cols).eq("activo", true).order("orden");
      if (error) {
        // Antes del SQL que agrega video_url, la columna no existe: se lee sin ella.
        ({ data, error } = await supabase.from("banners").select("*").eq("activo", true).order("orden"));
      }
      if (!vivo || error || !Array.isArray(data)) return;
      setBanners(data);
      try { window.localStorage.setItem(CLAVE_BANNERS, JSON.stringify(data)); } catch (_) { /* noop */ }
    };
    cargar();
    const t = setInterval(cargar, REFRESCO_BANNERS);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  return banners;
}

/** Mantiene la pantalla encendida (Chrome) y oculta el puntero si no se mueve. */
function usePantallaKiosco() {
  const [punteroVisible, setPunteroVisible] = useState(true);
  useEffect(() => {
    let lock = null;
    const pedir = async () => {
      try {
        if (navigator.wakeLock && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen");
      } catch (_) { /* el navegador no lo permite: no pasa nada */ }
    };
    pedir();
    const onVis = () => { if (document.visibilityState === "visible") pedir(); };
    document.addEventListener("visibilitychange", onVis);
    let t = setTimeout(() => setPunteroVisible(false), 4000);
    const onMove = () => {
      setPunteroVisible(true);
      clearTimeout(t);
      t = setTimeout(() => setPunteroVisible(false), 4000);
    };
    window.addEventListener("mousemove", onMove);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("mousemove", onMove);
      clearTimeout(t);
      try { lock?.release(); } catch (_) { /* noop */ }
    };
  }, []);
  return punteroVisible;
}

function Diapositiva({ d, onTermina, compacta, unica, cubrir }) {
  useEffect(() => {
    if (!d || d.tipo === "video") return undefined;
    const t = setTimeout(onTermina, SEG_IMAGEN);
    return () => clearTimeout(t);
  }, [d, onTermina]);

  if (!d) {
    return (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: T.tinta }}>
        <Logo claro size={compacta ? 64 : 96} />
      </div>
    );
  }
  if (d.tipo === "imagen") {
    return (
      <div style={{ width: "100%", height: "100%", background: T.tinta, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <img src={d.src} alt={d.titulo || ""} style={{ width: "100%", height: "100%", objectFit: cubrir ? "cover" : "contain" }} />
      </div>
    );
  }
  if (d.tipo === "video") {
    return (
      <div style={{ width: "100%", height: "100%", background: "#000" }}>
        <video
          key={d.key}
          src={d.src}
          poster={d.poster || undefined}
          autoPlay
          muted
          playsInline
          loop={unica}
          onEnded={onTermina}
          onError={onTermina}
          style={{ width: "100%", height: "100%", objectFit: cubrir ? "cover" : "contain" }}
        />
      </div>
    );
  }
  if (d.tipo === "promo") {
    const p = d.promo;
    return (
      <div style={{ width: "100%", height: "100%", background: T.tinta, color: "#fff", display: "flex", overflow: "hidden" }}>
        <div style={{ flex: "1 1 0", padding: compacta ? 56 : "170px 96px 110px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: compacta ? 18 : 26, fontWeight: 600, letterSpacing: 1.5, textTransform: "uppercase", color: T.azulClaro }}>Promoción de hoy</div>
            <div style={{ fontSize: compacta ? 60 : 96, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1.5 }}>{p.nombre}</div>
            <div style={{ fontSize: compacta ? 30 : 44, lineHeight: 1.3, color: "#DCE6F5" }}>
              {[p.presentacion, p.etiqueta].filter(Boolean).join(" · ")}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ fontSize: compacta ? 24 : 34, color: "#9FB0C8", textDecoration: "line-through" }}>
              Antes {formatoPesos(p.precioRegular)} por {p.piezas}
            </div>
            <div style={{ fontSize: compacta ? 64 : 110, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(p.precioPaquete)}</div>
            <div style={{ fontSize: compacta ? 22 : 32, color: "#9FB0C8" }}>
              Ahorras {formatoPesos(p.ahorro)} · solo hoy, en mostrador
            </div>
          </div>
        </div>
        {p.imagen ? (
          <div style={{ width: compacta ? 420 : 720, background: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center", padding: 40, boxSizing: "border-box" }}>
            <img src={p.imagen} alt="" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
          </div>
        ) : null}
      </div>
    );
  }
  return null;
}

function Carrusel({ diapositivas, compacta, cubrir }) {
  const [i, setI] = useState(0);
  const n = diapositivas.length;
  useEffect(() => { if (i >= n) setI(0); }, [i, n]);
  const siguiente = useCallback(() => setI((x) => (n ? (x + 1) % n : 0)), [n]);
  const d = n ? diapositivas[Math.min(i, n - 1)] : null;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Diapositiva key={d ? `${d.key}-${i}` : "vacia"} d={d} onTermina={siguiente} compacta={compacta} unica={n === 1} cubrir={cubrir} />
      {n > 1 ? (
        <div style={{ position: "absolute", left: 0, right: 0, bottom: compacta ? 20 : 36, display: "flex", justifyContent: "center", gap: 10 }} aria-hidden="true">
          {diapositivas.map((x, k) => (
            <div key={x.key} style={{ width: k === i ? 36 : 10, height: 10, borderRadius: 5, background: k === i ? "#FFFFFF" : "rgba(255,255,255,.35)", transition: "width .3s" }} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Fila({ izq, der, estilo }) {
  return <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, ...estilo }}><div>{izq}</div><div style={{ whiteSpace: "nowrap" }}>{der}</div></div>;
}

function Bienvenida() {
  return (
    <div style={{ flex: "1 1 auto", display: "flex", flexDirection: "column", justifyContent: "center", gap: 28 }}>
      <div style={{ width: 96, height: 96, borderRadius: 48, background: "#EAF1FF", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={T.azul} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><path d="M3 6h18" /><path d="M16 10a4 4 0 0 1-8 0" /></svg>
      </div>
      <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 }}>¡Bienvenido!</div>
      <div style={{ fontSize: 24, color: T.gris, lineHeight: 1.4 }}>Aquí verás tus productos, el total y tu cambio mientras te cobramos.</div>
      <div style={{ padding: "20px 24px", borderRadius: 16, background: "#EAF1FF", fontSize: 21, fontWeight: 600, color: T.azul, lineHeight: 1.35 }}>
        Junta puntos FarmaCapital: dale tu teléfono a quien te atiende.
      </div>
    </div>
  );
}

function Pago({ pago }) {
  if (!pago) return null;
  if (pago.recibido != null) {
    return (
      <div style={{ marginTop: 8, padding: "18px 22px", borderRadius: 16, background: pago.falta != null ? "#FFF4E5" : "#E6F6EE", display: "flex", flexDirection: "column", gap: 8 }}>
        <Fila izq="Pagas con" der={formatoPesos(pago.recibido)} estilo={{ fontSize: 24, color: T.gris }} />
        {pago.falta != null ? (
          <Fila izq="Faltan" der={formatoPesos(pago.falta)} estilo={{ fontSize: 30, fontWeight: 800, color: "#9A4A00" }} />
        ) : (
          <Fila izq={<span style={{ fontWeight: 700, color: T.verdeOscuro }}>Tu cambio</span>} der={<span style={{ fontSize: 52, fontWeight: 800, letterSpacing: -1, color: T.verdeOscuro }}>{formatoPesos(pago.cambio)}</span>} estilo={{ fontSize: 26 }} />
        )}
      </div>
    );
  }
  if (pago.etiqueta && pago.metodo !== "efectivo") {
    return <div style={{ marginTop: 8, fontSize: 22, fontWeight: 600, color: T.gris }}>Pago con {pago.etiqueta.toLowerCase()}</div>;
  }
  return null;
}

function TuCompra({ estado }) {
  const items = estado?.items || [];
  const listaRef = useRef(null);
  useEffect(() => {
    // La última línea escaneada siempre a la vista.
    const el = listaRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [items.length]);
  if (!items.length) return <Bienvenida />;
  return (
    <>
      {estado?.cliente?.nombre ? (
        <div style={{ fontSize: 20, color: T.gris, padding: "16px 0", borderBottom: `1px solid ${T.borde}` }}>
          {estado.cliente.nombre} · {estado.cliente.puntos.toLocaleString("es-MX")} puntos acumulados
        </div>
      ) : null}
      <div ref={listaRef} style={{ flex: "1 1 auto", overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>
        {items.map((it) => (
          <div key={it.key} style={{ display: "flex", flexDirection: "column", gap: 6, padding: "18px 0", borderBottom: "1px solid #EEF1F5" }}>
            <Fila izq={it.nombre} der={formatoPesos(it.importe)} estilo={{ fontSize: 21, fontWeight: 600, lineHeight: 1.25 }} />
            <div style={{ fontSize: 18, color: T.grisClaro }}>
              {[it.detalle, it.cantidad > 1 ? `${it.cantidad} × ${formatoPesos(it.precioUnitario)}` : null].filter(Boolean).join(" · ")}
            </div>
            {it.promo ? <Fila izq={it.promo.etiqueta} der={formatoPesos(-it.promo.ahorro)} estilo={{ fontSize: 19, fontWeight: 600, color: T.azul }} /> : null}
            {it.precioEspecial ? <div style={{ fontSize: 18, fontWeight: 600, color: T.azul }}>Precio especial</div> : null}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 22, borderTop: `2px solid ${T.tinta}` }}>
        {estado?.ahorro > 0 ? (
          <>
            <Fila izq="Subtotal" der={formatoPesos(estado.subtotal)} estilo={{ fontSize: 22, color: T.gris }} />
            <Fila izq="Descuentos" der={formatoPesos(-estado.ahorro)} estilo={{ fontSize: 22, fontWeight: 600, color: T.azul }} />
          </>
        ) : null}
        <Fila izq={<span style={{ fontSize: 26, fontWeight: 700 }}>Total</span>} der={<span style={{ fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(estado?.total)}</span>} />
        <Pago pago={estado?.pago} />
        {estado?.cliente && estado?.puntos > 0 && !estado?.pago?.recibido ? (
          <div style={{ marginTop: 4, padding: "14px 20px", borderRadius: 14, background: "#EAF1FF", fontSize: 20, fontWeight: 600, color: T.azul }}>
            Con esta compra ganas {estado.puntos.toLocaleString("es-MX")} puntos
          </div>
        ) : null}
      </div>
    </>
  );
}

function Gracias({ venta }) {
  return (
    <div style={{ flex: "1 1 auto", display: "flex", flexDirection: "column", justifyContent: "center", gap: 26 }}>
      <div style={{ width: 88, height: 88, borderRadius: 44, background: "#E6F6EE", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke={T.verde} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
      </div>
      <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: -1, lineHeight: 1.1 }}>
        ¡Gracias{venta?.cliente?.nombre ? `, ${venta.cliente.nombre.split(" ")[0]}` : ""}!
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, fontSize: 26 }}>
        <Fila izq={<span style={{ color: T.gris }}>Total</span>} der={<b>{formatoPesos(venta?.total)}</b>} />
        {venta?.recibido != null ? <Fila izq={<span style={{ color: T.gris }}>Pagaste</span>} der={<b>{formatoPesos(venta.recibido)}</b>} /> : null}
        {venta?.cambio != null && venta.cambio > 0 ? (
          <Fila izq={<b style={{ color: T.verdeOscuro }}>Tu cambio</b>} der={<span style={{ fontSize: 56, fontWeight: 800, letterSpacing: -1, color: T.verdeOscuro }}>{formatoPesos(venta.cambio)}</span>} estilo={{ marginTop: 6 }} />
        ) : null}
      </div>
      {venta?.ahorro > 0 ? <div style={{ fontSize: 22, fontWeight: 600, color: T.azul }}>Hoy ahorraste {formatoPesos(venta.ahorro)}</div> : null}
      {venta?.puntos > 0 ? (
        <div style={{ padding: "18px 22px", borderRadius: 16, background: "#EAF1FF", fontSize: 22, fontWeight: 600, color: T.azul }}>
          Ganaste {venta.puntos.toLocaleString("es-MX")} puntos
        </div>
      ) : null}
      <div style={{ fontSize: 20, color: T.grisClaro }}>Te esperamos pronto.</div>
    </div>
  );
}

const COLOR_ESTADO = {
  disponible: { punto: T.verde, texto: T.verdeOscuro, fondo: "#E6F6EE" },
  en_consulta: { punto: "#E08A00", texto: "#9A4A00", fondo: "#FFF4E5" },
  fuera: { punto: "#8A94A6", texto: T.gris, fondo: "#EEF1F5" },
};

function FranjaMedico({ extras, reloj }) {
  const medico = extras?.medico;
  const est = estadoMedico(reloj, extras?.enConsulta);
  const c = COLOR_ESTADO[est.estado];
  return (
    <div style={{ height: 230, flexShrink: 0, background: "#FFFFFF", borderRadius: 24, padding: "30px 36px", boxSizing: "border-box", display: "flex", gap: 36, alignItems: "stretch" }}>
      <div style={{ flex: "1 1 0", display: "flex", flexDirection: "column", justifyContent: "space-between", minWidth: 0 }}>
        <div style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 10, padding: "8px 16px", borderRadius: 999, background: c.fondo, whiteSpace: "nowrap" }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: c.punto }} />
          <div style={{ fontSize: 21, fontWeight: 700, color: c.texto }}>{est.texto}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: -0.5, lineHeight: 1.1 }}>
            {medico?.nombre ? nombreMedicoPantalla(medico.nombre) : "Consulta médica general"}
          </div>
          <div style={{ fontSize: 20, color: T.gris }}>
            {medico?.especialidad || "Medicina general"}
          </div>
        </div>
        <div style={{ fontSize: 20, color: T.gris }}>{est.detalle}</div>
      </div>
      <div style={{ width: 1, background: T.borde }} />
      <div style={{ width: 250, flexShrink: 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: 1.5, textTransform: "uppercase", color: T.grisClaro }}>Horario</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {HORARIO_MEDICO_TEXTO.map((h) => (
            <div key={h.dias}>
              <div style={{ fontSize: 19, color: T.gris }}>{h.dias}</div>
              <div style={{ fontSize: 23, fontWeight: 700 }}>{h.horas}</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 17, color: T.grisClaro }}>Domingo cerrado</div>
      </div>
      {extras?.consulta ? (
        <>
          <div style={{ width: 1, background: T.borde }} />
          <div style={{ width: 150, flexShrink: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
            <div style={{ fontSize: 20, color: T.gris }}>Consulta</div>
            <div style={{ fontSize: 48, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(extras.consulta.precio).replace(".00", "")}</div>
          </div>
        </>
      ) : null}
    </div>
  );
}

// ───────────────────────── Vertical (1080×1920) ─────────────────────────

const ANIM_CSS = `
@keyframes fcpEntra { from { opacity: 0; transform: translateY(60px); } to { opacity: 1; transform: none; } }
@keyframes fcpSale { to { opacity: 0; } }
@keyframes fcpAparece { from { opacity: 0; transform: translateY(24px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes fcpTrazo { to { stroke-dashoffset: 0; } }
@keyframes fcpLatido { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
@keyframes fcpSube { from { transform: translateY(0) rotate(0deg); opacity: 0; } 15% { opacity: .22; } to { transform: translateY(-1100px) rotate(90deg); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .fcp-anim, .fcp-anim * { animation-duration: 1ms !important; animation-delay: 0ms !important; animation-iteration-count: 1 !important; }
}
`;

const COLOR_MEDICO_V = {
  disponible: "#017A43",
  en_consulta: "#B45309",
  fuera: "#475569",
};

/** Lo que muestra la franja: las promos de hoy o, si hoy no hay, las del próximo día que tenga. */
function promosFranjaPantalla(extras, hoyISO) {
  if (extras?.promos?.length) return { cuando: "Hoy", promos: extras.promos.slice(0, 3) };
  const p = extras?.proximas;
  if (p?.promos?.length) return { cuando: cuandoPromos(p.fecha, hoyISO) || "Próximamente", promos: p.promos.slice(0, 3) };
  return null;
}

function FranjaPromosV({ datos, grande }) {
  if (!datos) return null;
  const n = datos.promos.length;
  return (
    <div style={{ height: grande ? 412 : 172, flexShrink: 0, boxSizing: "border-box", padding: grande ? "32px 40px" : "18px 40px", background: "#EAF1FF", display: "flex", flexDirection: "column", gap: grande ? 20 : 10 }}>
      {grande ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: T.azul }}>Miércoles de promos · {datos.cuando}</div>
          <div style={{ fontSize: 46, lineHeight: 1.1, fontWeight: 800, letterSpacing: -1 }}>Lleva 2 y ahorra</div>
        </div>
      ) : (
        <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: T.azul }}>Miércoles de promos</div>
          <div style={{ fontSize: 18, color: T.gris }}>{datos.cuando} · solo en mostrador</div>
        </div>
      )}
      <div style={{ flex: grande ? "0 0 auto" : "1 1 auto", display: "grid", gridTemplateColumns: `repeat(${Math.max(n, 1)}, minmax(0, 1fr))`, gap: grande ? 20 : 16 }}>
        {datos.promos.map((p) => (
          <div key={p.productoId} style={{ background: "#FFFFFF", borderRadius: grande ? 20 : 16, padding: grande ? 24 : "12px 20px", display: "flex", flexDirection: "column", justifyContent: "center", gap: grande ? 8 : 4, minWidth: 0 }}>
            <div style={{ fontSize: grande ? 21 : 20, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.nombre}</div>
            <div style={{ fontSize: grande ? 46 : 30, lineHeight: 1.1, fontWeight: 800, color: T.azul, whiteSpace: "nowrap" }}>{(p.etiqueta || "").replace(/^2da\b/i, "2ª")}</div>
            {grande ? <div style={{ fontSize: 20, color: T.gris }}>Normal {formatoPesos(p.precioRegular).replace(".00", "")} · ahorras {formatoPesos(p.ahorro).replace(".00", "")}</div> : null}
          </div>
        ))}
      </div>
      {grande ? <div style={{ fontSize: 19, color: T.gris }}>Solo en mostrador · 1 promoción de cada producto por ticket · Consulte a su médico</div> : null}
    </div>
  );
}

function CobroV({ estado }) {
  const items = estado?.items || [];
  const visibles = items.slice(-4);
  const ocultos = items.length - visibles.length;
  const piezas = items.reduce((a, it) => a + (Number(it.cantidad) || 0), 0);
  const pago = estado?.pago;
  return (
    <div style={{ height: 420, flexShrink: 0, boxSizing: "border-box", padding: "24px 40px", display: "flex", gap: 32, background: "#FFFFFF" }}>
      <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", paddingBottom: 10, borderBottom: `2px solid ${T.tinta}` }}>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.5 }}>Tu compra</div>
          <div style={{ fontSize: 18, color: T.gris }}>
            {items.length} {items.length === 1 ? "producto" : "productos"} · {piezas} {piezas === 1 ? "pieza" : "piezas"}
          </div>
        </div>
        {ocultos > 0 ? <div style={{ fontSize: 16, color: T.grisClaro, padding: "8px 0 0" }}>+ {ocultos} {ocultos === 1 ? "producto" : "productos"} más arriba</div> : null}
        {visibles.map((it) => (
          <div key={it.key} className="fcp-anim" style={{ display: "flex", flexDirection: "column", borderBottom: "1px solid #EEF1F5", animation: "fcpAparece .35s ease-out both" }}>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 128px 104px", columnGap: 12, padding: "12px 0", alignItems: "baseline" }}>
              <div style={{ fontSize: 21, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.nombre}</div>
              <div style={{ fontSize: 18, color: T.gris, textAlign: "right", whiteSpace: "nowrap" }}>{it.cantidad} × {formatoPesos(it.precioUnitario)}</div>
              <div style={{ fontSize: 21, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap" }}>{formatoPesos(it.promo ? it.importeNormal : it.importe)}</div>
            </div>
            {it.promo ? (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0 0 10px", fontSize: 18, fontWeight: 600, color: T.azul }}>
                <div>{it.promo.etiqueta}</div>
                <div>{formatoPesos(-it.promo.ahorro)}</div>
              </div>
            ) : it.precioEspecial ? (
              <div style={{ padding: "0 0 10px", fontSize: 18, fontWeight: 600, color: T.azul }}>Precio especial</div>
            ) : null}
          </div>
        ))}
      </div>

      <div style={{ width: 360, flexShrink: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ background: T.fondo, borderRadius: 20, padding: "18px 22px", display: "flex", flexDirection: "column", gap: 6 }}>
          {estado?.ahorro > 0 ? <Fila izq="Descuentos" der={formatoPesos(-estado.ahorro)} estilo={{ fontSize: 19, fontWeight: 600, color: T.azul }} /> : null}
          <Fila izq={<span style={{ fontSize: 24, fontWeight: 700 }}>Total</span>} der={<span style={{ fontSize: 56, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(estado?.total)}</span>} />
        </div>
        {pago ? (
          <div style={{ border: `2px solid ${T.borde}`, borderRadius: 20, padding: "16px 22px", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <div style={{ fontSize: 22, fontWeight: 700 }}>{pago.etiqueta || "Pago"}</div>
              {pago.recibido != null ? (
                <div style={{ fontSize: 18, whiteSpace: "nowrap" }}><span style={{ color: T.gris }}>Pagas con </span><b>{formatoPesos(pago.recibido)}</b></div>
              ) : null}
            </div>
            {pago.recibido != null ? (
              pago.falta != null ? (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#FFF4E5", color: "#9A4A00", borderRadius: 14, padding: "10px 18px" }}>
                  <div style={{ fontSize: 22, fontWeight: 600 }}>Faltan</div>
                  <div style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800 }}>{formatoPesos(pago.falta)}</div>
                </div>
              ) : (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: T.verdeOscuro, color: "#FFFFFF", borderRadius: 14, padding: "10px 18px" }}>
                  <div style={{ fontSize: 22, fontWeight: 600 }}>Tu cambio</div>
                  <div style={{ fontSize: 44, lineHeight: 1.1, fontWeight: 800 }}>{formatoPesos(pago.cambio)}</div>
                </div>
              )
            ) : null}
          </div>
        ) : estado?.cliente && estado?.puntos > 0 ? (
          <div style={{ padding: "14px 20px", borderRadius: 16, background: "#EAF1FF", fontSize: 19, fontWeight: 600, color: T.azul }}>
            {estado.cliente.nombre}: con esta compra ganas {estado.puntos.toLocaleString("es-MX")} puntos
          </div>
        ) : null}
      </div>
    </div>
  );
}

function MedicoV({ extras, reloj }) {
  const medico = extras?.medico;
  const est = estadoMedico(reloj, extras?.enConsulta);
  const textoEstado = est.estado === "disponible"
    ? "Consultorio abierto · doctor disponible"
    : est.estado === "en_consulta"
      ? "Doctor atendiendo a un paciente"
      : "Consultorio cerrado";
  return (
    <div style={{ height: 240, flexShrink: 0, boxSizing: "border-box", padding: "28px 40px", background: COLOR_MEDICO_V[est.estado], color: "#FFFFFF", display: "flex", gap: 32, transition: "background .6s" }}>
      <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className={est.estado === "disponible" ? "fcp-anim" : undefined} style={{ width: 18, height: 18, borderRadius: 9, background: "#FFFFFF", animation: est.estado === "disponible" ? "fcpLatido 2s ease-in-out infinite" : "none" }} />
          <div style={{ fontSize: 22, fontWeight: 700 }}>{textoEstado}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ fontSize: 40, lineHeight: 1.1, fontWeight: 800, letterSpacing: -0.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {medico?.nombre ? nombreMedicoPantalla(medico.nombre) : "Consulta médica"}
          </div>
          <div style={{ fontSize: 22, opacity: 0.88 }}>{medico?.especialidad || "Medicina general"}</div>
        </div>
        <div style={{ fontSize: 22, fontWeight: 600 }}>{est.detalle}</div>
      </div>
      <div style={{ width: 340, flexShrink: 0, background: "#FFFFFF", color: T.tinta, borderRadius: 20, padding: "18px 22px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 4 }}>
        {extras?.consulta ? (
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: T.gris }}>Consulta</div>
            <div style={{ fontSize: 44, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(extras.consulta.precio).replace(".00", "")}</div>
          </div>
        ) : null}
        <div style={{ height: 1, background: T.borde, margin: "6px 0" }} />
        <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: T.gris }}>Horario</div>
        {HORARIO_MEDICO_TEXTO.map((h) => (
          <div key={h.dias} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 19 }}>
            <div>{h.dias === "Lunes a viernes" ? "Lun a vie" : h.dias}</div>
            <div style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{h.horas}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Cruces que suben despacio detrás del «gracias». Posiciones fijas: no cambian entre renders. */
const CRUCES = [
  [6, 0, 7.5, 54], [18, 1.2, 6.5, 34], [31, 2.6, 8, 44], [44, 0.6, 7, 28], [57, 3.1, 6.8, 50],
  [69, 1.8, 7.6, 36], [81, 0.3, 6.2, 46], [92, 2.2, 7.9, 30], [12, 4, 7.2, 40], [50, 4.6, 6.6, 32],
  [74, 5.1, 7.4, 42], [38, 5.6, 6.9, 26],
];

/**
 * Animación al terminar el cobro: «¡Gracias por tu visita!» con el total, el cambio,
 * lo que ahorró y sus puntos. Dura lo mismo que SEG_GRACIAS y se desvanece al final.
 */
function GraciasAnimada({ venta, arriba = 0, vertical }) {
  const nombre = venta?.cliente?.nombre ? venta.cliente.nombre.split(" ")[0] : "";
  const salir = `fcpSale .6s ease-in ${(SEG_GRACIAS - 700) / 1000}s forwards`;
  const fila = (izq, der, estilo) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, ...estilo }}>
      <div>{izq}</div><div style={{ whiteSpace: "nowrap" }}>{der}</div>
    </div>
  );
  return (
    <div className="fcp-anim" style={{ position: "absolute", left: 0, right: 0, top: arriba, bottom: 0, background: T.verdeOscuro, color: "#FFFFFF", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: vertical ? 40 : 28, animation: `fcpEntra .5s cubic-bezier(.2,.8,.2,1) both, ${salir}`, zIndex: 5 }}>
      {CRUCES.map(([x, d, dur, tam], k) => (
        <svg key={k} width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true" style={{ position: "absolute", left: `${x}%`, bottom: -60, animation: `fcpSube ${dur}s linear ${d}s infinite` }}>
          <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="#FFFFFF" />
        </svg>
      ))}
      <svg width={vertical ? 200 : 150} height={vertical ? 200 : 150} viewBox="0 0 120 120" aria-hidden="true" style={{ position: "relative" }}>
        <circle cx="60" cy="60" r="54" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeDasharray="340" strokeDashoffset="340" style={{ animation: "fcpTrazo .7s ease-out .25s forwards" }} />
        <path d="M36 62 l16 16 l32 -34" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="80" strokeDashoffset="80" style={{ animation: "fcpTrazo .45s ease-out .85s forwards" }} />
      </svg>
      <div style={{ position: "relative", textAlign: "center", display: "flex", flexDirection: "column", gap: 12, animation: "fcpAparece .6s ease-out 1s both" }}>
        <div style={{ fontSize: vertical ? 84 : 72, lineHeight: 1.05, fontWeight: 800, letterSpacing: -2 }}>
          ¡Gracias por tu visita{nombre ? `, ${nombre}` : ""}!
        </div>
        <div style={{ fontSize: vertical ? 30 : 26, opacity: 0.9 }}>Que te mejores pronto. Aquí estamos para cuidarte.</div>
      </div>
      <div style={{ position: "relative", width: vertical ? 760 : 680, background: "#FFFFFF", color: T.tinta, borderRadius: 28, padding: vertical ? "32px 40px" : "26px 34px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14, animation: "fcpAparece .6s ease-out 1.5s both" }}>
        {fila(<span style={{ color: T.gris, fontSize: 26 }}>Total</span>, <b style={{ fontSize: 34 }}>{formatoPesos(venta?.total)}</b>)}
        {venta?.recibido != null ? fila(<span style={{ color: T.gris, fontSize: 26 }}>Pagaste</span>, <b style={{ fontSize: 34 }}>{formatoPesos(venta.recibido)}</b>) : null}
        {venta?.cambio != null && venta.cambio > 0
          ? fila(<b style={{ color: T.verdeOscuro, fontSize: 30 }}>Tu cambio</b>, <span style={{ fontSize: 64, fontWeight: 800, letterSpacing: -1, color: T.verdeOscuro }}>{formatoPesos(venta.cambio)}</span>, { paddingTop: 10, borderTop: `1px solid ${T.borde}` })
          : null}
        {venta?.ahorro > 0 ? <div style={{ fontSize: 24, fontWeight: 700, color: T.azul }}>Hoy ahorraste {formatoPesos(venta.ahorro)}</div> : null}
        {venta?.puntos > 0 ? <div style={{ fontSize: 24, fontWeight: 700, color: T.azul }}>Ganaste {venta.puntos.toLocaleString("es-MX")} puntos FarmaCapital</div> : null}
      </div>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, animation: "fcpAparece .6s ease-out 2s both" }}>
        <div style={{ fontSize: 26, fontWeight: 600 }}>Te esperamos pronto</div>
        <Logo claro size={40} />
      </div>
    </div>
  );
}

function PantallaVertical({ diapositivas, extras, reloj, ahora, hoy, carrito, gracias, venta }) {
  const franja = promosFranjaPantalla(extras, hoy);
  const conCuenta = Boolean(carrito?.items?.length);
  return (
    <div style={{ position: "relative", width: VW, height: VH, display: "flex", flexDirection: "column", background: "#FFFFFF", overflow: "hidden" }}>
      <div style={{ height: 88, flexShrink: 0, boxSizing: "border-box", padding: "0 40px", display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: `1px solid ${T.borde}` }}>
        <Logo />
        <Reloj ahora={ahora} />
      </div>
      <div style={{ flex: "1 1 auto", minHeight: 0, position: "relative", background: T.tinta }}>
        <Carrusel diapositivas={diapositivas} cubrir />
      </div>
      <FranjaPromosV datos={franja} grande={!conCuenta} />
      {conCuenta ? <CobroV estado={carrito} /> : null}
      <MedicoV extras={extras} reloj={reloj} />
      {gracias ? <GraciasAnimada venta={venta} arriba={88} vertical /> : null}
    </div>
  );
}

function Reloj({ ahora }) {
  const fecha = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long" }).format(ahora);
  const hora = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit", hour12: true }).format(ahora);
  return <div style={{ fontSize: 22, color: T.gris }}>{fecha.charAt(0).toUpperCase() + fecha.slice(1)} · {hora}</div>;
}

export default function PantallaCliente() {
  const vertical = useVertical();
  const escala = useEscala(vertical ? VW : W, vertical ? VH : H);
  const banners = useBanners();
  const punteroVisible = usePantallaKiosco();
  const [estado, setEstado] = useState(() => {
    const g = leerGuardado(CLAVE_ESTADO);
    // Una venta guardada de hace más de 2 horas ya no se muestra al abrir.
    return g && Date.now() - (g.ts || 0) < 2 * 3600 * 1000 ? g : null;
  });
  const [extras, setExtras] = useState(() => leerGuardado(CLAVE_EXTRAS));
  const [ahora, setAhora] = useState(() => new Date());
  const [pantallaCompleta, setPantallaCompleta] = useState(() => Boolean(document.fullscreenElement));

  useEffect(() => {
    document.title = "Pantalla del cliente · FarmaCapital";
    const prev = { m: document.body.style.margin, o: document.body.style.overflow, b: document.body.style.background };
    document.body.style.margin = "0";
    document.body.style.overflow = "hidden";
    document.body.style.background = T.fondo;
    return () => { document.body.style.margin = prev.m; document.body.style.overflow = prev.o; document.body.style.background = prev.b; };
  }, []);

  useEffect(() => escucharPantalla((m) => {
    if (m.tipo === "extras") setExtras(m);
    else setEstado(m);
  }), []);

  // El «gracias» se quita solo.
  useEffect(() => {
    if (estado?.tipo !== "venta_terminada") return undefined;
    const t = setTimeout(() => setEstado(null), SEG_GRACIAS);
    return () => clearTimeout(t);
  }, [estado]);

  // Reloj: hora en pantalla, horario del médico y vigencia de banners.
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30 * 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const on = () => setPantallaCompleta(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const hoy = hoyISOMexico(ahora);
  // En vertical las promos van en su franja; el video no las repite.
  const diapositivas = useMemo(() => armarDiapositivas({ banners, extras, hoyISO: hoy, conPromos: !vertical }), [banners, extras, hoy, vertical]);
  const reloj = relojMexico(ahora);
  const gracias = estado?.tipo === "venta_terminada";
  const carrito = estado?.tipo === "carrito" ? estado : null;

  const entrarPantallaCompleta = () => {
    try { document.documentElement.requestFullscreen?.(); } catch (_) { /* noop */ }
  };

  return (
    <div
      onDoubleClick={entrarPantallaCompleta}
      style={{ position: "fixed", inset: 0, background: T.fondo, overflow: "hidden", cursor: punteroVisible ? "default" : "none", fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif" }}
    >
      <style>{ANIM_CSS}</style>
      {vertical ? (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: VW,
            height: VH,
            transform: `translate(-50%, -50%) scale(${escala})`,
            transformOrigin: "center center",
            color: T.tinta,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <PantallaVertical
            diapositivas={diapositivas}
            extras={extras}
            reloj={reloj}
            ahora={ahora}
            hoy={hoy}
            carrito={carrito}
            gracias={gracias}
            venta={estado}
          />
        </div>
      ) : (
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: W,
          height: H,
          transform: `translate(-50%, -50%) scale(${escala})`,
          transformOrigin: "center center",
          color: T.tinta,
          fontVariantNumeric: "tabular-nums",
          display: "flex",
          overflow: "hidden",
          background: T.fondo,
        }}
      >
        <div style={{ width: 1280, boxSizing: "border-box", padding: "36px 48px 40px", display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Logo />
            <Reloj ahora={ahora} />
          </div>
          <div style={{ flex: "1 1 auto", borderRadius: 24, overflow: "hidden", minHeight: 0 }}>
            <Carrusel diapositivas={diapositivas} compacta />
          </div>
          <FranjaMedico extras={extras} reloj={reloj} />
        </div>
        <div style={{ width: 640, boxSizing: "border-box", padding: "40px 48px", background: "#FFFFFF", borderLeft: `1px solid ${T.borde}`, display: "flex", flexDirection: "column", height: "100%" }}>
          <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -0.5, paddingBottom: 18, borderBottom: `1px solid ${T.borde}` }}>Tu compra</div>
          {gracias ? <Gracias venta={estado} /> : <TuCompra estado={carrito} />}
        </div>
        {gracias ? <GraciasAnimada venta={estado} /> : null}
      </div>
      )}
      {!pantallaCompleta && punteroVisible ? (
        <button
          type="button"
          onClick={entrarPantallaCompleta}
          style={{ position: "fixed", right: 24, bottom: 24, padding: "14px 22px", borderRadius: 12, border: 0, background: T.tinta, color: "#FFFFFF", fontSize: 16, fontWeight: 700, cursor: "pointer", boxShadow: "0 6px 20px rgba(0,0,0,.25)" }}
        >
          Pantalla completa
        </button>
      ) : null}
    </div>
  );
}
