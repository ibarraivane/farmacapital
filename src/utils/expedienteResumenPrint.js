/**
 * Resumen de expediente · hoja carta, solo negro (Brother DCP-L2660DW).
 * Mismo criterio que la Receta A: sin rellenos de color, líneas de 1 px o más y
 * ningún gris más claro que #767676.
 */
import { FARMACIA_FISCAL } from "../constants/farmaciaFiscal";
import { fechaLarga } from "../lib/expedienteClinico";
import { formatTelefonoMx } from "./telefonoMx";

const LOGO_SRC = "/brand/farmacapital-icon.png?v=6";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CSS = `
    @page { size: letter; margin: 10mm; }
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body { background:#fff; color:#000; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 12.5px; line-height: 1.35; }
    .hoja { width:100%; min-height:255mm; display:flex; flex-direction:column; }
    .enc { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; padding-bottom:8px; border-bottom:2px solid #000; }
    .marca { display:flex; align-items:center; gap:10px; }
    .marca img { height:44px; width:44px; object-fit:contain; display:block; filter:grayscale(1) contrast(1.4); }
    .marca-nombre { font-size:16px; font-weight:800; }
    .marca-sub { font-size:11px; color:#222; }
    .doc-t { text-align:right; font-size:12px; }
    .doc-t b { display:block; font-size:15px; text-transform:uppercase; letter-spacing:0.04em; }
    .franja { display:grid; grid-template-columns: 2.4fr 0.7fr 0.8fr 1.3fr 1.4fr; border:1px solid #000; margin-top:10px; }
    .franja div { padding:4px 7px; border-right:1px solid #000; min-width:0; }
    .franja div:last-child { border-right:none; }
    .franja label { display:block; font-size:9px; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:#333; }
    .franja p { font-size:12.5px; font-weight:700; overflow-wrap:anywhere; }
    h2 { font-size:11px; text-transform:uppercase; letter-spacing:0.06em; margin:12px 0 4px; padding-bottom:2px; border-bottom:1px solid #000; }
    .alerg { border:2px solid #000; padding:5px 9px; margin-top:10px; font-size:13px; }
    .alerg strong { text-transform:uppercase; letter-spacing:0.04em; }
    .txt { font-size:12.5px; overflow-wrap:anywhere; white-space:pre-wrap; }
    .sin { color:#444; font-style:italic; }
    table { width:100%; border-collapse:collapse; font-size:12px; }
    th, td { border:1px solid #000; padding:4px 6px; text-align:left; vertical-align:top; }
    th { font-size:10px; text-transform:uppercase; letter-spacing:0.04em; }
    .relleno { flex:1; }
    .pie { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; border-top:2px solid #000; padding-top:8px; margin-top:14px; }
    .firma { width:260px; text-align:center; font-size:12px; }
    .firma .espacio { height:46px; }
    .firma .raya { border-top:1px solid #000; padding-top:3px; }
    .conf { font-size:10.5px; font-weight:700; letter-spacing:0.03em; }
    tr, .alerg { page-break-inside:avoid; break-inside:avoid; }
`;

function lista(items, vacio) {
  return items.length ? items : `<span class="sin">${esc(vacio)}</span>`;
}

/**
 * @param {{
 *   nombre:string, telefono?:string, edad?:string|number|null, sexo?:string,
 *   pacienteDesde?:string, alergias?:string, antecedentes?:string,
 *   medicamentosEnUso?: {nombre:string, frecuencia?:string, desde?:string, hasta?:string|null, continuo?:boolean}[],
 *   consultas?: {fecha:string, diagnostico?:string, ta?:string, peso?:string}[],
 *   medico?: {nombre?:string, cedula?:string, especialidad?:string},
 *   hoy?: string
 * }} d
 */
export function buildResumenExpedienteHtml(d = {}) {
  const medico = d.medico || {};
  const nombreMed = String(medico.nombre || "").trim() || "Médico(a) en turno";
  const ced = String(medico.cedula || "").trim();
  const domicilio = FARMACIA_FISCAL.direccion_comercial;
  const meds = d.medicamentosEnUso || [];
  const consultas = (d.consultas || []).slice(0, 5);
  const tel = d.telefono ? formatTelefonoMx(d.telefono) || d.telefono : "—";

  const filasMeds = meds
    .map(
      (m) =>
        `<tr><td><strong>${esc(m.nombre)}</strong></td><td>${esc(m.frecuencia || "—")}</td><td>${esc(
          m.continuo ? `Desde ${fechaLarga(m.desde)} · tratamiento continuo` : `${fechaLarga(m.desde)} al ${fechaLarga(m.hasta)}`
        )}</td></tr>`
    )
    .join("");

  const filasConsultas = consultas
    .map(
      (c) =>
        `<tr><td>${esc(fechaLarga(c.fecha))}</td><td>${esc(c.diagnostico || "—")}</td><td>${esc(c.ta || "—")}</td><td>${esc(c.peso || "—")}</td></tr>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Resumen de expediente — ${esc(d.nombre || "")}</title>
  <style>${CSS}</style>
</head>
<body>
<section class="hoja">
  <div class="enc">
    <div class="marca">
      <img src="${LOGO_SRC}" alt=""/>
      <div>
        <div class="marca-nombre">FarmaCapital · Consultorio médico</div>
        <div class="marca-sub">${esc(domicilio)}</div>
      </div>
    </div>
    <div class="doc-t"><b>Resumen de expediente</b>${esc(fechaLarga(d.hoy))}</div>
  </div>

  <div class="franja">
    <div><label>Paciente</label><p>${esc(d.nombre || "—")}</p></div>
    <div><label>Edad</label><p>${esc(d.edad != null && d.edad !== "" ? `${d.edad} años` : "—")}</p></div>
    <div><label>Sexo</label><p>${esc(d.sexo || "—")}</p></div>
    <div><label>Teléfono</label><p>${esc(tel)}</p></div>
    <div><label>Paciente desde</label><p>${esc(d.pacienteDesde || "—")}</p></div>
  </div>

  <div class="alerg"><strong>Alergias:</strong> ${esc(String(d.alergias || "").trim() || "sin registrar")}</div>

  <h2>Antecedentes</h2>
  <div class="txt">${lista(esc(String(d.antecedentes || "").trim()), "Sin registrar")}</div>

  <h2>Medicamentos en uso</h2>
  ${
    meds.length
      ? `<table><thead><tr><th>Medicamento</th><th>Frecuencia</th><th>Vigencia</th></tr></thead><tbody>${filasMeds}</tbody></table>`
      : `<div class="txt sin">Ninguno vigente según las recetas.</div>`
  }

  <h2>Últimas consultas</h2>
  ${
    consultas.length
      ? `<table><thead><tr><th>Fecha</th><th>Diagnóstico</th><th>TA</th><th>Peso</th></tr></thead><tbody>${filasConsultas}</tbody></table>`
      : `<div class="txt sin">Sin consultas registradas.</div>`
  }

  <div class="relleno"></div>
  <div class="pie">
    <div class="conf">Documento confidencial · expediente clínico</div>
    <div class="firma">
      <div class="espacio"></div>
      <div class="raya"><strong>${esc(nombreMed)}</strong><br/>${ced ? `Cédula profesional ${esc(ced)}` : "Cédula ________________"}</div>
    </div>
  </div>
</section>
</body>
</html>`;
}
