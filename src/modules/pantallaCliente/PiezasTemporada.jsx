import React, { useEffect, useState } from "react";
import { supabase } from "../../supabase";
import { formatoPesos, leerGuardado } from "../../lib/pantallaCliente";

/** Anuncios de Año Nuevo, SVR y Suplementos (diseño vertical, medidas en --u). */

const CLAVE = "farmacapital_pantalla_destacados";
const REFRESCO = 10 * 60 * 1000;
const foto = (n) => `/pantalla/productos/${n}.webp`;
const precio = (n) => formatoPesos(n).replace(/\.00$/, "");

export const SVR = [
  { id: 20294, nombre: "Sebiaclear Gel Moussant", img: "svr-gel", alto: 52 },
  { id: 20287, nombre: "Sebiaclear Ampoule Flash", img: "svr-flash", alto: 40 },
  { id: 20295, nombre: "Ampoule B3 Hydra", img: "svr-b3", alto: 40 },
  { id: 20291, nombre: "Hyalu Biotic", img: "svr-hyalu", alto: 16 },
];
export const SUPLEMENTOS = [
  { id: 18146, nombre: "Gold Standard 5 lb", img: "gold" },
  { id: 18828, nombre: "ISO 100 5 lb", img: "iso100" },
  { id: 19114, nombre: "Isopure 4.5 lb", img: "isopure" },
  { id: 18458, nombre: "Creatina GAT 300 g", img: "creatina" },
];

/** Solo lo que hoy está activo, con existencia y con precio; el precio sale del sistema. */
export function disponibles(lista, filas) {
  return lista.flatMap((p) => {
    const f = (filas || []).find((x) => x.id === p.id);
    if (!f || !f.activo || !(Number(f.stock) > 0) || !(Number(f.precio) > 0)) return [];
    return [{ ...p, precio: Number(f.precio) }];
  });
}

export function useDestacados() {
  const [filas, setFilas] = useState(() => leerGuardado(CLAVE) || []);
  useEffect(() => {
    let vivo = true;
    const cargar = async () => {
      const ids = [...SVR, ...SUPLEMENTOS].map((p) => p.id);
      const { data, error } = await supabase.from("productos").select("id,precio,stock,activo").in("id", ids);
      if (!vivo || error || !Array.isArray(data)) return;
      setFilas(data);
      try { window.localStorage.setItem(CLAVE, JSON.stringify(data)); } catch (_) { /* noop */ }
    };
    cargar();
    const t = setInterval(cargar, REFRESCO);
    return () => { vivo = false; clearInterval(t); };
  }, []);
  return filas;
}

/** Días que faltan para el 1 de enero y el año que llega (fecha de México). */
export function cuentaAnioNuevo(hoyISO) {
  const [a, m, d] = String(hoyISO || "").split("-").map(Number);
  const anio = m === 1 ? a : a + 1;
  const dias = Math.round((Date.UTC(anio, 0, 1) - Date.UTC(a, m - 1, d)) / 864e5);
  let texto = `¡Bienvenido, ${anio}!`;
  if (dias > 1) texto = `Faltan ${dias} días`;
  else if (dias === 1) texto = "¡Mañana empieza!";
  return { anio, texto };
}

const COLORES = ["#ffd777", "#2fe07a", "#6ea8ff", "#ffffff"];
// Fuegos artificiales: en círculo o en forma de la cruz de la marca.
const FUEGOS = [[18, 16, 0, false], [82, 22, 0.9, true], [24, 74, 1.8, true], [78, 68, 2.6, false], [50, 8, 3.3, false]];
const chispas = (cruz) => Array.from({ length: 24 }, (_, k) => {
  if (!cruz) {
    const a = (k / 24) * Math.PI * 2;
    return [Math.cos(a) * 14, Math.sin(a) * 14];
  }
  const largo = ((k % 12) / 11) * 28 - 14;
  const ancho = k % 2 ? 2.4 : -2.4;
  return k < 12 ? [largo, ancho] : [ancho, largo];
});
const BURBUJAS = Array.from({ length: 26 }, (_, k) => ({ x: (k * 37) % 100, t: 7 + (k % 5), d: -(k * 1.3) % 9, s: 0.7 + (k % 3) * 0.5 }));

