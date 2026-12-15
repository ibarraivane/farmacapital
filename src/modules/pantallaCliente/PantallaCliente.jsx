import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { hoyISOMexico } from "../../lib/fecha";
import {
  CLAVE_ESTADO,
  CLAVE_EXTRAS,
  HORARIO_MEDICO_TEXTO,
  armarDiapositivas,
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
 * sin venta, los anuncios ocupan toda la pantalla (menos la barra del médico); al escanear
 * se comprimen y entra la cuenta desde abajo; al cobrar, «¡Gracias por tu visita!» 8 s.
 * Se puede forzar con ?modo=vertical o ?modo=horizontal. ?musica=0 apaga la música.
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
const SEG_GRACIAS = 8000;
/** Sin escanear nada este tiempo, la publicidad pasa a pantalla completa (protector). */
const REPOSO_MS = 2 * 60 * 1000;
const CLAVE_BANNERS = "farmacapital_pantalla_cliente_banners";
const REFRESCO_BANNERS = 10 * 60 * 1000;

/** Logo oficial de la marca (archivo de /public/brand, nunca redibujado). */
function Logo({ claro = false, size = 44 }) {
  return <LogoOficial claro={claro} alto={size} />;
}

function modoForzado() {
  try {
    const m = new URLSearchParams(window.location.search).get("modo");
    return m === "vertical" || m === "horizontal" ? m : null;
  } catch (_) {
    return null;
  }
}

/**
 * La pantalla de la tienda es vertical (32", 1080×1920): siempre se dibuja en vertical,
 * aunque la ventana todavía esté acostada. El diseño horizontal solo con ?modo=horizontal.
 */
function useVertical() {
  const calc = () => modoForzado() !== "horizontal";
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
// Diseño de las piezas: paquete de ChatGPT del 14-dic-2026 (FarmaCapital_screen_display_FINAL),
// pasado a datos reales del POS. Medidas en --u: 10.8 px a pantalla completa; menos en la base.

const ANIM_CSS = `
@keyframes fcpEntra { from { opacity: 0; transform: translateY(60px); } to { opacity: 1; transform: none; } }
@keyframes fcpFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes fcpSale { to { opacity: 0; } }
@keyframes fcpAparece { from { opacity: 0; transform: translateY(24px) scale(.98); } to { opacity: 1; transform: none; } }
@keyframes fcpTrazo { to { stroke-dashoffset: 0; } }
@keyframes fcpLatido { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
@keyframes fcpFloat { to { transform: translate3d(calc(-2.5 * var(--u)),calc(2.2 * var(--u)),0) scale(1.05); } }
@keyframes fcpRise { 0% { opacity: 0; transform: translateY(calc(3 * var(--u))); } 100% { opacity: 1; transform: none; } }
@keyframes fcpScaleIn { 0% { opacity: 0; transform: scale(.88); } 75% { opacity: 1; transform: scale(1.04); } 100% { opacity: 1; transform: scale(1); } }
@keyframes fcpWipe { 0% { transform: scaleX(0); } 100% { transform: scaleX(1); } }
@keyframes fcpPulse { 0% { transform: translateX(-55%); } 100% { transform: translateX(55%); } }
@keyframes fcpTyping { from { width: 0; } to { width: 72%; } }

.fcpv-stage { container-type: size; }
/* --u = 1/100 del ancho de diseño (10.8 px a pantalla completa). En la pantalla base, con menos
   alto, todo se reduce en proporción y queda centrado. */
.fcpv-pieza { --u: min(1cqw, calc(100cqh / 168.5)); }
.fcpv-pieza { position: absolute; inset: 0; overflow: hidden; animation: fcpFade .75s ease both; }
.fcpv-safe { position: absolute; top: 9%; bottom: 6%; left: 50%; width: calc(85.6 * var(--u)); transform: translateX(-50%); display: flex; flex-direction: column; justify-content: center; }
.fcpv-kicker { font-size: calc(2.9 * var(--u)); font-weight: 900; letter-spacing: .12em; text-transform: uppercase; }
.fcpv-display { font-size: calc(10.2 * var(--u)); line-height: .9; font-weight: 900; letter-spacing: -.065em; }
.fcpv-display.med { font-size: calc(8.4 * var(--u)); } .fcpv-display.small { font-size: calc(7.1 * var(--u)); }
.fcpv-pill { display: inline-flex; align-items: center; width: max-content; border-radius: 99px; padding: calc(1.1 * var(--u)) calc(2.1 * var(--u)); font-size: calc(2.5 * var(--u)); font-weight: 900; }
.fcpv-orb { position: absolute; border-radius: 50%; filter: blur(2px); opacity: .65; animation: fcpFloat 16s ease-in-out infinite alternate; }
.fcpv-orb.o1 { width: 52%; aspect-ratio: 1; right: -18%; top: 8%; background: radial-gradient(circle at 35% 35%, #1a76ff 0 22%, #054abc 55%, transparent 70%); }
.fcpv-orb.o2 { width: 40%; aspect-ratio: 1; left: -18%; bottom: -6%; background: radial-gradient(circle at 60% 40%, #19d984 0 22%, #02a158 60%, transparent 72%); animation-delay: -5s; }
.fcpv-grid { position: absolute; inset: 0; background-image: linear-gradient(#ffffff08 1px, transparent 1px), linear-gradient(90deg, #ffffff08 1px, transparent 1px); background-size: calc(6.5 * var(--u)) calc(6.5 * var(--u)); -webkit-mask-image: linear-gradient(to bottom, transparent 8%, #000 25%, #000 80%, transparent); mask-image: linear-gradient(to bottom, transparent 8%, #000 25%, #000 80%, transparent); }
.fcpv-pieza .a1 { animation: fcpRise .7s .08s both; } .fcpv-pieza .a2 { animation: fcpRise .75s .22s both; }
.fcpv-pieza .a3 { animation: fcpRise .75s .38s both; } .fcpv-pieza .a4 { animation: fcpRise .75s .54s both; }
.fcpv-pieza .pop { animation: fcpScaleIn .65s .42s both; }

.fcpv-promo { background: linear-gradient(145deg, #001534 0%, #032a66 55%, #054abc 100%); color: #fff; }
.fcpv-promo .fcpv-kicker { color: #b9d2ff; }
.fcpv-promo .titulo { max-width: 88%; margin-top: 5.3%; }
.fcpv-promo .raya { height: calc(.8 * var(--u)); width: 36%; background: #12c578; border-radius: 99px; transform-origin: left; margin: 3.5% 0 6%; animation: fcpWipe .8s .55s both; }
.fcpv-deals { display: grid; grid-template-columns: 1fr 1fr; gap: calc(2.8 * var(--u)); }
.fcpv-deal { border-radius: calc(3.6 * var(--u)); background: #fff; color: #001534; padding: calc(4.4 * var(--u)) calc(4 * var(--u)); min-height: calc(34 * var(--u)); position: relative; overflow: hidden; box-shadow: 0 calc(2.2 * var(--u)) calc(6 * var(--u)) #00153425; }
.fcpv-deal .nom { font-size: calc(4.4 * var(--u)); font-weight: 900; letter-spacing: -.035em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fcpv-deal .sal { font-size: calc(2.5 * var(--u)); color: #64738a; margin-top: calc(.5 * var(--u)); }
.fcpv-deal .pre { font-size: calc(9 * var(--u)); font-weight: 900; letter-spacing: -.07em; color: #054ABC; line-height: .94; margin-top: calc(2.7 * var(--u)); white-space: nowrap; }
.fcpv-deal .aho { display: inline-block; margin-top: calc(2 * var(--u)); padding: calc(.7 * var(--u)) calc(1.3 * var(--u)); border-radius: 99px; background: #e9fbf3; color: #008347; font-size: calc(2.6 * var(--u)); font-weight: 900; }
.fcpv-deal .nor { font-size: calc(2.3 * var(--u)); color: #718095; margin-top: calc(1.2 * var(--u)); }
.fcpv-deal::after { content: ""; position: absolute; width: calc(14 * var(--u)); height: calc(14 * var(--u)); border-radius: 50%; right: calc(-5 * var(--u)); bottom: calc(-6 * var(--u)); background: linear-gradient(135deg, #0d5ee8, #02a158); opacity: .12; }
.fcpv-promo .legal { margin-top: calc(4.5 * var(--u)); display: flex; justify-content: space-between; gap: calc(2 * var(--u)); color: #d8e5fb; font-size: calc(2.5 * var(--u)); font-weight: 750; }
.fcpv-promo .legal b { color: #fff; }
.fcpv-promo .cond { margin-top: calc(1.6 * var(--u)); color: #9fb4d6; font-size: calc(2.1 * var(--u)); }

.fcpv-consulta { background: radial-gradient(circle at 88% 10%, #e3edff 0 30%, transparent 31%), linear-gradient(180deg, #ffffff 0%, #f2f6ff 100%); color: #001534; }
.fcpv-consulta .esteto { position: absolute; right: calc(-2 * var(--u)); top: calc(-4 * var(--u)); width: calc(36 * var(--u)); }
.fcpv-consulta .esteto path, .fcpv-consulta .esteto circle { fill: none; stroke: #0d65eb; stroke-width: 7; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 700; stroke-dashoffset: 700; animation: fcpTrazo 1.8s .3s ease-out forwards; }
.fcpv-consulta .esteto .punta { fill: #0d65eb; stroke: none; animation: fcpFade .4s 1.6s both; }
.fcpv-consulta .chip { display: inline-flex; align-items: center; gap: calc(1.4 * var(--u)); width: max-content; border-radius: 99px; padding: calc(1.2 * var(--u)) calc(2.4 * var(--u)); background: #e9fbf3; color: #008347; font-size: calc(2.6 * var(--u)); font-weight: 900; letter-spacing: .06em; text-transform: uppercase; }
.fcpv-consulta .chip i { width: calc(1.6 * var(--u)); height: calc(1.6 * var(--u)); border-radius: 50%; background: #02A158; display: block; animation: fcpLatido 2s ease-in-out infinite; }
.fcpv-consulta .titulo { font-size: calc(11 * var(--u)); line-height: .9; font-weight: 900; letter-spacing: -.06em; margin-top: calc(4 * var(--u)); }
.fcpv-consulta .precio-fila { display: flex; align-items: flex-end; gap: calc(2.6 * var(--u)); margin-top: calc(5 * var(--u)); }
.fcpv-consulta .precio { font-size: calc(24 * var(--u)); line-height: .8; font-weight: 900; letter-spacing: -.08em; color: #054ABC; }
.fcpv-consulta .por { font-size: calc(3.4 * var(--u)); line-height: 1.1; color: #4a5a72; font-weight: 800; margin-bottom: calc(2 * var(--u)); }
.fcpv-consulta .medico { display: flex; align-items: center; gap: calc(3 * var(--u)); margin-top: calc(7 * var(--u)); padding: calc(3.2 * var(--u)) calc(3.6 * var(--u)); background: #fff; border-radius: calc(3.4 * var(--u)); box-shadow: 0 calc(1.6 * var(--u)) calc(5 * var(--u)) #0015340f; }
.fcpv-consulta .avatar { width: calc(11 * var(--u)); height: calc(11 * var(--u)); border-radius: 50%; flex-shrink: 0; display: grid; place-items: center; background: linear-gradient(145deg, #0d65eb, #054abc); color: #fff; font-size: calc(4 * var(--u)); font-weight: 900; letter-spacing: -.02em; }
.fcpv-consulta .nom { font-size: calc(4.4 * var(--u)); font-weight: 900; letter-spacing: -.03em; }
.fcpv-consulta .esp { font-size: calc(2.8 * var(--u)); color: #5b6b82; font-weight: 700; margin-top: calc(.4 * var(--u)); }
.fcpv-consulta .horario { display: grid; gap: calc(1.6 * var(--u)); margin-top: calc(2.4 * var(--u)); }
.fcpv-consulta .fila { display: flex; align-items: center; justify-content: space-between; gap: calc(2 * var(--u)); background: #fff; border-radius: calc(2.6 * var(--u)); padding: calc(2.6 * var(--u)) calc(3.6 * var(--u)); box-shadow: 0 calc(1 * var(--u)) calc(3 * var(--u)) #0015340a; }
.fcpv-consulta .fila .d { display: flex; align-items: center; gap: calc(1.6 * var(--u)); font-size: calc(3 * var(--u)); color: #4a5a72; font-weight: 700; }
.fcpv-consulta .fila .h { font-size: calc(4 * var(--u)); font-weight: 900; white-space: nowrap; }
.fcpv-consulta .cta { margin-top: calc(4.6 * var(--u)); display: flex; align-items: center; justify-content: space-between; background: #054ABC; color: #fff; border-radius: 99px; padding: calc(3.2 * var(--u)) calc(4.6 * var(--u)); font-size: calc(3.6 * var(--u)); font-weight: 900; }
.fcpv-consulta .cta b { display: inline-block; animation: fcpEmpuja 1.2s ease-in-out infinite alternate; }
@keyframes fcpEmpuja { to { transform: translateX(calc(1.4 * var(--u))); } }

.fcpv-servicios { background: linear-gradient(160deg, #001534 0%, #001f4c 100%); color: #fff; }
.fcpv-servicios .fcpv-kicker { color: #7fdab2; }
.fcpv-servicios .lista { display: grid; grid-template-columns: 1fr; gap: calc(2 * var(--u)); margin-top: 6%; }
.fcpv-servicio { background: #ffffff0c; border: 1px solid #ffffff19; border-radius: calc(2.8 * var(--u)); padding: calc(3 * var(--u)) calc(4 * var(--u)); display: grid; grid-template-columns: 1fr auto; align-items: center; gap: calc(1.5 * var(--u)); min-height: calc(10 * var(--u)); }
.fcpv-servicio .n { font-size: calc(3.6 * var(--u)); font-weight: 800; } .fcpv-servicio .p { font-size: calc(4.6 * var(--u)); font-weight: 900; color: #62e5ab; }
.fcpv-servicios .pie { margin-top: calc(4 * var(--u)); font-size: calc(2.6 * var(--u)); color: #c9d6ea; }
.fcpv-servicios .pulso { position: absolute; left: 0; right: 0; bottom: 13%; height: calc(.45 * var(--u)); background: linear-gradient(90deg, transparent, #02a158, #0e63e8, transparent); animation: fcpPulse 4s linear infinite; }

.fcpv-pedido { background: radial-gradient(circle at 82% 18%, #075acb 0%, #003278 32%, #001534 69%); color: #fff; }
.fcpv-pedido .fcpv-kicker { color: #79e2b5; }
.fcpv-pedido .busca { margin-top: 7%; height: calc(10 * var(--u)); background: #fff; border-radius: 99px; display: flex; align-items: center; padding: 0 calc(4 * var(--u)); color: #8a96a8; font-size: calc(2.8 * var(--u)); overflow: hidden; box-shadow: 0 calc(1.5 * var(--u)) calc(5 * var(--u)) #0002; }
.fcpv-pedido .busca span { display: block; white-space: nowrap; overflow: hidden; border-right: calc(.25 * var(--u)) solid #0e63e8; animation: fcpTyping 2.2s .55s steps(22, end) both; }
.fcpv-pedido .caja { margin-top: 7%; border: 1px solid #ffffff2a; border-radius: calc(3.5 * var(--u)); padding: calc(4.2 * var(--u)); background: #ffffff0a; }
.fcpv-pedido .prin { font-size: calc(6.2 * var(--u)); font-weight: 900; line-height: .98; letter-spacing: -.05em; }
.fcpv-pedido .sub { font-size: calc(2.5 * var(--u)); color: #cfdbeb; line-height: 1.35; margin-top: calc(2.4 * var(--u)); }
.fcpv-pedido .pasos { display: flex; gap: calc(1.5 * var(--u)); margin-top: calc(4 * var(--u)); }
.fcpv-pedido .paso { flex: 1; background: #ffffff0d; border-radius: calc(2 * var(--u)); padding: calc(1.7 * var(--u)); text-align: center; font-size: calc(1.9 * var(--u)); font-weight: 850; color: #dbe8f8; }
.fcpv-pedido .paso b { display: block; color: #65e9af; font-size: calc(2.5 * var(--u)); margin-bottom: calc(.35 * var(--u)); }

@media (prefers-reduced-motion: reduce) {
  .fcp-anim, .fcp-anim *, .fcpv-pieza, .fcpv-pieza * { animation-duration: 1ms !important; animation-delay: 0ms !important; animation-iteration-count: 1 !important; }
}
`;

const COLOR_MEDICO_V = {
  disponible: "#017A43",
  en_consulta: "#B45309",
  fuera: "#475569",
};

const DUR_PIEZA = 15000;
const MESES_CORTOS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const sinCentavos = (n) => formatoPesos(n).replace(/\.00$/, "");

/** Promos que se anuncian hoy (solo el día de la promo; las marcadas «no anunciar» quedan fuera). */
function promosAnunciables(extras) {
  return (extras?.promos || []).filter((p) => p.anunciar !== false).slice(0, 4);
}

function PiezaPromo({ promos, hoy }) {
  const [, m, d] = String(hoy || "").split("-").map(Number);
  return (
    <div className="fcpv-pieza fcpv-promo">
      <div className="fcpv-orb o1" /><div className="fcpv-orb o2" /><div className="fcpv-grid" />
      <div className="fcpv-safe">
        <div className="fcpv-kicker a1">Miércoles{d ? ` · ${d} ${MESES_CORTOS[m - 1]}` : ""}</div>
        <div className="fcpv-display titulo a2">MIÉRCOLES<br />DE PROMOS</div>
        <div className="raya" />
        <div className="fcpv-deals a3">
          {promos.map((p) => (
            <div className="fcpv-deal" key={p.productoId}>
              <div className="nom">{p.nombre}</div>
              {p.presentacion ? <div className="sal">{p.presentacion}</div> : null}
              <div className="pre">{(p.etiqueta || "").replace(/^(\d+) por /, "$1 × ").replace(/^2da\b/i, "2ª")}</div>
              <div className="aho">AHORRAS {sinCentavos(p.ahorro)}</div>
              <div className="nor">Normal: {sinCentavos(p.precioRegular)}</div>
            </div>
          ))}
        </div>
        <div className="legal a4"><span><b>Solo en mostrador</b> · 1 promo de cada producto por ticket</span><span>Consulte a su médico</span></div>
        <div className="cond a4">Solo cajas completas · No acumulable con otros descuentos · Hasta agotar existencias</div>
      </div>
    </div>
  );
}

function iniciales(nombre) {
  const partes = String(nombre || "").replace(/^Dr\.?\s*/i, "").trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] || "") + (partes[1]?.[0] || "")).toUpperCase() || "+";
}

