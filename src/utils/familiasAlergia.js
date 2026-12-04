/**
 * Familias de medicamentos para la alerta de alergias.
 * Todo va sin acentos y en minúsculas; `miembros` son principios activos o marcas comunes,
 * `alias` son las palabras que el paciente/doctora escribe para nombrar la familia completa.
 *
 * cruzada: qué pasa con OTRO miembro de la misma familia cuando la alergia es a un miembro concreto.
 *   "roja"       → misma clase, no se receta sin confirmar.
 *   "precaucion" → posible reacción cruzada, aviso ámbar.
 */
export const FAMILIAS_ALERGIA = [
  {
    id: "penicilinas",
    nombre: "penicilinas",
    alias: ["penicilina", "penicilinas", "betalactamico", "betalactamicos", "beta lactamico", "beta lactamicos"],
    miembros: [
      "penicilina", "amoxicilina", "ampicilina", "dicloxacilina", "bencilpenicilina", "piperacilina",
      "clamoxin", "augmentin", "amoxil", "valclan", "gimalxina",
    ],
    cruzada: "roja",
    cruzaCon: [{ familia: "cefalosporinas", nivel: "precaucion" }],
  },
  {
    id: "cefalosporinas",
    nombre: "cefalosporinas",
    alias: ["cefalosporina", "cefalosporinas", "betalactamico", "betalactamicos", "beta lactamico", "beta lactamicos"],
    miembros: [
      "cefalexina", "cefuroxima", "ceftriaxona", "cefixima", "cefaclor", "cefadroxilo", "cefazolina",
      "cefotaxima", "ceftazidima", "cefepima", "cefprozilo", "cefpodoxima", "cefditoreno",
    ],
    prefijo: /\bcef[a-z]{4,}/,
    cruzada: "roja",
    cruzaCon: [],
  },
  {
    id: "sulfonamidas",
    nombre: "sulfonamidas",
    alias: ["sulfa", "sulfas", "sulfonamida", "sulfonamidas"],
    miembros: ["sulfametoxazol", "sulfadiazina", "sulfacetamida", "sulfasalazina", "trimetoprima", "bactrim"],
    cruzada: "roja",
    cruzaCon: [],
  },
  {
    id: "aines",
    nombre: "AINEs",
    alias: ["aine", "aines", "antiinflamatorio", "antiinflamatorios", "antiinflamatorios no esteroideos"],
    miembros: [
      "ibuprofeno", "naproxeno", "diclofenaco", "ketorolaco", "acido acetilsalicilico", "aspirina",
      "metamizol", "dipirona", "ketoprofeno", "meloxicam", "indometacina", "piroxicam", "nimesulida",
      "etoricoxib", "celecoxib",
    ],
    cruzada: "precaucion",
    cruzaCon: [],
  },
];

export function normalizarTextoAlergia(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9/+ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapar(p) {
  return p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function contienePalabra(texto, palabra) {
  return new RegExp(`(^|[^a-z])${escapar(palabra)}`).test(texto);
}

function contienePalabraExacta(texto, palabra) {
  return new RegExp(`(^|[^a-z])${escapar(palabra)}([^a-z]|$)`).test(texto);
}

/** Familias a las que pertenece un medicamento (por principio activo y/o nombre). */
export function familiasDeMedicamento(textoNormalizado) {
  const t = String(textoNormalizado || "");
  const salida = [];
  for (const f of FAMILIAS_ALERGIA) {
    const miembro = f.miembros.find((m) => contienePalabra(t, m));
    const porPrefijo = !miembro && f.prefijo ? (t.match(f.prefijo) || [])[0] : null;
    if (miembro || porPrefijo) salida.push({ familia: f, miembro: miembro || porPrefijo });
  }
  return salida;
}

/** Familias a las que apunta una alergia escrita (por alias de familia o por nombre de un miembro). */
export function familiasDeAlergia(tokenNormalizado) {
  const tk = String(tokenNormalizado || "");
  const salida = [];
  for (const f of FAMILIAS_ALERGIA) {
    if (f.alias.some((a) => contienePalabraExacta(tk, a))) {
      salida.push({ familia: f, porClase: true, miembro: null });
      continue;
    }
    const miembro = f.miembros.find((m) => contienePalabra(tk, m));
    const porPrefijo = !miembro && f.prefijo ? (tk.match(f.prefijo) || [])[0] : null;
    if (miembro || porPrefijo) salida.push({ familia: f, porClase: false, miembro: miembro || porPrefijo });
  }
  return salida;
}