export function PiezaAnioNuevo({ hoy }) {
  const { anio, texto } = cuentaAnioNuevo(hoy);
  return (
    <div className="fcpv-pieza fct-anio">
      {BURBUJAS.map((b, k) => (
        <i key={k} className="burbuja" style={{ left: `${b.x}%`, width: `calc(${b.s} * var(--u))`, height: `calc(${b.s} * var(--u))`, animationDuration: `${b.t}s`, animationDelay: `${b.d}s` }} />
      ))}
      {FUEGOS.map(([x, y, d, cruz], f) => (
        <div key={f} className="fuego" style={{ left: `${x}%`, top: `${y}%`, color: COLORES[f % COLORES.length] }}>
          {chispas(cruz).map(([dx, dy], k) => (
            <i key={k} style={{ "--dx": `calc(${dx} * var(--u))`, "--dy": `calc(${dy} * var(--u))`, animationDelay: `${d}s` }} />
          ))}
        </div>
      ))}
      <div className="fcpv-safe">
        <div className="saludo a1">FarmaCapital te desea</div>
        <div className="feliz a2">Feliz Año</div>
        <div className="anio a3">{anio}</div>
        <div className="cuenta a4">{texto}</div>
        <div className="deseo a4">Que este año venga lleno de salud<br />para ti y tu familia.</div>
      </div>
    </div>
  );
}

function Producto({ p, k }) {
  return (
    <figure style={{ animationDelay: `${0.35 + k * 0.18}s` }}>
      <div className="foto" style={p.alto ? { height: `calc(${p.alto} * var(--u))` } : null}>
        <img src={foto(p.img)} alt="" style={{ animationDelay: `${-k * 1.3}s` }} />
      </div>
      <figcaption><span>{p.nombre}</span><b>{precio(p.precio)}</b></figcaption>
    </figure>
  );
}

export function PiezaSVR({ productos }) {
  return (
    <div className="fcpv-pieza fct-svr">
      <i className="sol" />
      <div className="fcpv-safe">
        <div className="marca a1">SVR</div>
        <div className="sub a2">Dermocosmética francesa</div>
        <div className="fila">{productos.map((p, k) => <Producto key={p.id} p={p} k={k} />)}</div>
        <div className="wa a4">WhatsApp 55 6253 0631</div>
      </div>
    </div>
  );
}

export function PiezaSuplementos({ productos }) {
  return (
    <div className="fcpv-pieza fct-sup">
      <i className="franja f1" /><i className="franja f2" />
      <div className="fcpv-safe">
        <div className="titulo a1">Suplementos<span>año nuevo</span></div>
        <div className="sub a2">Proteína y creatina para tu rutina</div>
        <div className="rejilla">{productos.map((p, k) => <Producto key={p.id} p={p} k={k} />)}</div>
        <div className="wa a4">Pídelos por WhatsApp 55 6253 0631</div>
        <div className="legal">Estos productos no son medicamentos.</div>
      </div>
    </div>
  );
}

