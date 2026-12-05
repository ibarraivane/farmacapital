import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabase";
import { C_LIGHT } from "../../constants";
import { Inp, showToast } from "../../ui";
import { renglonesConAlergiaSinConfirmar } from "../../utils/alergiaAlerta";
import { MSG_CONTROLADO, esControlado } from "../../utils/recetaBuscador";
import { serializeMeds, filaDesdeProducto, filaLibre } from "../../utils/recetaFilas";
import {
  validarRecetaMx,
  buildRecetaHtml,
  imprimirRecetaDirecto,
} from "../../utils/recetaPrint";
import { formatTelefonoMx } from "../../utils/telefonoMx";
import { ymdMexico } from "../../lib/ventasVsMeta";
import BuscadorMedicamentoPanel from "./BuscadorMedicamentoPanel";
import RecetaFilaCard from "./RecetaFilaCard";
import FirmaPad from "./FirmaPad";
import { AMBAR, AMBAR_BG, C, INK, JADE } from "./fichaTema";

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
  minHeight: 72,
  resize: "vertical",
  fontFamily: "var(--fc-body)",
  lineHeight: 1.45,
};

function tokenSesion() {
  try {
    return sessionStorage.getItem("farmacapital_session_token");
  } catch {
    return null;
  }
}

/**
 * Módulo solo para la doctora: emitir receta sin cita.
 * Paciente + medicamentos + firma → folio real e impresión.
 */
