import { useCallback, useEffect, useState } from "react";
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from "lucide-react";
import { C_LIGHT, BRAND } from "../../constants";
import { supabase } from "../../supabase";
import { Box, Btn, showToast } from "../../ui";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import { hoyISOMexico } from "../../lib/fecha";
import {
  DIAS_SEMANA,
  cambiarPeriodicidad,
  etiquetaGasto,
  fmtMxn,
  formDesdePlantilla,
  formPlantillaVacio,
  payloadPlantilla,
  textoFrecuencia,
  validarPlantilla,
} from "../../lib/estadoResultados";

const C = C_LIGHT;

const CATEGORIAS = [
  "nomina", "renta", "servicios", "licencias", "seguros", "mantenimiento",
  "publicidad", "insumos", "comisiones", "impuestos", "financieros", "otros",
];

const inp = {
  padding: "7px 9px",
  borderRadius: 7,
  border: `1px solid ${C.border}`,
  fontSize: 12.5,
  fontWeight: 600,
  background: "#fff",
  color: C.text,
  minWidth: 0,
  width: "100%",
  boxSizing: "border-box",
};
const lbl = { display: "flex", flexDirection: "column", gap: 3, fontSize: 10.5, fontWeight: 700, color: C.textMid };
const td = { padding: "8px 10px", borderBottom: `1px solid ${C.border}`, whiteSpace: "nowrap" };
const iconBtn = (col) => ({
  display: "inline-flex", alignItems: "center", justifyContent: "center",
  width: 28, height: 28, borderRadius: 7, border: `1px solid ${col}40`,
  background: "#fff", color: col, cursor: "pointer",
});

function token() {
  try { return sessionStorage.getItem("farmacapital_session_token"); } catch { return null; }
}

/**
 * Gastos fijos: sueldos, suscripciones, renta… Se registran solos cada
 * semana / mes. Se pueden editar (precio, día, concepto), pausar o borrar.
 */