export const CSS_TEMPORADA = `
@keyframes fctBrillo { to { background-position: -250% 0; } }
@keyframes fctChispa { 0% { opacity: 0; transform: none; } 8% { opacity: 1; } 45% { opacity: 0; transform: translate(var(--dx), var(--dy)); } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)); } }
@keyframes fctBurbuja { from { transform: translateY(0); opacity: .8; } to { transform: translateY(-110cqh); opacity: 0; } }
@keyframes fctFlota { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(calc(-1.4 * var(--u))); } }
@keyframes fctFranja { 0%, 100% { margin-right: 0; } 50% { margin-right: calc(9 * var(--u)); } }
.fct-anio, .fct-svr, .fct-sup { text-align: center; }
.fct-anio .fcpv-safe, .fct-svr .fcpv-safe, .fct-sup .fcpv-safe { align-items: center; }
.fct-anio { background: linear-gradient(#000a1c, #001534 60%, #0a2a63); color: #ffffff; }
.fct-anio .saludo { font-size: calc(4.2 * var(--u)); }
.fct-anio .feliz { font-family: Georgia, "Times New Roman", serif; font-style: italic; font-size: calc(13 * var(--u)); margin-top: calc(3 * var(--u)); }
.fct-anio .anio { font-family: Georgia, "Times New Roman", serif; font-weight: 700; font-size: calc(34 * var(--u)); line-height: 1.1; font-variant-numeric: lining-nums; }
.fct-anio .anio { background: linear-gradient(100deg, #b9882f 20%, #fff3c4 40%, #e8b84b 55%, #b9882f 80%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: fcpRise .75s .38s both, fctBrillo 4s linear infinite; }
.fct-anio .cuenta { font-size: calc(6 * var(--u)); font-weight: 800; margin-top: calc(5 * var(--u)); }
.fct-anio .deseo { font-size: calc(3.6 * var(--u)); line-height: 1.5; margin-top: calc(4 * var(--u)); color: #dbe7ff; }
.fct-anio .fuego { position: absolute; }
.fct-anio .fuego i { position: absolute; width: calc(.8 * var(--u)); height: calc(.8 * var(--u)); background: currentColor; opacity: 0; animation: fctChispa 3.6s ease-out infinite; }
.fct-anio .burbuja { position: absolute; bottom: -2%; border-radius: 50%; background: #ffd777; animation: fctBurbuja linear infinite; }
.fct-svr { background: radial-gradient(circle at 80% 8%, #ffffff 0, #eef4f8 40%, #cfdde8); color: #08214a; }
.fct-svr .sol { position: absolute; width: 60%; aspect-ratio: 1; right: -20%; top: -8%; border-radius: 50%; background: radial-gradient(#ffd98a, #ffd98a00 70%); animation: fctFlota 6s ease-in-out infinite; }
.fct-svr .marca { font-family: Georgia, "Times New Roman", serif; font-size: calc(17 * var(--u)); line-height: 1; }
.fct-svr .sub { font-family: Georgia, "Times New Roman", serif; font-style: italic; font-size: calc(5 * var(--u)); }
.fct-svr .fila { display: flex; justify-content: center; align-items: flex-end; gap: calc(1.2 * var(--u)); width: 100%; margin-top: calc(6 * var(--u)); }
.fct-svr figure, .fct-sup figure { margin: 0; display: flex; flex-direction: column; align-items: center; animation: fcpRise .75s both; }
.fct-svr figure { width: calc(20.4 * var(--u)); }
.fct-svr .foto, .fct-sup .foto { display: flex; align-items: flex-end; justify-content: center; }
.fct-svr .foto img, .fct-sup .foto img { max-width: 100%; max-height: 100%; object-fit: contain; filter: drop-shadow(0 calc(1.6 * var(--u)) calc(1.4 * var(--u)) #00153440); animation: fctFlota 5s ease-in-out infinite; }
.fct-svr figcaption, .fct-sup figcaption { display: flex; flex-direction: column; margin-top: calc(2 * var(--u)); line-height: 1.2; }
.fct-svr figcaption span { font-size: calc(2.5 * var(--u)); min-height: 2.4em; }
.fct-svr figcaption b, .fct-sup figcaption b { font-size: calc(4.8 * var(--u)); font-weight: 900; }
.fct-svr .wa, .fct-sup .wa { margin-top: calc(6 * var(--u)); border-radius: 99px; padding: calc(2.2 * var(--u)) calc(5 * var(--u)); font-size: calc(3.8 * var(--u)); font-weight: 900; }
.fct-svr .wa { background: #08214a; color: #ffffff; }
.fct-sup { background: linear-gradient(160deg, #16294a, #070e1a 70%); color: #ffffff; }
.fct-sup .franja { position: absolute; width: calc(13 * var(--u)); height: 150%; right: 8%; top: -25%; background: #2fe07a; opacity: .15; transform: rotate(35deg); animation: fctFranja 6s ease-in-out infinite; }
.fct-sup .franja.f2 { width: calc(4 * var(--u)); right: 30%; animation-delay: -3s; }
.fct-sup .titulo { font-size: calc(11.6 * var(--u)); line-height: .92; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -.03em; position: relative; }
.fct-sup .titulo span { display: block; color: #2fe07a; }
.fct-sup .sub { font-size: calc(3.5 * var(--u)); margin-top: calc(2 * var(--u)); position: relative; }
.fct-sup .rejilla { display: flex; flex-wrap: wrap; justify-content: center; gap: calc(3 * var(--u)) calc(8 * var(--u)); width: calc(74 * var(--u)); margin-top: calc(4 * var(--u)); position: relative; }
.fct-sup figure { width: calc(32 * var(--u)); }
.fct-sup .foto { height: calc(24 * var(--u)); }
.fct-sup figcaption span { font-size: calc(2.7 * var(--u)); }
.fct-sup .wa { background: #2fe07a; color: #06210f; margin-top: calc(4 * var(--u)); position: relative; }
.fct-sup .legal { font-size: calc(1.9 * var(--u)); color: #9fb0cc; margin-top: calc(2 * var(--u)); }
`;
