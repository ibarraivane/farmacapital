import { useEffect, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { Inp } from "../../ui";
import { C_LIGHT } from "../../constants";
import { formatTelefonoMx, ultimos10 } from "../../utils/telefonoMx";

const C = C_LIGHT;

/** Valor vacío del bloque de paciente en «Nueva cita». */
export const PACIENTE_VACIO = {
  telefono: "",
  nombre: "",
  pacienteId: null,
  esNuevo: false,
  buscado: "",
  avisoNombre: null,
};

/**
 * ¿Ya se puede guardar? Devuelve el mensaje que falta o "".
 * Regla: primero el teléfono; luego elegir al paciente registrado o confirmar que es nuevo.
 */
export function faltaParaGuardar(v) {
  const d = ultimos10(v?.telefono);
  if (d.length !== 10) return "Primero escribe el teléfono del paciente (10 dígitos).";
  if (v.buscado !== d) return "Espera a que termine de buscar el teléfono.";
  if (!v.pacienteId && !v.esNuevo) return "Elige al paciente registrado o confirma que es paciente nuevo.";
  if (v.avisoNombre) return "Hay un paciente con nombre parecido. Confirma si es la misma persona.";
  if (!String(v.nombre || "").trim()) return "Escribe el nombre del paciente.";
  return "";
}

function tok() {
  return sessionStorage.getItem("farmacapital_session_token");
}

async function buscar(telefono, nombre) {
  const { data, error } = await supabase.rpc("empleado_buscar_paciente_telefono", {
    p_session_token: tok(),
    p_telefono: telefono,
    p_nombre: nombre || null,
  });
  if (error) throw error;
  return {
    exactos: Array.isArray(data?.exactos) ? data.exactos : [],
    parecidos: Array.isArray(data?.parecidos) ? data.parecidos : [],
  };
}

function fechaCorta(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y) return String(iso);
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

function Resumen({ p }) {
  const n = Number(p.consultas || 0);
  return (
    <span>
      <strong>{p.nombre}</strong> · {formatTelefonoMx(p.telefono)}
      {n > 0 ? ` · ${n} consulta${n === 1 ? "" : "s"}, última ${fechaCorta(p.ultima_consulta)}` : " · sin consultas"}
    </span>
  );
}

const caja = (bg, borde) => ({
  background: bg,
  border: `1px solid ${borde}`,
  borderRadius: 10,
  padding: "10px 12px",
  fontSize: 13,
  color: C.text,
  display: "grid",
  gap: 8,
});

const boton = (activo) => ({
  border: activo ? "2px solid #047857" : `1px solid ${C.border}`,
  background: activo ? "#ecfdf5" : "#fff",
  color: C.text,
  borderRadius: 8,
  padding: "8px 10px",
  textAlign: "left",
  cursor: "pointer",
  fontSize: 13,
});

const enlace = { border: "none", background: "transparent", color: "#1E3ABA", cursor: "pointer", padding: 0, fontSize: 13, textAlign: "left" };

/**
 * «Nueva cita»: primero el teléfono. Si ya es paciente, se elige y la cita queda en su expediente.
 * Si no, sugiere pacientes con un dígito distinto o nombre parecido antes de crear a alguien nuevo.
 */
export default function PacienteTelefonoPrimero({ value, onChange }) {
  const v = value || PACIENTE_VACIO;
  const [res, setRes] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const vRef = useRef(v);
  vRef.current = v;
  const set = (patch) => onChange({ ...vRef.current, ...patch });

  const d10 = ultimos10(v.telefono);

  useEffect(() => {
    if (d10.length !== 10) {
      setRes(null);
      setError("");
      return undefined;
    }
    let vivo = true;
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const r = await buscar(d10, null);
        if (!vivo) return;
        setRes(r);
        setError("");
        const unico = r.exactos.length === 1 ? r.exactos[0] : null;
        onChange({
          ...vRef.current,
          buscado: d10,
          pacienteId: unico ? unico.cliente_id : null,
          nombre: unico ? unico.nombre : (vRef.current.pacienteId ? "" : vRef.current.nombre),
          esNuevo: r.exactos.length === 0 && r.parecidos.length === 0,
          avisoNombre: null,
        });
      } catch (e) {
        if (vivo) setError(String(e?.message || e));
      } finally {
        if (vivo) setBuscando(false);
      }
    }, 300);
    return () => { vivo = false; clearTimeout(t); };
    // Solo cuando cambian los 10 dígitos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d10]);

  // Paciente nuevo: al terminar de escribir el nombre, revisa si alguien con nombre parecido ya existe.
  const revisarNombre = async () => {
    const cur = vRef.current;
    if (cur.pacienteId || !cur.esNuevo || String(cur.nombre || "").trim().length < 5 || cur.nombreRevisado === cur.nombre) return;
    try {
      const r = await buscar(d10, cur.nombre);
      const porNombre = r.parecidos.filter((p) => p.por === "nombre");
      onChange({ ...vRef.current, nombreRevisado: cur.nombre, avisoNombre: porNombre.length ? porNombre : null });
    } catch {
      /* si falla la revisión, no bloquea */
    }
  };

  const elegir = (p, { usarSuTelefono = false } = {}) => {
    set({
      pacienteId: p.cliente_id,
      nombre: p.nombre,
      esNuevo: false,
      avisoNombre: null,
      ...(usarSuTelefono ? { telefono: ultimos10(p.telefono), buscado: ultimos10(p.telefono) } : {}),
    });
    if (usarSuTelefono) setRes({ exactos: [p], parecidos: [] });
  };

  const listo = d10.length === 10 && v.buscado === d10 && !buscando;
  const exactos = res?.exactos || [];
  const parecidos = res?.parecidos || [];

  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, color: C.textMid, marginBottom: 4 }}>Teléfono del paciente</div>
        <Inp
          autoFocus
          inputMode="tel"
          value={v.telefono}
          onChange={(e) => set({ telefono: e.target.value, pacienteId: null, esNuevo: false, avisoNombre: null })}
          placeholder="10 dígitos"
          aria-label="Teléfono del paciente"
        />
        {d10.length < 10 && (
          <div style={{ fontSize: 12, color: C.textMid, marginTop: 4 }}>Primero el teléfono: así vemos si ya es paciente.</div>
        )}
        {buscando && <div style={{ fontSize: 12, color: C.textMid, marginTop: 4 }}>Buscando…</div>}
        {error && <div style={{ fontSize: 12, color: "#b91c1c", marginTop: 4 }}>No se pudo buscar: {error}</div>}
      </div>

      {listo && exactos.length > 0 && (
        <div style={caja("#f0fdf4", "#86efac")} data-testid="paciente-registrado">
          <div style={{ fontWeight: 800 }}>{exactos.length === 1 ? "Ya es paciente" : "Con este teléfono hay varios pacientes"}</div>
          {exactos.map((p) => (
            <button key={p.cliente_id} type="button" style={boton(v.pacienteId === p.cliente_id)} onClick={() => elegir(p)}>
              <Resumen p={p} />
            </button>
          ))}
          {exactos.length > 1 && !v.pacienteId && (
            <div style={{ fontSize: 12, color: C.textMid }}>Toca al paciente que viene hoy.</div>
          )}
        </div>
      )}

      {listo && exactos.length === 0 && parecidos.length > 0 && !v.esNuevo && !v.pacienteId && (
        <div style={caja("#fffbeb", "#fcd34d")} data-testid="paciente-parecido">
          <div style={{ fontWeight: 800 }}>Nadie tiene este número. ¿Es alguno de estos pacientes?</div>
          {parecidos.map((p) => (
            <button key={p.cliente_id} type="button" style={boton(false)} onClick={() => elegir(p, { usarSuTelefono: true })}>
              <Resumen p={p} />
              {p.por === "telefono" ? " · un dígito distinto" : " · nombre parecido"}
            </button>
          ))}
          <button type="button" style={enlace} onClick={() => set({ esNuevo: true, pacienteId: null })}>
            No, es paciente nuevo
          </button>
        </div>
      )}

      {listo && (v.pacienteId || v.esNuevo) && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.textMid, marginBottom: 4 }}>
            {v.pacienteId ? "Paciente" : "Paciente nuevo: nombre y apellido"}
          </div>
          <Inp
            value={v.nombre}
            onChange={(e) => set({ nombre: e.target.value, avisoNombre: null })}
            onBlur={revisarNombre}
            placeholder="Nombre y apellido"
            aria-label="Nombre del paciente"
          />
        </div>
      )}

      {v.avisoNombre && (
        <div style={caja("#fffbeb", "#fcd34d")} data-testid="paciente-nombre-parecido">
          <div style={{ fontWeight: 800 }}>Ya hay un paciente con nombre parecido. ¿Es la misma persona?</div>
          {v.avisoNombre.map((p) => (
            <button key={p.cliente_id} type="button" style={boton(false)} onClick={() => elegir(p, { usarSuTelefono: true })}>
              <Resumen p={p} />
            </button>
          ))}
          <button type="button" style={enlace} onClick={() => set({ avisoNombre: null })}>
            No, es otra persona
          </button>
        </div>
      )}
    </div>
  );
}