function PiezaConsulta({ extras }) {
  const medico = extras?.medico;
  const nombre = medico?.nombre ? nombreMedicoPantalla(medico.nombre) : "";
  return (
    <div className="fcpv-pieza fcpv-consulta">
      <div className="fcpv-safe">
      <svg className="esteto" viewBox="0 0 200 250" aria-hidden="true">
        <circle className="punta" cx="40" cy="14" r="8" />
        <circle className="punta" cx="104" cy="14" r="8" />
        <path d="M40 22 C40 78, 56 104, 72 116" />
        <path d="M104 22 C104 78, 88 104, 72 116" />
        <path d="M72 116 C72 186, 112 222, 150 210 C182 200, 186 162, 166 148" />
        <circle cx="160" cy="128" r="22" />
        <circle cx="160" cy="128" r="9" />
      </svg>
        <div className="chip a1"><i />Consultorio médico</div>
        <div className="titulo a2">CONSULTA<br />MÉDICA</div>
        <div className="precio-fila a2">
          <span className="precio">{extras?.consulta ? sinCentavos(extras.consulta.precio) : "$80"}</span>
          <span className="por">por<br />consulta</span>
        </div>
        {nombre ? (
          <div className="medico a3">
            <div className="avatar">{iniciales(nombre)}</div>
            <div>
              <div className="nom">{nombre}</div>
              <div className="esp">{medico?.especialidad || "Medicina general"}</div>
            </div>
          </div>
        ) : null}
        <div className="horario a4">
          {HORARIO_MEDICO_TEXTO.map((h) => (
            <div className="fila" key={h.dias}>
              <span className="d">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#054ABC" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                {h.dias}
              </span>
              <span className="h">{h.horas.replace(" a ", " – ")}</span>
            </div>
          ))}
        </div>
        <div className="cta a4"><span>Pregunta en mostrador</span><b>→</b></div>
      </div>
    </div>
  );
}

