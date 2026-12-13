import { imprimirRecetaDirecto } from "./recetaPrint";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function leerRuta(vars, token) {
  const partes = String(token || "").trim().toLowerCase().split(".");
  let cur = vars || {};
  if (partes.length === 1) return cur[partes[0]] ?? "";
  for (const p of partes) {
    if (cur == null || typeof cur !== "object") return "";
    cur = cur[p];
  }
  return cur ?? "";
}

export function aplicarVariables(texto, variables, valores) {
  return String(texto || "").replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, raw) => {
    const token = String(raw || "").trim().toLowerCase();
    if (token.startsWith("campo.")) {
      const clave = token.slice("campo.".length);
      const val = valores?.[clave];
      if (Array.isArray(val)) return val.join(", ");
      return val == null ? "" : String(val);
    }
    const val = leerRuta(variables, token);
    return val == null ? "" : String(val);
  });
}

function conFormato(texto) {
  const seguro = esc(texto);
  return seguro
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
}

function etiquetaOpcion(campo, valor) {
  const ops = Array.isArray(campo?.opciones) ? campo.opciones : [];
  const hit = ops.find((o) => (typeof o === "string" ? o : o.valor) === valor);
  if (!hit) return valor == null ? "" : String(valor);
  return typeof hit === "string" ? hit : (hit.etiqueta || hit.valor || "");
}

export function textoDeCampo(campo, valor) {
  if (valor == null || valor === "") return "";
  if (Array.isArray(valor)) {
    if (!valor.length) return "";
    return valor.map((v) => etiquetaOpcion(campo, v)).filter(Boolean).join(", ");
  }
  if (campo?.tipo === "si_no") {
    if (valor === "si" || valor === true) return "Sí";
    if (valor === "no" || valor === false) return "No";
    return "";
  }
  if (campo?.tipo === "opcion") return etiquetaOpcion(campo, valor);
  return String(valor);
}

function linea(valor) {
  const t = String(valor || "").trim();
  if (!t) return '<span class="linea"></span>';
  return `<span class="lleno">${esc(t)}</span>`;
}

const SIGNOS = [
  ["ta", "Tensión"],
  ["fc", "FC"],
  ["fr", "FR"],
  ["temp", "Temp"],
  ["sat", "Sat O₂"],
  ["peso", "Peso"],
  ["talla", "Talla"],
];

const FIRMAS = {
  medico: "Médico",
  paciente: "Paciente",
  testigo_1: "Testigo",
  testigo_2: "Testigo",
};

function renderBloque(bloque, variables, valores) {
  if (!bloque || typeof bloque !== "object") return "";
  if (bloque.tipo === "parrafo") {
    return `<p class="parrafo">${conFormato(aplicarVariables(bloque.texto, variables, valores))}</p>`;
  }
  if (bloque.tipo === "leyenda") {
    return `<p class="leyenda">${conFormato(aplicarVariables(bloque.texto, variables, valores))}</p>`;
  }
  if (bloque.tipo === "signos_vitales") {
    const celdas = SIGNOS.map(([k, et]) => `<div><span class="et">${esc(et)}</span>${linea(valores?.[k])}</div>`).join("");
    return `<div class="signos">${celdas}</div>`;
  }
  if (bloque.tipo === "campos") {
    const cols = Number(bloque.columnas) === 2 ? "cols2" : "cols1";
    const titulo = bloque.titulo ? `<div class="subtitulo">${esc(bloque.titulo)}</div>` : "";
    const campos = (bloque.campos || []).map((c) => {
      const val = textoDeCampo(c, valores?.[c.clave]);
      return `<label><span class="et">${esc(c.etiqueta || c.clave)}</span>${linea(val)}</label>`;
    }).join("");
    return `${titulo}<div class="campos ${cols}">${campos}</div>`;
  }
  if (bloque.tipo === "firmas") {
    const quienes = Array.isArray(bloque.quienes) ? bloque.quienes : [];
    const etiquetas = bloque.etiquetas || {};
    const boxes = quienes.map((q) => {
      const et = etiquetas[q] || FIRMAS[q] || q;
      return `<div class="firma"><div class="espacio"></div><div class="nombre">${esc(et)}</div></div>`;
    }).join("");
    return `<div class="firmas">${boxes}</div>`;
  }
  return "";
}

