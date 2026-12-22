/**
 * Filtros de forma y dosis sobre resultados de búsqueda.
 * Unifica Tableta / TABLETAS / cápsula en Pastillas. Si falta la ficha, lee el nombre.
 */

function texto(v) {
  return String(v || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const GRUPOS = [
  { id: "pastillas", label: "Pastillas", re: /\b(tabletas?|comprimidos?|capsulas?|grageas?|pildoras?|pastillas?)\b/ },
  { id: "jarabe", label: "Jarabe", re: /\b(jarabes?|suspension(?:es)?|solucion oral)\b/ },
  { id: "gotas", label: "Gotas", re: /\b(gotas|solucion oftalmica|oftalmica)\b/ },
  { id: "inyectable", label: "Inyectable", re: /\b(inyectable|ampolleta|ampula|ampolla|solucion inyectable)\b/ },
  { id: "topico", label: "Crema", re: /\b(crema|gel|unguento|pomada|locion)\b/ },
  { id: "aerosol", label: "Aerosol", re: /\b(aerosol|spray|inhalador)\b/ },
  { id: "supositorio", label: "Óvulos", re: /\b(ovulos?|supositorios?)\b/ },
];

export function grupoFormaProducto(p) {
  const fuente = texto(`${p?.forma_farmaceutica || ""} ${p?.nombre || ""} ${p?.presentacion || ""}`);
  if (!fuente) return null;
  for (const g of GRUPOS) {
    if (g.re.test(fuente)) return g.id;
  }
  return "otros";
}

export function etiquetaGrupoForma(id) {
  if (id === "otros") return "Otros";
  return GRUPOS.find((g) => g.id === id)?.label || id;
}

function normalizarDosis(raw) {
  const t = texto(raw).replace(",", ".");
  const combo = t.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|ui|%)/);
  if (combo) return `${combo[1]}/${combo[2]} ${combo[3]}`;
  const por = t.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g)\s*\/\s*(\d+(?:\.\d+)?)\s*ml/);
  if (por) return `${por[1]} ${por[2]}/${por[3]} ml`;
  const simple = t.match(/(\d+(?:\.\d+)?)\s*(mg|mcg|g|ml|ui|%)/);
  if (simple) return `${simple[1]} ${simple[2]}`;
  return null;
}

export function dosisFiltroProducto(p) {
  return normalizarDosis(p?.concentracion) || normalizarDosis(`${p?.nombre || ""} ${p?.presentacion || ""}`);
}

export function opcionesFiltroPresentacion(productos) {
  const formas = new Map();
  const dosis = new Map();
  for (const p of productos || []) {
    const f = grupoFormaProducto(p);
    if (f) formas.set(f, (formas.get(f) || 0) + 1);
    const d = dosisFiltroProducto(p);
    if (d) dosis.set(d, (dosis.get(d) || 0) + 1);
  }
  const ordenForma = [...GRUPOS.map((g) => g.id), "otros"];
  return {
    formas: ordenForma.filter((id) => formas.has(id)).map((id) => ({ id, label: etiquetaGrupoForma(id), n: formas.get(id) })),
    dosis: [...dosis.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "es", { numeric: true }))
      .map(([id, n]) => ({ id, label: id, n })),
  };
}

export function productoPasaFiltroPresentacion(p, { forma = "", dosis = "" } = {}) {
  if (forma && grupoFormaProducto(p) !== forma) return false;
  if (dosis && dosisFiltroProducto(p) !== dosis) return false;
  return true;
}