function PiezaServicios({ servicios }) {
  return (
    <div className="fcpv-pieza fcpv-servicios">
      <div className="fcpv-grid" /><div className="pulso" />
      <div className="fcpv-safe">
        <div className="fcpv-kicker a1">También te atendemos aquí</div>
        <div className="fcpv-display small a2" style={{ marginTop: "3.4%" }}>SERVICIOS<br />EN FARMACAPITAL</div>
        <div className="lista a3">
          {servicios.map((s) => (
            <div className="fcpv-servicio" key={s.nombre}><span className="n">{s.nombre}</span><b className="p">{sinCentavos(s.precio)}</b></div>
          ))}
        </div>
        <div className="pie a4"><b style={{ color: "#FFFFFF" }}>Entre otros servicios.</b> Pregunta en mostrador.</div>
      </div>
    </div>
  );
}

function PiezaPedido() {
  return (
    <div className="fcpv-pieza fcpv-pedido">
      <div className="fcpv-grid" />
      <div className="fcpv-safe">
        <div className="fcpv-kicker a1">Servicio por pedido</div>
        <div className="fcpv-display med a2" style={{ marginTop: "4%" }}>¿NO LO<br />TENEMOS?</div>
        <div className="busca a3"><span>Buscando tu medicamento…</span></div>
        <div className="caja a4">
          <div className="prin">TE AYUDAMOS A<br />CONSEGUIRLO</div>
          <div className="sub">Pregunta en mostrador. Sujeto a disponibilidad y tiempo de entrega del proveedor.</div>
          <div className="pasos"><div className="paso"><b>1</b>Pregunta</div><div className="paso"><b>2</b>Cotizamos</div><div className="paso"><b>3</b>Pedimos</div></div>
        </div>
      </div>
    </div>
  );
}

