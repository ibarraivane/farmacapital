import { imprimirRecetaDirecto } from "./recetaPrint";
import { formatTelefonoMx } from "./telefonoMx";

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

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** 2026-12-14 → «14 de diciembre de 2026». Cualquier otro texto se deja igual. */
export function fechaEnPalabras(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || "").trim());
  if (!m) return v == null ? "" : String(v);
  const mes = MESES[Number(m[2]) - 1];
  if (!mes) return String(v);
  return `${Number(m[3])} de ${mes} de ${m[1]}`;
}

/** Marca de «dato vacío»: en la hoja sale como raya para llenar a mano, nunca como «****». */
const HUECO = "\u0000HUECO\u0000";

export function aplicarVariables(texto, variables, valores, { huecos = false } = {}) {
  const vacio = huecos ? HUECO : "";
  return String(texto || "").replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_, raw) => {
    const token = String(raw || "").trim().toLowerCase();
    let val;
    if (token.startsWith("campo.")) {
      val = valores?.[token.slice("campo.".length)];
      if (Array.isArray(val)) val = val.join(", ");
    } else {
      val = leerRuta(variables, token);
    }
    const t = val == null ? "" : String(val).trim();
    return t ? fechaEnPalabras(t) : vacio;
  });
}

function conFormato(texto) {
  const seguro = esc(texto);
  return seguro
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .split(HUECO).join('<span class="hueco"></span>')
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
  if (campo?.tipo === "fecha") return fechaEnPalabras(valor);
  return String(valor);
}

const SIGNOS = [
  ["ta", "Tensión arterial", "mmHg"],
  ["fc", "Frec. cardiaca", "lpm"],
  ["fr", "Frec. respiratoria", "rpm"],
  ["temp", "Temperatura", "°C"],
  ["sat", "Saturación O₂", "%"],
  ["peso", "Peso", "kg"],
  ["talla", "Talla", "cm"],
];

/** Claves de campo que ya salen dentro de un párrafo: no se repiten abajo como renglón. */
function camposEnTexto(bloques) {
  const usadas = new Set();
  for (const b of bloques || []) {
    if (b?.tipo !== "parrafo" && b?.tipo !== "leyenda") continue;
    String(b.texto || "").replace(/\{\{\s*campo\.([a-z0-9_]+)\s*\}\}/gi, (_, k) => {
      usadas.add(String(k).toLowerCase());
      return "";
    });
  }
  return usadas;
}

function firmaHtml(quien, etiqueta, variables) {
  const m = variables?.medico || {};
  if (quien === "medico") {
    const nombre = String(m.nombre || "").trim();
    return `<div class="firma"><div class="espacio"></div><div class="raya">${
      nombre ? `<strong>${esc(nombre)}</strong>` : "<strong>Nombre y firma del médico</strong>"
    }${m.cedula ? `<br>Cédula profesional ${esc(m.cedula)}` : ""}${m.especialidad ? `<br>${esc(m.especialidad)}` : ""}</div></div>`;
  }
  const base = {
    paciente: "Nombre y firma del paciente",
    testigo_1: "Nombre y firma del testigo",
    testigo_2: "Nombre y firma del testigo",
  }[quien] || "Nombre y firma";
  const sub = etiqueta && etiqueta !== base ? `<br>${esc(etiqueta)}` : "";
  return `<div class="firma"><div class="espacio"></div><div class="raya"><strong>${esc(base)}</strong>${sub}</div></div>`;
}

function renderBloque(bloque, variables, valores, ctx) {
  if (!bloque || typeof bloque !== "object") return "";
  if (bloque.tipo === "parrafo") {
    return `<p class="parrafo">${conFormato(aplicarVariables(bloque.texto, variables, valores, { huecos: true }))}</p>`;
  }
  if (bloque.tipo === "leyenda") {
    return `<p class="leyenda">${conFormato(aplicarVariables(bloque.texto, variables, valores, { huecos: true }))}</p>`;
  }
  if (bloque.tipo === "signos_vitales") {
    const celdas = SIGNOS.map(([k, et, u]) => {
      const v = String(valores?.[k] ?? "").trim();
      return `<div class="signo"><span class="et">${esc(et)}</span><span class="sv">${v ? esc(v) : "&nbsp;"}</span><span class="u">${esc(u)}</span></div>`;
    }).join("");
    return `<div class="seccion">Signos vitales</div><div class="signos">${celdas}</div>`;
  }
  if (bloque.tipo === "campos") {
    const filas = (bloque.campos || []).filter((c) => !ctx.enTexto.has(String(c.clave || "").toLowerCase())).map((c) => {
      const val = textoDeCampo(c, valores?.[c.clave]);
      const et = String(c.etiqueta || c.clave).replace(/\s*\((opcional|cuál)\)\s*$/i, "");
      if (!val) {
        // En un documento ya lleno, lo opcional que quedó vacío no se imprime.
        if (!ctx.enBlanco && !c.obligatorio) return "";
        const ops = Array.isArray(c.opciones) ? c.opciones : [];
        if ((c.tipo === "opcion" || c.tipo === "varias") && ops.length) {
          const cajas = ops.map((o) => `<span class="op"><span class="caja"></span>${esc(typeof o === "string" ? o : (o.etiqueta || o.valor))}</span>`).join("");
          return `<div class="fila"><span class="et">${esc(et)}</span><span class="val opciones">${cajas}</span></div>`;
        }
        const largo = c.tipo === "texto_largo";
        return `<div class="fila${largo ? " larga" : ""}"><span class="et">${esc(et)}</span><span class="val vacio">${largo ? '<span class="renglon"></span><span class="renglon"></span>' : '<span class="renglon"></span>'}</span></div>`;
      }
      return `<div class="fila"><span class="et">${esc(et)}</span><span class="val">${conFormato(val)}</span></div>`;
    }).join("");
    if (!filas) return "";
    const titulo = bloque.titulo ? `<div class="seccion">${esc(bloque.titulo)}</div>` : "";
    const cols = Number(bloque.columnas) === 2 ? " dos" : "";
    return `${titulo}<div class="filas${cols}">${filas}</div>`;
  }
  if (bloque.tipo === "firmas") {
    const quienes = Array.isArray(bloque.quienes) ? bloque.quienes : [];
    const etiquetas = bloque.etiquetas || {};
    const boxes = quienes.map((q) => firmaHtml(q, etiquetas[q], variables)).join("");
    return `<div class="firmas${quienes.length === 1 ? " sola" : ""}">${boxes}</div>`;
  }
  return "";
}

