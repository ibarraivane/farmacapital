import { fmtFechaCorta } from "../../../lib/evolucionClinica";

const AZUL = "#1E3ABA";
const NEGRO = "#0f172a";
const GRIS = "#64748b";

function escala(valores, extra = []) {
  const todos = [...valores, ...extra];
  let min = Math.min(...todos);
  let max = Math.max(...todos);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const holgura = (max - min) * 0.12;
  return { min: min - holgura, max: max + holgura };
}

function fechaEje(p) {
  return fmtFechaCorta(p.fecha).slice(0, 5);
}

const W = 340;
const H = 150;
const PAD = { l: 30, r: 10, t: 10, b: 22 };

function Eje({ puntos, xAt }) {
  const paso = Math.max(1, Math.ceil(puntos.length / 5));
  return puntos.map((p, i) =>
    i % paso === 0 || i === puntos.length - 1 ? (
      <text key={`${p.id}-${i}`} x={xAt(i)} y={H - 6} fontSize="9.5" fill={GRIS} textAnchor="middle">
        {fechaEje(p)}
      </text>
    ) : null
  );
}

/** Presión arterial: sistólica sólida azul, diastólica punteada negra, referencias 120 y 80 punteadas. */
export function GraficaTA({ puntos }) {
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const { min, max } = escala([...puntos.map((p) => p.sis), ...puntos.map((p) => p.dia)], [120, 80]);
  const xAt = (i) => PAD.l + (puntos.length <= 1 ? innerW / 2 : (i / (puntos.length - 1)) * innerW);
  const yAt = (v) => PAD.t + ((max - v) / (max - min)) * innerH;
  const linea = (clave) => puntos.map((p, i) => `${xAt(i)},${yAt(p[clave])}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Presión arterial en el tiempo" data-testid="grafica-ta" style={{ display: "block", maxWidth: "100%" }}>
      {[120, 80].map((ref) => (
        <g key={ref}>
          <line x1={PAD.l} x2={W - PAD.r} y1={yAt(ref)} y2={yAt(ref)} stroke={GRIS} strokeWidth="1" strokeDasharray="2 3" data-testid={`ref-${ref}`} />
          <text x={PAD.l - 4} y={yAt(ref) + 3} fontSize="9.5" fill={GRIS} textAnchor="end">{ref}</text>
        </g>
      ))}
      <polyline points={linea("sis")} fill="none" stroke={AZUL} strokeWidth="2.4" strokeLinejoin="round" data-testid="linea-sistolica" />
      <polyline points={linea("dia")} fill="none" stroke={NEGRO} strokeWidth="2" strokeDasharray="1.5 4" strokeLinecap="round" data-testid="linea-diastolica" />
      {puntos.map((p, i) => (
        <g key={`${p.id}-${i}`}>
          <circle cx={xAt(i)} cy={yAt(p.sis)} r="3.4" fill={AZUL} />
          <circle cx={xAt(i)} cy={yAt(p.dia)} r="3" fill="#fff" stroke={NEGRO} strokeWidth="1.5" />
        </g>
      ))}
      <Eje puntos={puntos} xAt={xAt} />
    </svg>
  );
}

export function GraficaPeso({ puntos }) {
  const innerW = W - PAD.l - PAD.r;
  const HP = 130;
  const innerH = HP - PAD.t - PAD.b;
  const { min, max } = escala(puntos.map((p) => p.peso));
  const xAt = (i) => PAD.l + (puntos.length <= 1 ? innerW / 2 : (i / (puntos.length - 1)) * innerW);
  const yAt = (v) => PAD.t + ((max - v) / (max - min)) * innerH;
  return (
    <svg viewBox={`0 0 ${W} ${HP}`} width="100%" role="img" aria-label="Peso en el tiempo" data-testid="grafica-peso" style={{ display: "block", maxWidth: "100%" }}>
      <polyline points={puntos.map((p, i) => `${xAt(i)},${yAt(p.peso)}`).join(" ")} fill="none" stroke={AZUL} strokeWidth="2.4" strokeLinejoin="round" />
      {puntos.map((p, i) => (
        <g key={`${p.id}-${i}`}>
          <circle cx={xAt(i)} cy={yAt(p.peso)} r="3.4" fill={AZUL} />
        </g>
      ))}
      <text x={PAD.l - 4} y={yAt(Math.max(...puntos.map((p) => p.peso))) + 3} fontSize="9.5" fill={GRIS} textAnchor="end">
        {Math.round(Math.max(...puntos.map((p) => p.peso)) * 10) / 10}
      </text>
      <text x={PAD.l - 4} y={yAt(Math.min(...puntos.map((p) => p.peso))) + 3} fontSize="9.5" fill={GRIS} textAnchor="end">
        {Math.round(Math.min(...puntos.map((p) => p.peso)) * 10) / 10}
      </text>
      {puntos.map((p, i) => {
        const paso = Math.max(1, Math.ceil(puntos.length / 5));
        return i % paso === 0 || i === puntos.length - 1 ? (
          <text key={`f-${p.id}-${i}`} x={xAt(i)} y={HP - 6} fontSize="9.5" fill={GRIS} textAnchor="middle">
            {fechaEje(p)}
          </text>
        ) : null;
      })}
    </svg>
  );
}