/**
 * Rotación: las piezas de la casa (promos solo el día que hay, consulta, servicios, por pedido) y después los videos e imágenes que se suban en Admin → Banners → Pantalla del cliente.
 */
function EscenaAnuncios({ extras, hoy, servicios, banners, onTema }) {
  const lista = useMemo(() => {
    const out = [];
    const promos = promosAnunciables(extras);
    if (promos.length) out.push({ key: "p-promo", tema: "oscuro", dur: DUR_PIEZA, pieza: () => <PiezaPromo promos={promos} hoy={hoy} /> });
    out.push({ key: "p-consulta", tema: "claro", dur: DUR_PIEZA, pieza: () => <PiezaConsulta extras={extras} /> });
    if (servicios?.length) out.push({ key: "p-servicios", tema: "oscuro", dur: DUR_PIEZA, pieza: () => <PiezaServicios servicios={servicios} /> });
    out.push({ key: "p-pedido", tema: "oscuro", dur: DUR_PIEZA, pieza: () => <PiezaPedido /> });
    for (const d of banners || []) out.push({ key: `b-${d.key}`, tema: "video", banner: d });
    return out;
  }, [extras, hoy, servicios, banners]);

  const [i, setI] = useState(0);
  const n = lista.length;
  const actual = lista[n ? i % n : 0];
  const siguiente = useCallback(() => setI((x) => (n ? (x + 1) % n : 0)), [n]);
  useEffect(() => {
    if (!actual || actual.banner) return undefined;
    const t = setTimeout(siguiente, actual.dur);
    return () => clearTimeout(t);
  }, [actual, siguiente]);
  const tema = actual?.tema || "oscuro";
  useEffect(() => { onTema?.(tema); }, [tema, onTema]);

  if (!actual) return null;
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {actual.banner ? (
        <div key={`${actual.key}-${i}`} className="fcpv-pieza" style={{ background: "#000" }}>
          <Diapositiva d={actual.banner} onTermina={siguiente} unica={false} cubrir />
        </div>
      ) : (
        <React.Fragment key={`${actual.key}-${i}`}>{actual.pieza()}</React.Fragment>
      )}
    </div>
  );
}

