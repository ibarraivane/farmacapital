import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { hoyISOMexico } from "../../lib/fecha";
import { CATALOGO_SERVICIOS } from "../../lib/pagoServicio";
import {
  CLAVE_ESTADO,
  CLAVE_EXTRAS,
  HORARIO_MEDICO_TEXTO,
  MOSTRAR_CONSULTORIO,
  armarDiapositivas,
  cuandoPromos,
  escucharPantalla,
  estadoMedico,
  formatoPesos,
  leerGuardado,
  nombreMedicoPantalla,
  relojMexico,
  esTemporadaNavidad,
  esTemporadaAnioNuevo,
} from "../../lib/pantallaCliente";
import { avisoHorarioFiestas } from "../../lib/horarioFiestasPantalla";
import { CSS_TEMPORADA, PiezaAnioNuevo, PiezaSVR, PiezaSuplementos, SUPLEMENTOS, SVR, disponibles, useDestacados } from "./PiezasTemporada";

/**
 * Pantalla del cliente: /pantalla-cliente
 * Se abre en el segundo monitor, en el mismo Chrome donde está el POS. Siempre dividida:
 * - Izquierda / arriba, grande: videos, banners y promos del día, en rotación.
 * - Abajo (si MOSTRAR_CONSULTORIO): el médico, su horario y si está disponible.
 * - Derecha / cobro: el reflejo de la caja (productos, total, con cuánto paga y su cambio).
 *   En una recarga de celular muestra el número grande para que el cliente lo confirme.
 * No pide sesión: solo lee los banners públicos y lo que el POS de esta computadora le manda.
 *
 * Si la pantalla está de pie (más alta que ancha) usa el diseño vertical 1080×1920:
 * sin venta, los anuncios ocupan toda la pantalla (menos la franja de abajo); al escanear
 * se comprimen y entra la cuenta desde abajo; al cobrar, «¡Gracias por tu visita!» 8 s.
 * Se puede forzar con ?modo=vertical o ?modo=horizontal. ?musica=0 apaga la música.
 * Consultorio: bandera MOSTRAR_CONSULTORIO en pantallaCliente.js (false = apagado).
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

function temaForzado() {
  try {
    const t = new URLSearchParams(window.location.search).get("tema");
    return t === "navidad" || t === "normal" || t === "anonuevo" ? t : null;
  } catch (_) {
    return null;
  }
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

function textoReferenciaServicio(estado) {
  if (estado?.referenciaFmt) return estado.referenciaFmt;
  if (estado?.recargaCelular) return "Esperando tu número";
  return "Esperando la referencia";
}

/** Recarga o pago de servicio: el número grande para que el cliente lo confirme. */
function TuServicio({ estado, compacto = false }) {
  const celular = Boolean(estado?.recargaCelular);
  const listo = Boolean(estado?.referenciaFmt);
  return (
    <div style={{ flex: "1 1 auto", display: "flex", flexDirection: "column", justifyContent: "center", gap: compacto ? 14 : 22, minHeight: 0 }}>
      <div style={{ fontSize: compacto ? 20 : 22, fontWeight: 700, color: T.azul, letterSpacing: 0.4 }}>
        {estado?.proveedor || "Servicio"}
      </div>
      <div style={{ fontSize: compacto ? 22 : 26, fontWeight: 700, color: T.gris }}>
        {estado?.pregunta || (celular ? "Revisa tu número" : "Revisa tu referencia")}
      </div>
      <div style={{
        fontSize: compacto ? (celular ? 52 : 36) : (celular ? 64 : 42),
        fontWeight: 800,
        letterSpacing: celular ? 1 : 0,
        lineHeight: 1.05,
        color: listo ? T.tinta : T.grisClaro,
        fontVariantNumeric: "tabular-nums",
        wordBreak: "break-word",
      }}>
        {textoReferenciaServicio(estado)}
      </div>
      <div style={{ fontSize: compacto ? 20 : 22, color: T.gris, lineHeight: 1.35 }}>
        {celular
          ? "Si el número no es el tuyo, avísale a quien te atiende antes de pagar."
          : "Si la referencia no es la tuya, avísale a quien te atiende antes de pagar."}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 8, borderTop: `2px solid ${T.tinta}` }}>
        {estado?.monto > 0 ? <Fila izq={celular ? "Recarga" : "Servicio"} der={formatoPesos(estado.monto)} estilo={{ fontSize: 22, color: T.gris }} /> : null}
        {estado?.recargo > 0 ? <Fila izq="Recargo" der={formatoPesos(estado.recargo)} estilo={{ fontSize: 22, color: T.gris }} /> : null}
        <Fila izq={<span style={{ fontSize: 26, fontWeight: 700 }}>Total</span>} der={<span style={{ fontSize: compacto ? 48 : 56, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(estado?.total)}</span>} />
        {estado?.etiquetaPago ? <div style={{ fontSize: 22, fontWeight: 600, color: T.gris }}>Pago con {estado.etiquetaPago.toLowerCase()}</div> : null}
      </div>
    </div>
  );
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
@keyframes fcpSubeCruz { from { transform: translateY(0) rotate(0deg); opacity: 0; } 15% { opacity: .22; } to { transform: translateY(-1100px) rotate(90deg); opacity: 0; } }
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
.fcpv-pieza { --u: min(1cqw, calc(100cqh / 142)); }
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

.fcpv-pieza .a5 { animation: fcpRise .75s .7s both; } .fcpv-pieza .a6 { animation: fcpRise .75s .86s both; }
@keyframes fcpBarra { from { transform: scaleY(.15); } to { transform: scaleY(1); } }
@keyframes fcpOnda { 0% { opacity: .9; transform: scale(.6); } 100% { opacity: 0; transform: scale(1.5); } }
@keyframes fcpRuta { from { left: 0%; } to { left: 100%; } }
@keyframes fcpLlena { from { width: 0%; } to { width: 100%; } }
@keyframes fcpCheck { from { opacity: 0; transform: scale(.4); } to { opacity: 1; transform: scale(1); } }
@keyframes fcpBrilla { 0% { transform: translateX(-120%) skewX(-18deg); } 100% { transform: translateX(260%) skewX(-18deg); } }

