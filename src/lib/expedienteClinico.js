/**
 * Lógica pura de la página «Expediente · página completa».
 * Entra el JSON de medico_expediente_completo y sale lo que pintan las tarjetas,
 * los indicadores, los medicamentos en uso y las gráficas.
 */
import {
  calcIMC,
  parseNumeroClinico,
  parseSignosVitales,
  parseTensionArterial,
  puntosDesdeCitas,
} from "./evolucionClinica";
import { duracionEnDias } from "../utils/recetaPosologia";
import { familiasDeAlergia, normalizarTextoAlergia } from "../utils/familiasAlergia";
import { tokensAlergia } from "../utils/alergiaAlerta";

export const PAGINA_HISTORIAL = 10;

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const ESTADOS_CONSULTA = new Set(["completada", "en_consulta", "pagada"]);

export function parseJson(raw, vacio) {
  if (raw == null || raw === "") return vacio;
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw);
    } catch {
      return vacio;
    }
  }
  return raw;
}

export function parseObj(raw) {
  const o = parseJson(raw, {});
  return o && typeof o === "object" && !Array.isArray(o) ? o : {};
}

export function parseArr(raw) {
  const a = parseJson(raw, []);
  return Array.isArray(a) ? a : [];
}

/** YYYY-MM-DD de hoy en hora de México. */
export function hoyMexico(ahora = new Date()) {
  return fechaMexico(ahora);
}

export function fechaMexico(valor) {
  if (!valor) return "";
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  const d = valor instanceof Date ? valor : new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function sumarDias(ymd, dias) {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + Number(dias));
  return d.toISOString().slice(0, 10);
}

/** «4 dic 2026». */
export function fechaLarga(ymd) {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return "—";
  return `${Number(m[3])} ${MESES[Number(m[2]) - 1]} ${m[1]}`;
}

/** «dic 2025». */
export function mesAnio(ymd) {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})/);
  if (!m) return "";
  return `${MESES[Number(m[2]) - 1]} ${m[1]}`;
}

