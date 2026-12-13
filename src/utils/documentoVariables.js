/** Variables que una plantilla puede usar. El SQL valida la misma lista. */

const RAIZ = new Set(["fecha", "hora", "folio"]);

const OBJETOS = {
  paciente: ["nombre", "edad", "sexo", "telefono", "fecha_nacimiento"],
  medico: ["nombre", "cedula", "especialidad", "institucion"],
  consultorio: ["nombre", "domicilio", "telefono"],
  cita: ["motivo", "diagnostico", "tratamiento", "procedimientos"],
};

export function tokensDeTexto(texto) {
  return [...String(texto || "").matchAll(/\{\{\s*([^}]+?)\s*\}\}/g)].map((m) => m[1].trim());
}

export function tokenVariableValido(token) {
  const v = String(token || "").trim().toLowerCase();
  if (RAIZ.has(v)) return true;
  const partes = v.split(".");
  if (partes.length !== 2) return false;
  const [raiz, hoja] = partes;
  if (raiz === "campo") return /^[a-z][a-z0-9_]*$/.test(hoja);
  return Boolean(OBJETOS[raiz]?.includes(hoja));
}

/** Recorre párrafos, leyendas y valores iniciales. Devuelve el primer token malo. */
export function variableDesconocida(bloques) {
  const textos = [];
  const walk = (node) => {
    if (typeof node === "string") textos.push(node);
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") Object.values(node).forEach(walk);
  };
  walk(bloques);
  for (const texto of textos) {
    for (const tok of tokensDeTexto(texto)) {
      if (!tokenVariableValido(tok)) return tok;
    }
  }
  return "";
}

export function validarEmision(clave, valores) {
  const v = valores || {};
  if (clave === "certificado_salud") {
    const fines = Array.isArray(v.fines) ? v.fines.filter(Boolean) : String(v.fines || "").split(",").map((x) => x.trim()).filter(Boolean);
    if (!fines.length) return "Elige al menos un fin del certificado.";
    const resultado = String(v.resultado || "");
    if ((resultado === "apto_restricciones" || resultado === "no_apto") && !String(v.observaciones || "").trim()) {
      return "Apto con restricciones o no apto requiere observaciones.";
    }
  }
  if (clave === "justificante") {
    const dias = Number(v.dias);
    if (!Number.isFinite(dias) || dias < 1) return "Indica los días de reposo, de 1 a 7.";
    if (dias > 7 && v.confirmar_dias !== "si") return "Más de 7 días: confirma para continuar.";
  }
  return "";
}

export function sumarDiasInclusive(iso, dias) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  const n = Number(dias);
  if (!m || !Number.isFinite(n) || n < 1) return "";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  d.setDate(d.getDate() + (n - 1));
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
