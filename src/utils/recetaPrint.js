/**
 * Receta médica — consultorio (México).
 *
 * Reglamento de Insumos para la Salud, art. 29: nombre del médico, domicilio
 * del consultorio, cédula profesional, fecha y firma. Formato carta (letter).
 * Marca de consultorio, no ticket de farmacia.
 *
 * Receta A: se imprime en la Brother DCP-L2660DW (solo negro). Nada de rellenos de color,
 * líneas de 1 px o más y ningún gris más claro que #767676. Máximo 6 medicamentos por hoja;
 * todas las hojas comparten folio y llevan firma.
 * Estupefacientes (grupo I) requieren recetario oficial COFEPRIS — fuera de alcance.
 */

import { code128SvgString } from "./code128";
import { fraseFila } from "./recetaFilas";
import { formatTelefonoMx } from "./telefonoMx";

function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Folio de respaldo si aún no corrió el SQL (secuencia FC-RX-AAAA-NNNNNN). */
export function folioFromCita(citaId) {
  const n = Number(citaId);
  if (Number.isFinite(n) && n > 0) return `FC-RX-LOCAL-${n}`;
  return `FC-RX-LOCAL-${Date.now()}`;
}

export function esFolioReceta(folio) {
  return /^FC-RX-(\d{4}-\d{6}|LOCAL-\d+)$/.test(String(folio || "").trim());
}