function lineaConsultorio(variables) {
  const c = variables?.consultorio || {};
  const tel = String(c.telefono || "").trim();
  return [c.domicilio, tel ? `Tel. ${formatTelefonoMx(tel) || tel}` : ""].filter((x) => String(x || "").trim()).join(" · ");
}

function encabezado(vars) {
  const m = vars?.medico || {};
  const c = vars?.consultorio || {};
  const nombre = String(m.nombre || "").trim();
  return `<div class="enc">
    <div class="medico-cab">
      <div class="nombre">${nombre ? esc(nombre) : "&nbsp;"}</div>
      ${m.especialidad ? `<div class="dato">${esc(m.especialidad)}</div>` : ""}
      <div class="dato">Cédula profesional: ${m.cedula ? `<strong>${esc(m.cedula)}</strong>` : "________________"}</div>
      ${m.institucion ? `<div class="dato">${esc(m.institucion)}</div>` : ""}
    </div>
    <div class="consultorio">
      <div class="c-nombre">CONSULTORIO MÉDICO</div>
      ${c.domicilio ? `<div>${esc(c.domicilio)}</div>` : ""}
      ${c.telefono ? `<div>Tel. ${esc(formatTelefonoMx(c.telefono) || c.telefono)}</div>` : ""}
    </div>
  </div>`;
}

/**
 * HTML de un documento del consultorio, con el mismo estilo de la receta:
 * encabezado del médico, título, lugar y fecha, texto, datos y firma.
 * Sin nombre, logo ni datos de la farmacia. La firma es renglón de tinta.
 */
