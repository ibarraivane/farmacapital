import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { C_LIGHT } from "../../constants";
import { Inp, showToast } from "../../ui";
import { renglonesConAlergiaSinConfirmar } from "../../utils/alergiaAlerta";
import { MSG_CONTROLADO, esControlado } from "../../utils/recetaBuscador";
import { serializeMeds, filaDesdeProducto, filaLibre, fraseFila } from "../../utils/recetaFilas";
import { buildRecetaHtml, imprimirRecetaDirecto, validarRecetaMx } from "../../utils/recetaPrint";
import { marcarRecetaImpresa } from "../../lib/recetaImpresa";
import { formatTelefonoMx } from "../../utils/telefonoMx";
import { hoyISOMexico } from "../../lib/fecha";
import BuscadorMedicamentoPanel from "./BuscadorMedicamentoPanel";
import RecetaFilaCard from "./RecetaFilaCard";
import FirmaPad from "./FirmaPad";
import RecetaPreviewDialog from "./RecetaPreviewDialog";
import { firmaRegistradaDeMedico, useFirmaRegistrada } from "./firmaAndrik";
import { idMedicoParaCuenta, medicoTieneFirmaRegistrada, perfilDoctora } from "../../utils/firmaMedico";
import SelectorMedico from "./SelectorMedico";
import {
  borradorVacio,
  leerBorradorRecetaLibre,
  guardarBorradorRecetaLibre,
  borrarBorradorRecetaLibre,
  resumenFilaMedicamento,
  filaListaParaConfirmar,
} from "./recetaLibreBorrador";
import { AMBAR, AMBAR_BG, C, INK, JADE } from "./fichaTema";
import CampoLista from "./CampoLista";
import { OPCIONES_EDAD, OPCIONES_PESO, OPCIONES_SEXO, edadParaLista, pesoParaLista, sexoParaLista } from "../../utils/recetaOpciones";

const fieldStyle = {
  width: "100%",
  boxSizing: "border-box",
  borderRadius: 8,
  border: `1px solid ${C.border}`,
  padding: "10px 12px",
  fontSize: 14,
  minHeight: 44,
  background: "#ffffff",
  color: C.text,
  WebkitTextFillColor: C.text,
  colorScheme: "light",
  caretColor: C.text,
};

const areaStyle = {
  ...fieldStyle,
  minHeight: 64,
  resize: "vertical",
  fontFamily: "var(--fc-body)",
  lineHeight: 1.45,
};

const btnJade = {
  minHeight: 44,
  padding: "0 14px",
  borderRadius: 10,
  border: "none",
  background: JADE,
  color: "#fff",
  fontWeight: 800,
  cursor: "pointer",
};

const btnLinea = {
  minHeight: 44,
  padding: "0 14px",
  borderRadius: 10,
  border: `1px solid ${C.border}`,
  background: "#fff",
  color: INK,
  fontWeight: 700,
  cursor: "pointer",
};

function tokenSesion() {
  try {
    return sessionStorage.getItem("farmacapital_session_token");
  } catch {
    return null;
  }
}

function MedResumen({ row, indice, onEditar, onQuitar }) {
  const { nombre, detalle } = resumenFilaMedicamento(row);
  const frase = fraseFila(row);
  return (
    <div
      data-testid="med-resumen"
      style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "12px 14px", borderRadius: 10, border: `1px solid ${C.border}`, background: "#fff" }}
    >
      <div style={{ width: 28, height: 28, borderRadius: 8, background: "#e8eef8", color: INK, fontWeight: 800, fontSize: 13, display: "grid", placeItems: "center", flexShrink: 0 }}>
        {indice}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{nombre}</div>
        <div style={{ fontSize: 13, color: C.textMid, marginTop: 2 }}>{detalle}</div>
        {frase ? <div style={{ fontSize: 12, color: C.textMid, marginTop: 4, overflowWrap: "anywhere" }}>{frase}</div> : null}
      </div>
      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        <button type="button" onClick={onEditar} style={{ ...btnLinea, minWidth: 72, padding: "0 10px" }}>
          Editar
        </button>
        <button type="button" aria-label="Quitar" onClick={onQuitar} style={{ ...btnLinea, minWidth: 44, padding: 0, color: "#b91c1c", borderColor: "#fecaca" }}>
          ✕
        </button>
      </div>
    </div>
  );
}