function fechaLarga(isoOrDate) {
  const raw = isoOrDate ? String(isoOrDate).slice(0, 10) : "";
  const d = raw ? new Date(`${raw}T12:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) {
    return new Date().toLocaleDateString("es-MX", { year: "numeric", month: "long", day: "numeric" });
  }
  return d.toLocaleDateString("es-MX", { year: "numeric", month: "long", day: "numeric" });
}

function horaVista(h) {
  const s = String(h ?? "").trim();
  if (!s) return "—";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  return `${String(parseInt(m[1], 10)).padStart(2, "0")}:${m[2]}`;
}

export function stockBadgeLabel(stock) {
  const n = Number(stock);
  if (!Number.isFinite(n)) return { label: "?", tone: "mid" };
  if (n <= 0) return { label: "Sin stock", tone: "red" };
  if (n <= 3) return { label: `Bajo (${n})`, tone: "amber" };
  return { label: `Stock ${n}`, tone: "green" };
}

function lineasMed(medicamentos) {
  return (Array.isArray(medicamentos) ? medicamentos : []).filter((m) =>
    String(m.medicamento || m.nombre || "").trim()
  );
}

export function detallePosologia(m) {
  const dosis = String(m.dosis || "").trim();
  const via = String(m.via || m.via_admin || "").trim();
  const frec = String(m.frecuencia || "").trim();
  const dur = String(m.duracion || "").trim();
  const ind = String(m.indicaciones || "").trim();
  return [dosis && `Dosis: ${dosis}`, via && `Vía: ${via}`, frec && `Frecuencia: ${frec}`, dur && `Duración: ${dur}`, ind]
    .filter(Boolean)
    .join(" · ");
}

/** Valida mínimo legal / operativo antes de emitir o imprimir. */
export function validarRecetaMx({ medico, medicamentos, diagnostico, firmaModo, firmaDataUrl } = {}) {
  const errores = [];
  const nombre = String(medico?.nombre || "").trim();
  const cedula = String(medico?.cedula || medico?.cedula_profesional || "").trim();
  if (!nombre) errores.push("Falta el nombre del médico que prescribe.");
  if (!cedula) {
    errores.push("Falta la cédula profesional del médico (obligatoria en México). El administrador la captura en Consultorio → Médicos.");
  }
  const conNombre = lineasMed(medicamentos);
  if (!conNombre.length) errores.push("Agrega al menos un medicamento.");
  conNombre.forEach((m, i) => {
    const dosis = String(m.dosis || "").trim();
    const frec = String(m.frecuencia || "").trim();
    const ind = String(m.indicaciones || "").trim();
    if (!dosis && !frec && !ind && !fraseFila(m)) {
      errores.push(`Medicamento ${i + 1}: indica dosis, frecuencia o indicaciones.`);
    }
  });
  if (!String(diagnostico || "").trim()) {
    errores.push("Captura el diagnóstico antes de emitir la receta.");
  }
  if (firmaModo !== "fisica" && !String(firmaDataUrl || "").trim()) {
    errores.push("Falta la firma digital.");
  }
  return { ok: errores.length === 0, errores };
}

function recetaCampos(opts = {}) {
  const cita = opts.cita || {};
  const medico = opts.medico || {};
  const meds = lineasMed(opts.medicamentos);
  // Firma digital en hoja cuando viene capturada; si no, espacio para autógrafa.
  const firmaModo =
    opts.firmaModo === "digital" && String(opts.firmaDataUrl || "").trim()
      ? "digital"
      : opts.copiaExpediente === true && opts.firmaModo === "digital"
        ? "digital"
        : "fisica";
  const folio = opts.folio || folioFromCita(cita.id);
  return {
    cita,
    medico,
    meds,
    firmaModo,
    folio,
    nombreMed: String(medico.nombre || "").trim() || "Médico(a) en turno",
    esp: String(medico.especialidad || "").trim() || "Medicina general",
    ced: String(medico.cedula || medico.cedula_profesional || "").trim(),
    institucion: String(medico.institucion || medico.universidad || "").trim(),
    dx: String(opts.diagnostico || "").trim(),
    notas: String(opts.notas || "").trim(),
    alergias: String(opts.alergias || "").trim(),
    extra: opts.pacienteExtra || {},
    edad: String((opts.pacienteExtra || {}).edad || cita.edad || "").trim(),
    sexo: String((opts.pacienteExtra || {}).sexo || cita.sexo || "").trim(),
    domicilio: String(opts.domicilio || "").trim(),
    tel: String(opts.telefono || "").trim(),
    web: "",
    firmaDataUrl: opts.firmaDataUrl || "",
    seguimiento: String(opts.seguimiento || "").trim(),
    indicacionesGenerales: String(opts.indicacionesGenerales || "").trim(),
    peso: String((opts.pacienteExtra || {}).peso || "").replace(/\s*kg\s*$/i, "").trim(),
  };
}

export const MAX_MEDS_HOJA = 6;

/** Reparte los medicamentos en hojas de a 6 (siempre al menos una hoja). */
export function paginarMedicamentos(meds, porHoja = MAX_MEDS_HOJA) {
  const lista = Array.isArray(meds) ? meds : [];
  if (!lista.length) return [[]];
  const hojas = [];
  for (let i = 0; i < lista.length; i += porHoja) hojas.push(lista.slice(i, i + porHoja));
  return hojas;
}

function generico(m) {
  const g = String(m.principio_activo || "").trim() || String(m.medicamento || m.nombre || "").trim();
  return g.toLocaleUpperCase("es-MX");
}

function concForma(m) {
  return [m.concentracion, m.forma_farmaceutica]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
    .join(" · ");
}

function lineaSurtir(m) {
  if (m.producto_id == null) return "No disponible en FarmaCapital";
  const n = Math.max(1, Number(m.cantidad) || 1);
  return `Surtir: ${n} ${n === 1 ? "caja" : "cajas"}`;
}

function medHtml(m, num) {
  const cf = concForma(m);
  const marcaContenido = [m.marca, m.contenido]
    .map((x) => String(x || "").trim())
    .filter((x) => x && !/^contenido sin capturar$/i.test(x));
  const sub = [...marcaContenido, lineaSurtir(m)].join(" · ");
  const frase = fraseFila(m) || "—";
  return `<li class="med">
    <div class="med-num">${num}.</div>
    <div class="med-body">
      <div class="med-nombre">${esc(generico(m))}${cf ? ` <span class="med-conc">${esc(cf)}</span>` : ""}</div>
      <div class="med-sub">${esc(sub)}</div>
      <div class="med-frase">${esc(frase)}</div>
    </div>
  </li>`;
}

const CSS_RECETA = `
    @page { size: letter; margin: 10mm; }
    * { margin:0; padding:0; box-sizing:border-box; }
    html, body { background:#fff; color:#000; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 13px; line-height: 1.35; }
    .hoja { width:100%; height:255mm; display:flex; flex-direction:column; page-break-after:always; break-after:page; overflow:hidden; }
    .hoja:last-child { page-break-after:auto; break-after:auto; }
    .enc { display:flex; justify-content:space-between; align-items:flex-start; gap:16px; padding-bottom:8px; border-bottom:2px solid #000; }
    .medico-cab { min-width:0; }
    .medico-cab .nombre { font-size:18px; font-weight:800; letter-spacing:0.01em; color:#000; }
    .medico-cab .dato { font-size:11px; color:#222; line-height:1.4; margin-top:2px; }
    .consultorio { text-align:right; font-size:11px; color:#222; line-height:1.4; max-width:46%; }
    .enc-c { display:flex; justify-content:space-between; align-items:center; gap:12px; padding-bottom:6px; border-bottom:2px solid #000; font-size:11px; }
    .enc-c .hoja-n { border:1.5px solid #000; padding:3px 9px; font-weight:800; font-size:12px; white-space:nowrap; }
    .franja { display:grid; grid-template-columns: 0.8fr 1.15fr 0.9fr; border:1px solid #000; margin-top:8px; }
    .franja div { padding:6px 8px; border-right:1px solid #000; border-bottom:1px solid #000; min-width:0; }
    .franja .f-nombre { grid-column: 1 / -1; }
    .franja .f-fecha { grid-column: span 2; }
    .franja label { display:block; font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.04em; color:#333; }
    .franja p { font-size:13px; font-weight:700; overflow-wrap:anywhere; }
    .franja-c { display:flex; flex-wrap:wrap; gap:4px 18px; border:1px solid #000; margin-top:6px; padding:4px 8px; font-size:11.5px; }
    .linea-dx { margin-top:6px; font-size:12px; }
    .rp { margin-top:8px; font-size:20px; font-weight:800; font-style:italic; font-family: Georgia, "Times New Roman", serif; }
    ol.meds { list-style:none; margin-top:4px; }
    .med { display:flex; gap:8px; padding:7px 0; border-bottom:1px solid #000; page-break-inside:avoid; break-inside:avoid; }
    .med-num { width:22px; font-size:15px; font-weight:800; }
    .med-body { flex:1; min-width:0; }
    .med-nombre { font-size:15px; font-weight:800; }
    .med-conc { font-weight:700; }
    .med-sub { font-size:12px; color:#222; margin-top:1px; }
    .med-frase { font-size:14px; margin-top:3px; }
    .gen { border:1px solid #000; padding:6px 9px; margin-top:8px; font-size:12.5px; }
    .gen b { font-size:10px; text-transform:uppercase; letter-spacing:0.05em; display:block; margin-bottom:2px; }
    .fin { margin-top:8px; text-align:center; font-size:11.5px; font-weight:800; letter-spacing:0.04em; text-transform:uppercase; }
    .vacio { flex:1; min-height:8mm; margin-top:4px; position:relative; }
    .vacio svg { position:absolute; inset:0; width:100%; height:100%; }
    .relleno { flex:1; }
    .pie { display:flex; justify-content:space-between; align-items:flex-end; gap:16px; border-top:2px solid #000; padding-top:8px; margin-top:6px; }
    .pie-cb { min-width:0; }
    .pie-cb svg { display:block; max-width:100%; height:40px; }
    .pie-cb .folio { font-size:10.5px; font-weight:700; letter-spacing:0.04em; margin-top:2px; }
    .pie-hoja { font-size:11px; font-weight:700; white-space:nowrap; padding-bottom:2px; }
    .firma { width:62mm; text-align:center; font-size:11px; }
    .firma .espacio { height:28mm; display:flex; align-items:flex-end; justify-content:center; }
    .firma .espacio img { max-height:26mm; max-width:58mm; object-fit:contain; display:block; }
    .firma .raya { border-top:1px solid #000; padding-top:3px; }
    .firma .raya strong { font-size:12px; }
    .aviso { font-size:9.5px; color:#444; margin-top:5px; line-height:1.35; }
    @media screen {
      body { font-size:17px; line-height:1.45; }
      .hoja { height:auto; overflow:visible; max-width:680px; margin:0 auto; padding:8px 4px 32px; }
      .medico-cab .nombre { font-size:28px; }
      .medico-cab .dato, .consultorio { font-size:16px; }
      .enc { padding-bottom:14px; }
      .franja { margin-top:16px; }
      .franja div { padding:12px 14px; }
      .franja label { font-size:12px; }
      .franja p { font-size:20px; margin-top:2px; }
      .linea-dx { font-size:16px; margin-top:14px; line-height:1.45; }
      .rp { font-size:28px; margin-top:18px; }
      ol.meds { margin-top:8px; }
      .med { padding:16px 0; gap:12px; }
      .med-num, .med-nombre { font-size:20px; }
      .med-sub { font-size:15px; margin-top:4px; }
      .med-frase { font-size:18px; margin-top:6px; line-height:1.4; }
      .gen { font-size:16px; padding:12px 14px; margin-top:16px; }
      .fin { font-size:14px; margin-top:18px; }
      .vacio { display:none; }
      .pie { margin-top:22px; padding-top:14px; }
      .firma { width:280px; font-size:14px; }
      .firma .espacio { height:110px; }
      .firma .espacio img { max-height:100px; max-width:200px; }
      .firma .raya strong { font-size:16px; }
      .aviso { font-size:13px; margin-top:12px; }
      .pie-cb svg { height:52px; }
      .pie-cb .folio, .pie-hoja { font-size:14px; }
    }
    @media print { .no-print { display:none !important; } }
`;

function franjaPaciente(c) {
  const fecha = fechaLarga(c.cita.fecha || undefined);
  return `<div class="franja">
      <div class="f-nombre"><label>Paciente</label><p>${esc(c.cita.nombre || "—")}</p></div>
      <div><label>Edad</label><p>${esc(c.edad || "—")}</p></div>
      <div><label>Sexo</label><p>${esc(c.sexo || "—")}</p></div>
      <div><label>Peso</label><p>${esc(c.peso ? `${c.peso} kg` : "—")}</p></div>
      <div class="f-fecha"><label>Fecha</label><p>${esc(fecha)}</p></div>
      <div class="f-folio"><label>Folio</label><p>${esc(c.folio)}</p></div>
    </div>`;
}

function encabezadoCompleto(c) {
  return `<div class="enc">
      <div class="medico-cab">
        <div class="nombre">${esc(c.nombreMed)}</div>
        <div class="dato">${esc(c.esp)}</div>
        <div class="dato">${c.ced ? `Cédula profesional: <strong>${esc(c.ced)}</strong>` : "Cédula profesional: ________________"}</div>
        ${c.institucion ? `<div class="dato">Título: ${esc(c.institucion)}</div>` : ""}
      </div>
      <div class="consultorio">
        <div>Consultorio médico</div>
        ${c.domicilio ? `<div>${esc(c.domicilio)}</div>` : ""}
        ${c.tel ? `<div>Tel. ${esc(formatTelefonoMx(c.tel))}</div>` : ""}
      </div>
    </div>`;
}

function encabezadoCompacto(c, n, total) {
  return `<div class="enc-c">
      <div>
        <strong>${esc(c.nombreMed)}</strong>${c.ced ? ` · Céd. ${esc(c.ced)}` : ""}<br/>
        Paciente: <strong>${esc(c.cita.nombre || "—")}</strong> · ${esc(fechaLarga(c.cita.fecha || undefined))} · Folio ${esc(c.folio)}
      </div>
      <div class="hoja-n">Hoja ${n} de ${total}</div>
    </div>`;
}

function pieHoja(c, n, total) {
  const firma =
    c.firmaModo === "digital" && c.firmaDataUrl
      ? `<img src="${esc(c.firmaDataUrl)}" alt="Firma"/>`
      : "";
  let barras = "";
  try {
    barras = code128SvgString(c.folio, { modulo: 1.5, alto: 40 });
  } catch {
    barras = "";
  }
  return `<div class="pie">
      <div class="pie-cb">${barras}<div class="folio">${esc(c.folio)}</div></div>
      <div class="pie-hoja">Hoja ${n} de ${total}</div>
      <div class="firma">
        <div class="espacio">${firma}</div>
        <div class="raya"><strong>${esc(c.nombreMed)}</strong><br/>${c.ced ? `Cédula profesional ${esc(c.ced)}` : "Cédula ________________"}<br/>${c.firmaModo === "digital" && c.firmaDataUrl ? "Firma digital" : "Firma autógrafa"}</div>
      </div>
    </div>`;
}

/**
 * HTML carta (Receta A) para window.print: solo negro, 6 medicamentos por hoja, folio y firma en cada hoja.
 */
export function buildRecetaHtml(opts = {}) {
  const c = recetaCampos(opts);
  const hojas = paginarMedicamentos(c.meds);
  const total = hojas.length;
  let numero = 0;

  const hojasHtml = hojas
    .map((grupo, idx) => {
      const n = idx + 1;
      const esUltima = n === total;
      const items = grupo.map((m) => medHtml(m, ++numero)).join("");

      const cabecera = n === 1 ? encabezadoCompleto(c) : encabezadoCompacto(c, n, total);
      const clinica =
        n === 1
          ? `${franjaPaciente(c)}
    <div class="linea-dx"><strong>Alergias:</strong> ${esc(c.alergias || "ninguna referida")} &nbsp;·&nbsp; <strong>Dx:</strong> ${esc(c.dx || "—")}</div>`
          : "";

      const generales =
        esUltima && (c.indicacionesGenerales || c.seguimiento)
          ? `<div class="gen">
        ${c.indicacionesGenerales ? `<b>Indicaciones generales</b>${esc(c.indicacionesGenerales)}` : ""}
        ${c.seguimiento ? `<div${c.indicacionesGenerales ? ' style="margin-top:4px"' : ""}><strong>Próxima cita:</strong> ${esc(c.seguimiento)}</div>` : ""}
      </div>`
          : "";

      const cierre = esUltima
        ? `<div class="fin">Fin de la prescripción · ${c.meds.length} ${c.meds.length === 1 ? "medicamento" : "medicamentos"}</div>
      <div class="vacio"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="100" x2="100" y2="0" stroke="#000" stroke-width="1" vector-effect="non-scaling-stroke"/></svg></div>`
        : `<div class="relleno"></div>`;

      return `<section class="hoja">
    ${cabecera}
    ${clinica}
    <div class="rp">Rp.</div>
    <ol class="meds">${items}</ol>
    ${generales}
    ${cierre}
    ${n === 1 && esUltima ? `<p class="aviso">Receta ordinaria. Antibióticos: sello de farmacia al surtir. Presentar en mostrador para surtir.</p>` : ""}
    ${pieHoja(c, n, total)}
  </section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8"/>
  <title>Receta médica — ${esc(c.folio)}</title>
  <style>${CSS_RECETA}</style>
</head>
<body>
${hojasHtml}
</body>
</html>`;
}

export function openRecetaPrint(html) {
  if (typeof window === "undefined") return false;
  const win = window.open("", "_blank", "width=750,height=900,scrollbars=1,resizable=1");
  if (!win) {
    try {
      window.alert("No se pudo abrir la ventana de impresión. Permite ventanas emergentes para farmacapital.mx.");
    } catch {
      /* noop */
    }
    return false;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    try {
      win.print();
    } catch (e) {
      console.error("[recetaPrint]", e);
    }
  }, 450);
  return true;
}

/**
 * Impresión directa del navegador (hoja carta, `@page { size: letter }`), sin pestaña ni PDF.
 * Usa un iframe oculto para no depender de ventanas emergentes.
 */
export function imprimirRecetaDirecto(html) {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentWindow?.document;
  if (!doc) {
    frame.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();
  const limpiar = () => setTimeout(() => frame.remove(), 1500);
  setTimeout(() => {
    try {
      frame.contentWindow.focus();
      frame.contentWindow.onafterprint = limpiar;
      frame.contentWindow.print();
    } catch (e) {
      console.error("[recetaPrint]", e);
    }
    setTimeout(limpiar, 60000);
  }, 350);
  return true;
}

export function recetaOptsDesdeFila(receta, extra = {}) {
  if (!receta) return extra;
  return {
    folio: receta.folio,
    cita: {
      id: receta.cita_id,
      nombre: receta.paciente_nombre,
      telefono: receta.paciente_telefono,
      fecha: receta.created_at,
      hora: "",
      motivo: extra.motivo || "",
    },
    medico: {
      nombre: receta.medico_nombre,
      cedula: receta.medico_cedula,
      especialidad: receta.medico_especialidad,
      institucion: receta.medico_institucion,
    },
    medicamentos: receta.medicamentos,
    diagnostico: receta.diagnostico,
    notas: receta.notas,
    alergias: receta.alergias_snapshot,
    pacienteExtra: { edad: receta.paciente_edad, sexo: receta.paciente_sexo, peso: extra.peso || receta.paciente_peso || "" },
    firmaModo: receta.firma_modo,
    firmaDataUrl: receta.firma_data_url,
    seguimiento: extra.seguimiento || "",
    indicacionesGenerales: receta.indicaciones_generales || "",
    ...extra,
  };
}
