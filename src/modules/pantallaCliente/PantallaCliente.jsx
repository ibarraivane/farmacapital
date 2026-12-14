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
  relojMexico,
} from "../../lib/pantallaCliente";

/**
 * Pantalla del cliente: /pantalla-cliente
 * Se abre en el segundo monitor, en el mismo Chrome donde está el POS. Siempre dividida:
 * - Izquierda, grande: videos, banners y promos del día, en rotación.
 * - Abajo a la izquierda: el médico, su horario y si está disponible.
 * - Derecha: el reflejo de la caja (productos, total, con cuánto paga y su cambio).
 * No pide sesión: solo lee los banners públicos y lo que el POS de esta computadora le manda.
 */

const W = 1920;
const H = 1080;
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

function useEscala() {
  const calc = () => Math.min(window.innerWidth / W, window.innerHeight / H) || 1;
  const [escala, setEscala] = useState(calc);
  useEffect(() => {
    const on = () => setEscala(calc());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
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

function Diapositiva({ d, onTermina, compacta, unica }) {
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
        <img src={d.src} alt={d.titulo || ""} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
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
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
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

function Carrusel({ diapositivas, compacta }) {
  const [i, setI] = useState(0);
  const n = diapositivas.length;
  useEffect(() => { if (i >= n) setI(0); }, [i, n]);
  const siguiente = useCallback(() => setI((x) => (n ? (x + 1) % n : 0)), [n]);
  const d = n ? diapositivas[Math.min(i, n - 1)] : null;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Diapositiva key={d ? `${d.key}-${i}` : "vacia"} d={d} onTermina={siguiente} compacta={compacta} unica={n === 1} />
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
            {medico?.nombre || "Consulta médica general"}
          </div>
          <div style={{ fontSize: 20, color: T.gris }}>
            {medico ? [medico.especialidad || "Medicina general", medico.cedula ? `Céd. Prof. ${medico.cedula}` : null].filter(Boolean).join(" · ") : "Médico general"}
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

function Reloj({ ahora }) {
  const fecha = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long" }).format(ahora);
  const hora = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit", hour12: true }).format(ahora);
  return <div style={{ fontSize: 22, color: T.gris }}>{fecha.charAt(0).toUpperCase() + fecha.slice(1)} · {hora}</div>;
}

export default function PantallaCliente() {
  const escala = useEscala();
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
  const diapositivas = useMemo(() => armarDiapositivas({ banners, extras, hoyISO: hoy }), [banners, extras, hoy]);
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
      </div>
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