/**
 * Módulo solo doctora: receta sin cita.
 * Firma siempre digital · borrador en sessionStorage · un medicamento abierto a la vez.
 */
export default function RecetasDoctoraModule({ usuario }) {
  const inicial = useRef(null);
  if (inicial.current == null) {
    inicial.current = leerBorradorRecetaLibre() || borradorVacio();
  }

  const [medicos, setMedicos] = useState([]);
  const [medicoId, setMedicoId] = useState(inicial.current.medicoId || "");
  const [paciente, setPaciente] = useState(inicial.current.paciente);
  const [diagnostico, setDiagnostico] = useState(inicial.current.diagnostico || "");
  const [indicGen, setIndicGen] = useState(inicial.current.indicGen || "");
  const [medsRows, setMedsRows] = useState(inicial.current.medsRows || []);
  const [editUid, setEditUid] = useState(inicial.current.editUid || null);
  const [buscadorOpen, setBuscadorOpen] = useState(false);
  const [firmaDataUrl, setFirmaDataUrl] = useState(inicial.current.firmaDataUrl || "");
  const [enviando, setEnviando] = useState(false);
  const [previewHtml, setPreviewHtml] = useState("");
  const [ultima, setUltima] = useState(null);
  const impresaRef = useRef(null);
  const [prodList, setProdList] = useState([]);
  const [listoBorrador, setListoBorrador] = useState(false);

  useEffect(() => {
    setListoBorrador(true);
  }, []);

  useEffect(() => {
    if (!listoBorrador) return;
    guardarBorradorRecetaLibre({
      paciente,
      diagnostico,
      indicGen,
      medsRows,
      medicoId,
      firmaDataUrl,
      editUid,
    });
  }, [listoBorrador, paciente, diagnostico, indicGen, medsRows, medicoId, firmaDataUrl, editUid]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const tok = tokenSesion();
      if (!tok) return;
      const [{ data: meds }, { data: prods }] = await Promise.all([
        supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: tok }),
        supabase
          .from("productos")
          .select("id,nombre,sku,precio,stock,principio_activo,marca,presentacion,forma_farmaceutica,concentracion,contenido,requiere_receta,controlado")
          .eq("activo", true)
          .limit(800),
      ]);
      if (!vivo) return;
      const lista = Array.isArray(meds) ? meds.filter((m) => m.activo !== false) : [];
      setMedicos(lista);
      setMedicoId((prev) => {
        if (perfilDoctora(usuario)) return idMedicoParaCuenta(lista, usuario, prev);
        if (prev && lista.some((m) => String(m.id) === String(prev))) return prev;
        const propio =
          lista.find((m) => String(m.usuario_id || "") === String(usuario?.id || "")) ||
          lista.find((m) => String(m.cedula || "").trim()) ||
          lista[0];
        return propio?.id ? String(propio.id) : "";
      });
      setProdList(Array.isArray(prods) ? prods : []);
    })().catch((e) => console.warn("[RecetasDoctora]", e));
    return () => {
      vivo = false;
    };
  }, [usuario?.id, usuario?.rol]);

  const medicoSel = medicos.find((m) => String(m.id) === String(medicoId)) || null;
  useFirmaRegistrada(medicoSel, setFirmaDataUrl);
  const catalogById = useMemo(() => {
    const m = new Map();
    for (const p of prodList) m.set(Number(p.id), p);
    return m;
  }, [prodList]);

  const setPac = (patch) => setPaciente((p) => ({ ...p, ...patch }));
  const editando = medsRows.find((r) => r._uid === editUid) || null;

  const confirmarFila = () => {
    if (!editando) return;
    if (!filaListaParaConfirmar(editando)) {
      showToast("Escribe el nombre del medicamento antes de confirmar.", "warning");
      return;
    }
    setEditUid(null);
  };

  const agregarProducto = (item, { alergiaConfirmada = false } = {}) => {
    if (esControlado(item)) {
      showToast(MSG_CONTROLADO, "warning");
      return;
    }
    if (medsRows.some((r) => r.producto_id != null && Number(r.producto_id) === Number(item.id))) {
      showToast("Ese medicamento ya está en la receta.", "warning");
      return;
    }
    const fila = filaDesdeProducto(item, { alergiaConfirmada });
    setMedsRows((rows) => {
      if (editUid) {
        return rows.map((r) => (r._uid === editUid ? fila : r));
      }
      return [...rows, fila];
    });
    setEditUid(fila._uid);
    setBuscadorOpen(false);
  };

  const empezarLibre = () => {
    const fila = filaLibre();
    setMedsRows((rows) => [...rows.filter((r) => r._uid !== editUid || filaListaParaConfirmar(r)), fila]);
    setEditUid(fila._uid);
    setBuscadorOpen(false);
  };

  const abrirAgregar = () => {
    if (editUid) {
      showToast("Confirma el medicamento con «Listo» antes de agregar otro.", "warning");
      return;
    }
    setBuscadorOpen(true);
  };

  const recetaValida = () => {
    if (editUid) {
      showToast("Pulsa «Listo» en el medicamento abierto antes de emitir.", "warning");
      return false;
    }
    if (!String(paciente.nombre || "").trim()) {
      showToast("Captura el nombre del paciente.", "warning");
      return false;
    }
    const v = validarRecetaMx({
      medico: medicoSel,
      medicamentos: serializeMeds(medsRows),
      diagnostico,
      firmaModo: "digital",
      firmaDataUrl,
    });
    if (!v.ok) {
      showToast(v.errores[0], "warning");
      return false;
    }
    const sinConfirmar = renglonesConAlergiaSinConfirmar(paciente.alergias, medsRows);
    if (sinConfirmar.length) {
      showToast(
        `Alerta de alergia sin confirmar en ${sinConfirmar.map((f) => f.medicamento).join(", ")}. Edita el renglón y confirma.`,
        "warning"
      );
      return false;
    }
    return true;
  };

  const payloadEmitir = () => ({
    medico_id: medicoSel?.id || null,
    medico_nombre: medicoSel?.nombre,
    medico_cedula: medicoSel?.cedula,
    medico_especialidad: medicoSel?.especialidad,
    medico_institucion: medicoSel?.institucion,
    paciente_nombre: paciente.nombre.trim(),
    paciente_telefono: paciente.telefono.trim() || null,
    paciente_edad: paciente.edad.trim() || null,
    paciente_sexo: paciente.sexo.trim() || null,
    paciente_peso: String(paciente.peso || "").replace(/\s*kg\s*$/i, "").trim() || null,
    diagnostico: diagnostico.trim(),
    alergias_snapshot: paciente.alergias.trim() || null,
    medicamentos: serializeMeds(medsRows),
    indicaciones_generales: indicGen.trim() || null,
    firma_modo: "digital",
    firma_data_url: firmaDataUrl,
  });

  const emitir = async () => {
    const tok = tokenSesion();
    if (!tok) throw new Error("Sesión expirada.");
    const { data: resp, error } = await supabase.rpc("empleado_emitir_receta_libre", {
      p_session_token: tok,
      p_payload: payloadEmitir(),
    });
    if (error) throw error;
    if (!resp?.success) throw new Error(resp?.error || "No se pudo emitir");
    const emitida = { id: resp.receta_id, folio: resp.folio };
    setUltima(emitida);
    return emitida;
  };

  const despuesDeEmitir = () => {
    borrarBorradorRecetaLibre();
    const vacio = borradorVacio();
    setPaciente(vacio.paciente);
    setDiagnostico("");
    setIndicGen("");
    setMedsRows([]);
    setEditUid(null);
    setFirmaDataUrl("");
    firmaRegistradaDeMedico(medicoSel).then((url) => {
      if (url) setFirmaDataUrl(url);
    });
  };

  const optsReceta = (folio) => ({
    folio: folio || "VISTA PREVIA",
    cita: {
      nombre: paciente.nombre.trim(),
      telefono: paciente.telefono.trim(),
      fecha: hoyISOMexico(),
    },
    medico: medicoSel,
    medicamentos: serializeMeds(medsRows),
    diagnostico,
    alergias: paciente.alergias,
    pacienteExtra: {
      edad: paciente.edad,
      sexo: paciente.sexo,
      peso: String(paciente.peso || "").replace(/\s*kg\s*$/i, "").trim(),
    },
    firmaModo: "digital",
    firmaDataUrl,
    indicacionesGenerales: indicGen.trim(),
  });

  /** Abre la hoja para revisarla. Todavía no la manda a farmacia. */
  const revisarReceta = () => {
    if (enviando || !recetaValida()) return;
    impresaRef.current = null;
    setPreviewHtml(buildRecetaHtml(optsReceta("VISTA PREVIA")));
  };

  /** Imprime la hoja y deja la receta en la cola de farmacia. */
  const imprimirReceta = async () => {
    if (enviando) return;
    if (impresaRef.current?.html) {
      if (imprimirRecetaDirecto(impresaRef.current.html)) marcarRecetaImpresa(impresaRef.current.id);
      return;
    }
    if (!recetaValida()) return;
    setEnviando(true);
    try {
      const { id, folio } = await emitir();
      const html = buildRecetaHtml(optsReceta(folio));
      impresaRef.current = { id, folio, html };
      setPreviewHtml(html);
      const ok = imprimirRecetaDirecto(html);
      // Ya salió en el consultorio: el mostrador la ve como «Impresa» y no la vuelve a imprimir.
      if (ok) marcarRecetaImpresa(id);
      despuesDeEmitir();
      showToast(
        ok
          ? `Receta ${folio} lista para imprimir. También está en farmacia para surtir.`
          : `Receta ${folio} quedó en farmacia, pero no se abrió la impresión. Pulsa Imprimir otra vez.`,
        ok ? "success" : "warning"
      );
    } catch (e) {
      const msg = String(e.message || e);
      if (/empleado_emitir_receta_libre|does not exist|404|PGRST/i.test(msg)) {
        showToast("Falta correr sql/patch_consultorio_receta_libre_20261205.sql en Supabase.", "error");
      } else {
        showToast(msg, "error");
      }
    } finally {
      setEnviando(false);
    }
  };

  const limpia = () => {
    const hay = Boolean(
      paciente.nombre || paciente.telefono || diagnostico || indicGen || medsRows.length
    );
    if (
      hay &&
      !window.confirm(
        "¿Limpiar la receta?\n\nSe quitan el paciente, los medicamentos, el diagnóstico y las indicaciones."
      )
    ) {
      return;
    }
    borrarBorradorRecetaLibre();
    const vacio = borradorVacio();
    setPaciente(vacio.paciente);
    setDiagnostico("");
    setIndicGen("");
    setMedsRows([]);
    setEditUid(null);
    setFirmaDataUrl("");
    firmaRegistradaDeMedico(medicoSel).then((url) => {
      if (url) setFirmaDataUrl(url);
    });
    setUltima(null);
  };

  const confirmados = medsRows.filter((r) => r._uid !== editUid);
  const hayBorrador =
    Boolean(paciente.nombre || diagnostico || medsRows.length || firmaDataUrl || indicGen);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 720, margin: "0 auto", padding: "0 4px 32px" }}>
      <div>
        <div style={{ fontSize: 22, fontWeight: 800, color: INK }}>Recetas</div>
        <div style={{ fontSize: 13, color: C.textMid, marginTop: 4 }}>
          Sin cita. La firma es digital. El borrador se guarda si sales a otro módulo.
        </div>
      </div>

      {hayBorrador && !ultima && (
        <div style={{ padding: "8px 12px", borderRadius: 10, background: "#eef6ff", border: `1px solid ${C.border}`, fontSize: 12, color: C.textMid }}>
          Borrador guardado en este dispositivo · se recupera al volver a Recetas
        </div>
      )}

      {ultima?.folio && (
        <div style={{ padding: "10px 14px", borderRadius: 10, background: `${JADE}18`, border: `1px solid ${JADE}`, color: INK, fontWeight: 700, fontSize: 13 }}>
          Última emitida: {ultima.folio}
        </div>
      )}

      <section style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: INK, marginBottom: 12 }}>Paciente</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, gridColumn: "1 / -1" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Nombre</span>
            <Inp className="farmacapital-field-input" value={paciente.nombre} onChange={(e) => setPac({ nombre: e.target.value })} style={fieldStyle} placeholder="Nombre completo" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Teléfono</span>
            <Inp
              className="farmacapital-field-input"
              value={paciente.telefono}
              onChange={(e) => setPac({ telefono: e.target.value.replace(/\D/g, "").slice(0, 10) })}
              style={fieldStyle}
              placeholder="55 1234 5678"
              inputMode="tel"
            />
            {paciente.telefono.length >= 10 && (
              <span style={{ fontSize: 11, color: C.textMid }}>{formatTelefonoMx(paciente.telefono)}</span>
            )}
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Edad</span>
            <CampoLista ariaLabel="Edad" value={edadParaLista(paciente.edad)} onChange={(v) => setPac({ edad: v })} opciones={OPCIONES_EDAD} placeholder="Elige edad" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Sexo</span>
            <CampoLista ariaLabel="Sexo" value={sexoParaLista(paciente.sexo)} onChange={(v) => setPac({ sexo: v })} opciones={OPCIONES_SEXO} placeholder="Elige" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Peso</span>
            <CampoLista ariaLabel="Peso" value={pesoParaLista(paciente.peso)} onChange={(v) => setPac({ peso: v })} opciones={OPCIONES_PESO} placeholder="Elige" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, gridColumn: "1 / -1" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Alergias</span>
            <Inp className="farmacapital-field-input" value={paciente.alergias} onChange={(e) => setPac({ alergias: e.target.value })} style={fieldStyle} placeholder="Penicilina, AINEs…" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, gridColumn: "1 / -1" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Diagnóstico</span>
            <textarea
              className="farmacapital-field-input"
              value={diagnostico}
              onChange={(e) => setDiagnostico(e.target.value)}
              style={areaStyle}
              placeholder="Diagnóstico clínico"
            />
          </label>
        </div>
      </section>

      <section style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: INK }}>
            Medicamentos{confirmados.length ? ` · ${confirmados.length}` : ""}
          </div>
          <button type="button" onClick={limpia} disabled={enviando} style={{ ...btnLinea, color: C.textMid }}>
            Limpiar
          </button>
        </div>
        <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.4, marginBottom: 10 }}>Se puede sugerir que lo compren en la farmacia. No es obligatorio.</div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {confirmados.map((row, i) => (
            <MedResumen
              key={row._uid}
              row={row}
              indice={i + 1}
              onEditar={() => {
                if (editUid && editUid !== row._uid) {
                  showToast("Confirma el medicamento abierto con «Listo» primero.", "warning");
                  return;
                }
                setEditUid(row._uid);
              }}
              onQuitar={() => setMedsRows((rows) => rows.filter((r) => r._uid !== row._uid))}
            />
          ))}
        </div>

        {editando ? (
          <div data-testid="med-editor" style={{ marginTop: confirmados.length ? 12 : 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.textMid, marginBottom: 8 }}>
              Editando medicamento · completa dosis y pulsa Listo
            </div>
            <RecetaFilaCard
              row={editando}
              alergias={paciente.alergias}
              puedeEditar
              readOnly={false}
              catalogById={catalogById}
              onChange={(patch) =>
                setMedsRows((rows) => rows.map((r) => (r._uid === editando._uid ? { ...r, ...patch } : r)))
              }
              onQuitar={() => {
                setMedsRows((rows) => rows.filter((r) => r._uid !== editando._uid));
                setEditUid(null);
              }}
            />
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              <button type="button" data-testid="btn-listo-med" onClick={confirmarFila} style={{ ...btnJade, flex: 1, minWidth: 140 }}>
                Listo
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!filaListaParaConfirmar(editando)) {
                    setMedsRows((rows) => rows.filter((r) => r._uid !== editando._uid));
                  }
                  setEditUid(null);
                }}
                style={btnLinea}
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: confirmados.length ? 12 : 0, display: "flex", flexDirection: "column", gap: 8 }}>
            {medsRows.length === 0 && (
              <div style={{ padding: 14, borderRadius: 10, background: C_LIGHT.bg, color: C.textMid, fontSize: 13 }}>
                Agrega el primer medicamento. Luego «Listo» y puedes sumar otro.
              </div>
            )}
            <button type="button" data-testid="btn-agregar-med" onClick={abrirAgregar} style={{ ...btnJade, width: "100%" }}>
              {medsRows.length === 0 ? "Agregar medicamento" : "Agregar otro medicamento"}
            </button>
            <button type="button" onClick={empezarLibre} style={{ ...btnLinea, width: "100%" }}>
              Escribir a mano
            </button>
          </div>
        )}

        {!editando && (
          <label style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 14 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Indicaciones generales (opcional)</span>
            <Inp
              className="farmacapital-field-input"
              value={indicGen}
              onChange={(e) => setIndicGen(e.target.value)}
              style={fieldStyle}
              placeholder="Reposo, hidratación…"
            />
          </label>
        )}
      </section>

      <section style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: INK, marginBottom: 12 }}>Médico y firma digital</div>
        <SelectorMedico
          fijo={perfilDoctora(usuario)}
          medicos={medicos}
          value={medicoId}
          onChange={setMedicoId}
          style={{ ...fieldStyle, maxWidth: 420 }}
        />
        {medicos.length === 0 && !perfilDoctora(usuario) && (
          <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: AMBAR_BG, color: AMBAR, fontSize: 12, fontWeight: 700 }}>
            No hay médicos activos. El administrador los da de alta en Consultorio → Médicos.
          </div>
        )}
        {perfilDoctora(usuario) && !medicoSel && (
          <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: AMBAR_BG, color: AMBAR, fontSize: 12, fontWeight: 700 }}>
            Falta el registro de Andrik Rodrigo Pérez Chávez, cédula 12902081. Lo captura el administrador.
          </div>
        )}
        {medicoSel && !String(medicoSel.cedula || "").trim() && !perfilDoctora(usuario) && (
          <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: AMBAR_BG, color: AMBAR, fontSize: 12, fontWeight: 700 }}>
            Falta la cédula profesional de este médico. La captura el administrador.
          </div>
        )}
        <div style={{ marginTop: 12, fontSize: 12, color: C.textMid, marginBottom: 8 }}>Firma en el recuadro (obligatoria)</div>
        <FirmaPad
          value={firmaDataUrl}
          onChange={setFirmaDataUrl}
          registrada={medicoTieneFirmaRegistrada(medicoSel)}
        />
      </section>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", position: "sticky", bottom: 8, background: "rgba(247,249,252,0.96)", padding: "10px 0", zIndex: 5 }}>
        <button
          type="button"
          onClick={revisarReceta}
          disabled={enviando}
          style={{ flex: 1, minWidth: 180, minHeight: 48, borderRadius: 10, border: "none", background: INK, color: "#fff", fontWeight: 800, cursor: enviando ? "wait" : "pointer" }}
        >
          Revisar
        </button>
        <button type="button" onClick={limpia} disabled={enviando} style={{ ...btnLinea, minHeight: 48, color: C.textMid }}>
          Limpiar
        </button>
      </div>
      <p style={{ margin: "0 0 12px", fontSize: 12, color: C.textMid, lineHeight: 1.4 }}>
        Abre la receta para revisarla. Al imprimir también queda en farmacia para surtir.
      </p>
      <RecetaPreviewDialog
        html={previewHtml}
        folio={impresaRef.current?.folio || ""}
        imprimiendo={enviando}
        onClose={() => {
          if (!enviando) setPreviewHtml("");
        }}
        onImprimir={imprimirReceta}
      />

      <BuscadorMedicamentoPanel
        open={buscadorOpen}
        onClose={() => setBuscadorOpen(false)}
        alergias={paciente.alergias}
        idsEnReceta={medsRows.map((r) => r.producto_id).filter((x) => x != null)}
        onElegir={agregarProducto}
        onEscribirAMano={empezarLibre}
      />
    </div>
  );
}