export function htmlDocumento({ titulo, folio, variables, valores, bloques, compacto }) {
  const vars = variables || {};
  const lista = Array.isArray(bloques) ? bloques : [];
  const enBlanco = /en blanco/i.test(String(folio || ""));
  const ctx = { enTexto: camposEnTexto(lista), enBlanco };
  const cuerpo = lista.map((b) => renderBloque(b, vars, valores || {}, ctx)).join("");
  const ciudad = String(vars?.consultorio?.ciudad || "Ciudad de México").trim();
  const fecha = String(vars.fecha || "").trim();
  const lugarFecha = fecha ? `${esc(ciudad)}, a ${esc(fecha)}` : `${esc(ciudad)}, a <span class="hueco ancho"></span>`;
  const folioTxt = String(folio || "").trim();
  const pie = [folioTxt && !enBlanco ? `Folio ${folioTxt}` : folioTxt, lineaConsultorio(vars), [fecha, vars.hora].filter(Boolean).join(" · ")]
    .filter((x) => String(x || "").trim()).join(" · ");
  const extra = compacto ? "" : '<span class="pag">Página <span class="n"></span></span>';
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(titulo || "Documento")}</title>
<style>
  @page { size: letter; margin: ${compacto ? "9mm 10mm" : "12mm 12mm 14mm"}; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; color: #000; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: ${compacto ? "11px" : "12.5px"}; line-height: 1.45; }
  table.doc { width: 100%; border-collapse: collapse; }
  table.doc > thead { display: table-header-group; }
  table.doc > tfoot { display: table-footer-group; }
  table.doc td { padding: 0; vertical-align: top; }
  .enc { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; padding-bottom: 8px; border-bottom: 2px solid #000; margin-bottom: ${compacto ? "8px" : "14px"}; }
  .medico-cab { min-width: 0; }
  .medico-cab .nombre { font-size: ${compacto ? "16px" : "18px"}; font-weight: 800; letter-spacing: 0.01em; }
  .medico-cab .dato { font-size: 11px; color: #222; margin-top: 2px; }
  .consultorio { text-align: right; font-size: 11px; color: #222; max-width: 46%; }
  .consultorio .c-nombre { font-weight: 800; letter-spacing: 0.08em; color: #000; }
  h1 { text-align: center; font-size: ${compacto ? "15px" : "17px"}; font-weight: 800; letter-spacing: 0.12em; margin: ${compacto ? "2px 0 4px" : "6px 0 6px"}; }
  .lugar { text-align: right; font-size: 12px; margin-bottom: ${compacto ? "8px" : "16px"}; }
  .parrafo { margin: 0 0 ${compacto ? "8px" : "12px"}; text-align: justify; font-size: ${compacto ? "12px" : "13.5px"}; line-height: 1.6; }
  .hueco { display: inline-block; min-width: 34mm; border-bottom: 1px solid #000; height: 1em; vertical-align: baseline; }
  .hueco.ancho { min-width: 60mm; }
  .seccion { font-size: 10.5px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; border-bottom: 1px solid #000; padding-bottom: 2px; margin: ${compacto ? "8px 0 4px" : "12px 0 6px"}; }
  .filas { display: grid; grid-template-columns: 1fr; gap: ${compacto ? "3px" : "6px"} 18px; margin-bottom: 6px; }
  .filas.dos { grid-template-columns: 1fr 1fr; }
  .fila { display: grid; grid-template-columns: ${compacto ? "38mm" : "44mm"} 1fr; gap: 8px; align-items: baseline; break-inside: avoid; }
  .filas.dos .fila { grid-template-columns: 1fr; gap: 1px; }
  .fila .et { font-size: 10px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #333; }
  .fila .val { font-size: ${compacto ? "12px" : "13px"}; border-bottom: 1px solid #bbb; padding-bottom: 2px; min-height: 18px; overflow-wrap: anywhere; }
  .fila .val.vacio { border-bottom: 0; }
  .fila.larga { align-items: start; }
  .fila.larga .et { padding-top: 6px; }
  .fila .val.opciones { border-bottom: 0; display: flex; flex-wrap: wrap; gap: 4px 18px; padding-top: 2px; }
  .op { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; white-space: nowrap; }
  .caja { display: inline-block; width: 11px; height: 11px; border: 1.2px solid #000; }
  .renglon { display: block; border-bottom: 1px solid #000; height: ${compacto ? "16px" : "20px"}; }
  .signos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 6px; }
  .signo { border: 1px solid #000; padding: 3px 6px; display: grid; grid-template-columns: 1fr auto; align-items: end; min-height: 34px; }
  .signo .et { grid-column: 1 / -1; font-size: 9px; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: #333; }
  .signo .sv { font-size: 13px; font-weight: 700; }
  .signo .u { font-size: 10px; color: #333; }
  .leyenda { margin: ${compacto ? "8px 0 0" : "14px 0 0"}; font-size: 10px; color: #333; font-style: italic; text-align: justify; }
  .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 36px; margin-top: ${compacto ? "18px" : "34px"}; break-inside: avoid; page-break-inside: avoid; }
  .firmas.sola { grid-template-columns: 72mm; justify-content: center; }
  .firma { text-align: center; font-size: 11px; }
  .firma .espacio { height: ${compacto ? "16mm" : "22mm"}; }
  .firma .raya { border-top: 1px solid #000; padding-top: 4px; line-height: 1.35; }
  .firma .raya strong { font-size: 12px; }
  .pie { display: flex; justify-content: space-between; gap: 12px; font-size: 9.5px; color: #333; border-top: 1px solid #000; padding-top: 4px; }
  .reserva { height: 12mm; }
  @media print { .pie { position: fixed; left: 0; right: 0; bottom: 0; } }
  .pag .n::after { content: counter(page); }
  /* En pantalla (vista previa) se ve como hoja carta, igual que la receta. */
  @media screen {
    html { background: #e5e7eb; }
    body { padding: 16px 0; background: #e5e7eb; }
    .hoja { position: relative; width: 215.9mm; min-height: 279.4mm; padding: ${compacto ? "9mm 10mm" : "12mm 12mm 14mm"}; margin: 0 auto; background: #fff; outline: 1px solid #767676; box-shadow: 0 2px 8px rgba(0,0,0,.25); }
    .pie { position: absolute; left: ${compacto ? "10mm" : "12mm"}; right: ${compacto ? "10mm" : "12mm"}; bottom: ${compacto ? "9mm" : "12mm"}; }
    .pag { display: none; }
  }
</style></head><body>
<div class="hoja"><table class="doc"><thead><tr><td>
  ${encabezado(vars)}
</td></tr></thead>
<tbody><tr><td>
  <h1>${esc(titulo || "")}</h1>
  <div class="lugar">${lugarFecha}</div>
  ${cuerpo}
</td></tr></tbody>
<tfoot><tr><td><div class="reserva"></div></td></tr></tfoot></table>
<div class="pie"><span>${esc(pie)}</span>${extra}</div></div>
</body></html>`;
}

export function imprimirDocumento(doc) {
  return imprimirRecetaDirecto(htmlDocumento(doc));
}
