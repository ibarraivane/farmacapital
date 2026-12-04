/**
 * Alerta de alergias al recetar.
 * Cruza el texto libre de alergias del expediente con el principio activo y el nombre del
 * medicamento, y con las familias de familiasAlergia.js (penicilinas, cefalosporinas,
 * sulfonamidas, AINEs). Es una red de seguridad clínica; la decisión es de la doctora.
 *
 * nivel "roja": no se receta sin «Recetar de todos modos» (queda alergia_confirmada en el renglón).
 * nivel "precaucion": posible reacción cruzada; aviso ámbar.
 */
import { familiasDeAlergia, familiasDeMedicamento, normalizarTextoAlergia } from "./familiasAlergia";

const IGNORAR = new Set([
  "no", "si", "sí", "na", "n/a", "ninguna", "ninguno", "ningunas", "ningunos",
  "desconoce", "desconocido", "niega", "sin", "alergias", "alergia", "negadas", "negada",
]);

export function tokensAlergia(texto) {
  return String(texto || "")
    .split(/[,;/\n|]+/)
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 3 && !IGNORAR.has(t));
}

function textoMedicamento(med) {
  if (med == null) return "";
  if (typeof med === "string") return med;
  return [med.nombre ?? med.medicamento, med.principio_activo, med.grupo].filter(Boolean).join(" ");
}

const ORDEN = { roja: 2, precaucion: 1 };

/**
 * @param {string} alergiasTexto texto libre de alergias del expediente
 * @param {string|{nombre?:string,medicamento?:string,principio_activo?:string}} medicamento
 * @returns {{ nivel: "roja"|"precaucion"|null, cruces: {token:string, familia:string|null, nivel:string}[], mensaje: string }}
 */
export function evaluarAlergiaMedicamento(alergiasTexto, medicamento) {
  const textoMed = normalizarTextoAlergia(textoMedicamento(medicamento));
  const vacio = { nivel: null, cruces: [], mensaje: "" };
  if (!textoMed) return vacio;

  const famsMed = familiasDeMedicamento(textoMed);
  const cruces = [];

  for (const tokenOriginal of tokensAlergia(alergiasTexto)) {
    const tk = normalizarTextoAlergia(tokenOriginal);
    if (!tk) continue;

    if (textoMed.includes(tk)) {
      cruces.push({ token: tokenOriginal, familia: null, nivel: "roja" });
      continue;
    }
    const primera = textoMed.split(" ")[0] || "";
    if (primera.length >= 4 && tk.includes(primera)) {
      cruces.push({ token: tokenOriginal, familia: null, nivel: "roja" });
      continue;
    }

    for (const alergia of familiasDeAlergia(tk)) {
      for (const fm of famsMed) {
        if (fm.familia.id === alergia.familia.id) {
          const nivel = alergia.porClase
            ? "roja"
            : fm.miembro === alergia.miembro
            ? "roja"
            : alergia.familia.cruzada;
          cruces.push({ token: tokenOriginal, familia: alergia.familia.nombre, nivel });
        } else if (alergia.familia.cruzaCon?.length) {
          const cruz = alergia.familia.cruzaCon.find((c) => c.familia === fm.familia.id);
          if (cruz) cruces.push({ token: tokenOriginal, familia: alergia.familia.nombre, nivel: cruz.nivel, cruzada: fm.familia.nombre });
        }
      }
    }
  }

  if (!cruces.length) return vacio;
  const nivel = cruces.reduce((a, c) => (ORDEN[c.nivel] > ORDEN[a] ? c.nivel : a), "precaucion");
  const unicos = [];
  const vistos = new Set();
  for (const c of cruces) {
    const k = `${c.token}|${c.familia}|${c.nivel}`;
    if (!vistos.has(k)) {
      vistos.add(k);
      unicos.push(c);
    }
  }
  return { nivel, cruces: unicos, mensaje: mensajeAlerta(nivel, unicos) };
}

function mensajeAlerta(nivel, cruces) {
  const delNivel = cruces.filter((c) => c.nivel === nivel);
  const tokens = [...new Set(delNivel.map((c) => c.token))].join(", ");
  const familias = [...new Set(delNivel.map((c) => c.familia).filter(Boolean))];
  const cruzada = delNivel.find((c) => c.cruzada);
  if (nivel === "roja") {
    return familias.length
      ? `ALERGIA: el paciente reportó «${tokens}» (familia de las ${familias.join(", ")}). No recetar sin confirmar.`
      : `ALERGIA: el paciente reportó «${tokens}». No recetar sin confirmar.`;
  }
  if (cruzada) {
    return `Precaución: reportó alergia a «${tokens}»; las ${cruzada.cruzada} pueden dar reacción cruzada.`;
  }
  return `Precaución: reportó «${tokens}»; posible reacción cruzada entre ${familias.join(", ") || "medicamentos de la misma familia"}.`;
}

/**
 * @returns {string[]} tokens de alergia que cruzan con el medicamento (compat. con la API anterior)
 */
export function alergiasQueCruzan(alergiasTexto, medicamento) {
  return [...new Set(evaluarAlergiaMedicamento(alergiasTexto, medicamento).cruces.map((c) => c.token))];
}

export function mensajeAlertaAlergia(cruces) {
  if (!cruces?.length) return "";
  return `Posible alergia: el paciente reportó «${cruces.join(", ")}». Confirma antes de recetar.`;
}

/** Renglones de la receta que siguen con alerta roja sin confirmar. */
export function renglonesConAlergiaSinConfirmar(alergiasTexto, filas) {
  return (Array.isArray(filas) ? filas : []).filter((f) => {
    if (f.alergia_confirmada === true) return false;
    return evaluarAlergiaMedicamento(alergiasTexto, { nombre: f.medicamento, principio_activo: f.principio_activo }).nivel === "roja";
  });
}