export default function GastosFijosPanel({ onCambio, showConfirm }) {
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [form, setForm] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const hoy = hoyISOMexico();
  const inicioMes = `${hoy.slice(0, 7)}-01`;

  const cargar = useCallback(async () => {
    const tok = token();
    if (!tok) { setCargando(false); return; }
    const { data: d, error } = await supabase.rpc("admin_gastos_fijos_listar", { p_session_token: tok });
    const out = parseRpcJsonObject(d);
    setCargando(false);
    if (error || !out.success) {
      setData({ error: /could not find|does not exist|schema cache/i.test(error?.message || "")
        ? "Falta aplicar en la base la actualización de gastos fijos."
        : (out.error || error?.message || "No se pudieron cargar") });
      return;
    }
    setData(out);
    if (out.generados_ahora > 0 && typeof onCambio === "function") onCambio();
  }, [onCambio]);

  useEffect(() => { cargar(); }, [cargar]);

  const guardar = async () => {
    const err = validarPlantilla(form);
    if (err) { showToast(err, "warning"); return; }
    const tok = token();
    if (!tok) { showToast("Sesión no iniciada", "error"); return; }
    setGuardando(true);
    const { data: d, error } = await supabase.rpc("admin_gastos_fijos_guardar", {
      p_session_token: tok,
      p_plantilla: payloadPlantilla(form, { inicioMes }),
    });
    setGuardando(false);
    const out = parseRpcJsonObject(d);
    if (error || !out.success) {
      showToast(out.error || error?.message || "No se guardó", "error");
      return;
    }
    showToast(form.id ? "Gasto fijo actualizado" : "Gasto fijo agregado", "success");
    setForm(null);
    cargar();
    if (typeof onCambio === "function") onCambio();
  };

  const pausar = async (p) => {
    const tok = token();
    if (!tok) return;
    const { data: d, error } = await supabase.rpc("admin_gastos_fijos_guardar", {
      p_session_token: tok,
      p_plantilla: payloadPlantilla({ ...formDesdePlantilla(p), activa: !p.activa, aplicar_mes: false }),
    });
    const out = parseRpcJsonObject(d);
    if (error || !out.success) { showToast(out.error || error?.message || "No se pudo", "error"); return; }
    showToast(p.activa ? `${p.concepto} en pausa: ya no se registra` : `${p.concepto} activo otra vez`, "success");
    cargar();
    if (typeof onCambio === "function") onCambio();
  };

  const borrar = (p) => {
    const run = async (quitarMes) => {
      const tok = token();
      if (!tok) return;
      const { data: d, error } = await supabase.rpc("admin_gastos_fijos_eliminar", {
        p_session_token: tok,
        p_id: p.id,
        p_quitar_desde: quitarMes ? inicioMes : null,
      });
      const out = parseRpcJsonObject(d);
      if (error || !out.success) { showToast(out.error || error?.message || "No se borró", "error"); return; }
      showToast(`${p.concepto} borrado${out.gastos_quitados ? ` · se quitaron ${out.gastos_quitados} cargo(s) de este mes` : ""}`, "success");
      if (form?.id === p.id) setForm(null);
      cargar();
      if (typeof onCambio === "function") onCambio();
    };
    if (typeof showConfirm === "function") {
      showConfirm(
        "Borrar gasto fijo",
        `¿Borrar «${p.concepto}»? Deja de registrarse. Lo de meses pasados se queda; si este mes ya se registró, `
          + "quítalo en la lista de gastos.",
        () => run(false),
        true,
      );
    } else {
      run(false);
    }
  };

  const plantillas = data?.plantillas || [];

  return (
    <Box style={{ padding: 14, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 8 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, color: C.text, fontWeight: 800, fontSize: 14 }}>
            <Repeat size={15} strokeWidth={2.2} aria-hidden /> Gastos fijos
            {data?.total_mensual ? (
              <span style={{ color: C.textMid, fontWeight: 700, fontSize: 12 }}>· {fmtMxn(data.total_mensual)} al mes</span>
            ) : null}
          </div>
          <div style={{ color: C.textMid, fontSize: 11.5, marginTop: 2 }}>
            Se registran solos el día que tocan. Cambia el precio o el día cuando quieras.
          </div>
        </div>
        {!form ? (
          <Btn sm col={BRAND.primary} onClick={() => setForm(formPlantillaVacio(hoy))}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><Plus size={13} aria-hidden /> Agregar</span>
          </Btn>
        ) : null}
      </div>

      {form ? (
        <div style={{ border: `1px solid ${BRAND.primary}40`, background: `${BRAND.primary}08`, borderRadius: 10, padding: 10, marginBottom: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,130px),1fr))", gap: 8, alignItems: "end" }}>
            <label style={{ ...lbl, gridColumn: "span 2" }}>
              CONCEPTO
              <input aria-label="Concepto" value={form.concepto} onChange={(e) => setForm((f) => ({ ...f, concepto: e.target.value }))} placeholder="ChatGPT, Renta, Sueldo de…" style={inp} />
            </label>
            <label style={lbl}>
              CATEGORÍA
              <select aria-label="Categoría" value={form.categoria} onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))} style={inp}>
                {CATEGORIAS.map((c) => <option key={c} value={c}>{etiquetaGasto(c)}</option>)}
              </select>
            </label>
            <label style={lbl}>
              MONTO (PESOS)
              <input aria-label="Monto en pesos" type="number" min={0} step="0.01" value={form.monto} onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))} placeholder="0.00" style={inp} />
            </label>
            <label style={lbl}>
              EN DÓLARES (opc.)
              <input aria-label="Monto en dólares" type="number" min={0} step="0.01" value={form.monto_usd} onChange={(e) => setForm((f) => ({ ...f, monto_usd: e.target.value }))} placeholder="USD" style={inp} />
            </label>
            <label style={lbl}>
              CADA CUÁNDO
              <select aria-label="Cada cuándo" value={form.periodicidad} onChange={(e) => setForm((f) => cambiarPeriodicidad(f, e.target.value))} style={inp}>
                <option value="semanal">Cada semana</option>
                <option value="mensual">Cada mes</option>
              </select>
            </label>
            <label style={lbl}>
              {form.periodicidad === "semanal" ? "DÍA" : "DÍA DEL MES"}
              {form.periodicidad === "semanal" ? (
                <select aria-label="Día" value={form.dia} onChange={(e) => setForm((f) => ({ ...f, dia: e.target.value }))} style={inp}>
                  {DIAS_SEMANA.map((d, i) => <option key={d} value={String(i + 1)}>{d}</option>)}
                </select>
              ) : (
                <input aria-label="Día del mes" type="number" min={1} max={31} value={form.dia} onChange={(e) => setForm((f) => ({ ...f, dia: e.target.value }))} style={inp} />
              )}
            </label>
            <label style={lbl}>
              DESDE
              <input aria-label="Desde" type="date" value={form.fecha_inicio} onChange={(e) => setForm((f) => ({ ...f, fecha_inicio: e.target.value }))} style={inp} />
            </label>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
            {form.id ? (
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.text }}>
                <input type="checkbox" checked={form.aplicar_mes} onChange={(e) => setForm((f) => ({ ...f, aplicar_mes: e.target.checked }))} />
                Corregir también lo que ya se registró este mes
              </label>
            ) : null}
            <div style={{ flex: 1 }} />
            <Btn sm ol col={C.textMid} onClick={() => setForm(null)} dis={guardando}>Cancelar</Btn>
            <Btn sm col={BRAND.primary} onClick={guardar} dis={guardando}>{guardando ? "Guardando…" : (form.id ? "Guardar cambios" : "Agregar")}</Btn>
          </div>
        </div>
      ) : null}

      {cargando ? (
        <div style={{ color: C.textMid, fontSize: 12, padding: 8 }}>Cargando…</div>
      ) : data?.error ? (
        <div style={{ color: C.red, fontSize: 12, padding: 8 }}>{data.error}</div>
      ) : !plantillas.length ? (
        <div style={{ color: C.textMid, fontSize: 12, padding: 8 }}>Aún no hay gastos fijos. Agrega sueldos, renta o suscripciones.</div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", minWidth: 620, borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr>
                {["Concepto", "Categoría", "Monto", "Cada cuándo", "Próximo", "Al mes", ""].map((h) => (
                  <th key={h || "acciones"} style={{ ...td, textAlign: ["Monto", "Al mes"].includes(h) ? "right" : "left", color: C.textMid, fontWeight: 700, fontSize: 11 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plantillas.map((p) => (
                <tr key={p.id} style={{ opacity: p.activa ? 1 : 0.55, background: form?.id === p.id ? C.blueDim : undefined }}>
                  <td style={{ ...td, color: C.text, fontWeight: 700 }}>
                    {p.concepto}
                    {!p.activa ? <span style={{ marginLeft: 6, fontSize: 10, color: C.amber, fontWeight: 800 }}>EN PAUSA</span> : null}
                  </td>
                  <td style={td}>{etiquetaGasto(p.categoria)}</td>
                  <td style={{ ...td, textAlign: "right", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    {fmtMxn(p.monto)}
                    {p.monto_usd ? <span style={{ color: C.textDim, fontWeight: 600, fontSize: 10.5 }}> · {p.monto_usd} USD</span> : null}
                  </td>
                  <td style={td}>{textoFrecuencia(p)}</td>
                  <td style={{ ...td, color: C.textMid }}>{p.activa ? (p.proxima || "—") : "—"}</td>
                  <td style={{ ...td, textAlign: "right", color: C.textMid, fontVariantNumeric: "tabular-nums" }}>{fmtMxn(p.mensual_equivalente)}</td>
                  <td style={{ ...td, textAlign: "right" }}>
                    <span style={{ display: "inline-flex", gap: 5 }}>
                      <button type="button" aria-label={`Editar ${p.concepto}`} title="Editar precio, día o concepto" style={iconBtn(C.blue)} onClick={() => setForm(formDesdePlantilla(p))}><Pencil size={13} /></button>
                      <button type="button" aria-label={p.activa ? `Pausar ${p.concepto}` : `Reactivar ${p.concepto}`} title={p.activa ? "Pausar" : "Reactivar"} style={iconBtn(C.amber)} onClick={() => pausar(p)}>{p.activa ? <Pause size={13} /> : <Play size={13} />}</button>
                      <button type="button" aria-label={`Borrar ${p.concepto}`} title="Borrar" style={iconBtn(C.red)} onClick={() => borrar(p)}><Trash2 size={13} /></button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Box>
  );
}
