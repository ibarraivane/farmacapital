/** Opciones de la receta. Los valores se guardan igual que antes para que la frase y las cajas se calculen solas. */

export const OPCIONES_DOSIS = [
  "1/2 tableta",
  "1 tableta",
  "2 tabletas",
  "1 cápsula",
  "2 cápsulas",
  "5 ml",
  "10 ml",
  "1 cucharadita",
  "1 gota",
  "2 gotas",
  "1 aplicación",
  "1 inhalación",
  "1 ampolleta",
  "1 óvulo",
  "1 supositorio",
].map((v) => ({ value: v, label: v }));

export const OPCIONES_VIA = [
  "Oral",
  "Tópica",
  "Oftálmica",
  "Ótica",
  "Intramuscular",
  "Subcutánea",
  "Inhalada",
  "Nasal",
  "Sublingual",
].map((v) => ({ value: v, label: v }));

export const OPCIONES_FRECUENCIA = [
  { value: "c/6 h", label: "Cada 6 horas" },
  { value: "c/8 h", label: "Cada 8 horas" },
  { value: "c/12 h", label: "Cada 12 horas" },
  { value: "c/24 h", label: "Cada 24 horas" },
  { value: "dosis única", label: "Dosis única" },
  { value: "si hay dolor", label: "Si hay dolor" },
  { value: "si hay fiebre", label: "Si hay fiebre" },
];

export const OPCIONES_DURACION = ["3 días", "5 días", "7 días", "10 días", "14 días", "21 días", "30 días", "tratamiento continuo"].map((v) => ({
  value: v,
  label: v === "tratamiento continuo" ? "Tratamiento continuo" : v,
}));

export const OPCIONES_INDICACION = ["con alimentos", "en ayunas", "con abundante agua", "antes de dormir", "no suspender"].map((v) => ({
  value: v,
  label: v.charAt(0).toUpperCase() + v.slice(1),
}));

export const OPCIONES_SEXO = [
  { value: "Femenino", label: "Femenino" },
  { value: "Masculino", label: "Masculino" },
];

export const OPCIONES_EDAD = [
  ...Array.from({ length: 11 }, (_, i) => {
    const n = i + 1;
    return { value: `${n} mes${n === 1 ? "" : "es"}`, label: n === 1 ? "1 mes" : `${n} meses` };
  }),
  ...Array.from({ length: 111 }, (_, i) => ({
    value: String(i),
    label: i === 1 ? "1 año" : `${i} años`,
  })),
];

export const OPCIONES_PESO = Array.from({ length: 200 }, (_, i) => {
  const n = i + 1;
  return { value: String(n), label: `${n} kg` };
});

export function edadParaLista(valor) {
  return String(valor || "")
    .replace(/\s*años?\s*$/i, "")
    .trim();
}

export function sexoParaLista(valor) {
  const n = String(valor || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (n === "f" || n === "femenino" || n === "mujer") return "Femenino";
  if (n === "m" || n === "masculino" || n === "hombre") return "Masculino";
  return String(valor || "").trim();
}

export function pesoParaLista(valor) {
  return String(valor || "")
    .replace(/\s*kg\s*$/i, "")
    .replace(",", ".")
    .trim();
}