function lineaMedico(variables) {
  const m = variables?.medico || {};
  const partes = [m.nombre, m.cedula ? `Cédula ${m.cedula}` : "", m.especialidad, m.institucion].filter(Boolean);
  return partes.join(" · ");
}

function lineaConsultorio(variables) {
  const c = variables?.consultorio || {};
  return [c.domicilio, c.telefono].filter((x) => String(x || "").trim()).join(" · ");
}

/**
 * HTML de un documento del consultorio. Sin nombre, logo ni datos de la farmacia.
 * La firma es renglón de tinta, no la firma digital de la receta.
 */
export function htmlDocumento({ titulo, folio, variables, valores, bloques, compacto }) {
  const vars = variables || {};
  const cuerpo = (Array.isArray(bloques) ? bloques : []).map((b) => renderBloque(b, vars, valores || {})).join("");
  const lugar = [lineaConsultorio(vars), vars.fecha].filter((x) => String(x || "").trim()).join(" · ");
  const extra = compacto ? "" : '<span class="pag">Página <span class="n"></span></span>';
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(titulo || "Documento")}</title>
<style>
  @page { size: letter; margin: ${compacto ? "8mm" : "12mm 10mm 16mm"}; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #000; font-family: "Times New Roman", Times, serif; font-size: ${compacto ? "10.5pt" : "11.5pt"}; line-height: 1.35; }
  table.hoja { width: 100%; border-collapse: collapse; }
  thead { display: table-header-group; }
  tfoot { display: table-footer-group; }
  .marca { font-size: 13pt; font-weight: 700; letter-spacing: 0.08em; text-align: center; }
  .medico { text-align: center; font-size: 10pt; margin-top: 2px; }
  .dir { text-align: center; font-size: 9pt; margin-top: 1px; }
  h1 { text-align: center; font-size: ${compacto ? "13pt" : "14pt"}; letter-spacing: 0.06em; margin: 8px 0 10px; }
  .parrafo { margin: 0 0 8px; text-align: justify; }
  .leyenda { margin: 8px 0; font-size: 9pt; }
  .subtitulo { font-weight: 700; font-size: 10pt; margin: 8px 0 4px; }
  .campos { display: grid; gap: 4px 12px; margin-bottom: 6px; }
  .cols2 { grid-template-columns: 1fr 1fr; }
  .cols1 { grid-template-columns: 1fr; }
  .et { display: block; font-size: 8pt; letter-spacing: 0.04em; text-transform: uppercase; }
  .linea { display: block; border-bottom: 1px solid #000; min-height: 14px; }
  .lleno { display: block; border-bottom: 1px solid #000; min-height: 14px; }
  .signos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px 10px; margin-bottom: 6px; }
  .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 24px; margin-top: 16px; page-break-inside: avoid; }
  .firma .espacio { height: 16mm; border-bottom: 1px solid #000; }
  .firma .nombre { text-align: center; font-size: 9pt; margin-top: 3px; }
  .pie { display: flex; justify-content: space-between; font-size: 8.5pt; border-top: 1px solid #000; padding-top: 3px; margin-top: 8px; }
  .pag .n::after { content: counter(page); }
</style></head><body>
<table class="hoja"><thead><tr><td>
  <div class="marca">CONSULTORIO MÉDICO</div>
  <div class="medico">${esc(lineaMedico(vars))}</div>
  ${lineaConsultorio(vars) ? `<div class="dir">${esc(lineaConsultorio(vars))}</div>` : ""}
</td></tr></thead>
<tbody><tr><td>
  <h1>${esc(titulo || "")}</h1>
  ${cuerpo}
</td></tr></tbody>
<tfoot><tr><td>
  <div class="pie"><span>${esc(folio || "Sin folio")} · ${esc(lugar)} · ${esc(vars.hora || "")}</span>${extra}</div>
</td></tr></tfoot></table>
</body></html>`;
}

export function imprimirDocumento(doc) {
  return imprimirRecetaDirecto(htmlDocumento(doc));
}
