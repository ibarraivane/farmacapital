import React, { useEffect, useState } from "react";

/** Anuncios de Año Nuevo, SVR y Suplementos (diseño vertical, medidas en --u). Sin precios: se pregunta en mostrador. */

const foto = (n) => `/pantalla/productos/${n}.webp`;
const lista = (pares) => pares.map(([img, nombre]) => ({ img, nombre }));

export const SVR = [
  lista([["svr-gel", "Sebiaclear Gel Moussant"], ["svr-flash", "Sebiaclear Ampoule Flash"], ["svr-serum", "Sebiaclear Sérum"], ["svr-sun", "Sun Secure Blur SPF50+"], ["svr-physio", "Physiopure Gelée"]]),
  lista([["svr-b3", "Ampoule B3 Hydra"], ["svr-c", "Ampoule C Anti-Ox"], ["svr-hyalu", "Hyalu Biotic"], ["svr-topialyse", "Topialyse Gel Lavant"]]),
];
export const SUPLEMENTOS = [
  lista([["gold", "Gold Standard Chocolate"], ["iso100", "ISO 100 Brownie"], ["iso-vainilla", "Isopure Vainilla"], ["mass-choco", "Serious Mass Chocolate"], ["gold-vainilla", "Gold Standard Vainilla"], ["iso100-fruity", "ISO 100 Fruity Pebbles"]]),
  lista([["creatina", "Creatina 300 g"], ["nitraflex", "Nitraflex Chews"], ["xquizo", "Xquizofrenik"], ["creatina-1kg", "Creatina 1 kg"], ["iso-choco", "Isopure Chocolate"], ["mass-vainilla", "Serious Mass Vainilla"]]),
  lista([["omega", "Omega-3"], ["magnesio", "Glicinato de Magnesio"], ["ashwagandha", "Ashwagandha"], ["melatonina", "Melatonina"], ["berberina", "Berberina"]]),
];

/** Lo que falta para las 00:00 del 1 de enero en Ciudad de México (UTC-6, sin horario de verano). */
export function cuentaAnioNuevo(ahora) {
  const local = new Date(ahora - 6 * 3600e3);
  const anio = local.getUTCMonth() === 0 ? local.getUTCFullYear() : local.getUTCFullYear() + 1;
  const s = Math.max(0, Math.ceil((Date.UTC(anio, 0, 1, 6) - ahora) / 1000));
  return { anio, llego: s === 0, partes: [[Math.floor(s / 86400), "días"], [Math.floor(s / 3600) % 24, "horas"], [Math.floor(s / 60) % 60, "min"], [s % 60, "seg"]] };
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

export function PiezaAnioNuevo() {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const { anio, llego, partes } = cuentaAnioNuevo(ahora);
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
        <div className="saludo a1">{llego ? "FarmaCapital te desea" : "Gracias por acompañarnos"}</div>
        <div className="feliz a2">{llego ? "¡Feliz Año!" : "Despidamos juntos"}</div>
        <div className="anio a3">{llego ? anio : anio - 1}</div>
        {llego ? null : (
          <div className="reloj a4">
            {partes.map(([n, nombre]) => (
              <div key={nombre}><b>{String(n).padStart(2, "0")}</b><span>{nombre}</span></div>
            ))}
          </div>
        )}
        <div className="deseo a4">{llego ? "Que este año venga lleno de salud" : "Que cierres el año con mucha salud,"}<br />{llego ? "para ti y tu familia." : "junto a tu familia."}</div>
      </div>
    </div>
  );
}

