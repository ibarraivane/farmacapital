import { useEffect, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { Inp } from "../../ui";
import { C_LIGHT } from "../../constants";
import { formatTelefonoMx, ultimos10 } from "../../utils/telefonoMx";

const C = C_LIGHT;

/** Estado vacío del bloque «Paciente» de Nueva cita. */
export const PACIENTE_VACIO = {
  q: "",
  paciente: null, // { cliente_id, nombre, telefono, telefono_es_contacto, edad, ... }
  nuevo: null, // { nombre, telefono, fechaNacimiento } cuando se registra
  telefonoFaltante: "", // si el paciente elegido no tiene ningún teléfono
  avisoNombre: null,
  nombreRevisado: "",
};

function soloDigitos(s) {
  return String(s || "").replace(/\D/g, "");
}

/** Nombre y apellido: al menos dos palabras. */
export function nombreCompleto(s) {
  return String(s || "").trim().split(/\s+/).filter(Boolean).length >= 2;
}

/** Qué falta para poder guardar la cita. "" si ya se puede. */
export function faltaParaGuardar(v) {
  if (v?.paciente) {
    if (ultimos10(v.paciente.telefono).length !== 10 && ultimos10(v.telefonoFaltante).length !== 10) {
      return "Este paciente no tiene teléfono. Escribe uno de contacto (10 dígitos).";
    }
    return "";
  }
  if (v?.nuevo) {
    if (!nombreCompleto(v.nuevo.nombre)) return "Escribe nombre y apellido del paciente nuevo.";
    if (ultimos10(v.nuevo.telefono).length !== 10) return "Escribe un teléfono de 10 dígitos (si es niño, el de mamá o papá).";
    if (v.avisoNombre) return "Ya hay un paciente con nombre parecido. Confirma si es la misma persona.";
    return "";
  }
  return "Busca al paciente por nombre o teléfono. Si no aparece, regístralo como nuevo.";
}

/** Datos con los que se guarda la cita, una vez que faltaParaGuardar(v) es "". */
export function datosCita(v) {
  if (v.paciente) {
    const tel = ultimos10(v.paciente.telefono).length === 10 ? v.paciente.telefono : v.telefonoFaltante;
    return { pacienteId: v.paciente.cliente_id, nombre: v.paciente.nombre, telefono: tel, nuevo: null };
  }
  return { pacienteId: null, nombre: v.nuevo.nombre.trim(), telefono: v.nuevo.telefono, nuevo: v.nuevo };
}

function tok() {
  return sessionStorage.getItem("farmacapital_session_token");
}

async function buscar(q) {
  const { data, error } = await supabase.rpc("empleado_buscar_paciente", { p_session_token: tok(), p_q: q });
  if (error) throw error;
  return {
    modo: data?.modo || "vacio",
    resultados: Array.isArray(data?.resultados) ? data.resultados : [],
    parecidos: Array.isArray(data?.parecidos) ? data.parecidos : [],
  };
}

function fechaCorta(iso) {
  if (!iso) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y) return String(iso);
  return new Date(y, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

export function Resumen({ p }) {
  const n = Number(p.consultas || 0);
  const tel = ultimos10(p.telefono).length === 10 ? formatTelefonoMx(p.telefono) : "sin teléfono";
  return (
    <span>
      <strong>{p.nombre}</strong>
      {p.edad != null && p.edad !== "" ? ` · ${p.edad} años` : ""}
      {` · ${tel}${p.telefono_es_contacto ? " (contacto)" : ""}`}
      {n > 0 ? ` · ${n} consulta${n === 1 ? "" : "s"}, última ${fechaCorta(p.ultima_consulta)}` : " · sin consultas"}
    </span>
  );
}

const caja = (bg, borde) => ({
  background: bg, border: `1px solid ${borde}`, borderRadius: 10, padding: "10px 12px",
  fontSize: 13, color: C.text, display: "grid", gap: 8,
});
const boton = { border: `1px solid ${C.border}`, background: "#fff", color: C.text, borderRadius: 8, padding: "8px 10px", textAlign: "left", cursor: "pointer", fontSize: 13 };
const enlace = { border: "none", background: "transparent", color: "#1E3ABA", cursor: "pointer", padding: 0, fontSize: 13, textAlign: "left", fontWeight: 700 };
const etiqueta = { fontSize: 11, fontWeight: 700, color: C.textMid, marginBottom: 4 };
const campoFecha = { width: "100%", boxSizing: "border-box", padding: "9px 11px", borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", color: C.text, colorScheme: "light", fontSize: 14 };

/**
 * «Nueva cita»: se busca al paciente por nombre o por teléfono. Si no aparece, se registra.
 * Un niño o alguien sin celular se registra con el teléfono de quien lo acompaña (contacto);
 * su expediente es propio aunque comparta teléfono.
 */
export default function BuscarPaciente({ value, onChange }) {
  const v = value || PACIENTE_VACIO;
  const [res, setRes] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [error, setError] = useState("");
  const vRef = useRef(v);
  vRef.current = v;
  const set = (patch) => onChange({ ...vRef.current, ...patch });

  const q = v.q.trim();
  const dig = soloDigitos(q);
  const listoParaBuscar = dig.length >= 4 || q.replace(/\d/g, "").trim().length >= 3;

  useEffect(() => {
    if (v.paciente || v.nuevo) return undefined;
    if (!listoParaBuscar) {
      setRes(null);
      return undefined;
    }
    let vivo = true;
    setBuscando(true);
    const t = setTimeout(async () => {
      try {
        const r = await buscar(q);
        if (vivo) { setRes(r); setError(""); }
      } catch (e) {
        if (vivo) setError(String(e?.message || e));
      } finally {
        if (vivo) setBuscando(false);
      }
    }, 300);
    return () => { vivo = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, !!v.paciente, !!v.nuevo]);

  const elegir = (p) => set({ paciente: p, nuevo: null, avisoNombre: null, telefonoFaltante: "" });

  const registrarNuevo = () => {
    const esTel = dig.length >= 7 && dig.length >= q.replace(/\s/g, "").length - 3;
    set({
      paciente: null,
      nuevo: { nombre: esTel ? "" : q, telefono: esTel ? dig.slice(-10) : "", fechaNacimiento: "" },
      avisoNombre: null,
      nombreRevisado: "",
    });
  };

  const setNuevo = (patch) => set({ nuevo: { ...vRef.current.nuevo, ...patch }, ...("nombre" in patch ? { avisoNombre: null } : {}) });

  // Paciente nuevo: antes de crearlo, revisa si ya hay alguien con nombre parecido.
  const revisarNombre = async () => {
    const cur = vRef.current;
    const nom = String(cur.nuevo?.nombre || "").trim();
    if (!cur.nuevo || nom.length < 5 || cur.nombreRevisado === nom) return;
    try {
      const r = await buscar(nom);
      onChange({ ...vRef.current, nombreRevisado: nom, avisoNombre: r.resultados.length ? r.resultados.slice(0, 5) : null });
    } catch {
      /* si falla la revisión, no bloquea */
    }
  };

  // Paciente elegido.
  if (v.paciente) {
    const sinTel = ultimos10(v.paciente.telefono).length !== 10;
    return (
      <div style={{ display: "grid", gap: 8 }}>
        <div style={caja("#f0fdf4", "#86efac")} data-testid="paciente-elegido">
          <div style={{ fontWeight: 800 }}>Paciente</div>
          <Resumen p={v.paciente} />
          <button type="button" style={enlace} onClick={() => set({ paciente: null })}>Cambiar paciente</button>
        </div>
        {sinTel && (
          <div>
            <div style={etiqueta}>Teléfono de contacto (no tiene registrado)</div>
            <Inp inputMode="tel" value={v.telefonoFaltante} onChange={(e) => set({ telefonoFaltante: e.target.value })} placeholder="10 dígitos" aria-label="Teléfono de contacto" />
          </div>
        )}
      </div>
    );
  }

  // Registro de paciente nuevo.
  if (v.nuevo) {
    return (
      <div style={{ display: "grid", gap: 10 }} data-testid="paciente-nuevo">
        <div style={{ fontWeight: 800, fontSize: 14, color: C.text }}>Paciente nuevo</div>
        <div>
          <div style={etiqueta}>Nombre y apellido</div>
          <Inp value={v.nuevo.nombre} onChange={(e) => setNuevo({ nombre: e.target.value })} onBlur={revisarNombre} placeholder="Nombre y apellido" aria-label="Nombre del paciente" />
        </div>
        {v.avisoNombre && (
          <div style={caja("#fffbeb", "#fcd34d")} data-testid="paciente-nombre-parecido">
            <div style={{ fontWeight: 800 }}>Ya hay un paciente con nombre parecido. ¿Es la misma persona?</div>
            {v.avisoNombre.map((p) => (
              <button key={p.cliente_id} type="button" style={boton} onClick={() => elegir(p)}>
                <Resumen p={p} />
              </button>
            ))}
            <button type="button" style={enlace} onClick={() => set({ avisoNombre: null })}>No, es otra persona</button>
          </div>
        )}
        <div>
          <div style={etiqueta}>Teléfono</div>
          <Inp inputMode="tel" value={v.nuevo.telefono} onChange={(e) => setNuevo({ telefono: e.target.value })} placeholder="10 dígitos" aria-label="Teléfono del paciente" />
          <div style={{ fontSize: 12, color: C.textMid, marginTop: 4 }}>Si es niño o no tiene celular: el de mamá, papá o quien lo acompaña.</div>
        </div>
        <div>
          <div style={etiqueta}>Fecha de nacimiento (opcional)</div>
          <input type="date" value={v.nuevo.fechaNacimiento} onChange={(e) => setNuevo({ fechaNacimiento: e.target.value })} aria-label="Fecha de nacimiento" style={campoFecha} />
        </div>
        <button type="button" style={enlace} onClick={() => set({ nuevo: null })}>← Volver a buscar</button>
      </div>
    );
  }

  // Búsqueda.
  const resultados = res?.resultados || [];
  const parecidos = res?.parecidos || [];
  return (
    <div style={{ display: "grid", gap: 10 }}>
      <div>
        <div style={etiqueta}>Buscar paciente</div>
        <Inp autoFocus value={v.q} onChange={(e) => set({ q: e.target.value })} placeholder="Nombre o teléfono" aria-label="Buscar paciente" />
        {!listoParaBuscar && <div style={{ fontSize: 12, color: C.textMid, marginTop: 4 }}>Escribe el nombre o el teléfono para ver si ya es paciente.</div>}
        {buscando && <div style={{ fontSize: 12, color: C.textMid, marginTop: 4 }}>Buscando…</div>}
        {error && <div style={{ fontSize: 12, color: "#b91c1c", marginTop: 4 }}>No se pudo buscar: {error}</div>}
      </div>

      {listoParaBuscar && res && !buscando && (
        <>
          {resultados.length > 0 && (
            <div style={caja("#f8fafc", C.border)} data-testid="resultados-paciente">
              <div style={{ fontWeight: 800 }}>Toca al paciente que viene</div>
              {resultados.map((p) => (
                <button key={p.cliente_id} type="button" style={boton} onClick={() => elegir(p)}>
                  <Resumen p={p} />
                </button>
              ))}
            </div>
          )}
          {resultados.length === 0 && parecidos.length > 0 && (
            <div style={caja("#fffbeb", "#fcd34d")} data-testid="paciente-parecido">
              <div style={{ fontWeight: 800 }}>Nadie tiene ese número. ¿Es alguno de estos? (un dígito distinto)</div>
              {parecidos.map((p) => (
                <button key={p.cliente_id} type="button" style={boton} onClick={() => elegir(p)}>
                  <Resumen p={p} />
                </button>
              ))}
            </div>
          )}
          {resultados.length === 0 && parecidos.length === 0 && (
            <div style={{ fontSize: 13, color: C.textMid }}>No hay ningún paciente con «{q}».</div>
          )}
          <button type="button" style={enlace} onClick={registrarNuevo}>
            {resultados.length ? "No está en la lista: registrar paciente nuevo" : "Registrar paciente nuevo"}
          </button>
        </>
      )}
    </div>
  );
}
