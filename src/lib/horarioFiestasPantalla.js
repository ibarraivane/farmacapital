/**
 * Horario especial de fiestas en la pantalla del cliente.
 * Solo estos cuatro días: el resto del año la pantalla no inventa un horario.
 */

export const HORARIOS_FIESTAS = [
  { fecha: "2026-12-24", dia: "24 de diciembre", abre: "10:00", cierra: "22:00" },
  { fecha: "2026-12-25", dia: "25 de diciembre", abre: "11:00", cierra: "19:00" },
  { fecha: "2026-12-31", dia: "31 de diciembre", abre: "10:00", cierra: "20:00" },
  { fecha: "2027-01-01", dia: "1 de enero", abre: "11:00", cierra: "19:00" },
];

const PRIMERA = HORARIOS_FIESTAS[0].fecha;
const ULTIMA = HORARIOS_FIESTAS[HORARIOS_FIESTAS.length - 1].fecha;

function isoMasUnDia(iso) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return dt.toISOString().slice(0, 10);
}

export function textoHorarioFiesta(fila) {
  if (!fila) return "";
  return `${fila.abre} a ${fila.cierra}`;
}

/** Horario que debe verse en la tienda: el de fiestas si hoy es uno de esos días. */
export function horarioAtencionTienda(hoyISO, regular = { apertura: "8:00", cierre: "22:30" }) {
  const aviso = avisoHorarioFiestas(hoyISO);
  const hoy = aviso?.hoy || null;
  const abre = hoy ? hoy.abre : regular.apertura;
  const cierra = hoy ? hoy.cierra : regular.cierre;
  return {
    abre,
    cierra,
    especial: Boolean(hoy),
    aviso,
    textoCorto: `${abre}–${cierra}`,
    textoLargo: `${abre} a ${cierra}`,
  };
}

/** Aviso visible del 24 de diciembre al 1 de enero. Fuera de esas fechas, null. */
export function avisoHorarioFiestas(hoyISO) {
  const hoy = String(hoyISO || "").slice(0, 10);
  if (!hoy || hoy < PRIMERA || hoy > ULTIMA) return null;
  const manana = isoMasUnDia(hoy);
  const dias = HORARIOS_FIESTAS.map((fila) => {
    let cuando = fila.dia;
    if (fila.fecha === hoy) cuando = "Hoy";
    else if (fila.fecha === manana) cuando = "Mañana";
    return {
      ...fila,
      cuando,
      horario: textoHorarioFiesta(fila),
      esHoy: fila.fecha === hoy,
    };
  });
  return {
    hoy: dias.find((d) => d.esHoy) || null,
    dias,
  };
}