/** Repisa que no para de pasar: la lista va dos veces para que el ciclo no tenga corte. */
function Repisa({ productos, seg, derecha }) {
  return (
    <div className="repisa">
      <div className="cinta" style={{ animationDuration: `${seg}s`, animationDirection: derecha ? "reverse" : "normal" }}>
        {[...productos, ...productos].map((p, k) => (
          <figure key={k}>
            <div className="foto"><img src={foto(p.img)} alt="" style={{ animationDelay: `${-(k % productos.length) * 0.7}s` }} /></div>
            <figcaption>{p.nombre}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export function PiezaSVR() {
  return (
    <div className="fcpv-pieza fct-svr">
      <i className="sol" />
      <div className="fcpv-safe">
        <div className="marca a1">SVR</div>
        <div className="sub a2">Dermocosmética francesa</div>
        <div className="repisas a3">
          <Repisa productos={SVR[0]} seg={17} />
          <Repisa productos={SVR[1]} seg={15} derecha />
        </div>
        <div className="wa a4">Pregunta en mostrador</div>
        <div className="legal">o por WhatsApp 55 6253 0631</div>
      </div>
    </div>
  );
}

export function PiezaSuplementos() {
  return (
    <div className="fcpv-pieza fct-sup">
      <i className="franja f1" /><i className="franja f2" />
      <div className="fcpv-safe">
        <div className="titulo a1">Suplementos<span>año nuevo</span></div>
        <div className="repisas a3">
          <Repisa productos={SUPLEMENTOS[0]} seg={18} />
          <Repisa productos={SUPLEMENTOS[1]} seg={16} derecha />
          <Repisa productos={SUPLEMENTOS[2]} seg={17} />
        </div>
        <div className="wa a4">¿Cuál va contigo? Pregúntanos</div>
        <div className="legal">WhatsApp 55 6253 0631. Estos productos no son medicamentos.</div>
      </div>
    </div>
  );
}

export const CSS_TEMPORADA = `
@keyframes fctBrillo { to { background-position: -250% 0; } }
@keyframes fctChispa { 0% { opacity: 0; transform: none; } 8% { opacity: 1; } 45% { opacity: 0; transform: translate(var(--dx), var(--dy)); } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)); } }
@keyframes fctBurbuja { from { transform: translateY(0); opacity: .8; } to { transform: translateY(-110cqh); opacity: 0; } }
@keyframes fctFlota { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(calc(-1.4 * var(--u))); } }
@keyframes fctCinta { from { transform: translateX(0); } to { transform: translateX(-50%); } }
@keyframes fctFranja { 0%, 100% { margin-right: 0; } 50% { margin-right: calc(9 * var(--u)); } }
.fct-anio, .fct-svr, .fct-sup { text-align: center; }
.fct-anio .fcpv-safe, .fct-svr .fcpv-safe, .fct-sup .fcpv-safe { align-items: center; }
.fct-anio { background: linear-gradient(#000a1c, #001534 60%, #0a2a63); color: #ffffff; }
.fct-anio .saludo { font-size: calc(4.2 * var(--u)); }
.fct-anio .feliz { font-family: Georgia, "Times New Roman", serif; font-style: italic; font-size: calc(13 * var(--u)); margin-top: calc(3 * var(--u)); }
.fct-anio .anio { font-family: Georgia, "Times New Roman", serif; font-weight: 700; font-size: calc(34 * var(--u)); line-height: 1.1; font-variant-numeric: lining-nums; }
.fct-anio .anio { background: linear-gradient(100deg, #b9882f 20%, #fff3c4 40%, #e8b84b 55%, #b9882f 80%); background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: fcpRise .75s .38s both, fctBrillo 4s linear infinite; }
.fct-anio .reloj { display: flex; gap: calc(2 * var(--u)); margin-top: calc(5 * var(--u)); font-variant-numeric: tabular-nums; }
.fct-anio .reloj div { width: calc(18 * var(--u)); padding: calc(2 * var(--u)) 0; border-radius: calc(2.4 * var(--u)); background: #ffffff14; border: calc(.3 * var(--u)) solid #e8b84b; display: flex; flex-direction: column; }
.fct-anio .reloj b { font-size: calc(9 * var(--u)); font-weight: 900; line-height: 1; }
.fct-anio .reloj span { font-size: calc(2.6 * var(--u)); color: #ffd777; margin-top: calc(.8 * var(--u)); }
.fct-anio .deseo { font-size: calc(3.6 * var(--u)); line-height: 1.5; margin-top: calc(4 * var(--u)); color: #dbe7ff; }
.fct-anio .fuego { position: absolute; }
.fct-anio .fuego i { position: absolute; width: calc(.8 * var(--u)); height: calc(.8 * var(--u)); background: currentColor; opacity: 0; animation: fctChispa 3.6s ease-out infinite; }
.fct-anio .burbuja { position: absolute; bottom: -2%; border-radius: 50%; background: #ffd777; animation: fctBurbuja linear infinite; }
.fct-svr { background: radial-gradient(circle at 80% 8%, #ffffff 0, #eef4f8 40%, #cfdde8); color: #08214a; }
.fct-svr .sol { position: absolute; width: 60%; aspect-ratio: 1; right: -20%; top: -8%; border-radius: 50%; background: radial-gradient(#ffd98a, #ffd98a00 70%); animation: fctFlota 6s ease-in-out infinite; }
.fct-svr .marca { font-family: Georgia, "Times New Roman", serif; font-size: calc(17 * var(--u)); line-height: 1; }
.fct-svr .sub { font-family: Georgia, "Times New Roman", serif; font-style: italic; font-size: calc(5 * var(--u)); }
.fct-svr .repisas, .fct-sup .repisas { width: 100cqw; display: flex; flex-direction: column; position: relative; margin-top: calc(3 * var(--u)); }
.repisa { overflow: hidden; padding: calc(1.6 * var(--u)) 0 0; }
.repisa .cinta { display: flex; width: max-content; animation: fctCinta linear infinite; }
.repisa figure { margin: 0; width: calc(29 * var(--u)); display: flex; flex-direction: column; align-items: center; }
.repisa .foto { display: flex; align-items: flex-end; justify-content: center; width: 80%; }
.repisa .foto img { max-width: 100%; max-height: 100%; object-fit: contain; filter: drop-shadow(0 calc(1.6 * var(--u)) calc(1.4 * var(--u)) #00153440); animation: fctFlota 3.2s ease-in-out infinite; }
.repisa figcaption { font-size: calc(2.3 * var(--u)); font-weight: 700; margin-top: calc(1.4 * var(--u)); white-space: nowrap; }
.fct-svr .repisa .foto { height: calc(33 * var(--u)); }
.fct-sup .repisa .foto { height: calc(21 * var(--u)); }
.fct-svr .wa, .fct-sup .wa { margin-top: calc(4 * var(--u)); border-radius: 99px; padding: calc(2.2 * var(--u)) calc(5 * var(--u)); font-size: calc(3.8 * var(--u)); font-weight: 900; position: relative; animation: fcpRise .75s .54s both, fcpLatido 2.4s 1.4s ease-in-out infinite; }
.fct-svr .wa { background: #08214a; color: #ffffff; }
.fct-sup { background: linear-gradient(160deg, #16294a, #070e1a 70%); color: #ffffff; }
.fct-sup .franja { position: absolute; width: calc(13 * var(--u)); height: 150%; right: 8%; top: -25%; background: #2fe07a; opacity: .15; transform: rotate(35deg); animation: fctFranja 6s ease-in-out infinite; }
.fct-sup .franja.f2 { width: calc(4 * var(--u)); right: 30%; animation-delay: -3s; }
.fct-sup .titulo { font-size: calc(11.6 * var(--u)); line-height: .92; font-weight: 900; font-style: italic; text-transform: uppercase; letter-spacing: -.03em; position: relative; }
.fct-sup .titulo span { display: block; color: #2fe07a; }
.fct-sup .wa { background: #2fe07a; color: #06210f; }
.fct-sup .legal, .fct-svr .legal { font-size: calc(2 * var(--u)); margin-top: calc(1.8 * var(--u)); position: relative; }
.fct-sup .legal { color: #9fb0cc; }
`;