/* Recargas de celular */
.fcpv-recargas { background: radial-gradient(circle at 85% 18%, #2b6cf0 0%, #0b3a9c 32%, #001534 72%); color: #fff; }
.fcpv-recargas .fcpv-kicker { color: #7fdab2; }
.fcpv-recargas .titulo { font-size: calc(10 * var(--u)); line-height: .9; font-weight: 900; letter-spacing: -.06em; margin-top: calc(2.4 * var(--u)); }
.fcpv-recargas .fila { display: flex; gap: calc(4 * var(--u)); align-items: center; margin-top: calc(6 * var(--u)); }
.fcpv-tel { width: calc(28 * var(--u)); height: calc(50 * var(--u)); flex-shrink: 0; border-radius: calc(5 * var(--u)); background: #0a1d3f; border: calc(1.1 * var(--u)) solid #ffffff; box-shadow: 0 calc(2 * var(--u)) calc(6 * var(--u)) #0006; position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; padding: calc(4 * var(--u)) calc(2.4 * var(--u)); box-sizing: border-box; }
.fcpv-tel .muesca { position: absolute; top: calc(1.2 * var(--u)); left: 50%; width: calc(8 * var(--u)); height: calc(1.4 * var(--u)); transform: translateX(-50%); border-radius: 99px; background: #ffffff; }
.fcpv-tel .senal { display: flex; align-items: flex-end; gap: calc(.9 * var(--u)); height: calc(7 * var(--u)); margin-top: calc(3 * var(--u)); }
.fcpv-tel .senal i { display: block; width: calc(2 * var(--u)); border-radius: calc(.5 * var(--u)); background: #62e5ab; transform-origin: bottom; animation: fcpBarra .5s ease-out both; }
.fcpv-tel .saldo { margin-top: calc(4 * var(--u)); font-size: calc(2 * var(--u)); color: #b9d2ff; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; }
.fcpv-tel .monto { font-size: calc(6.2 * var(--u)); font-weight: 900; letter-spacing: -.05em; margin-top: calc(.6 * var(--u)); }
.fcpv-tel .carga { width: 100%; height: calc(1.3 * var(--u)); border-radius: 99px; background: #ffffff22; margin-top: calc(3 * var(--u)); overflow: hidden; }
.fcpv-tel .carga b { display: block; height: 100%; border-radius: 99px; background: linear-gradient(90deg, #02a158, #62e5ab); animation: fcpLlena 1.6s 1s ease-in-out both; }
.fcpv-tel .listo { margin-top: calc(3.4 * var(--u)); display: flex; align-items: center; gap: calc(1 * var(--u)); font-size: calc(2.3 * var(--u)); font-weight: 900; color: #62e5ab; animation: fcpCheck .45s 2.7s both; }
.fcpv-companias { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: calc(2.2 * var(--u)); }
.fcpv-compania { position: relative; overflow: hidden; background: #ffffff; color: #001534; border-radius: calc(2.8 * var(--u)); height: calc(12 * var(--u)); display: grid; place-items: center; font-size: calc(4 * var(--u)); font-weight: 900; letter-spacing: -.03em; box-shadow: 0 calc(1.4 * var(--u)) calc(4 * var(--u)) #0004; }
.fcpv-compania::after { content: ""; position: absolute; top: 0; bottom: 0; width: 30%; background: linear-gradient(90deg, transparent, #ffffff99, transparent); animation: fcpBrilla 3.5s 1.8s ease-in-out infinite; }
.fcpv-insignias { display: flex; gap: calc(2 * var(--u)); margin-top: calc(5.5 * var(--u)); flex-wrap: wrap; }
.fcpv-insignia { display: inline-flex; align-items: center; gap: calc(1.2 * var(--u)); border-radius: 99px; padding: calc(1.4 * var(--u)) calc(2.6 * var(--u)); background: #ffffff14; border: 1px solid #ffffff2e; font-size: calc(2.7 * var(--u)); font-weight: 800; }
.fcpv-insignia i { width: calc(1.6 * var(--u)); height: calc(1.6 * var(--u)); border-radius: 50%; background: #62e5ab; display: block; }
.fcpv-cta { margin-top: calc(5 * var(--u)); display: flex; align-items: center; justify-content: space-between; border-radius: 99px; padding: calc(3.2 * var(--u)) calc(4.6 * var(--u)); font-size: calc(3.6 * var(--u)); font-weight: 900; }
.fcpv-cta b { display: inline-block; animation: fcpEmpuja 1.2s ease-in-out infinite alternate; }
.fcpv-recargas .fcpv-cta, .fcpv-transporte .fcpv-cta { background: #ffffff; color: #001534; }

/* Transporte público */
.fcpv-transporte { background: linear-gradient(165deg, #00261c 0%, #00412f 45%, #001534 100%); color: #fff; }
.fcpv-transporte .fcpv-kicker { color: #7fdab2; }
.fcpv-transporte .titulo { font-size: calc(9.6 * var(--u)); line-height: .92; font-weight: 900; letter-spacing: -.06em; margin-top: calc(2.4 * var(--u)); }
.fcpv-transporte .sub { font-size: calc(3.4 * var(--u)); color: #c9e9dc; font-weight: 700; margin-top: calc(2.4 * var(--u)); }
.fcpv-tarjeta { position: relative; margin-top: calc(6 * var(--u)); width: calc(54 * var(--u)); height: calc(34 * var(--u)); border-radius: calc(3.4 * var(--u)); background: linear-gradient(135deg, #02a158 0%, #0e63e8 100%); box-shadow: 0 calc(2.4 * var(--u)) calc(7 * var(--u)) #0007; padding: calc(3.4 * var(--u)); box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; }
.fcpv-tarjeta .chipt { width: calc(8 * var(--u)); height: calc(6 * var(--u)); border-radius: calc(1.2 * var(--u)); background: linear-gradient(135deg, #f6d98b, #c9a24a); }
.fcpv-tarjeta .nom { font-size: calc(3.2 * var(--u)); font-weight: 900; letter-spacing: .02em; }
.fcpv-tarjeta .nom small { display: block; font-size: calc(2 * var(--u)); font-weight: 700; opacity: .85; letter-spacing: .1em; text-transform: uppercase; }
.fcpv-tarjeta .ondas { position: absolute; right: calc(-10 * var(--u)); top: 50%; width: calc(14 * var(--u)); height: calc(14 * var(--u)); margin-top: calc(-7 * var(--u)); }
.fcpv-tarjeta .ondas i { position: absolute; inset: 0; border-radius: 50%; border: calc(.7 * var(--u)) solid #62e5ab; animation: fcpOnda 1.8s ease-out infinite; }
.fcpv-tarjeta .ondas i:nth-child(2) { animation-delay: .6s; } .fcpv-tarjeta .ondas i:nth-child(3) { animation-delay: 1.2s; }
.fcpv-ruta { position: relative; margin-top: calc(7 * var(--u)); height: calc(10 * var(--u)); }
.fcpv-ruta .linea { position: absolute; left: 0; right: 0; top: calc(3.6 * var(--u)); height: calc(.8 * var(--u)); border-radius: 99px; background: #ffffff33; }
.fcpv-ruta .linea b { display: block; height: 100%; border-radius: 99px; background: #62e5ab; animation: fcpLlena 6s linear infinite; }
.fcpv-ruta .paradas { position: absolute; left: 0; right: 0; top: 0; display: flex; justify-content: space-between; }
.fcpv-ruta .parada { display: flex; flex-direction: column; align-items: center; gap: calc(1.6 * var(--u)); width: calc(18 * var(--u)); }
.fcpv-ruta .parada i { width: calc(4 * var(--u)); height: calc(4 * var(--u)); border-radius: 50%; background: #001534; border: calc(.8 * var(--u)) solid #62e5ab; box-sizing: border-box; display: block; margin-top: calc(1.6 * var(--u)); }
.fcpv-ruta .parada span { font-size: calc(2.5 * var(--u)); font-weight: 800; color: #e3f5eb; white-space: nowrap; }
.fcpv-ruta .bus { position: absolute; top: calc(-1.4 * var(--u)); width: calc(9 * var(--u)); margin-left: calc(-4.5 * var(--u)); animation: fcpRuta 6s linear infinite; }

/* Pagos de servicios */
.fcpv-pagos { background: linear-gradient(180deg, #ffffff 0%, #eef4ff 100%); color: #001534; }
.fcpv-pagos .fcpv-kicker { color: #054ABC; }
.fcpv-pagos .titulo { font-size: calc(10 * var(--u)); line-height: .9; font-weight: 900; letter-spacing: -.06em; margin-top: calc(2.4 * var(--u)); }
.fcpv-recibos { display: grid; grid-template-columns: 1fr 1fr; gap: calc(2.4 * var(--u)); margin-top: calc(6 * var(--u)); }
.fcpv-recibo { background: #ffffff; border-radius: calc(3 * var(--u)); padding: calc(3 * var(--u)) calc(3.2 * var(--u)); display: flex; align-items: center; gap: calc(2.4 * var(--u)); box-shadow: 0 calc(1.2 * var(--u)) calc(4 * var(--u)) #0015340f; border: 1px solid #e3eaf5; animation: fcpScaleIn .55s both; }
.fcpv-recibo .ico { width: calc(9.5 * var(--u)); height: calc(9.5 * var(--u)); flex-shrink: 0; border-radius: calc(2.6 * var(--u)); display: grid; place-items: center; background: #eaf1ff; }
.fcpv-recibo .ico svg { width: 60%; height: 60%; }
.fcpv-recibo .n { font-size: calc(3.6 * var(--u)); font-weight: 900; letter-spacing: -.02em; }
.fcpv-recibo .p { font-size: calc(2.3 * var(--u)); color: #5b6b82; font-weight: 700; margin-top: calc(.4 * var(--u)); }
.fcpv-pagos .nota { margin-top: calc(4 * var(--u)); display: flex; gap: calc(2 * var(--u)); flex-wrap: wrap; }
.fcpv-pagos .nota span { display: inline-flex; align-items: center; gap: calc(1.2 * var(--u)); padding: calc(1.4 * var(--u)) calc(2.6 * var(--u)); border-radius: 99px; background: #e9fbf3; color: #006a3c; font-size: calc(2.7 * var(--u)); font-weight: 800; }
.fcpv-pagos .fcpv-cta { background: #054ABC; color: #fff; }


/* Movilidad Integrada (claro, colores del sistema) */
@keyframes fcpCuadro { 0% { opacity: 0; transform: scale(.3) rotate(-25deg); } 70% { opacity: 1; transform: scale(1.1) rotate(4deg); } 100% { opacity: 1; transform: scale(1) rotate(0); } }
.fcpv-movilidad { background: radial-gradient(circle at 90% 8%, #fde7f3 0 22%, transparent 23%), radial-gradient(circle at 6% 92%, #e6f6fd 0 24%, transparent 25%), #ffffff; color: #001534; }
.fcpv-movilidad .mosaico { position: absolute; left: 0; right: 0; display: flex; justify-content: center; gap: calc(1.4 * var(--u)); }
.fcpv-movilidad .mosaico.arriba { top: 4.5%; } .fcpv-movilidad .mosaico.abajo { bottom: 3%; }
.fcpv-movilidad .mosaico i { display: block; width: calc(5.6 * var(--u)); height: calc(5.6 * var(--u)); border-radius: calc(1.2 * var(--u)); animation: fcpCuadro .6s both; }
.fcpv-movilidad .fcpv-kicker { color: #E5007E; }
.fcpv-movilidad .titulo { font-size: calc(10.4 * var(--u)); line-height: .9; font-weight: 900; letter-spacing: -.06em; margin-top: calc(2.4 * var(--u)); color: #1E2D78; }
.fcpv-movilidad .logo-mi { margin-top: calc(5 * var(--u)); background: #ffffff; border-radius: calc(4 * var(--u)); padding: calc(4 * var(--u)) calc(4 * var(--u)); box-shadow: 0 calc(2 * var(--u)) calc(7 * var(--u)) #1e2d7822; border: 1px solid #eceff6; display: flex; justify-content: center; align-items: center; min-height: calc(30 * var(--u)); }
.fcpv-movilidad .logo-mi img { max-width: 100% !important; }
.fcpv-movilidad .fcpv-kicker { margin-top: calc(3 * var(--u)); }
.fcpv-movilidad .logo-mi b { font-size: calc(6 * var(--u)); }
.fcpv-movilidad .sub { font-size: calc(3.3 * var(--u)); line-height: 1.3; color: #4a5a72; font-weight: 700; margin-top: calc(4 * var(--u)); }
.fcpv-movilidad .fcpv-insignia { background: #f2f4fb; border-color: #e1e6f2; color: #1E2D78; }
.fcpv-movilidad .fcpv-insignia i { background: #E5007E; }
.fcpv-movilidad .fcpv-cta { background: #1E2D78; color: #fff; }


/* Pago de servicios: cinta de logos a todo lo ancho */
@keyframes fcpCinta { from { transform: translateX(0); } to { transform: translateX(-25%); } }
@keyframes fcpSello { 0%, 30% { opacity: 0; transform: rotate(-14deg) scale(2.4); } 38% { opacity: 1; transform: rotate(-14deg) scale(.92); } 44%, 100% { opacity: 1; transform: rotate(-14deg) scale(1); } }
@keyframes fcpTicket { from { opacity: 0; transform: translateY(40%) rotate(10deg); } to { opacity: 1; transform: rotate(6deg); } }
.fcpv-pagos2 { background: radial-gradient(circle at 100% 0%, #dbe8ff 0 30%, transparent 31%), linear-gradient(180deg, #ffffff 0%, #eef4ff 100%); color: #001534; }
.fcpv-pagos2 .enc { position: absolute; top: 11%; left: 7%; right: 7%; }
.fcpv-pagos2 .fcpv-kicker { color: #054ABC; }
.fcpv-pagos2 .titulo { font-size: calc(11.5 * var(--u)); line-height: .88; font-weight: 900; letter-spacing: -.06em; margin-top: calc(2 * var(--u)); }
.fcpv-pagos2 .titulo em { font-style: normal; color: #054ABC; }
.fcpv-pagos2 .cinta { position: absolute; left: 0; right: 0; overflow: hidden; padding: calc(1.6 * var(--u)) 0; }
.fcpv-pagos2 .cinta.c0 { top: 38%; } .fcpv-pagos2 .cinta.c1 { top: 55%; }
.fcpv-pagos2 .pista { display: flex; gap: calc(3 * var(--u)); width: max-content; animation: fcpCinta linear infinite; }
.fcpv-pagos2 .cinta.c1 .pista { animation-direction: reverse; }
.fcpv-pagos2 .tarjeta { flex: 0 0 auto; height: calc(17 * var(--u)); padding: 0 calc(4.5 * var(--u)); border-radius: calc(4 * var(--u)); background: #ffffff; box-shadow: 0 calc(1.4 * var(--u)) calc(4.5 * var(--u)) #00153418; border: 1px solid #e6ecf5; display: flex; align-items: center; justify-content: center; }
.fcpv-pagos2 .tarjeta img { max-width: calc(40 * var(--u)) !important; }
.fcpv-pagos2 .tarjeta.texto { font-size: calc(5 * var(--u)); font-weight: 900; letter-spacing: -.03em; color: #0a3d8f; gap: calc(2 * var(--u)); }
.fcpv-pagos2 .tarjeta.mas { background: #054ABC; color: #ffffff; border-color: #054ABC; font-size: calc(4 * var(--u)); }
.fcpv-pagos2 .gota { width: calc(7 * var(--u)); height: calc(7 * var(--u)); display: inline-flex; }
.fcpv-pagos2 .pie { position: absolute; left: 7%; right: 7%; bottom: 8%; display: flex; align-items: flex-end; justify-content: space-between; gap: calc(4 * var(--u)); }
.fcpv-pagos2 .izq { flex: 1 1 auto; min-width: 0; }
.fcpv-pagos2 .nota { display: flex; gap: calc(2 * var(--u)); flex-wrap: wrap; margin-bottom: calc(3 * var(--u)); }
.fcpv-pagos2 .nota span { padding: calc(1.4 * var(--u)) calc(2.6 * var(--u)); border-radius: 99px; background: #e9fbf3; color: #006a3c; font-size: calc(2.7 * var(--u)); font-weight: 800; }
.fcpv-pagos2 .fcpv-cta { background: #054ABC; color: #fff; }
.fcpv-pagos2 .ticket { position: relative; flex: 0 0 auto; width: calc(22 * var(--u)); height: calc(28 * var(--u)); background: #ffffff; border-radius: calc(1.6 * var(--u)) calc(1.6 * var(--u)) 0 0; box-shadow: 0 calc(1.6 * var(--u)) calc(5 * var(--u)) #00153422; padding: calc(3.4 * var(--u)) calc(2.6 * var(--u)); box-sizing: border-box; display: flex; flex-direction: column; gap: calc(1.8 * var(--u)); animation: fcpTicket .8s .6s cubic-bezier(.2,.8,.2,1) both; -webkit-mask: linear-gradient(#000 0 0) top / 100% calc(100% - 1.4 * var(--u)) no-repeat, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom / calc(2.8 * var(--u)) calc(1.4 * var(--u)) repeat-x; }
.fcpv-pagos2 .ticket i { display: block; height: calc(1.3 * var(--u)); border-radius: 99px; background: #dfe6f1; }
.fcpv-pagos2 .ticket i.corta { width: 60%; }
.fcpv-pagos2 .sello { position: absolute; left: 50%; top: 52%; margin: calc(-4 * var(--u)) 0 0 calc(-10 * var(--u)); width: calc(20 * var(--u)); text-align: center; border: calc(.7 * var(--u)) solid #0b8a4a; color: #0b8a4a; border-radius: calc(1.6 * var(--u)); font-size: calc(4.4 * var(--u)); font-weight: 900; letter-spacing: .06em; padding: calc(1 * var(--u)) 0; background: #ffffffcc; animation: fcpSello 6s 1.2s ease-out infinite both; }


/* ---------- Navidad ---------- */
@keyframes fcpCae { from { transform: translateY(-6vh); } to { transform: translateY(var(--caida, 2000px)); } }
@keyframes fcpVaiven { 0%, 100% { transform: translateX(calc(var(--vaiven) * -1)); } 50% { transform: translateX(var(--vaiven)); } }
@keyframes fcpFoco { 0%, 100% { opacity: 1; filter: drop-shadow(0 0 6px currentColor) brightness(1.15); } 50% { opacity: .45; filter: none; } }
@keyframes fcpCruzEntra { from { opacity: 0; transform: scale(.2) rotate(-40deg); } to { opacity: 1; transform: none; } }
@keyframes fcpBrilla { 0%, 100% { filter: brightness(1); } 50% { filter: brightness(1.5) drop-shadow(0 0 8px #ffd54f); } }
@keyframes fcpEstrella { 0%, 100% { transform: rotate(-6deg) scale(1); } 50% { transform: rotate(6deg) scale(1.12); } }
.fcp-copo { position: absolute; top: -30px; animation-name: fcpCae; animation-timing-function: linear; animation-iteration-count: infinite; --caida: 2000px; }
.fcp-copo i { display: block; border-radius: 50%; background: #ffffff; box-shadow: 0 0 6px rgba(20,60,120,.35); animation: fcpVaiven ease-in-out infinite; }
.fcp-foco { animation: fcpFoco 1.8s ease-in-out infinite; }
.fcpv-navidad { background: radial-gradient(circle at 50% 30%, #17407f 0%, #0b1f4d 55%, #06122e 100%); color: #ffffff; text-align: center; }
.fcpv-navidad .fcpv-safe { align-items: center; }
.fcpv-navidad .fcpv-kicker { color: #9fe3bd; }
.fcpv-navidad .arbol { display: flex; flex-direction: column; align-items: center; gap: calc(.6 * var(--u)); margin-top: calc(4 * var(--u)); }
.fcpv-navidad .arbol .fila { display: flex; gap: calc(.6 * var(--u)); }
.fcpv-navidad .arbol .cruz { width: calc(7.2 * var(--u)); height: calc(7.2 * var(--u)); animation: fcpCruzEntra .5s cubic-bezier(.2,.8,.2,1) both; }
.fcpv-navidad .arbol .cruz.adorno { animation: fcpCruzEntra .5s cubic-bezier(.2,.8,.2,1) both, fcpBrilla 2s ease-in-out infinite; }
.fcpv-navidad .arbol .estrella { width: calc(9 * var(--u)); height: calc(9 * var(--u)); margin-bottom: calc(-.4 * var(--u)); animation: fcpEstrella 3s ease-in-out infinite; filter: drop-shadow(0 0 calc(2 * var(--u)) #ffc83d); }
.fcpv-navidad .arbol .tronco { width: calc(6 * var(--u)); height: calc(4 * var(--u)); border-radius: calc(.8 * var(--u)); background: #8d5a3b; }
.fcpv-navidad .titulo { font-size: calc(11 * var(--u)); line-height: .9; font-weight: 900; letter-spacing: -.05em; margin-top: calc(5 * var(--u)); }
.fcpv-navidad .sub { font-size: calc(3.6 * var(--u)); font-weight: 700; margin-top: calc(3 * var(--u)); color: #dbe7ff; }
.fcpv-navidad .firma { font-size: calc(3 * var(--u)); font-weight: 800; margin-top: calc(2.4 * var(--u)); color: #9fe3bd; }


/* ---------- Navidad: detalles por pieza ---------- */
@keyframes fcpVuela { 0% { transform: translate(-75cqw, calc(7 * var(--u))); } 82%, 100% { transform: translate(125cqw, calc(-3 * var(--u))); } }
@keyframes fcpFlota { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(calc(-2.2 * var(--u))) rotate(2deg); } }
@keyframes fcpGalope { 0%, 100% { transform: rotate(0); } 50% { transform: rotate(10deg); } }
@keyframes fcpNariz { 0%, 100% { filter: none; } 50% { filter: drop-shadow(0 0 6px #ff3b30) brightness(1.4); } }
@keyframes fcpColumpio { 0%, 100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg); } }
@keyframes fcpGorro { 0%, 100% { transform: rotate(-22deg); } 50% { transform: rotate(-14deg); } }
@keyframes fcpRegaloCae { 0% { opacity: 0; transform: translateY(-160px) rotate(-12deg); } 60% { opacity: 1; transform: translateY(10px) rotate(4deg); } 80% { transform: translateY(-6px) rotate(-2deg); } 100% { opacity: 1; transform: none; } }
@keyframes fcpTapa { 0%, 55%, 100% { transform: translateY(0) rotate(0); } 64% { transform: translateY(-16px) rotate(-9deg); } 72% { transform: translateY(-4px) rotate(3deg); } 80% { transform: translateY(0) rotate(0); } }
@keyframes fcpChispa { 0%, 58% { opacity: 0; transform: translateY(14px) scale(.4); } 66% { opacity: 1; transform: translateY(-6px) scale(1.15); } 82%, 100% { opacity: 0; transform: translateY(-18px) scale(.8); } }
@keyframes fcpMeneo { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-4deg); } 75% { transform: rotate(4deg); } }
.fcpv-movilidad .cielo-trineo { position: absolute; left: 0; right: 0; top: 2.5%; height: calc(20 * var(--u)); z-index: 3; pointer-events: none; }
.fcpv-movilidad .vuelo { position: absolute; left: 0; top: 0; width: calc(58 * var(--u)); animation: fcpVuela 11s cubic-bezier(.3,.1,.7,.9) .6s infinite both; }
.fcpv-movilidad .trineo { width: 100%; height: auto; display: block; animation: fcpFlota 1.6s ease-in-out infinite; filter: drop-shadow(0 calc(.8 * var(--u)) calc(1.2 * var(--u)) #1e2d7833); }
.fcpv-movilidad .trineo .patas path { transform-box: fill-box; transform-origin: 0 0; animation: fcpGalope .35s ease-in-out infinite; }
.fcpv-movilidad .trineo .nariz { animation: fcpNariz 1s ease-in-out infinite; }
.fcpv-movilidad .vuelo::before { content: ""; position: absolute; right: 92%; top: 62%; width: calc(26 * var(--u)); height: calc(.7 * var(--u)); border-radius: 99px; background: linear-gradient(90deg, transparent, #FFD54F); opacity: .8; }
.fcpv-recargas .tel-envoltura { position: relative; flex-shrink: 0; }
.fcpv-recargas .gorro-tel { position: absolute; z-index: 3; width: calc(17 * var(--u)); left: calc(-5 * var(--u)); top: calc(-8.5 * var(--u)); transform-origin: 60% 90%; animation: fcpGorro 3s ease-in-out infinite; filter: drop-shadow(0 calc(.6 * var(--u)) calc(1 * var(--u)) #0006); }
.fcpv-recargas .fcpv-insignias { align-items: flex-end; }
.fcpv-recargas .regalo-recarga { margin-left: auto; margin-bottom: calc(-1 * var(--u)); width: calc(11 * var(--u)); height: auto; overflow: visible; transform-origin: 50% 100%; animation: fcpMeneo 2.4s ease-in-out infinite; }
.fcpv-recargas .regalo-recarga .tapa, .fcp-regalos .tapa { transform-box: fill-box; transform-origin: 50% 100%; animation: fcpTapa 3.2s ease-in-out infinite; }
.fcpv-recargas .regalo-recarga .chispas, .fcp-regalos .chispas { transform-box: fill-box; animation: fcpChispa 3.2s ease-out infinite; }
.fcpv-consulta .avatar { position: relative; }
.fcpv-consulta .gorro-avatar { position: absolute; width: calc(10 * var(--u)); left: calc(-3 * var(--u)); top: calc(-5.6 * var(--u)); transform-origin: 60% 90%; animation: fcpGorro 3s ease-in-out infinite; }
.fcpv-consulta .acebo-chip { width: calc(6.4 * var(--u)); height: auto; margin-left: calc(1.2 * var(--u)); flex-shrink: 0; }
.fcpv-pagos2 .ticket .liston { position: absolute; background: #D62828; opacity: .9; }
.fcpv-pagos2 .ticket .liston.v { left: 50%; top: 0; bottom: 0; width: calc(2.4 * var(--u)); margin-left: calc(-1.2 * var(--u)); }
.fcpv-pagos2 .ticket .liston.h { top: 34%; left: 0; right: 0; height: calc(2.4 * var(--u)); }
.fcpv-pagos2 .ticket .mono { position: absolute; left: 50%; top: calc(34% - 4.2 * var(--u)); width: calc(13 * var(--u)); margin-left: calc(-6.5 * var(--u)); }
.fcpv-pagos2 .ticket .sello { z-index: 2; }
.fcp-esferas { position: absolute; inset: 0; pointer-events: none; z-index: 3; }
.fcp-esferas .esfera { position: absolute; top: 0; display: flex; flex-direction: column; align-items: center; transform-origin: 50% 0; animation: fcpColumpio 3.4s ease-in-out infinite; }
.fcp-esferas .cuerda { display: block; width: 2px; background: #d9c27a; }
.fcp-esferas .tapita { display: block; width: calc(2.4 * var(--u)); height: calc(1.4 * var(--u)); background: #d9c27a; border-radius: 2px 2px 0 0; }
.fcp-esferas span { display: block; border-radius: 50%; box-shadow: 0 0 calc(3 * var(--u)) #ffffff22; }
.fcp-regalos { display: flex; justify-content: center; align-items: flex-end; gap: 28px; margin-top: 26px; }
.fcp-regalos svg { width: 120px; height: auto; overflow: visible; animation: fcpRegaloCae .9s cubic-bezier(.2,.8,.2,1) both; filter: drop-shadow(0 10px 14px rgba(0,0,0,.25)); }
.fcp-regalos .r1 { width: 108px; animation-delay: 1.2s; }
.fcp-regalos .r2 { width: 134px; animation-delay: 1.45s; }
.fcp-regalos .r3 { width: 100px; animation-delay: 1.7s; }
.fcp-regalos .r1 .tapa, .fcp-regalos .r1 .chispas { animation-delay: 2.2s; }
.fcp-regalos .r2 .tapa, .fcp-regalos .r2 .chispas { animation-delay: 2.9s; }
.fcp-regalos .r3 .tapa, .fcp-regalos .r3 .chispas { animation-delay: 3.6s; }


/* ---------- Consulta con foto del médico ---------- */
@keyframes fcpFotoSube { from { opacity: 0; transform: translateY(10%) scale(.96); } to { opacity: 1; transform: none; } }
@keyframes fcpRespira { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.015); } }
@keyframes fcpHalo { from { opacity: 0; transform: scale(.55); } to { opacity: 1; transform: scale(1); } }
@keyframes fcpGira { to { transform: rotate(360deg); } }
@keyframes fcpCruzFlota { 0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(calc(-2.4 * var(--u))) rotate(14deg); } }
.fcpv-consulta.con-foto .titulo { margin-top: calc(3 * var(--u)); }
.fcpv-consulta.con-foto .escena { position: relative; height: calc(54 * var(--u)); margin-top: calc(-6 * var(--u)); z-index: 1; }
.fcpv-consulta.con-foto .halo { position: absolute; right: calc(-1 * var(--u)); bottom: calc(2 * var(--u)); width: calc(48 * var(--u)); height: calc(48 * var(--u)); border-radius: 50%; background: radial-gradient(circle at 40% 30%, #ffffff 0%, #dbe8ff 55%, #b9d1ff 100%); box-shadow: inset 0 0 0 calc(.9 * var(--u)) #0d65eb, 0 calc(2 * var(--u)) calc(8 * var(--u)) #054abc2e; animation: fcpHalo .8s .2s cubic-bezier(.2,.8,.2,1) both; }
.fcpv-consulta.con-foto .anillo { position: absolute; right: calc(-5 * var(--u)); bottom: calc(-2 * var(--u)); width: calc(56 * var(--u)); height: calc(56 * var(--u)); border-radius: 50%; border: calc(.5 * var(--u)) dashed #0d65eb55; animation: fcpGira 40s linear infinite, fcpFade .6s .6s both; }
.fcpv-consulta.con-foto .foto { position: absolute; right: calc(-3 * var(--u)); bottom: calc(-7 * var(--u)); height: calc(60 * var(--u)); width: auto; transform-origin: 50% 100%; animation: fcpFotoSube 1s .45s cubic-bezier(.2,.8,.2,1) both; filter: drop-shadow(0 calc(1.4 * var(--u)) calc(2.4 * var(--u)) #00153433); }
.fcpv-consulta.con-foto .cruz-flota { position: absolute; width: calc(5 * var(--u)); height: calc(5 * var(--u)); animation: fcpCruzFlota 3.6s ease-in-out infinite, fcpFade .5s 1s both; }
.fcpv-consulta.con-foto .cruz-flota.c1 { right: calc(46 * var(--u)); top: calc(14 * var(--u)); }
.fcpv-consulta.con-foto .cruz-flota.c2 { right: calc(2 * var(--u)); top: calc(4 * var(--u)); width: calc(4 * var(--u)); animation-delay: .8s, 1.1s; }
.fcpv-consulta.con-foto .cruz-flota.c3 { right: calc(42 * var(--u)); top: calc(30 * var(--u)); width: calc(3.4 * var(--u)); animation-delay: 1.6s, 1.2s; }
.fcpv-consulta.con-foto .precio-bloque { position: absolute; left: 0; top: calc(15 * var(--u)); display: flex; flex-direction: column; z-index: 2; }
.fcpv-consulta.con-foto .precio { font-size: calc(19 * var(--u)); }
.fcpv-consulta.con-foto .por { margin: calc(1.6 * var(--u)) 0 0 calc(1 * var(--u)); font-size: calc(3.6 * var(--u)); }
.fcpv-consulta.con-foto .tarjeta { position: relative; z-index: 3; background: #ffffff; border-radius: calc(3.6 * var(--u)); padding: calc(3.4 * var(--u)) calc(4 * var(--u)); box-shadow: 0 calc(1.8 * var(--u)) calc(6 * var(--u)) #0015341f; display: flex; flex-direction: column; gap: calc(2.4 * var(--u)); }
.fcpv-consulta.con-foto .tarjeta .nom { font-size: calc(5 * var(--u)); }
.fcpv-consulta.con-foto .horas { display: grid; grid-template-columns: 1fr 1fr; gap: calc(2 * var(--u)); border-top: 1px solid #e6ecf5; padding-top: calc(2.4 * var(--u)); }
.fcpv-consulta.con-foto .horas div { display: flex; flex-direction: column; gap: calc(.4 * var(--u)); }
.fcpv-consulta.con-foto .horas span { font-size: calc(2.6 * var(--u)); color: #5b6b82; font-weight: 800; text-transform: uppercase; letter-spacing: .05em; }
.fcpv-consulta.con-foto .horas b { font-size: calc(3.6 * var(--u)); font-weight: 900; white-space: nowrap; }
.fcpv-consulta.con-foto .cta { margin-top: calc(3.4 * var(--u)); }

@media (prefers-reduced-motion: reduce) {
  .fcp-anim, .fcp-anim *, .fcpv-pieza, .fcpv-pieza * { animation-duration: 1ms !important; animation-delay: 0ms !important; animation-iteration-count: 1 !important; }
}
`;

const COLOR_MEDICO_V = {
  disponible: "#017A43",
  en_consulta: "#B45309",
  fuera: "#475569",
};

const DUR_PIEZA = 18000;
const sinCentavos = (n) => formatoPesos(n).replace(/\.00$/, "");

/** Promos que se anuncian hoy (solo el día de la promo; las marcadas «no anunciar» quedan fuera). */
function promosAnunciables(extras) {
  return (extras?.promos || []).filter((p) => p.anunciar !== false).slice(0, 3);
}

/** Compañías y recibos que de verdad se cobran en POS → Servicios (lib/pagoServicio). */
const COMPANIAS_RECARGA = CATALOGO_SERVICIOS.filter((s) => s.categoria === "recarga" && s.id !== "movilidad-cdmx");

/**
 * Logos oficiales de las marcas: solo archivos que entregue la farmacia (de Mercado Pago, del proveedor
 * de recargas o de cada empresa), en public/pantalla/logos/<id>.png. Se agregan aquí al subirlos.
 * Sin archivo, se escribe el nombre.
 * ids: telcel, movistar, att, unefon, movilidad-cdmx, metro, metrobus, tren-ligero, cablebus,
 *      cfe, telmex, izzi, totalplay, sky, gas.
 */
const LOGOS_MARCAS = new Set(["telcel", "movistar", "att", "unefon", "cfe", "telmex", "totalplay", "gas", "movilidad-cdmx"]);

function MarcaLogo({ id, nombre, alto }) {
  if (!LOGOS_MARCAS.has(id)) return <>{nombre}</>;
  return <img src={`/pantalla/logos/${id}.png`} alt={nombre} style={{ height: alto, width: "auto", maxWidth: "92%", objectFit: "contain", display: "block" }} />;
}
const HAY_MOVILIDAD = CATALOGO_SERVICIOS.some((s) => s.id === "movilidad-cdmx");
const proveedorDe = (id) => CATALOGO_SERVICIOS.find((s) => s.id === id)?.proveedor || "";

const ICONOS = {
  luz: <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z" />,
  telefono: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  internet: <><path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" /><circle cx="12" cy="19.5" r="1" /></>,
  tv: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M8 21h8M9 3l3 3 3-3" /></>,
  agua: <path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" />,
  gas: <path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 1.5 1 2 2 2 3 1-2 1-5 1-7z" />,
};
const RECIBOS = [
  { n: "Luz", ids: ["cfe"], ico: "luz" },
  { n: "Teléfono", ids: ["telmex"], ico: "telefono" },
  { n: "Internet y TV", ids: ["izzi", "totalplay"], ico: "internet" },
  { n: "TV de paga", ids: ["sky"], ico: "tv" },
  { n: "Agua", ids: ["agua"], ico: "agua", texto: "Tu recibo local" },
  { n: "Gas natural", ids: ["gas"], ico: "gas" },
].filter((r) => r.ids.some((id) => proveedorDe(id)));

function Icono({ nombre, color = "#054ABC" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONOS[nombre]}</svg>
  );
}

function PiezaRecargas({ navidad }) {
  return (
    <div className="fcpv-pieza fcpv-recargas">
      <div className="fcpv-grid" />
      <div className="fcpv-safe">
        <div className="fcpv-kicker a1">Recargas de celular</div>
        <div className="titulo a2">TIEMPO AIRE<br />AL INSTANTE</div>
        <div className="fila">
          <div className="tel-envoltura">
          {navidad ? <GorroSanta className="gorro-tel" /> : null}
          <div className="fcpv-tel pop">
            <div className="muesca" />
            <div className="senal">
              {[30, 50, 72, 100].map((h, k) => <i key={h} style={{ height: `${h}%`, animationDelay: `${0.5 + k * 0.18}s` }} />)}
            </div>
            <div className="saldo">Recarga</div>
            <div className="monto">$100</div>
            <div className="carga"><b /></div>
            <div className="listo">
              <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="#62e5ab" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
              Lista
            </div>
          </div>
          </div>
          <div className="fcpv-companias a3">
            {COMPANIAS_RECARGA.map((c) => <div className="fcpv-compania" key={c.id}><MarcaLogo id={c.id} nombre={c.proveedor} alto="calc(9.5 * var(--u))" /></div>)}
          </div>
        </div>
        <div className="fcpv-insignias a4">
          <span className="fcpv-insignia"><i />Sin cargo extra</span>
          <span className="fcpv-insignia"><i />En segundos</span>
          {navidad ? <Regalo className="regalo-recarga" caja="#2FBF71" lazo="#D62828" /> : null}
        </div>
        <div className="fcpv-cta a5"><span>Dinos tu número en mostrador</span><b>→</b></div>
      </div>
    </div>
  );
}

const COLORES_MI = ["#7B2D8E", "#E5007E", "#F05A22", "#8DC63F", "#00A3D7", "#E4002B", "#1E2D78", "#00A651", "#F7A600"];

/** Póster de recargas de la Tarjeta de Movilidad Integrada (CDMX), con su logo oficial. */
function PiezaTransporte({ navidad }) {
  return (
    <div className="fcpv-pieza fcpv-movilidad">
      {navidad ? <div className="cielo-trineo" aria-hidden="true"><div className="vuelo"><Trineo className="trineo" /></div></div> : null}
      <div className="mosaico abajo" aria-hidden="true">
        {COLORES_MI.slice().reverse().map((c, k) => <i key={c} style={{ background: c, animationDelay: `${0.5 + k * 0.08}s` }} />)}
      </div>
      <div className="fcpv-safe">
        <div className="fcpv-kicker a1">Transporte público · CDMX</div>
        <div className="titulo a2">RECARGA TU<br />TARJETA</div>
        <div className="logo-mi pop">
          {LOGOS_MARCAS.has("movilidad-cdmx")
            ? <MarcaLogo id="movilidad-cdmx" nombre="Movilidad Integrada" alto="calc(30 * var(--u))" />
            : <b>Movilidad Integrada</b>}
        </div>
        <div className="sub a3">Una sola tarjeta para Metro, Metrobús, Cablebús, Trolebús, Tren Ligero y más.</div>
        <div className="fcpv-insignias a4">
          <span className="fcpv-insignia"><i />Sin cargo extra</span>
          <span className="fcpv-insignia"><i />Al momento</span>
        </div>
        <div className="fcpv-cta a5"><span>Trae tu tarjeta al mostrador</span><b>→</b></div>
      </div>
    </div>
  );
}

/** Lo que va en la cinta de logos: los que tienen archivo oficial; los demás se juntan en una tarjeta de texto. */
function tarjetasRecibos() {
  const ids = RECIBOS.flatMap((r) => r.ids).filter((id) => id !== "agua" && proveedorDe(id));
  const conLogo = ids.filter((id) => LOGOS_MARCAS.has(id));
  const sinLogo = ids.filter((id) => !LOGOS_MARCAS.has(id)).map(proveedorDe);
  const out = conLogo.map((id) => ({ k: id, logo: id, nombre: proveedorDe(id) }));
  if (RECIBOS.some((r) => r.ids.includes("agua"))) out.push({ k: "agua", agua: true });
  out.push({ k: "mas", texto: sinLogo.length ? `${sinLogo.join(" · ")} y más` : "y muchos más" });
  return out;
}

function TarjetaRecibo({ t }) {
  if (t.logo) return <div className="tarjeta"><MarcaLogo id={t.logo} nombre={t.nombre} alto="calc(9 * var(--u))" /></div>;
  if (t.agua) return <div className="tarjeta texto"><span className="gota"><Icono nombre="agua" color="#0a8fd6" /></span>Agua</div>;
  return <div className="tarjeta texto mas">{t.texto}</div>;
}

function PiezaPagos({ navidad }) {
  const tarjetas = tarjetasRecibos();
  const mitad = Math.ceil(tarjetas.length / 2);
  const filas = [tarjetas.slice(0, mitad), tarjetas.slice(mitad)].filter((f) => f.length);
  return (
    <div className="fcpv-pieza fcpv-pagos2">
      <div className="enc">
        <div className="fcpv-kicker a1">Pago de servicios</div>
        <div className="titulo a2">PAGA TUS<br />RECIBOS <em>AQUÍ</em></div>
      </div>
      {filas.map((fila, f) => (
        <div className={`cinta c${f}`} key={f} aria-hidden={f > 0}>
          <div className="pista" style={{ animationDuration: `${26 + f * 4}s` }}>
            {[0, 1, 2, 3].map((rep) => fila.map((t) => <TarjetaRecibo key={`${rep}-${t.k}`} t={t} />))}
          </div>
        </div>
      ))}
      <div className="pie">
        <div className="izq">
          <div className="nota a5"><span>Comprobante al momento</span><span>Efectivo o tarjeta</span></div>
          <div className="fcpv-cta a6"><span>Trae tu recibo al mostrador</span><b>→</b></div>
        </div>
        <div className="ticket" aria-hidden="true">
          <i /><i /><i className="corta" /><i /><i className="corta" />
          <div className="sello">PAGADO</div>
          {navidad ? <><i className="liston v" /><i className="liston h" /><svg className="mono" viewBox="0 0 60 30" aria-hidden="true"><ellipse cx="18" cy="14" rx="14" ry="8" transform="rotate(-18 18 14)" fill="none" stroke="#D62828" strokeWidth="6" /><ellipse cx="42" cy="14" rx="14" ry="8" transform="rotate(18 42 14)" fill="none" stroke="#D62828" strokeWidth="6" /><circle cx="30" cy="17" r="6" fill="#B71C1C" /></svg></> : null}
        </div>
      </div>
    </div>
  );
}

function iniciales(nombre) {
  const partes = String(nombre || "").replace(/^Dr\.?\s*/i, "").trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] || "") + (partes[1]?.[0] || "")).toUpperCase() || "+";
}

/** Fotos de médicos (solo se usan si MOSTRAR_CONSULTORIO). Clave = palabra del nombre. */
const FOTOS_MEDICO = [{ clave: "andrik", src: "/pantalla/medico-andrik.webp?v=2" }];

function fotoDelMedico(nombre) {
  const n = String(nombre || "").toLowerCase();
  return FOTOS_MEDICO.find((f) => n.includes(f.clave))?.src || "";
}

/** Consulta con la foto del médico: foto recortada sobre un círculo de marca, tarjeta con nombre y horario. */
function PiezaConsultaFoto({ extras, navidad, nombre, foto }) {
  const medico = extras?.medico;
  const [rota, setRota] = useState(false);
  if (rota) return <PiezaConsulta extras={extras} navidad={navidad} sinFoto />;
  return (
    <div className="fcpv-pieza fcpv-consulta con-foto">
      <div className="fcpv-safe">
        <div className="chip a1"><i />Consultorio médico{navidad ? <Acebo className="acebo-chip" /> : null}</div>
        <div className="titulo a2">CONSULTA<br />MÉDICA</div>
        <div className="escena">
          <div className="halo" />
          <div className="anillo" />
          <svg className="cruz-flota c1" viewBox="0 0 24 24" aria-hidden="true"><path d={CRUZ_PATH} fill="#02A158" /></svg>
          <svg className="cruz-flota c2" viewBox="0 0 24 24" aria-hidden="true"><path d={CRUZ_PATH} fill="#0d65eb" /></svg>
          <svg className="cruz-flota c3" viewBox="0 0 24 24" aria-hidden="true"><path d={CRUZ_PATH} fill="#7fb2ff" /></svg>
          <img className="foto" src={foto} alt={nombre} onError={() => setRota(true)} />
          <div className="precio-bloque a2">
            <span className="precio">{extras?.consulta ? sinCentavos(extras.consulta.precio) : "$80"}</span>
            <span className="por">por consulta</span>
          </div>
        </div>
        <div className="tarjeta a3">
          <div className="quien">
            <div className="nom">{nombre}</div>
            <div className="esp">{medico?.especialidad || "Medicina general"}</div>
          </div>
          <div className="horas">
            {HORARIO_MEDICO_TEXTO.map((h) => (
              <div key={h.dias}><span>{h.corto}</span><b>{h.horas.replace(" a ", " – ")}</b></div>
            ))}
          </div>
        </div>
        <div className="cta a4"><span>Pregunta en mostrador</span><b>→</b></div>
      </div>
    </div>
  );
}

function PiezaConsulta({ extras, navidad, sinFoto = false }) {
  const medico = extras?.medico;
  const nombre = medico?.nombre ? nombreMedicoPantalla(medico.nombre) : "";
  const foto = sinFoto ? "" : fotoDelMedico(medico?.nombre);
  if (foto && nombre) return <PiezaConsultaFoto extras={extras} navidad={navidad} nombre={nombre} foto={foto} />;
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
        <div className="chip a1"><i />Consultorio médico{navidad ? <Acebo className="acebo-chip" /> : null}</div>
        <div className="titulo a2">CONSULTA<br />MÉDICA</div>
        <div className="precio-fila a2">
          <span className="precio">{extras?.consulta ? sinCentavos(extras.consulta.precio) : "$80"}</span>
          <span className="por">por<br />consulta</span>
        </div>
        {nombre ? (
          <div className="medico a3">
            <div className="avatar">{iniciales(nombre)}{navidad ? <GorroSanta className="gorro-avatar" /> : null}</div>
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

function PiezaServicios({ servicios, navidad }) {
  return (
    <div className="fcpv-pieza fcpv-servicios">
      {navidad ? <Esferas /> : null}
      <div className="fcpv-grid" /><div className="pulso" />
      <div className="fcpv-safe">
        <div className="fcpv-kicker a1">Procedimientos</div>
        <div className="fcpv-display small a2" style={{ marginTop: "3.4%" }}>SERVICIOS<br />DE SALUD</div>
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

/**
 * Rotación: (si MOSTRAR_CONSULTORIO) consulta y procedimientos; siempre recargas, transporte
 * y pago de servicios; después videos/imágenes de Admin → Banners → Pantalla del cliente.
 */
// ---------- Temporada navideña ----------
/** Copos fijos (posición, tamaño, duración y retraso) para que la nevada no cambie en cada render. */
const COPOS = Array.from({ length: 52 }, (_, k) => {
  const r = (n) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { x: r(1) * 100, tam: 7 + r(2) * 12, dur: 9 + r(3) * 10, ret: -r(4) * 18, vaiven: 10 + r(5) * 26, op: 0.55 + r(6) * 0.4 };
});

/** Nieve que cae sobre lo que tenga abajo. Se lee en fondos oscuros y claros (copo blanco con sombra azul). */
function Nevada({ cuantos = 52, z = 30 }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", inset: 0, overflow: "hidden", pointerEvents: "none", zIndex: z }}>
      {COPOS.slice(0, cuantos).map((c, k) => (
        <div key={k} className="fcp-copo" style={{ left: `${c.x}%`, animationDuration: `${c.dur}s`, animationDelay: `${c.ret}s` }}>
          <i style={{ width: c.tam, height: c.tam, opacity: c.op, "--vaiven": `${c.vaiven}px`, animationDuration: `${2.6 + (k % 5) * 0.5}s` }} />
        </div>
      ))}
    </div>
  );
}

const COLORES_FOCO = ["#E53935", "#FFC107", "#1E88E5", "#43A047", "#F06292"];

/** Serie de foquitos colgando de un cable, con parpadeo alternado. */
function Guirnalda({ ancho = VW, colgados = 3, alto = 54 }) {
  const tramo = ancho / colgados;
  const caida = alto * 0.42;
  const puntos = [];
  let d = "M0 6";
  for (let c = 0; c < colgados; c++) {
    const x0 = c * tramo;
    d += ` Q ${x0 + tramo / 2} ${6 + caida * 2} ${x0 + tramo} 6`;
    for (let j = 1; j <= 7; j++) {
      const t = j / 8;
      const x = x0 + tramo * t;
      const y = 6 + 2 * (1 - t) * t * caida * 2;
      puntos.push({ x, y, k: puntos.length });
    }
  }
  return (
    <svg width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true" style={{ display: "block", overflow: "visible" }}>
      <path d={d} fill="none" stroke="#1d3b2a" strokeWidth="3" />
      {puntos.map((p) => {
        const color = COLORES_FOCO[p.k % COLORES_FOCO.length];
        return (
          <g key={p.k} transform={`translate(${p.x} ${p.y}) rotate(${(p.k % 2 ? 8 : -8)})`}>
            <rect x="-4" y="0" width="8" height="7" rx="1.5" fill="#2b4a37" />
            <ellipse cx="0" cy="17" rx="7.5" ry="11" fill={color} className="fcp-foco" style={{ animationDelay: `${(p.k % 4) * 0.45}s`, color }} />
          </g>
        );
      })}
    </svg>
  );
}

const CRUZ_PATH = "M9 2h6v7h7v6h-7v7H9v-7H2V9h7z";

function GorroSanta({ className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 100 80" aria-hidden="true">
      <path d="M10 62 C 18 30, 44 6, 72 9 C 88 11, 94 24, 88 36 C 80 27, 67 27, 59 35 C 51 44, 47 54, 45 62 Z" fill="#D62828" />
      <path d="M45 62 C 47 54, 51 44, 59 35 C 63 31, 68 29, 74 30 C 64 36, 58 48, 56 62 Z" fill="#B71C1C" />
      <rect x="3" y="56" width="64" height="17" rx="8.5" fill="#FFFFFF" />
      <circle cx="88" cy="39" r="9.5" fill="#FFFFFF" />
    </svg>
  );
}

function Regalo({ caja = "#D62828", lazo = "#FFC83D", className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 100 112" aria-hidden="true">
      <rect x="12" y="48" width="76" height="60" rx="5" fill={caja} />
      <rect x="12" y="48" width="76" height="60" rx="5" fill="#000" opacity=".12" style={{ clipPath: "inset(0 0 0 50%)" }} />
      <rect x="45" y="48" width="10" height="60" fill={lazo} />
      <g className="tapa">
        <rect x="6" y="34" width="88" height="17" rx="4" fill={caja} />
        <rect x="45" y="34" width="10" height="17" fill={lazo} />
        <ellipse cx="38" cy="26" rx="13" ry="8" transform="rotate(-25 38 26)" fill="none" stroke={lazo} strokeWidth="6" />
        <ellipse cx="62" cy="26" rx="13" ry="8" transform="rotate(25 62 26)" fill="none" stroke={lazo} strokeWidth="6" />
        <circle cx="50" cy="31" r="6" fill={lazo} />
      </g>
      <g className="chispas" fill="#FFE27A">
        <path d="M30 10l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <path d="M70 4l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z" />
        <path d="M52 0l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4z" />
      </g>
    </svg>
  );
}

function Reno({ x, nariz }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M8 22 l-4 -12 M8 22 l4 -13 M4 10 l-4 -3 M12 9 l4 -4" stroke="#6D4C41" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <ellipse cx="30" cy="44" rx="22" ry="10" fill="#8D6E63" />
      <path d="M44 38 C 48 28, 46 24, 44 20" stroke="#8D6E63" strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="46" cy="18" rx="9" ry="6.5" fill="#8D6E63" />
      <circle cx="55" cy="19" r={nariz ? 3.4 : 2.2} fill={nariz ? "#FF3B30" : "#4E342E"} className={nariz ? "nariz" : undefined} />
      <path d="M40 12 l-3 -10 M40 12 l5 -9 M37 2 l-4 -2 M45 3 l3 -3" stroke="#6D4C41" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <g className="patas" stroke="#6D4C41" strokeWidth="3.4" strokeLinecap="round">
        <path d="M16 52 l-8 8" /><path d="M24 53 l-6 9" /><path d="M38 52 l8 7" /><path d="M44 50 l10 5" />
      </g>
    </g>
  );
}

/** Santa en su trineo con dos renos (el de adelante con nariz roja), volando a la derecha. */
function Trineo({ className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 300 92" aria-hidden="true">
      <path d="M92 52 L150 36 M92 58 L214 36" stroke="#C9A227" strokeWidth="1.6" fill="none" />
      <g>
        <rect x="38" y="14" width="26" height="26" rx="12" fill="#D62828" />
        <circle cx="51" cy="12" r="9" fill="#F5C6A5" />
        <path d="M42 14 C 44 26, 58 26, 60 14 C 56 20, 46 20, 42 14 Z" fill="#FFFFFF" />
        <path d="M41 8 C 44 -2, 58 -4, 66 6 C 60 4, 54 6, 52 9 Z" fill="#D62828" />
        <rect x="40" y="6" width="22" height="5" rx="2.5" fill="#FFFFFF" />
        <circle cx="67" cy="7" r="3.4" fill="#FFFFFF" />
        <rect x="26" y="20" width="16" height="16" rx="3" fill="#2E7D32" />
        <rect x="32" y="20" width="4" height="16" fill="#FFC83D" />
      </g>
      <path d="M14 30 L90 30 C 96 30, 98 36, 94 44 L 86 58 L 22 58 C 16 58, 12 52, 12 44 Z" fill="#C62828" />
      <path d="M12 44 L 92 44" stroke="#FFC83D" strokeWidth="3" />
      <path d="M8 68 L 92 68 C 102 68, 106 62, 104 56" stroke="#C9A227" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M30 58 L 26 68 M74 58 L 78 68" stroke="#C9A227" strokeWidth="3.4" />
      <Reno x={150} />
      <Reno x={214} nariz />
    </svg>
  );
}

function Esferas() {
  const esferas = [
    { x: 36, cuerda: 3, color: "#D62828", r: 3.4, ret: 0 },
    { x: 45, cuerda: 6, color: "#FFC83D", r: 2.6, ret: 0.6 },
    { x: 54, cuerda: 2, color: "#2FBF71", r: 3.2, ret: 0.3 },
    { x: 63, cuerda: 5, color: "#F06292", r: 2.6, ret: 0.9 },
  ];
  return (
    <div aria-hidden="true" className="fcp-esferas">
      {esferas.map((e) => (
        <div key={e.x} className="esfera" style={{ left: `${e.x}%`, animationDelay: `${e.ret}s` }}>
          <i className="cuerda" style={{ height: `calc(${e.cuerda} * var(--u))` }} />
          <b className="tapita" />
          <span style={{ width: `calc(${e.r * 2} * var(--u))`, height: `calc(${e.r * 2} * var(--u))`, background: `radial-gradient(circle at 35% 30%, #ffffffaa 0 12%, ${e.color} 34%, ${e.color} 70%, #00000033 100%)` }} />
        </div>
      ))}
    </div>
  );
}

function Acebo({ className, style }) {
  return (
    <svg className={className} style={style} viewBox="0 0 80 50" aria-hidden="true">
      <path d="M40 30 C 28 14, 10 18, 4 10 C 8 22, 2 26, 6 34 C 16 30, 26 38, 40 30 Z" fill="#1F9D57" />
      <path d="M40 30 C 52 14, 70 18, 76 10 C 72 22, 78 26, 74 34 C 64 30, 54 38, 40 30 Z" fill="#2FBF71" />
      <circle cx="36" cy="32" r="6" fill="#D62828" /><circle cx="46" cy="31" r="6" fill="#E53935" /><circle cx="41" cy="40" r="6" fill="#C62828" />
    </svg>
  );
}

/** Pieza «¡Felices fiestas!»: un árbol hecho con las cruces de la marca. */
function PiezaNavidad() {
  const filas = [1, 2, 3, 4, 5, 6];
  const ADORNOS = ["#E53935", "#FFC107", "#FFFFFF", "#F06292"];
  let n = 0;
  return (
    <div className="fcpv-pieza fcpv-navidad">
      <Nevada cuantos={30} z={1} />
      <div className="fcpv-safe" style={{ position: "relative", zIndex: 2 }}>
        <div className="fcpv-kicker a1">Temporada navideña</div>
        <div className="arbol pop">
          <svg className="estrella" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z" fill="#FFC83D" /></svg>
          {filas.map((cuantas) => (
            <div className="fila" key={cuantas}>
              {Array.from({ length: cuantas }, (_, j) => {
                const k = n++;
                const adorno = (k * 7) % 5 === 2;
                return (
                  <svg key={j} viewBox="0 0 24 24" aria-hidden="true" className={adorno ? "cruz adorno" : "cruz"} style={{ animationDelay: `${0.15 + k * 0.06}s, ${(k % 5) * 0.4}s` }}>
                    <path d={CRUZ_PATH} fill={adorno ? ADORNOS[k % ADORNOS.length] : k % 3 ? "#2FBF71" : "#1F9D57"} />
                  </svg>
                );
              })}
            </div>
          ))}
          <div className="tronco" />
        </div>
        <div className="titulo a3">¡FELICES<br />FIESTAS!</div>
        <div className="sub a4">Gracias por dejarnos cuidarte este año.</div>
        <div className="firma a5">Te desea la familia FarmaCapital</div>
      </div>
    </div>
  );
}

/** Hoja de horario de fiestas: hoy, mañana, 31 y 1. */
function PiezaHorarioFiestas({ aviso, navidad }) {
  if (!aviso) return null;
  return (
    <div className="fcpv-pieza" style={{ background: "linear-gradient(180deg, #001534 0%, #054ABC 100%)", color: "#FFFFFF" }}>
      {navidad ? <Nevada cuantos={18} z={1} /> : null}
      <div className="fcpv-safe" style={{ position: "relative", zIndex: 2 }}>
        <div className="fcpv-kicker a1" style={{ color: "#B9D2FF" }}>Horario de atención</div>
        <div className="fcpv-display small a2" style={{ marginTop: "4%" }}>Fiestas</div>
        <div className="a3" style={{ display: "flex", flexDirection: "column", gap: "calc(2.2 * var(--u))", marginTop: "7%" }}>
          {aviso.dias.map((d) => (
            <div
              key={d.fecha}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: 16,
                padding: "calc(2.2 * var(--u)) calc(2.6 * var(--u))",
                borderRadius: "calc(2.4 * var(--u))",
                background: d.esHoy ? "#FFFFFF" : "rgba(255,255,255,.12)",
                color: d.esHoy ? "#001534" : "#FFFFFF",
              }}
            >
              <div>
                <div style={{ fontSize: "calc(3.4 * var(--u))", fontWeight: 900 }}>{d.cuando}</div>
                {d.cuando === "Hoy" || d.cuando === "Mañana" ? (
                  <div style={{ fontSize: "calc(2.2 * var(--u))", fontWeight: 700, opacity: 0.75 }}>{d.dia}</div>
                ) : null}
              </div>
              <div style={{ fontSize: "calc(4.2 * var(--u))", fontWeight: 900, letterSpacing: "-0.04em", whiteSpace: "nowrap" }}>{d.horario}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FranjaHorarioFiestas({ aviso }) {
  if (!aviso) return null;
  return (
    <div style={{ height: 156, flexShrink: 0, boxSizing: "border-box", padding: "16px 36px", background: "#001534", color: "#FFFFFF", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1.4, textTransform: "uppercase", color: "#B9D2FF" }}>Horario de fiestas</div>
      <div style={{ flex: "1 1 auto", display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 10 }}>
        {aviso.dias.map((d) => (
          <div
            key={d.fecha}
            style={{
              background: d.esHoy ? "#FFFFFF" : "rgba(255,255,255,.1)",
              color: d.esHoy ? "#001534" : "#FFFFFF",
              borderRadius: 14,
              padding: "10px 12px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              minWidth: 0,
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.cuando}</div>
            <div style={{ fontSize: 20, fontWeight: 900, marginTop: 2, whiteSpace: "nowrap" }}>{d.horario}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EscenaAnuncios({ extras, servicios, banners, onTema, navidad, anioNuevo, hoy }) {
  const destacados = useDestacados();
  const avisoFiestas = useMemo(() => avisoHorarioFiestas(hoy), [hoy]);
  const lista = useMemo(() => {
    const out = [];
    if (anioNuevo) out.push({ key: "p-anio-nuevo", tema: "oscuro", dur: 16000, pieza: () => <PiezaAnioNuevo hoy={hoy} /> });
    if (navidad) out.push({ key: "p-navidad", tema: "oscuro", dur: 14000, pieza: () => <PiezaNavidad /> });
    if (avisoFiestas) {
      out.push({
        key: "p-horario-fiestas",
        tema: "oscuro",
        dur: 16000,
        pieza: () => <PiezaHorarioFiestas aviso={avisoFiestas} navidad={navidad} />,
      });
    }
    // Consulta médica y procedimientos: solo con MOSTRAR_CONSULTORIO (fácil de reactivar).
    if (MOSTRAR_CONSULTORIO) {
      out.push({ key: "p-consulta", tema: "claro", dur: DUR_PIEZA, pieza: () => <PiezaConsulta extras={extras} navidad={navidad} /> });
    }
    const svr = disponibles(SVR, destacados);
    if (svr.length) out.push({ key: "p-svr", tema: "claro", dur: 16000, pieza: () => <PiezaSVR productos={svr} /> });
    const sup = disponibles(SUPLEMENTOS, destacados);
    if (sup.length) out.push({ key: "p-suplementos", tema: "oscuro", dur: 16000, pieza: () => <PiezaSuplementos productos={sup} /> });
    if (COMPANIAS_RECARGA.length) out.push({ key: "p-recargas", tema: "oscuro", dur: DUR_PIEZA, pieza: () => <PiezaRecargas navidad={navidad} /> });
    if (HAY_MOVILIDAD) out.push({ key: "p-transporte", tema: "claro", dur: 16000, pieza: () => <PiezaTransporte navidad={navidad} /> });
    if (RECIBOS.length) out.push({ key: "p-pagos", tema: "claro", dur: DUR_PIEZA, pieza: () => <PiezaPagos navidad={navidad} /> });
    if (MOSTRAR_CONSULTORIO && servicios?.length) {
      out.push({ key: "p-servicios", tema: "oscuro", dur: DUR_PIEZA, pieza: () => <PiezaServicios servicios={servicios} navidad={navidad} /> });
    }
    for (const d of banners || []) out.push({ key: `b-${d.key}`, tema: "video", banner: d });
    return out;
  }, [extras, servicios, banners, navidad, anioNuevo, hoy, destacados, avisoFiestas]);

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

/** Miniatura del renglón. Sin foto buena (o si no carga) queda un cuadrito neutro con una cruz. */
function FotoMini({ src }) {
  const [rota, setRota] = useState(false);
  useEffect(() => setRota(false), [src]);
  return (
    <div style={{ width: 52, height: 52, borderRadius: 12, background: "#FFFFFF", border: "1px solid #E3E9F2", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {src && !rota ? (
        <img src={src} alt="" onError={() => setRota(true)} style={{ width: "88%", height: "88%", objectFit: "contain" }} />
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="#D5DEEA" /></svg>
      )}
    </div>
  );
}

const ICONOS_PAGO = {
  efectivo: <><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></>,
  tarjeta: <><rect x="2" y="5" width="20" height="14" rx="2.5" /><path d="M2 10h20M6 15h4" /></>,
  transferencia: <><path d="M4 8h13l-3-3M20 16H7l3 3" /></>,
  mixto: <><rect x="2" y="7" width="13" height="10" rx="2" /><rect x="9" y="4" width="13" height="10" rx="2" fill="#ffffff" /><path d="M9 8h13" /></>,
  credito: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
};

const TEXTO_PAGO = {
  efectivo: { titulo: "Pago en efectivo" },
  tarjeta: { titulo: "Pago con tarjeta", sub: "Sigue las indicaciones de la terminal" },
  transferencia: { titulo: "Pago por transferencia", sub: "Muéstranos tu comprobante" },
  mixto: { titulo: "Efectivo y tarjeta" },
  credito: { titulo: "Cargo a crédito" },
};

/** Recuadro del método de pago: cambia de color e indicación según lo que eligió la vendedora. */
function PanelPago({ pago }) {
  const tipo = TEXTO_PAGO[pago.tipo] ? pago.tipo : (pago.metodo === "efectivo" ? "efectivo" : "tarjeta");
  const txt = TEXTO_PAGO[tipo];
  const tarjeta = tipo === "tarjeta" || tipo === "transferencia";
  const fondo = tarjeta ? "#EAF1FF" : "#FFFFFF";
  const color = tarjeta ? T.azul : T.tinta;
  const efectivoVisible = (tipo === "efectivo" || tipo === "mixto") && pago.recibido != null;
  return (
    <div key={tipo} className="fcp-anim" style={{ border: `2px solid ${tarjeta ? "#C9DAFB" : T.borde}`, background: fondo, borderRadius: 20, padding: "14px 20px", display: "flex", flexDirection: "column", gap: 8, animation: "fcpAparece .35s ease-out both" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 12, background: tarjeta ? T.azul : "#E7F7EE", display: "grid", placeItems: "center" }}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={tarjeta ? "#FFFFFF" : "#0B7A3E"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONOS_PAGO[tipo]}</svg>
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1.1 }}>{txt.titulo}</div>
          {txt.sub ? <div style={{ fontSize: 16, color: T.gris, marginTop: 3 }}>{txt.sub}</div> : null}
          {tipo === "efectivo" && pago.recibido != null ? (
            <div style={{ fontSize: 17, marginTop: 3 }}><span style={{ color: T.gris }}>Pagas con </span><b>{formatoPesos(pago.recibido)}</b></div>
          ) : null}
        </div>
      </div>
      {tipo === "mixto" && pago.parteEfectivo != null ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: T.gris }}>Efectivo</span><b>{formatoPesos(pago.parteEfectivo)}</b></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: T.gris }}>Tarjeta</span><b>{formatoPesos(pago.parteTarjeta)}</b></div>
        </div>
      ) : null}
      {efectivoVisible ? (
        pago.falta != null ? (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#FFF4E5", color: "#9A4A00", borderRadius: 14, padding: "8px 16px" }}>
            <div style={{ fontSize: 21, fontWeight: 600 }}>Faltan</div>
            <div style={{ fontSize: 38, lineHeight: 1.1, fontWeight: 800 }}>{formatoPesos(pago.falta)}</div>
          </div>
        ) : (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: T.verdeOscuro, color: "#FFFFFF", borderRadius: 14, padding: "8px 16px" }}>
            <div style={{ fontSize: 21, fontWeight: 600 }}>Tu cambio</div>
            <div style={{ fontSize: 42, lineHeight: 1.1, fontWeight: 800 }}>{formatoPesos(pago.cambio)}</div>
          </div>
        )
      ) : null}
    </div>
  );
}

function CobroServicioV({ estado, alto = 520 }) {
  const celular = Boolean(estado?.recargaCelular);
  const listo = Boolean(estado?.referenciaFmt);
  return (
    <div style={{ height: alto, flexShrink: 0, boxSizing: "border-box", padding: "28px 40px", display: "flex", gap: 32 }}>
      <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", paddingBottom: 10, borderBottom: `2px solid ${T.tinta}` }}>
          <div style={{ fontSize: 28, fontWeight: 800, letterSpacing: -0.5 }}>{estado?.titulo || "Tu recarga"}</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: T.azul }}>{estado?.proveedor}</div>
        </div>
        <div style={{ fontSize: 24, fontWeight: 700, color: T.gris }}>{estado?.pregunta || "Revisa tu número"}</div>
        <div style={{
          fontSize: celular ? 72 : 44,
          fontWeight: 800,
          letterSpacing: celular ? 1.5 : 0,
          lineHeight: 1.05,
          color: listo ? T.tinta : T.grisClaro,
          fontVariantNumeric: "tabular-nums",
        }}>
          {textoReferenciaServicio(estado)}
        </div>
        <div style={{ fontSize: 22, color: T.gris, lineHeight: 1.35 }}>
          {celular
            ? "Si el número no es el tuyo, avísale a quien te atiende antes de pagar."
            : "Si la referencia no es la tuya, avísale a quien te atiende antes de pagar."}
        </div>
      </div>
      <div style={{ width: 360, flexShrink: 0, display: "flex", flexDirection: "column", gap: 12, justifyContent: "center" }}>
        <div style={{ background: T.fondo, borderRadius: 20, padding: "18px 22px", display: "flex", flexDirection: "column", gap: 6 }}>
          {estado?.monto > 0 ? <Fila izq={celular ? "Recarga" : "Servicio"} der={formatoPesos(estado.monto)} estilo={{ fontSize: 19, color: T.gris }} /> : null}
          {estado?.recargo > 0 ? <Fila izq="Recargo" der={formatoPesos(estado.recargo)} estilo={{ fontSize: 19, color: T.gris }} /> : null}
          <Fila izq={<span style={{ fontSize: 24, fontWeight: 700 }}>Total</span>} der={<span style={{ fontSize: 56, lineHeight: 1.05, fontWeight: 800, letterSpacing: -1 }}>{formatoPesos(estado?.total)}</span>} />
        </div>
        {estado?.etiquetaPago ? (
          <div style={{ padding: "14px 20px", borderRadius: 16, background: "#EAF1FF", fontSize: 19, fontWeight: 600, color: T.azul }}>
            Pago con {estado.etiquetaPago.toLowerCase()}
          </div>
        ) : null}
      </div>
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
            <div style={{ display: "grid", gridTemplateColumns: "52px minmax(0, 1fr) 128px 104px", columnGap: 12, padding: "7px 0", alignItems: "center" }}>
              <FotoMini src={it.imagen} />
              <div style={{ fontSize: 21, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.nombre}</div>
              <div style={{ fontSize: 18, color: T.gris, textAlign: "right", whiteSpace: "nowrap" }}>{it.cantidad} × {formatoPesos(it.precioUnitario)}</div>
              <div style={{ fontSize: 21, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap" }}>{formatoPesos(it.promo ? it.importeNormal : it.importe)}</div>
            </div>
            {it.promo ? (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "0 0 8px 64px", fontSize: 18, fontWeight: 600, color: T.azul }}>
                <div>{it.promo.etiqueta}</div>
                <div>{formatoPesos(-it.promo.ahorro)}</div>
              </div>
            ) : it.precioEspecial ? (
              <div style={{ padding: "0 0 8px 64px", fontSize: 18, fontWeight: 600, color: T.azul }}>Precio especial</div>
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
          <PanelPago pago={pago} />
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

/**
 * Descuentos de la semana para la franja: los de hoy (el miércoles) o, los demás días,
 * los del próximo día con promo («Este miércoles 16 de diciembre»). Sin los marcados «no anunciar».
 */
function franjaDeLaSemana(extras, hoyISO) {
  const hoy = promosAnunciables(extras);
  if (hoy.length) return { cuando: "Hoy", promos: hoy };
  const p = extras?.proximas;
  const prox = (p?.promos || []).filter((x) => x.anunciar !== false).slice(0, 3);
  if (prox.length) return { cuando: cuandoPromos(p.fecha, hoyISO) || "Próximamente", promos: prox };
  return null;
}

/** Franja «Miércoles de promos» de la pantalla base: siempre que haya descuentos de la semana. */
function FranjaPromosV({ datos }) {
  const promos = datos?.promos;
  if (!promos?.length) return null;
  return (
    <div style={{ height: 172, flexShrink: 0, boxSizing: "border-box", padding: "18px 40px", background: "#EAF1FF", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
        <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: T.azul }}>Miércoles de promos</div>
        <div style={{ fontSize: 18, color: T.gris }}>{datos.cuando} · solo en mostrador · Consulte a su médico</div>
      </div>
      <div style={{ flex: "1 1 auto", display: "grid", gridTemplateColumns: `repeat(${promos.length}, minmax(0, 1fr))`, gap: 16 }}>
        {promos.map((p) => (
          <div key={p.productoId} style={{ background: "#FFFFFF", borderRadius: 16, padding: "12px 20px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 4, minWidth: 0 }}>
            <div style={{ fontSize: 20, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.nombre}</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
              <div style={{ fontSize: 30, fontWeight: 800, color: T.azul, whiteSpace: "nowrap" }}>{(p.etiqueta || "").replace(/^2da\b/i, "2ª")}</div>
              {p.ahorro > 0 ? <div style={{ fontSize: 16, fontWeight: 700, color: "#008347", whiteSpace: "nowrap" }}>ahorras {sinCentavos(p.ahorro)}</div> : null}
            </div>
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
 * «¡Gracias por tu visita!» al terminar el cobro, en verde: arriba la palomita y el gracias;
 * abajo y más chico, el dinero (total, pagaste, cambio, ahorro). Los puntos solo si el cliente
 * está registrado con teléfono. Dura SEG_GRACIAS y se desvanece.
 */
function GraciasVerde({ venta, vertical, navidad = false }) {
  const nombre = venta?.cliente?.nombre ? venta.cliente.nombre.split(" ")[0] : "";
  const atendio = String(venta?.atendio || "").trim();
  const registrado = Boolean(venta?.cliente?.registrado);
  const salir = `fcpSale .6s ease-in ${(SEG_GRACIAS - 700) / 1000}s forwards`;
  const fila = (izq, der, estilo) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, ...estilo }}>
      <div>{izq}</div><div style={{ whiteSpace: "nowrap" }}>{der}</div>
    </div>
  );
  return (
    <div className="fcp-anim" style={{ position: "absolute", inset: 0, zIndex: 70, background: T.verdeOscuro, color: "#FFFFFF", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", boxSizing: "border-box", padding: vertical ? "150px 80px 80px" : "60px 80px 40px", animation: `fcpEntra .5s cubic-bezier(.2,.8,.2,1) both, ${salir}` }}>
      {navidad ? <Nevada cuantos={36} z={0} /> : null}
      {navidad ? <div style={{ position: "absolute", top: 0, left: 0, right: 0 }}><Guirnalda alto={60} /></div> : null}
      {!navidad && CRUCES.map(([x, d, dur, tam], k) => (
        <svg key={k} width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true" style={{ position: "absolute", left: `${x}%`, bottom: -60, opacity: 0, animation: `fcpSubeCruz ${dur}s linear ${d}s infinite` }}>
          <path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="#FFFFFF" />
        </svg>
      ))}
      <div style={{ flex: "1 1 auto", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: vertical ? 44 : 24, position: "relative" }}>
        <svg width={vertical ? 220 : 140} height={vertical ? 220 : 140} viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r="54" fill="none" stroke="#FFFFFF" strokeWidth="6" strokeDasharray="340" strokeDashoffset="340" style={{ animation: "fcpTrazo .7s ease-out .25s forwards" }} />
          <path d="M36 62 l16 16 l32 -34" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="80" strokeDashoffset="80" style={{ animation: "fcpTrazo .45s ease-out .85s forwards" }} />
        </svg>
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 16, animation: "fcpAparece .6s ease-out 1s both" }}>
          {atendio ? (
            <>
              <div style={{ fontSize: vertical ? 40 : 30, fontWeight: 700, opacity: 0.92 }}>
                {venta?.tipo === "servicio_terminado"
                  ? (venta.recargaCelular ? "¡Recarga lista!" : "¡Pago listo!")
                  : (navidad ? `¡Gracias${nombre ? `, ${nombre}` : ""}, y felices fiestas!` : `¡Gracias por tu visita${nombre ? `, ${nombre}` : ""}!`)}
              </div>
              <div style={{ fontSize: vertical ? 104 : 72, lineHeight: 1.02, fontWeight: 800, letterSpacing: -2.5 }}>Te atendió<br /><span style={{ color: "#B8F5CF" }}>{atendio}</span></div>
              {navidad ? (
                <div className="fcp-regalos" aria-hidden="true">
                  <Regalo className="r1" caja="#D62828" lazo="#FFC83D" />
                  <Regalo className="r2" caja="#FFFFFF" lazo="#1E88E5" />
                  <Regalo className="r3" caja="#FFC83D" lazo="#D62828" />
                </div>
              ) : null}
            </>
          ) : (
            <>
              <div style={{ fontSize: vertical ? 96 : 68, lineHeight: 1.02, fontWeight: 800, letterSpacing: -2.5 }}>
                {venta?.tipo === "servicio_terminado"
                  ? (venta.recargaCelular ? <>¡Recarga<br />lista!</> : <>¡Pago<br />listo!</>)
                  : <>¡Gracias por<br />tu visita{nombre ? `, ${nombre}` : ""}!</>}
              </div>
              <div style={{ fontSize: vertical ? 32 : 24, opacity: 0.9 }}>
                {venta?.tipo === "servicio_terminado"
                  ? (venta.referenciaFmt ? `Número ${venta.referenciaFmt}` : "Revisa tu ticket en mostrador.")
                  : (navidad ? "¡Felices fiestas! Aquí estamos para cuidarte." : "Que te mejores pronto. Aquí estamos para cuidarte.")}
              </div>
            </>
          )}
        </div>
      </div>
      <div style={{ position: "relative", width: vertical ? 620 : 560, background: "#FFFFFF", color: T.tinta, borderRadius: 24, padding: "22px 30px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10, animation: "fcpAparece .6s ease-out 1.6s both" }}>
        {venta?.tipo === "servicio_terminado" ? (
          <>
            {fila(<span style={{ color: T.gris, fontSize: 22 }}>{venta.proveedor || "Servicio"}</span>, <b style={{ fontSize: 26 }}>{formatoPesos(venta?.total)}</b>)}
            {venta?.referenciaFmt ? (
              <div style={{ paddingTop: 8, borderTop: `1px solid ${T.borde}` }}>
                <div style={{ fontSize: 18, color: T.gris }}>{venta.pregunta || "Número"}</div>
                <div style={{ fontSize: venta.recargaCelular ? 40 : 28, fontWeight: 800, letterSpacing: venta.recargaCelular ? 1 : 0, fontVariantNumeric: "tabular-nums" }}>{venta.referenciaFmt}</div>
              </div>
            ) : null}
          </>
        ) : (
          <>
            {fila(<span style={{ color: T.gris, fontSize: 22 }}>Total</span>, <b style={{ fontSize: 26 }}>{formatoPesos(venta?.total)}</b>)}
            {venta?.recibido != null ? fila(<span style={{ color: T.gris, fontSize: 22 }}>Pagaste</span>, <b style={{ fontSize: 26 }}>{formatoPesos(venta.recibido)}</b>) : null}
            {venta?.cambio != null && venta.cambio > 0
              ? fila(<b style={{ color: T.verdeOscuro, fontSize: 24 }}>Tu cambio</b>, <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1, color: T.verdeOscuro }}>{formatoPesos(venta.cambio)}</span>, { paddingTop: 8, borderTop: `1px solid ${T.borde}` })
              : null}
            {venta?.ahorro > 0 ? <div style={{ fontSize: 19, fontWeight: 700, color: T.azul }}>Hoy ahorraste {formatoPesos(venta.ahorro)}</div> : null}
            {registrado && venta?.puntos > 0
              ? <div style={{ fontSize: 19, fontWeight: 700, color: T.azul }}>Ganaste {venta.puntos.toLocaleString("es-MX")} puntos FarmaCapital</div>
              : <div style={{ fontSize: 17, color: T.gris }}>Regístrate con tu teléfono en mostrador y acumula puntos.</div>}
          </>
        )}
      </div>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 14, marginTop: vertical ? 40 : 20, animation: "fcpAparece .6s ease-out 2s both" }}>
        <div style={{ fontSize: 24, fontWeight: 600 }}>Te esperamos pronto</div>
        <LogoOficial claro alto={vertical ? 52 : 40} />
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

/**
 * Dos modos:
 * - Base: la publicidad grande arriba; abajo, pegados, la franja de promos, la cuenta
 *   mientras se cobra (420) y, si MOSTRAR_CONSULTORIO, el médico (240). Sin venta, la
 *   publicidad baja hasta la franja inferior (o a pantalla completa si no hay franja).
 * - Protector (reposo): tras REPOSO_MS sin escanear, la publicidad en pantalla completa.
 *   Al escanear algo regresa la base.
 */
function PantallaVertical({ diapositivas, extras, reloj, ahora, hoy, carrito, servicio, gracias, venta, servicios, reposo, navidad, anioNuevo }) {
  const conServicio = Boolean(servicio) && !gracias;
  const conCuenta = (Boolean(carrito?.items?.length) || conServicio) && !gracias;
  const altoCuenta = conServicio ? 520 : 420;
  const protector = reposo && !conCuenta && !gracias;
  const franja = franjaDeLaSemana(extras, hoy);
  const avisoFiestas = avisoHorarioFiestas(hoy);
  const altoMedico = MOSTRAR_CONSULTORIO ? 240 : 0;
  const altoAbajo = (avisoFiestas ? 156 : 0) + (franja ? 172 : 0) + (conCuenta ? altoCuenta : 0) + altoMedico;
  const altoAnuncios = protector ? VH : VH - altoAbajo;
  // El logo va sin recuadro: versión a color sobre fondos claros y blanca sobre oscuros y videos.
  const [tema, setTema] = useState("oscuro");
  const curva = "cubic-bezier(.2,.8,.2,1)";
  return (
    <div style={{ position: "relative", width: VW, height: VH, background: T.tinta, overflow: "hidden" }}>
      <div className="fcpv-stage" style={{ position: "absolute", left: 0, top: 0, width: VW, height: altoAnuncios, overflow: "hidden", transition: `height .7s ${curva}` }}>
        <EscenaAnuncios extras={extras} servicios={servicios} banners={diapositivas} onTema={setTema} navidad={navidad} anioNuevo={anioNuevo} hoy={hoy} />
        {navidad ? <Nevada /> : null}
      </div>
      {navidad ? (
        <div style={{ position: "absolute", zIndex: 45, left: 0, right: 0, top: altoAnuncios - 50, pointerEvents: "none", transition: `top .7s ${curva}`, opacity: protector ? 0 : 1 }}>
          <Guirnalda />
        </div>
      ) : null}
      <div style={{ position: "absolute", zIndex: 50, top: protector ? 44 : 32, left: 44, transition: "top .45s ease", filter: tema === "video" ? "drop-shadow(0 2px 10px rgba(0,0,0,.45))" : "none" }}>
        <LogoOficial claro={tema !== "claro"} alto={protector ? 68 : 56} />
      </div>
      <div style={{ position: "absolute", zIndex: 50, top: protector ? 52 : 40, right: 44, background: "#ffffffeb", borderRadius: 99, padding: "9px 18px", color: "#5a6779", fontWeight: 700, fontSize: protector ? 23 : 21, transition: "all .45s ease" }}>
        <Reloj ahora={ahora} corto estilo={{ fontSize: "inherit", color: "inherit" }} />
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: altoAbajo, zIndex: 40, display: "flex", flexDirection: "column", overflow: "hidden", transform: protector ? `translateY(${altoAbajo + 40}px)` : "none", transition: `transform .7s ${curva}, height .7s ${curva}` }}>
        <FranjaHorarioFiestas aviso={avisoFiestas} />
        <FranjaPromosV datos={franja} />
        <div style={{ height: conCuenta ? altoCuenta : 0, flexShrink: 0, overflow: "hidden", background: "#F7F9FC", borderTop: "1px solid #DBE4EF", transition: `height .7s ${curva}` }}>
          {conServicio ? <CobroServicioV estado={servicio} alto={altoCuenta} /> : carrito?.items?.length ? <CobroV estado={carrito} alto={420} maxLineas={4} /> : null}
        </div>
        {MOSTRAR_CONSULTORIO ? <div style={anioNuevo ? { borderTop: "6px solid #e8b84b", flexShrink: 0 } : { flexShrink: 0 }}><MedicoBase extras={extras} reloj={reloj} /></div> : null}
      </div>
      {gracias ? <GraciasVerde venta={venta} vertical navidad={navidad} /> : null}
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

/** Precios públicos de procedimientos (solo si MOSTRAR_CONSULTORIO; sin sesión). */
function useServicios() {
  const [servicios, setServicios] = useState([]);
  useEffect(() => {
    if (!MOSTRAR_CONSULTORIO) return undefined;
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
const MUSICA = "/pantalla/farmacapital_brand_bed.mp3";

function useMusica(modo) {
  const audioRef = useRef(null);
  const activa = useMemo(() => {
    try { return new URLSearchParams(window.location.search).get("musica") !== "0"; } catch (_) { return true; }
  }, []);
  useEffect(() => {
    if (!activa) return undefined;
    const a = new Audio(MUSICA);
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
  proximas: {
    fecha: "2026-12-16",
    esHoy: false,
    promos: [
      { productoId: "131", nombre: "Gelubrin", etiqueta: "2 por $55", ahorro: 15, anunciar: true },
      { productoId: "485", nombre: "Tarmin 2 mg/12", etiqueta: "2 por $20", ahorro: 12, anunciar: true },
    ],
  },
};
const FOTO_DEMO = "https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos";
const DEMO_CARRITO = {
  tipo: "carrito",
  items: [
    { key: "d1", nombre: "Ungüento vaporizante 50 g", cantidad: 1, precioUnitario: 89, importe: 89, importeNormal: 89 },
    { key: "d2", nombre: "Vick VapoRub inhalador", cantidad: 1, precioUnitario: 76, importe: 76, importeNormal: 76, imagen: `${FOTO_DEMO}/catalogo-web/20198/807a68b1ca1b.webp` },
    { key: "d3", nombre: "Gelubrin", cantidad: 2, precioUnitario: 35, importe: 55, importeNormal: 70, promo: { etiqueta: "2 por $55", ahorro: 15 }, imagen: `${FOTO_DEMO}/rappi/7503027446279/1.webp` },
    { key: "d4", nombre: "Electrolit Coco 625 ml", cantidad: 1, precioUnitario: 44, importe: 44, importeNormal: 44, imagen: `${FOTO_DEMO}/rappi/7501125104411/1.webp` },
  ],
  ahorro: 15,
  total: 264,
  puntos: 26,
  cliente: null,
  pago: { metodo: "efectivo", tipo: "efectivo", etiqueta: "Efectivo", aCobrar: 264, recibido: 300, cambio: 36, falta: null },
};
const DEMO_VENTA = { tipo: "venta_terminada", atendio: "Raquel", total: 264, recibido: 300, cambio: 36, ahorro: 15, puntos: 0, cliente: null };
const DEMO_RECARGA = {
  tipo: "servicio",
  servicioId: "telcel",
  categoria: "recarga",
  proveedor: "Telcel",
  recargaCelular: true,
  referencia: "5512345678",
  referenciaFmt: "55 1234 5678",
  pregunta: "Revisa tu número",
  titulo: "Tu recarga",
  monto: 100,
  recargo: 0,
  total: 100,
  metodo: "efectivo",
  etiquetaPago: "Efectivo",
};
const DEMO_RECARGA_LISTA = { ...DEMO_RECARGA, tipo: "servicio_terminado", atendio: "Raquel", folio: "SRV-DEMO" };

/** ?demo=1: recorre sin venta → cobrando → gracias. ?demo=recarga: recarga Telcel para confirmar el número. */
function useDemo() {
  const modo = useMemo(() => {
    try { return new URLSearchParams(window.location.search).get("demo"); } catch (_) { return null; }
  }, []);
  const activo = modo === "1" || modo === "recarga";
  const [paso, setPaso] = useState(0);
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => { if (paso === 0) setVuelta((v) => v + 1); }, [paso]);
  useEffect(() => {
    if (!activo) return undefined;
    const tiempos = modo === "recarga" ? [8000, 14000, SEG_GRACIAS] : [16000, 14000, SEG_GRACIAS];
    const t = setTimeout(() => setPaso((x) => (x + 1) % 3), tiempos[paso]);
    return () => clearTimeout(t);
  }, [activo, modo, paso]);
  // Mientras cobra, el carrito de ejemplo se llena de uno en uno, como al escanear.
  const [cuantos, setCuantos] = useState(1);
  useEffect(() => {
    if (!activo || paso !== 1) { setCuantos(1); return undefined; }
    const t = setInterval(() => setCuantos((n) => Math.min(DEMO_CARRITO.items.length, n + 1)), 2600);
    return () => clearInterval(t);
  }, [activo, paso]);
  const carritoDemo = useMemo(() => {
    const items = DEMO_CARRITO.items.slice(0, cuantos);
    if (cuantos >= DEMO_CARRITO.items.length) {
      return vuelta % 2 === 0
        ? { ...DEMO_CARRITO, pago: { metodo: "bbva_terminal", tipo: "tarjeta", etiqueta: "Tarjeta", aCobrar: 264, recibido: null, cambio: null, falta: null } }
        : DEMO_CARRITO;
    }
    const total = items.reduce((a, it) => a + it.importe, 0);
    return { ...DEMO_CARRITO, items, total, ahorro: items.some((it) => it.promo) ? 15 : 0, pago: null };
  }, [cuantos, vuelta]);
  if (!activo) return null;
  if (modo === "recarga") {
    return { estado: paso === 1 ? DEMO_RECARGA : paso === 2 ? DEMO_RECARGA_LISTA : null };
  }
  return { estado: paso === 1 ? carritoDemo : paso === 2 ? DEMO_VENTA : null };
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
    else setEstado((prev) => {
      // Al registrar, el POS limpia el formulario: no tapes el número del «gracias».
      if (prev?.tipo === "servicio_terminado" && Date.now() - (prev.ts || 0) < SEG_GRACIAS && (m.tipo === "servicio" || m.tipo === "carrito")) {
        return prev;
      }
      return m;
    });
  }), []);

  // El «gracias» se quita solo.
  useEffect(() => {
    if (estado?.tipo !== "venta_terminada" && estado?.tipo !== "servicio_terminado") return undefined;
    const t = setTimeout(() => {
      const g = leerGuardado(CLAVE_ESTADO);
      // Si el POS sigue en Servicios, vuelve a mostrar la recarga en curso (aunque el formulario ya esté vacío).
      if (g?.tipo === "servicio" || g?.tipo === "carrito") setEstado(g);
      else setEstado(null);
    }, SEG_GRACIAS);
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
  const gracias = estadoV?.tipo === "venta_terminada" || estadoV?.tipo === "servicio_terminado";
  const carrito = estadoV?.tipo === "carrito" ? estadoV : null;
  const servicioVivo = estadoV?.tipo === "servicio" ? estadoV : null;
  // Navidad: sola del 1 de diciembre al 6 de enero; ?tema=navidad o ?tema=normal para forzarla.
  // Año Nuevo (26-dic al 6-ene, o ?tema=anonuevo) reemplaza a Navidad.
  const anioNuevo = useMemo(() => esTemporadaAnioNuevo(hoy, temaForzado()), [hoy]);
  const navidad = useMemo(() => !anioNuevo && esTemporadaNavidad(hoy, temaForzado()), [hoy, anioNuevo]);
  useMusica(gracias ? "gracias" : carrito?.items?.length || servicioVivo ? "cobro" : "reposo");

  // Protector: después de REPOSO_MS sin actividad del POS (y sin cuenta abierta), pantalla completa.
  const [reposo, setReposo] = useState(false);
  const actividad = estadoV ? `${estadoV.tipo}-${estadoV.ts || ""}-${estadoV.items?.length || 0}-${estadoV.referencia || ""}-${estadoV.total || 0}` : "nada";
  const ocupada = Boolean(carrito?.items?.length) || Boolean(servicioVivo) || gracias;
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
      <style>{ANIM_CSS + CSS_TEMPORADA}</style>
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
            servicio={servicioVivo}
            gracias={gracias}
            venta={estadoV}
            servicios={servicios}
            reposo={reposo}
            navidad={navidad}
            anioNuevo={anioNuevo}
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
          <FranjaHorarioFiestas aviso={avisoHorarioFiestas(hoy)} />
          {MOSTRAR_CONSULTORIO ? <FranjaMedico extras={extrasV} reloj={reloj} /> : null}
        </div>
        <div style={{ width: 640, boxSizing: "border-box", padding: "40px 48px", background: "#FFFFFF", borderLeft: `1px solid ${T.borde}`, display: "flex", flexDirection: "column", height: "100%" }}>
          <div style={{ fontSize: 36, fontWeight: 800, letterSpacing: -0.5, paddingBottom: 18, borderBottom: `1px solid ${T.borde}` }}>{servicioVivo ? (servicioVivo.titulo || "Tu recarga") : "Tu compra"}</div>
          {gracias ? (estadoV?.tipo === "servicio_terminado" ? <TuServicio estado={estadoV} /> : <Gracias venta={estadoV} />) : servicioVivo ? <TuServicio estado={servicioVivo} /> : <TuCompra estado={carrito} />}
        </div>
        {gracias ? <GraciasVerde venta={estadoV} /> : null}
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