function CobroV({ estado, alto = 420, maxLineas = 4 }) {
  const items = estado?.items || [];
  const visibles = items.slice(-maxLineas);
  const ocultos = items.length - visibles.length;
  const piezas = items.reduce((a, it) => a + (Number(it.cantidad) || 0), 0);
  const pago = estado?.pago;
  return (
    <div style={{ height: alto, flexShrink: 0, boxSizing: "border-box", padding: "28px 40px", display: "flex", gap: 32 }}>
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


function MedicoBase({ extras, reloj }) {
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
            <div style={{ fontSize: 44, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1 }}>{sinCentavos(extras.consulta.precio)}</div>
          </div>
        ) : null}
        <div style={{ height: 1, background: T.borde, margin: "6px 0" }} />
        <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase", color: T.gris }}>Horario</div>
        {HORARIO_MEDICO_TEXTO.map((h) => (
          <div key={h.dias} style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 19 }}>
            <div>{h.corto || h.dias}</div>
            <div style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{h.horas}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Pantalla base sin venta: en el lugar de la cuenta. */
function BienvenidaV({ extras }) {
  const hayPromos = promosAnunciables(extras).length > 0;
  return (
    <div style={{ height: 640, boxSizing: "border-box", padding: "48px 56px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 18 }}>
      <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: T.azul }}>Bienvenido a FarmaCapital</div>
      <div style={{ fontSize: 56, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1.5 }}>Aquí verás tu cuenta<br />mientras te cobramos</div>
      <div style={{ fontSize: 24, color: T.gris }}>Productos, precios, descuentos y tu cambio, al momento.</div>
      {hayPromos ? (
        <div style={{ alignSelf: "flex-start", marginTop: 10, padding: "12px 20px", borderRadius: 99, background: "#EAF1FF", color: T.azul, fontSize: 22, fontWeight: 800 }}>Hoy es Miércoles de promos · pregunta en mostrador</div>
      ) : null}
    </div>
  );
}

/**
 * «¡Gracias por tu visita!» al terminar el cobro: total, cambio, ahorro y, solo con cliente
 * registrado con teléfono, los puntos ganados. Dura SEG_GRACIAS y se desvanece.
 */
function GraciasV({ venta, vertical }) {
  const nombre = venta?.cliente?.nombre ? venta.cliente.nombre.split(" ")[0] : "";
  const registrado = Boolean(venta?.cliente?.registrado);
  const salir = `fcpSale .5s ease-in ${(SEG_GRACIAS - 600) / 1000}s forwards`;
  const stat = (etq, valor, color) => (
    <div style={{ background: "#FFFFFF", borderRadius: 26, padding: vertical ? "22px 26px" : "18px 22px", boxShadow: "0 10px 30px #0015340a" }}>
      <div style={{ fontSize: vertical ? 18 : 16, color: "#738198", fontWeight: 800, textTransform: "uppercase", letterSpacing: ".07em" }}>{etq}</div>
      <div style={{ fontSize: vertical ? 40 : 34, fontWeight: 800, marginTop: 4, color: color || T.tinta }}>{valor}</div>
    </div>
  );
  const stats = [stat("Total", formatoPesos(venta?.total))];
  if (venta?.recibido != null) stats.push(stat("Pagaste", formatoPesos(venta.recibido)));
  if (venta?.cambio != null && venta.cambio > 0) stats.push(stat("Tu cambio", formatoPesos(venta.cambio), "#008347"));
  if (venta?.ahorro > 0) stats.push(stat("Ahorraste", formatoPesos(venta.ahorro), "#008347"));
  return (
    <div className="fcp-anim" style={{ position: "absolute", inset: 0, zIndex: 70, background: "linear-gradient(160deg, #f8fbff 0%, #edf4ff 60%, #f1fbf6 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: vertical ? "8%" : "4% 12%", boxSizing: "border-box", animation: `fcpFade .55s ease both, ${salir}` }}>
      <div style={{ width: "100%", textAlign: "center" }}>
        <svg width={vertical ? 150 : 120} height={vertical ? 150 : 120} viewBox="0 0 120 120" aria-hidden="true" style={{ display: "block", margin: `0 auto ${vertical ? 52 : 32}px` }}>
          <circle cx="60" cy="60" r="58" fill="#02A158" opacity=".12" />
          <circle cx="60" cy="60" r="46" fill="#02A158" style={{ transformOrigin: "60px 60px", animation: "fcpScaleIn .5s ease-out .1s both" }} />
          <path d="M40 62 l13 13 l27 -29" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="70" strokeDashoffset="70" style={{ animation: "fcpTrazo .45s ease-out .5s forwards" }} />
        </svg>
        <div style={{ animation: "fcpAparece .6s ease-out .7s both" }}>
          <div style={{ fontSize: vertical ? 78 : 64, fontWeight: 900, letterSpacing: "-.055em", lineHeight: 1.02 }}>¡Gracias por tu visita{nombre ? `, ${nombre}` : ""}!</div>
          <div style={{ fontSize: vertical ? 29 : 24, color: "#617086", marginTop: 14 }}>Que te mejores pronto. Te esperamos.</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22, marginTop: vertical ? 64 : 36, textAlign: "left", animation: "fcpAparece .6s ease-out 1.1s both" }}>
          {stats}
        </div>
        <div style={{ marginTop: 22, borderRadius: 26, padding: vertical ? "28px 32px" : "20px 26px", textAlign: "left", background: registrado ? "#eaf8f1" : "#eef4ff", color: registrado ? "#006a3c" : "#054abc", animation: "fcpAparece .6s ease-out 1.5s both" }}>
          {registrado && venta?.puntos > 0 ? (
            <>
              <div style={{ fontSize: vertical ? 30 : 26, fontWeight: 900 }}>Ganaste {venta.puntos.toLocaleString("es-MX")} puntos</div>
              <div style={{ fontSize: vertical ? 20 : 18, marginTop: 6, fontWeight: 650 }}>Compra ligada a tu número de teléfono registrado.</div>
            </>
          ) : (
            <>
              <div style={{ fontSize: vertical ? 30 : 26, fontWeight: 900 }}>Acumula puntos con tu teléfono</div>
              <div style={{ fontSize: vertical ? 20 : 18, marginTop: 6, fontWeight: 650 }}>Regístrate en mostrador para acumular puntos en tus próximas compras.</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Logo oficial (archivo de la marca, sin redibujar). claro = versión blanca para fondo oscuro. */
function LogoOficial({ claro = false, alto = 44 }) {
  return (
    <img
      src={claro ? "/brand/farmacapital-logo-full-light.png" : "/brand/farmacapital-logo-full.png"}
      alt="FarmaCapital"
      style={{ height: alto, width: "auto", display: "block" }}
    />
  );
}

/** Alto de la publicidad en la pantalla base; abajo van la cuenta (640) y el médico (240). */
const ALTO_ANUNCIOS_BASE = 1040;

/**
 * Dos modos:
 * - Base: publicidad arriba (más chica), en medio la cuenta (o la bienvenida) y abajo el médico.
 * - Protector (reposo): tras REPOSO_MS sin escanear, la publicidad en pantalla completa.
 *   Al escanear algo regresa la base.
 */
function PantallaVertical({ diapositivas, extras, reloj, ahora, hoy, carrito, gracias, venta, servicios, reposo }) {
  const conCuenta = Boolean(carrito?.items?.length) && !gracias;
  const protector = reposo && !conCuenta && !gracias;
  const altoAnuncios = protector ? VH : ALTO_ANUNCIOS_BASE;
  // El logo va sin recuadro: versión a color sobre fondos claros y blanca sobre oscuros y videos.
  const [tema, setTema] = useState("oscuro");
  const curva = "cubic-bezier(.2,.8,.2,1)";
  return (
    <div style={{ position: "relative", width: VW, height: VH, background: T.tinta, overflow: "hidden" }}>
      <div className="fcpv-stage" style={{ position: "absolute", left: 0, top: 0, width: VW, height: altoAnuncios, overflow: "hidden", transition: `height .7s ${curva}` }}>
        <EscenaAnuncios extras={extras} hoy={hoy} servicios={servicios} banners={diapositivas} onTema={setTema} />
      </div>
      <div style={{ position: "absolute", zIndex: 50, top: protector ? 44 : 28, left: 44, transition: "top .45s ease", filter: tema === "video" ? "drop-shadow(0 2px 10px rgba(0,0,0,.45))" : "none" }}>
        <LogoOficial claro={tema !== "claro"} alto={protector ? 68 : 50} />
      </div>
      <div style={{ position: "absolute", zIndex: 50, top: protector ? 52 : 34, right: 44, background: "#ffffffeb", borderRadius: 99, padding: "9px 18px", color: "#5a6779", fontWeight: 700, fontSize: protector ? 23 : 20, transition: "all .45s ease" }}>
        <Reloj ahora={ahora} corto estilo={{ fontSize: "inherit", color: "inherit" }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: ALTO_ANUNCIOS_BASE, height: VH - ALTO_ANUNCIOS_BASE, zIndex: 40, display: "flex", flexDirection: "column", transform: protector ? `translateY(${VH - ALTO_ANUNCIOS_BASE + 40}px)` : "none", transition: `transform .7s ${curva}` }}>
        <div style={{ height: 640, flexShrink: 0, background: "#F7F9FC", borderTop: "1px solid #DBE4EF" }}>
          {conCuenta ? <CobroV estado={carrito} alto={640} maxLineas={6} /> : <BienvenidaV extras={extras} />}
        </div>
        <MedicoBase extras={extras} reloj={reloj} />
      </div>
      {gracias ? <GraciasV venta={venta} vertical /> : null}
    </div>
  );
}

function Reloj({ ahora, corto = false, estilo }) {
  const fecha = new Intl.DateTimeFormat("es-MX", corto
    ? { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short" }
    : { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long" }).format(ahora);
  const hora = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit", hour12: true }).format(ahora);
  return <div style={{ fontSize: 22, color: T.gris, ...estilo }}>{fecha.charAt(0).toUpperCase() + fecha.slice(1)} · {hora}</div>;
}

/** Precios públicos de los servicios que anuncia la pantalla (sin sesión). */
function useServicios() {
  const [servicios, setServicios] = useState([]);
  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      const { data, error } = await supabase.rpc("pantalla_servicios_publicos");
      if (!vivo || error) return;
      setServicios(Array.isArray(data) ? data.filter((x) => x?.nombre && Number(x.precio) > 0) : []);
    };
    cargar();
    const t = setInterval(cargar, 30 * 60 * 1000);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  return servicios;
}

const VOLUMEN_MUSICA = { reposo: 0.16, cobro: 0.055, gracias: 0.08 };

/**
 * Música de marca: baja durante el cobro y sube en reposo. ?musica=0 la apaga.
 * Chrome solo deja sonar sin un clic si el acceso directo lleva --autoplay-policy=no-user-gesture-required.
 */
function useMusica(modo) {
  const audioRef = useRef(null);
  const activa = useMemo(() => {
    try { return new URLSearchParams(window.location.search).get("musica") !== "0"; } catch (_) { return true; }
  }, []);
  useEffect(() => {
    if (!activa) return undefined;
    const a = new Audio("/pantalla/farmacapital_brand_bed.mp3");
    a.loop = true;
    a.volume = VOLUMEN_MUSICA.reposo;
    audioRef.current = a;
    const intentar = () => { a.play().catch(() => {}); };
    intentar();
    window.addEventListener("pointerdown", intentar);
    window.addEventListener("keydown", intentar);
    return () => {
      window.removeEventListener("pointerdown", intentar);
      window.removeEventListener("keydown", intentar);
      a.pause();
      audioRef.current = null;
    };
  }, [activa]);
  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    a.volume = VOLUMEN_MUSICA[modo] ?? VOLUMEN_MUSICA.reposo;
    if (modo === "gracias") campanita();
  }, [modo]);
}

function campanita() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const c = new Ctx();
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.055, c.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.5);
    g.connect(c.destination);
    [659.25, 987.77].forEach((f, i) => {
      const o = c.createOscillator();
      o.frequency.value = f;
      o.type = "sine";
      o.connect(g);
      o.start(c.currentTime + i * 0.07);
      o.stop(c.currentTime + 0.55);
    });
    setTimeout(() => c.close().catch(() => {}), 1200);
  } catch (_) { /* sin sonido */ }
}

const DEMO_EXTRAS = {
  tipo: "extras",
  promos: [],
  consulta: { precio: 80, disponible: true },
  medico: { nombre: "Andrik Rodrigo Pérez Chávez", especialidad: "Medicina general" },
  enConsulta: false,
};
const DEMO_CARRITO = {
  tipo: "carrito",
  items: [
    { key: "d1", nombre: "Ungüento vaporizante 50 g", cantidad: 1, precioUnitario: 89, importe: 89, importeNormal: 89 },
    { key: "d2", nombre: "Paracetamol 500 mg · 20 tab", cantidad: 2, precioUnitario: 38, importe: 76, importeNormal: 76 },
    { key: "d3", nombre: "Gelubrin", cantidad: 2, precioUnitario: 35, importe: 55, importeNormal: 70, promo: { etiqueta: "2 por $55", ahorro: 15 } },
    { key: "d4", nombre: "Suero oral 625 ml", cantidad: 1, precioUnitario: 44, importe: 44, importeNormal: 44 },
  ],
  ahorro: 15,
  total: 264,
  puntos: 26,
  cliente: null,
  pago: { metodo: "efectivo", etiqueta: "Efectivo", aCobrar: 264, recibido: 300, cambio: 36, falta: null },
};
const DEMO_VENTA = { tipo: "venta_terminada", total: 264, recibido: 300, cambio: 36, ahorro: 15, puntos: 0, cliente: null };

/** ?demo=1: recorre sin venta → cobrando → gracias con una venta de ejemplo, sin el POS. */
function useDemo() {
  const activo = useMemo(() => {
    try { return new URLSearchParams(window.location.search).get("demo") === "1"; } catch (_) { return false; }
  }, []);
  const [paso, setPaso] = useState(0);
  useEffect(() => {
    if (!activo) return undefined;
    const t = setTimeout(() => setPaso((x) => (x + 1) % 3), [16000, 14000, SEG_GRACIAS][paso]);
    return () => clearTimeout(t);
  }, [activo, paso]);
  if (!activo) return null;
  return { estado: paso === 1 ? DEMO_CARRITO : paso === 2 ? DEMO_VENTA : null };
}

export default function PantallaCliente() {
  const vertical = useVertical();
  const escala = useEscala(vertical ? VW : W, vertical ? VH : H);
  const banners = useBanners();
  const servicios = useServicios();
  const demo = useDemo();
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
  // En vertical las promos van en su propia pieza; los banners no las repiten.
  const diapositivas = useMemo(() => armarDiapositivas({ banners, extras, hoyISO: hoy, conPromos: !vertical, soloPropios: true }), [banners, extras, hoy, vertical]);
  const reloj = relojMexico(ahora);
  const estadoV = demo ? demo.estado : estado;
  const extrasV = demo && !extras?.medico ? DEMO_EXTRAS : extras;
  const gracias = estadoV?.tipo === "venta_terminada";
  const carrito = estadoV?.tipo === "carrito" ? estadoV : null;
  useMusica(gracias ? "gracias" : carrito?.items?.length ? "cobro" : "reposo");

  // Protector: después de REPOSO_MS sin actividad del POS (y sin cuenta abierta), pantalla completa.
  const [reposo, setReposo] = useState(false);
  const actividad = estadoV ? `${estadoV.tipo}-${estadoV.ts || ""}-${estadoV.items?.length || 0}` : "nada";
  const ocupada = Boolean(carrito?.items?.length) || gracias;
  useEffect(() => {
    setReposo(false);
    if (ocupada) return undefined;
    const t = setTimeout(() => setReposo(true), demo ? 8000 : REPOSO_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actividad, ocupada]);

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
            extras={extrasV}
            reloj={reloj}
            ahora={ahora}
            hoy={hoy}
            carrito={carrito}
            gracias={gracias}
            venta={estadoV}
            servicios={servicios}
            reposo={reposo}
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
          <FranjaMedico extras={extrasV} reloj={reloj} />
        </div>
        <div style={{ width: 640, boxSizing: "border-box", padding: "40px 48px", background: "#FFFFFF", borderLeft: `1px solid ${T.borde}`, display: "flex", flexDirection: "column", height: "100%" }}>
          <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -0.5, paddingBottom: 18, borderBottom: `1px solid ${T.borde}` }}>Tu compra</div>
          {gracias ? <Gracias venta={estadoV} /> : <TuCompra estado={carrito} />}
        </div>
        {gracias ? <GraciasV venta={estadoV} /> : null}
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
