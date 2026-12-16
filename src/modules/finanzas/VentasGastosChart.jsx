import { useMemo, useState } from "react";
import { C_LIGHT } from "../../constants";
import { serieVentasGastos } from "../../lib/finanzasDia";

const GRANOS = [
  { id: "dia", label: "Día", puntos: 30 },
  { id: "semana", label: "Semana", puntos: 16 },
  { id: "mes", label: "Mes", puntos: 12 },
];

const fmtK = (v) => {
  const x = Number(v) || 0;
  if (Math.abs(x) >= 1000) return `$${(x / 1000).toFixed(1)}k`;
  return `$${Math.round(x).toLocaleString("es-MX")}`;
};

function ruta(puntos) {
  return puntos.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
}

/**
 * Ventas (azul) contra gastos (rojo) por día, semana o mes, con la línea del
 * punto de equilibrio (punteada). Arriba de la línea, la farmacia gana dinero.
 */
export default function VentasGastosChart({ idx, hoy, desdeMin, incluirEspeciales, fijosMes, pctTerminal, tasaIsr, eqDia, promDow }) {
  const C = C_LIGHT;
  const [grano, setGrano] = useState("dia");
  const [sel, setSel] = useState(null);
  const g = GRANOS.find((x) => x.id === grano) || GRANOS[0];

  const serie = useMemo(() => serieVentasGastos(idx, {
    grano, hoy, incluirEspeciales, fijosMes, pctTerminal, tasaIsr, eqDia, promDow, puntos: g.puntos, desdeMin,
  }), [idx, grano, hoy, incluirEspeciales, fijosMes, pctTerminal, tasaIsr, eqDia, promDow, g.puntos, desdeMin]);

  const W = 720, H = 240, PL = 46, PR = 12, PT = 12, PB = 28;
  const maxY = Math.max(1, ...serie.flatMap((p) => [p.ventas, p.gastos, p.equilibrio || 0])) * 1.08;
  const x = (i) => PL + (serie.length <= 1 ? 0 : (i * (W - PL - PR)) / (serie.length - 1));
  const y = (v) => PT + (H - PT - PB) * (1 - (Number(v) || 0) / maxY);
  const ventasPts = serie.map((p, i) => [x(i), y(p.ventas)]);
  const gastosPts = serie.map((p, i) => [x(i), y(p.gastos)]);
  const eqPts = serie.every((p) => p.equilibrio != null) ? serie.map((p, i) => [x(i), y(p.equilibrio)]) : null;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => maxY * f);
  const cadaEtiqueta = Math.max(1, Math.ceil(serie.length / 8));
  const punto = sel != null ? serie[sel] : serie[serie.length - 1];
  const totalVentas = serie.reduce((a, p) => a + p.ventas, 0);
  const totalGastos = serie.reduce((a, p) => a + p.gastos, 0);
  const azul = C.blue, rojo = C.red;

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16, marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
        <div style={{ color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 1.5 }}>
          VENTAS CONTRA GASTOS{incluirEspeciales ? " · CON PEDIDOS ESPECIALES" : " · DÍA A DÍA"}
        </div>
        <div role="radiogroup" aria-label="Agrupar por" style={{ display: "flex", gap: 4 }}>
          {GRANOS.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={grano === o.id}
              onClick={() => { setGrano(o.id); setSel(null); }}
              style={{ padding: "4px 10px", borderRadius: 999, fontSize: 11, fontWeight: 700, cursor: "pointer",
                border: `1px solid ${grano === o.id ? azul : C.border}`, background: grano === o.id ? `${azul}14` : C.card,
                color: grano === o.id ? azul : C.textMid }}>
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 11, color: C.textMid, marginBottom: 6 }}>
        <span><span style={{ display: "inline-block", width: 14, height: 3, background: azul, verticalAlign: "middle", marginRight: 4 }} />Ventas</span>
        <span><span style={{ display: "inline-block", width: 14, height: 3, background: rojo, verticalAlign: "middle", marginRight: 4 }} />Gastos (costo + fijos + terminal + ISR)</span>
        {eqPts && <span><span style={{ display: "inline-block", width: 14, borderTop: `2px dashed ${C.textMid}`, verticalAlign: "middle", marginRight: 4 }} />Piso (punto de equilibrio)</span>}
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", display: "block" }} role="img"
        aria-label={`Ventas ${fmtK(totalVentas)} contra gastos ${fmtK(totalGastos)} en el periodo`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke={C.border} strokeWidth="1" />
            <text x={PL - 6} y={y(t) + 3} textAnchor="end" fontSize="10" fill={C.textDim}>{fmtK(t)}</text>
          </g>
        ))}
        {serie.map((p, i) => (i % cadaEtiqueta === 0 || i === serie.length - 1) ? (
          <text key={p.desde} x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill={C.textDim}>{p.label}</text>
        ) : null)}
        {eqPts && <path d={ruta(eqPts)} fill="none" stroke={C.textMid} strokeWidth="1.5" strokeDasharray="5 4" />}
        <path d={ruta(gastosPts)} fill="none" stroke={rojo} strokeWidth="2" strokeLinejoin="round" />
        <path d={ruta(ventasPts)} fill="none" stroke={azul} strokeWidth="2.5" strokeLinejoin="round" />
        {serie.map((p, i) => (
          <g key={`pt-${p.desde}`}>
            <circle cx={x(i)} cy={y(p.ventas)} r={sel === i ? 4.5 : 3} fill={p.ventas >= p.gastos ? C.green : azul} />
            <circle cx={x(i)} cy={y(p.gastos)} r={sel === i ? 4 : 2.5} fill={rojo} />
            <rect x={x(i) - (W - PL - PR) / Math.max(1, serie.length) / 2} y={PT}
              width={(W - PL - PR) / Math.max(1, serie.length)} height={H - PT - PB}
              fill="transparent" style={{ cursor: "pointer" }}
              onMouseEnter={() => setSel(i)} onClick={() => setSel(i)}>
              <title>{`${p.label}: ventas ${fmtK(p.ventas)}, gastos ${fmtK(p.gastos)}`}</title>
            </rect>
          </g>
        ))}
      </svg>

      {punto && (
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 12, marginTop: 6, color: C.textMid }}>
          <span style={{ fontWeight: 700, color: C.text }}>{grano === "dia" ? punto.label : `${punto.label} (${punto.dias} días)`}</span>
          <span>Ventas <strong style={{ color: azul }}>{fmtK(punto.ventas)}</strong></span>
          <span>Gastos <strong style={{ color: rojo }}>{fmtK(punto.gastos)}</strong></span>
          <span>{punto.ganancia >= 0 ? "Ganancia" : "Pérdida"} <strong style={{ color: punto.ganancia >= 0 ? C.green : C.red }}>{fmtK(Math.abs(punto.ganancia))}</strong></span>
          {punto.equilibrio != null && <span>Piso <strong style={{ color: C.text }}>{fmtK(punto.equilibrio)}</strong></span>}
        </div>
      )}
      <div style={{ marginTop: 6, fontSize: 10, color: C.textDim, lineHeight: 1.5 }}>
        Por día, los gastos fijos se reparten parejo; por semana y mes se usan los gastos registrados.
        El piso es lo mínimo para salir tablas: incluye el sueldo del doctor y la comisión de terminal, y se
        reparte por día de la semana como vendes normalmente (el lunes pide más, el jueves menos).
      </div>
    </div>
  );
}