export default function RecetasDoctoraModule({ usuario }) {
  const [medicos, setMedicos] = useState([]);
  const [medicoId, setMedicoId] = useState("");
  const [paciente, setPaciente] = useState({
    nombre: "",
    telefono: "",
    edad: "",
    sexo: "",
    peso: "",
    alergias: "",
  });
  const [diagnostico, setDiagnostico] = useState("");
  const [indicGen, setIndicGen] = useState("");
  const [medsRows, setMedsRows] = useState([]);
  const [buscadorOpen, setBuscadorOpen] = useState(false);
  const [firmaModo, setFirmaModo] = useState("fisica");
  const [firmaDataUrl, setFirmaDataUrl] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [ultima, setUltima] = useState(null);
  const [prodList, setProdList] = useState([]);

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
      const propio =
        lista.find((m) => String(m.usuario_id || "") === String(usuario?.id || "")) ||
        lista.find((m) => String(m.cedula || "").trim()) ||
        lista[0];
      if (propio?.id) setMedicoId(String(propio.id));
      setProdList(Array.isArray(prods) ? prods : []);
    })().catch((e) => console.warn("[RecetasDoctora]", e));
    return () => {
      vivo = false;
    };
  }, [usuario?.id]);

  const medicoSel = medicos.find((m) => String(m.id) === String(medicoId)) || null;
  const catalogById = useMemo(() => {
    const m = new Map();
    for (const p of prodList) m.set(Number(p.id), p);
    return m;
  }, [prodList]);

  const setPac = (patch) => setPaciente((p) => ({ ...p, ...patch }));

  const agregarProducto = (item, { alergiaConfirmada = false } = {}) => {
    if (esControlado(item)) {
      showToast(MSG_CONTROLADO, "warning");
      return;
    }
    setMedsRows((rows) => {
      if (rows.some((r) => r.producto_id != null && Number(r.producto_id) === Number(item.id))) {
        showToast("Ese medicamento ya está en la receta.", "warning");
        return rows;
      }
      return [...rows, filaDesdeProducto(item, { alergiaConfirmada })];
    });
    setBuscadorOpen(false);
  };

  const recetaValida = () => {
    if (!String(paciente.nombre || "").trim()) {
      showToast("Captura el nombre del paciente.", "warning");
      return false;
    }
    const v = validarRecetaMx({
      medico: medicoSel,
      medicamentos: serializeMeds(medsRows),
      diagnostico,
      firmaModo,
      firmaDataUrl,
    });
    if (!v.ok) {
      showToast(v.errores[0], "warning");
      return false;
    }
    const sinConfirmar = renglonesConAlergiaSinConfirmar(paciente.alergias, medsRows);
    if (sinConfirmar.length) {
      showToast(
        `Alerta de alergia sin confirmar en ${sinConfirmar.map((f) => f.medicamento).join(", ")}. Pulsa «Recetar de todos modos» o quítalo.`,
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
    firma_modo: firmaModo,
    firma_data_url: firmaModo === "digital" ? firmaDataUrl : null,
  });

  const optsImpresion = (folio) => ({
    folio,
    cita: {
      nombre: paciente.nombre.trim(),
      telefono: paciente.telefono.trim(),
      fecha: ymdMexico(),
    },
    medico: medicoSel || {},
    medicamentos: serializeMeds(medsRows),
    diagnostico,
    alergias: paciente.alergias,
    pacienteExtra: {
      edad: paciente.edad,
      sexo: paciente.sexo,
      peso: String(paciente.peso || "").replace(/\s*kg\s*$/i, "").trim(),
    },
    indicacionesGenerales: indicGen,
    firmaModo,
    firmaDataUrl,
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

  const imprimir = async () => {
    if (enviando || !recetaValida()) return;
    setEnviando(true);
    try {
      const { folio } = await emitir();
      if (!imprimirRecetaDirecto(buildRecetaHtml(optsImpresion(folio)))) {
        showToast("No se pudo abrir la impresión del navegador.", "error");
      } else {
        showToast(`Receta ${folio} emitida.`, "success");
      }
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

  const enviarMostrador = async () => {
    if (enviando || !recetaValida()) return;
    setEnviando(true);
    try {
      const { folio } = await emitir();
      showToast(`Receta ${folio} enviada a mostrador.`, "success");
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
    setPaciente({ nombre: "", telefono: "", edad: "", sexo: "", peso: "", alergias: "" });
    setDiagnostico("");
    setIndicGen("");
    setMedsRows([]);
    setFirmaDataUrl("");
    setUltima(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 980, margin: "0 auto", padding: "0 4px 32px" }}>
      <div>
        <div style={{ fontSize: 22, fontWeight: 800, color: INK }}>Recetas</div>
        <div style={{ fontSize: 13, color: C.textMid, marginTop: 4 }}>
          Emite una receta sin cita. Solo doctora / admin. El folio queda en cola de mostrador.
        </div>
      </div>

      {ultima?.folio && (
        <div style={{ padding: "10px 14px", borderRadius: 10, background: `${JADE}18`, border: `1px solid ${JADE}`, color: INK, fontWeight: 700, fontSize: 13 }}>
          Última emitida: {ultima.folio}
        </div>
      )}

      <section style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: INK, marginBottom: 12 }}>Paciente</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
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
            <Inp className="farmacapital-field-input" value={paciente.edad} onChange={(e) => setPac({ edad: e.target.value })} style={fieldStyle} placeholder="años" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Sexo</span>
            <Inp className="farmacapital-field-input" value={paciente.sexo} onChange={(e) => setPac({ sexo: e.target.value })} style={fieldStyle} placeholder="F / M / NB" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Peso (kg)</span>
            <Inp className="farmacapital-field-input" value={paciente.peso} onChange={(e) => setPac({ peso: e.target.value })} style={fieldStyle} placeholder="70" />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 4, gridColumn: "1 / -1" }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Alergias</span>
            <textarea
              className="farmacapital-field-input"
              value={paciente.alergias}
              onChange={(e) => setPac({ alergias: e.target.value })}
              style={areaStyle}
              placeholder="Penicilina, AINEs…"
            />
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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: INK }}>Medicamentos</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => setBuscadorOpen(true)}
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: "none", background: JADE, color: "#fff", fontWeight: 800, cursor: "pointer" }}
            >
              Buscar medicamento
            </button>
            <button
              type="button"
              onClick={() => setMedsRows((r) => [...r, filaLibre()])}
              style={{ minHeight: 44, padding: "0 14px", borderRadius: 10, border: `1px solid ${C.border}`, background: "#fff", color: INK, fontWeight: 700, cursor: "pointer" }}
            >
              Escribir a mano
            </button>
          </div>
        </div>
        {medsRows.length === 0 && (
          <div style={{ padding: 16, borderRadius: 10, background: C_LIGHT.bg, color: C.textMid, fontSize: 13 }}>
            Agrega al menos un medicamento para emitir.
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {medsRows.map((row) => (
            <RecetaFilaCard
              key={row._uid}
              row={row}
              alergias={paciente.alergias}
              puedeEditar
              readOnly={false}
              catalogById={catalogById}
              onChange={(patch) => setMedsRows((rows) => rows.map((r) => (r._uid === row._uid ? { ...r, ...patch } : r)))}
              onQuitar={() => setMedsRows((rows) => rows.filter((r) => r._uid !== row._uid))}
            />
          ))}
        </div>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 12 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: C.textMid }}>Indicaciones generales</span>
          <textarea
            className="farmacapital-field-input"
            value={indicGen}
            onChange={(e) => setIndicGen(e.target.value)}
            style={areaStyle}
            placeholder="Reposo, hidratación…"
          />
        </label>
      </section>

      <section style={{ background: "#fff", border: `1px solid ${C.border}`, borderRadius: 12, padding: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: INK, marginBottom: 12 }}>Médico que prescribe</div>
        <select
          className="farmacapital-field-input farmacapital-field-select"
          value={medicoId}
          onChange={(e) => setMedicoId(e.target.value)}
          style={{ ...fieldStyle, maxWidth: 420 }}
        >
          <option value="">Selecciona médico</option>
          {medicos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre} {m.cedula ? `· Céd. ${m.cedula}` : ""}
            </option>
          ))}
        </select>
        {medicoSel && !String(medicoSel.cedula || "").trim() && (
          <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: AMBAR_BG, color: AMBAR, fontSize: 12, fontWeight: 700 }}>
            Falta la cédula profesional de este médico en Consultorio → médicos.
          </div>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
          {[
            ["fisica", "Firma física (papel)"],
            ["digital", "Firma digital"],
          ].map(([v, lab]) => (
            <button
              key={v}
              type="button"
              onClick={() => setFirmaModo(v)}
              style={{
                minHeight: 44,
                padding: "0 14px",
                borderRadius: 10,
                border: `1px solid ${firmaModo === v ? INK : C.border}`,
                background: firmaModo === v ? INK : "#fff",
                color: firmaModo === v ? "#fff" : C.textMid,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {lab}
            </button>
          ))}
        </div>
        {firmaModo === "digital" && (
          <div style={{ marginTop: 12 }}>
            <FirmaPad value={firmaDataUrl} onChange={setFirmaDataUrl} />
          </div>
        )}
      </section>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", position: "sticky", bottom: 8, background: "rgba(247,249,252,0.96)", padding: "10px 0", zIndex: 5 }}>
        <button
          type="button"
          onClick={imprimir}
          disabled={enviando}
          style={{ flex: 1, minWidth: 160, minHeight: 48, borderRadius: 10, border: `2px solid ${INK}`, background: "#fff", color: INK, fontWeight: 800, cursor: enviando ? "wait" : "pointer" }}
        >
          {enviando ? "Procesando…" : "Imprimir receta"}
        </button>
        <button
          type="button"
          onClick={enviarMostrador}
          disabled={enviando}
          style={{ flex: 1, minWidth: 160, minHeight: 48, borderRadius: 10, border: "none", background: INK, color: "#fff", fontWeight: 800, cursor: enviando ? "wait" : "pointer" }}
        >
          Enviar a mostrador
        </button>
        <button
          type="button"
          onClick={limpia}
          disabled={enviando}
          style={{ minHeight: 48, padding: "0 16px", borderRadius: 10, border: `1px solid ${C.border}`, background: "#fff", color: C.textMid, fontWeight: 700, cursor: "pointer" }}
        >
          Nueva
        </button>
      </div>

      <BuscadorMedicamentoPanel
        open={buscadorOpen}
        onClose={() => setBuscadorOpen(false)}
        alergias={paciente.alergias}
        idsEnReceta={medsRows.map((r) => r.producto_id).filter((x) => x != null)}
        onElegir={agregarProducto}
        onEscribirAMano={() => {
          setMedsRows((r) => [...r, filaLibre()]);
          setBuscadorOpen(false);
        }}
      />
    </div>
  );
}