export function edadDesdeNacimiento(nacimiento, hoy = hoyMexico()) {
  const n = String(nacimiento || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  const h = String(hoy || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!n || !h) return null;
  let edad = Number(h[1]) - Number(n[1]);
  if (Number(h[2]) < Number(n[2]) || (Number(h[2]) === Number(n[2]) && Number(h[3]) < Number(n[3]))) edad -= 1;
  return edad >= 0 && edad < 130 ? edad : null;
}

/** Edad calculada de la fecha de nacimiento; si no hay, la última edad anotada en una consulta. */
export function edadPaciente(paciente, citas, hoy = hoyMexico()) {
  const calculada = edadDesdeNacimiento(paciente?.fecha_nacimiento, hoy);
  if (calculada != null) return calculada;
  for (const c of citas || []) {
    const e = parseNumeroClinico(parseObj(c.expediente_json).edad);
    if (e != null && e > 0) return Math.round(e);
  }
  return null;
}

export function sexoPaciente(paciente, citas) {
  if (paciente?.sexo) return paciente.sexo;
  for (const c of citas || []) {
    const s = parseObj(c.expediente_json).sexo;
    if (s) return s;
  }
  return "";
}

/** Alergias y antecedentes: la ficha manda; si falta, la última nota de consulta que los trae. */
export function textoClinico(paciente, citas, campo) {
  const f = String(paciente?.[campo] || "").trim();
  if (f) return f;
  for (const c of citas || []) {
    const v = String(parseObj(c.expediente_json)[campo] || "").trim();
    if (v) return v;
  }
  return "";
}

export function esConsulta(c) {
  if (!c) return false;
  if (ESTADOS_CONSULTA.has(String(c.estado || ""))) return true;
  return Boolean(String(c.diagnostico || "").trim()) || Boolean(c.consulta_fin_at);
}

export function citasConsulta(citas) {
  return (citas || []).filter(esConsulta);
}

export function pacienteDesde(citas) {
  const fechas = (citas || []).map((c) => c.fecha).filter(Boolean).sort();
  return fechas.length ? mesAnio(fechas[0]) : "";
}

export function minutosConsulta(c) {
  const s = Number(c?.duracion_consulta_segundos);
  if (!Number.isFinite(s) || s <= 0) return null;
  return Math.max(1, Math.round(s / 60));
}

export const ETIQUETA_ESTADO = {
  completada: "COMPLETADA",
  pagada: "PAGADA",
  en_consulta: "EN CONSULTA",
  confirmada: "CONFIRMADA",
  agendada: "AGENDADA",
  no_asistio: "NO ASISTIÓ",
};

export function insigniaEstado(c) {
  const base = ETIQUETA_ESTADO[String(c?.estado || "")] || String(c?.estado || "").toUpperCase();
  const min = minutosConsulta(c);
  return min ? `${base} · ${min} min` : base;
}

/** Chips de signos vitales con la marca de fuera de rango. */
export function chipsSignos(sv) {
  const v = parseSignosVitales(sv) || {};
  const chips = [];
  const ta = parseTensionArterial(v.ta);
  if (ta) chips.push({ clave: "ta", etiqueta: "TA", valor: ta.texto, fuera: ta.sis >= 130 || ta.dia >= 85 });
  const fc = parseNumeroClinico(v.fc);
  if (fc != null) chips.push({ clave: "fc", etiqueta: "FC", valor: `${fc} lpm`, fuera: false });
  const temp = parseNumeroClinico(v.temp);
  if (temp != null) chips.push({ clave: "temp", etiqueta: "Temp", valor: `${temp} °C`, fuera: temp >= 37.5 });
  const sat = parseNumeroClinico(v.sat);
  if (sat != null) chips.push({ clave: "sat", etiqueta: "SpO₂", valor: `${sat} %`, fuera: sat < 94 });
  const peso = parseNumeroClinico(v.peso);
  if (peso != null) chips.push({ clave: "peso", etiqueta: "Peso", valor: `${peso} kg`, fuera: false });
  const talla = parseNumeroClinico(v.talla);
  if (talla != null) chips.push({ clave: "talla", etiqueta: "Talla", valor: `${talla} cm`, fuera: false });
  const glu = parseNumeroClinico(v.glucosa ?? v.glu);
  if (glu != null) chips.push({ clave: "glucosa", etiqueta: "Glucosa", valor: `${glu} mg/dL`, fuera: false });
  return chips;
}

export function nombreMedicamento(m) {
  return String(m?.medicamento || m?.nombre || "").trim();
}

export function mediosDeReceta(receta) {
  return parseArr(receta?.medicamentos).filter((m) => nombreMedicamento(m));
}

function normaliza(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function esTratamientoContinuo(duracion) {
  return /continu/.test(normaliza(duracion));
}

/** Frecuencia legible de un renglón: la que anotó la doctora, o la dosis si no hay. */
export function frecuenciaMedicamento(m) {
  const frec = String(m?.frecuencia || "").trim();
  const dosis = String(m?.dosis || "").trim();
  if (dosis && frec) return `${dosis} · ${frec}`;
  return frec || dosis || "";
}

/**
 * Medicamentos en uso: tratamiento continuo, o fecha de la receta + duración llega a hoy o después.
 * Lo que la doctora anote en antecedentes no entra aquí (solo salen de recetas).
 */
export function medicamentosEnUso(recetas, hoy = hoyMexico()) {
  const ordenadas = [...(recetas || [])].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  const vistos = new Set();
  const salida = [];
  for (const r of ordenadas) {
    const desde = fechaMexico(r.created_at);
    if (!desde) continue;
    for (const m of mediosDeReceta(r)) {
      const nombre = nombreMedicamento(m);
      const clave = normaliza(nombre);
      if (vistos.has(clave)) continue;
      const continuo = esTratamientoContinuo(m.duracion);
      const dias = continuo ? null : duracionEnDias(m.duracion);
      if (!continuo && dias == null) continue;
      const hasta = continuo ? null : sumarDias(desde, dias);
      if (!continuo && hasta < hoy) continue;
      vistos.add(clave);
      salida.push({ nombre, frecuencia: frecuenciaMedicamento(m), desde, hasta, continuo, folio: r.folio || "" });
    }
  }
  return salida;
}

/** Una tarjeta por consulta: cita + sus recetas + sus cargos. */
export function armarHistorial(data) {
  const recetas = Array.isArray(data?.recetas) ? data.recetas : [];
  const cargos = Array.isArray(data?.cargos) ? data.cargos : [];
  return citasConsulta(data?.citas)
    .slice()
    .sort((a, b) => `${b.fecha || ""}T${b.hora || ""}`.localeCompare(`${a.fecha || ""}T${a.hora || ""}`))
    .map((cita) => {
      const recetasCita = recetas.filter((r) => Number(r.cita_id) === Number(cita.id));
      let meds = recetasCita.flatMap((r) => mediosDeReceta(r));
      if (!meds.length) meds = parseArr(cita.medicamentos_prescritos).filter((m) => nombreMedicamento(m));
      return {
        cita,
        recetas: recetasCita,
        medicamentos: meds,
        cargos: cargos.filter((g) => Number(g.cita_id) === Number(cita.id)),
      };
    });
}

export const FILTROS_HISTORIAL = [
  { id: "todo", etiqueta: "Todo" },
  { id: "consultas", etiqueta: "Consultas" },
  { id: "recetas", etiqueta: "Recetas" },
  { id: "procedimientos", etiqueta: "Procedimientos" },
];

export function filtrarHistorial(items, filtro) {
  if (filtro === "recetas") return items.filter((i) => i.recetas.length > 0 || i.medicamentos.length > 0);
  if (filtro === "procedimientos") return items.filter((i) => i.cargos.length > 0);
  return items;
}

export function visibles(items, paginas = 1, porPagina = PAGINA_HISTORIAL) {
  return items.slice(0, Math.max(1, paginas) * porPagina);
}

/** Próximo seguimiento: el de la cita más reciente cuya fecha sigue en el futuro. */
export function proximoSeguimiento(citas, hoy = hoyMexico()) {
  const candidatas = (citas || [])
    .filter((c) => c.seguimiento_fecha && String(c.seguimiento_fecha).slice(0, 10) >= hoy)
    .sort((a, b) => `${b.fecha || ""}T${b.hora || ""}`.localeCompare(`${a.fecha || ""}T${a.hora || ""}`));
  const c = candidatas[0];
  if (!c) return null;
  const fecha = String(c.seguimiento_fecha).slice(0, 10);
  const agendada = (citas || []).some((x) => x.id !== c.id && String(x.fecha || "").slice(0, 10) === fecha);
  return { fecha, nota: String(c.seguimiento_nota || "").trim(), sinCita: !agendada };
}

export function indicadores(data, hoy = hoyMexico()) {
  const consultas = citasConsulta(data?.citas).sort((a, b) => `${a.fecha}T${a.hora || ""}`.localeCompare(`${b.fecha}T${b.hora || ""}`));
  const recetas = Array.isArray(data?.recetas) ? data.recetas : [];
  const ultima = consultas[consultas.length - 1] || null;
  return {
    consultas: { total: consultas.length, desde: consultas[0]?.fecha || "" },
    ultima: ultima ? { fecha: ultima.fecha, diagnostico: String(ultima.diagnostico || "").trim() } : null,
    seguimiento: proximoSeguimiento(data?.citas, hoy),
    recetas: {
      total: recetas.length,
      medicamentos: recetas.reduce((n, r) => n + mediosDeReceta(r).length, 0),
    },
  };
}

/** Citas con signos para las gráficas (viejo → nuevo). */
export function serieSignos(citas) {
  return puntosDesdeCitas(citasConsulta(citas));
}

export function resumenSignos(puntos, citas) {
  const conTA = puntos.filter((p) => p.sis != null && p.dia != null);
  const ultimaTA = conTA[conTA.length - 1] || null;
  const conPeso = puntos.filter((p) => p.peso != null);
  const ultimoPeso = conPeso[conPeso.length - 1] || null;
  const primerPeso = conPeso[0] || null;
  const cambioPeso = conPeso.length >= 2 ? Math.round((ultimoPeso.peso - primerPeso.peso) * 10) / 10 : null;
  const ultimo = (clave) => {
    for (let i = puntos.length - 1; i >= 0; i -= 1) if (puntos[i][clave] != null) return puntos[i][clave];
    return null;
  };
  let glucosa = null;
  const ordenadas = citasConsulta(citas).sort((a, b) => `${b.fecha}T${b.hora || ""}`.localeCompare(`${a.fecha}T${a.hora || ""}`));
  for (const c of ordenadas) {
    const sv = parseSignosVitales(c.signos_vitales) || {};
    const g = parseNumeroClinico(sv.glucosa ?? sv.glu);
    if (g != null) {
      glucosa = g;
      break;
    }
  }
  return {
    ta: {
      puntos: conTA,
      ultima: ultimaTA,
      arriba: ultimaTA ? ultimaTA.sis > 120 || ultimaTA.dia > 80 : false,
      grafica: conTA.length >= 2,
    },
    peso: {
      puntos: conPeso,
      ultimo: ultimoPeso,
      cambio: cambioPeso,
      grafica: conPeso.length >= 2,
    },
    otros: {
      temp: ultimo("temp"),
      sat: ultimo("sat"),
      fc: ultimo("fc"),
      glucosa,
    },
    totalConSignos: puntos.length,
  };
}

/** Talla más reciente medida (cm) e IMC con ella y el último peso. */
export function tallaEImc(puntos) {
  let talla = null;
  let peso = null;
  for (let i = puntos.length - 1; i >= 0; i -= 1) {
    if (talla == null && puntos[i].talla != null) talla = puntos[i].talla;
    if (peso == null && puntos[i].peso != null) peso = puntos[i].peso;
  }
  return { talla, peso, imc: calcIMC(peso, talla) };
}

function listaY(items) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

/**
 * Qué más avisa con las alergias escritas: «Avisa también con amoxicilina y cefalosporinas».
 * Sale de familiasAlergia.js; no inventa nada que no esté en las familias.
 */
export function familiasQueAvisan(alergiasTexto) {
  const lineas = [];
  for (const original of tokensAlergia(alergiasTexto)) {
    const tk = normalizarTextoAlergia(original);
    const hits = familiasDeAlergia(tk);
    for (const h of hits) {
      const f = h.familia;
      const cruzan = (f.cruzaCon || []).map((c) => c.familia);
      const otros = f.miembros.filter((m) => m !== h.miembro && !tk.includes(m)).slice(0, cruzan.length ? 1 : 2);
      const nombres = [...otros, ...cruzan];
      if (!nombres.length) continue;
      lineas.push({ alergia: original, familia: f.nombre, texto: `Avisa también con ${listaY(nombres)}` });
    }
  }
  const vistos = new Set();
  return lineas.filter((l) => (vistos.has(l.texto) ? false : (vistos.add(l.texto), true)));
}
