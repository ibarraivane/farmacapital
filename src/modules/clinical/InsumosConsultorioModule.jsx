import { useCallback, useEffect, useMemo, useState } from "react";
import { Boxes } from "lucide-react";
import { supabase } from "../../supabase";
import { getSessionToken } from "../../utils";
import { showToast } from "../../ui";
import { PageHero } from "../../components/AdminChrome";
import { C_LIGHT, BRAND } from "../../constants";
import { rolEsAdmin } from "../../utils/permissions";
import {
  CATEGORIAS_INSUMO,
  FRACCIONES_CONTENEDOR,
  agruparPorCategoria,
  botiquinIncompleto,
  caducaDentroDe,
  etiquetaCategoria,
  etiquetaMovimiento,
  fieldStyleInsumo,
  semaforoInsumo,
} from "../../lib/insumosConsultorio";
import { descargarInsumosConsultorioExcel } from "../../reportes/excelInsumosConsultorio";

const SEM = {
  verde: { bg: "#dcfce7", fg: "#166534", txt: "Bien" },
  amarillo: { bg: "#fef3c7", fg: "#92400e", txt: "Pedir" },
  rojo: { bg: "#fee2e2", fg: "#991b1b", txt: "Agotado" },
};

function mensajeRpc(err, data) {
  const m = err?.message || data?.error || "";
  if (/consultorio_|does not exist|schema cache|Could not find the function/i.test(m)) {
    return "Falta correr sql/patch_inventario_consultorio_20261214.sql en Supabase.";
  }
  return m || "No se pudo completar.";
}

function btn(primario) {
  return {
    padding: "8px 14px", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 12,
    border: primario ? "none" : "1px solid #e2e8f0",
    background: primario ? BRAND.primary : "#fff",
    color: primario ? "#fff" : "#0f172a",
  };
}

function Modal({ titulo, onClose, children }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#00000088", zIndex: 80, display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: "#fff", width: "min(720px, 100%)", maxHeight: "92vh", overflow: "auto",
        borderRadius: "14px 14px 0 0", padding: 16,
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>{titulo}</h3>
          <button type="button" onClick={onClose} style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer" }} aria-label="Cerrar">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function InsumosConsultorioModule({ usuario }) {
  const C = C_LIGHT;
  const field = fieldStyleInsumo();
  const esAdmin = rolEsAdmin(usuario?.rol);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [dialogo, setDialogo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [historial, setHistorial] = useState([]);
  const [reporte, setReporte] = useState(null);

  const cargar = useCallback(async () => {
    const tok = getSessionToken();
    if (!tok) {
      setError("Sesión vencida. Vuelve a entrar.");
      setCargando(false);
      return;
    }
    setCargando(true);
    const { data: d, error: err } = await supabase.rpc("consultorio_listar_insumos", { p_session_token: tok });
    setCargando(false);
    if (err || d?.success === false) {
      setError(mensajeRpc(err, d));
      return;
    }
    setError("");
    setData(d);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const insumos = data?.insumos || [];
  const grupos = useMemo(() => agruparPorCategoria(insumos), [insumos]);
  const diasAviso = Number(data?.aviso_caducidad_dias) || 60;
  const porPedir = insumos.filter((i) => !i.existencia_fija && semaforoInsumo(i.existencia, i.minimo) !== "verde");
  const caducan = insumos.filter((i) => caducaDentroDe(i, diasAviso));
  const botiquin = insumos.filter(botiquinIncompleto);
  const porRecibir = (data?.pedidos || []).filter((p) => p.estado === "surtido" || (p.items || []).some((it) => it.cantidad_surtida != null && it.cantidad_recibida == null));

  const rpc = async (nombre, args, ok) => {
    const tok = getSessionToken();
    setOcupado(true);
    const { data: d, error: err } = await supabase.rpc(nombre, { p_session_token: tok, ...args });
    setOcupado(false);
    if (err || d?.success === false) {
      showToast(mensajeRpc(err, d), "error");
      return null;
    }
    if (ok) showToast(ok, "success");
    await cargar();
    return d;
  };

  const abrirHistorial = async (insumo) => {
    setDialogo({ tipo: "historial", insumo });
    setHistorial([]);
    const tok = getSessionToken();
    const { data: d, error: err } = await supabase.rpc("consultorio_historial_insumo", {
      p_session_token: tok, p_insumo_id: insumo.id,
    });
    if (err || d?.success === false) {
      showToast(mensajeRpc(err, d), "error");
      return;
    }
    setHistorial(d.movimientos || []);
  };

  return (
    <div style={{ maxWidth: 980, margin: "0 auto", padding: "8px 12px 40px" }}>
      <PageHero Icon={Boxes} sub="Gaveta del consultorio. Lo que entra aquí ya no se vende. El conteo del sábado dice cuánto se usó.">
        Insumos
      </PageHero>

      {cargando && <p style={{ color: C.textMid }}>Cargando insumos…</p>}
      {!cargando && error && <p style={{ color: C.red }}>{error}</p>}

      {data && (
        <>
          {data.conteo_pendiente && (
            <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, background: "#fef3c7", color: "#0f172a", fontWeight: 700, fontSize: 13 }}>
              Hoy toca el conteo{data.hora_conteo ? ` a las ${data.hora_conteo}` : ""}.
            </div>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <Aviso n={porPedir.length} texto="por pedir" tono="amarillo" />
            <Aviso n={caducan.length} texto={`caducan en ${diasAviso} días`} tono="rojo" />
            <Aviso n={botiquin.length} texto="botiquín incompleto" tono="rojo" />
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
            <button type="button" style={btn(true)} onClick={() => setDialogo({ tipo: "pedir" })}>Pedir</button>
            <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "contar" })}>Contar</button>
            {porRecibir.length > 0 && (
              <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "recibir" })}>Recibir ({porRecibir.length})</button>
            )}
            {esAdmin && (
              <>
                <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "catalogo" })}>Catálogo</button>
                <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "compra" })}>Compra directa</button>
                <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "baja" })}>Ajuste y baja</button>
                <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "reporte" })}>Reporte</button>
              </>
            )}
          </div>

          {grupos.map((g) => (
            <section key={g.id} style={{ marginBottom: 16 }}>
              <h2 style={{ fontSize: 13, margin: "0 0 8px", color: C.textMid, letterSpacing: 0.3 }}>{g.label}</h2>
              {g.items.map((it) => {
                const sem = SEM[it.semaforo] || SEM.verde;
                return (
                  <div key={it.id} style={{
                    display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap",
                    background: "#fff", border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 12px", marginBottom: 6,
                  }}>
                    <button type="button" onClick={() => abrirHistorial(it)} style={{ flex: "1 1 180px", textAlign: "left", background: "none", border: "none", cursor: "pointer", padding: 0 }}>
                      <div style={{ fontWeight: 800, color: C.text, fontSize: 14 }}>{it.nombre}</div>
                      <div style={{ fontSize: 12, color: C.textMid }}>
                        {it.existencia} {it.unidad} · mínimo {it.minimo}
                        {it.caducidad_proxima ? ` · caduca ${String(it.caducidad_proxima).slice(0, 10)}` : ""}
                        {it.existencia_fija ? " · existencia fija" : ""}
                      </div>
                    </button>
                    <span style={{ background: sem.bg, color: sem.fg, borderRadius: 99, padding: "3px 8px", fontSize: 11, fontWeight: 800 }}>{sem.txt}</span>
                    {it.es_contenedor && (
                      <button type="button" style={btn(false)} onClick={() => setDialogo({ tipo: "abri", insumo: it })}>Abrí uno</button>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
          {!cargando && grupos.length === 0 && <p style={{ color: C.textMid }}>No hay insumos activos. El catálogo se carga con el parche de la base.</p>}
        </>
      )}

      {dialogo?.tipo === "pedir" && (
        <Pedir data={data} porPedir={[...porPedir, ...botiquin]} ocupado={ocupado} onClose={() => setDialogo(null)} onOk={async (items) => {
          const d = await rpc("consultorio_crear_pedido", { p_items: items }, "Pedido enviado a mostrador.");
          if (d) setDialogo(null);
        }} />
      )}
      {dialogo?.tipo === "contar" && (
        <Contar insumos={insumos} borrador={data?.borrador} ocupado={ocupado} onClose={() => setDialogo(null)} onOk={async (items, cerrar) => {
          const d = await rpc("consultorio_guardar_conteo", {
            p_conteo_id: data?.borrador?.id || null,
            p_items: items,
            p_cerrar: cerrar,
          }, cerrar ? "Conteo cerrado." : "Borrador guardado.");
          if (d) setDialogo(null);
        }} />
      )}
      {dialogo?.tipo === "recibir" && (
        <Recibir pedidos={porRecibir} ocupado={ocupado} onClose={() => setDialogo(null)} onOk={async (pedidoId, items) => {
          const d = await rpc("consultorio_confirmar_recibido", { p_pedido_id: pedidoId, p_items: items }, "Recibido.");
          if (d) setDialogo(null);
        }} />
      )}
      {dialogo?.tipo === "abri" && (
        <Modal titulo={`Abrí uno · ${dialogo.insumo.nombre}`} onClose={() => setDialogo(null)}>
          <p style={{ fontSize: 13, color: C.textMid }}>Se resta 1 {dialogo.insumo.unidad}. El conteo del sábado manda si la cuenta no cuadra.</p>
          <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, margin: "8px 0 14px" }}>
            <input id="termino" type="checkbox" defaultChecked />
            El anterior ya se había terminado
          </label>
          <button type="button" disabled={ocupado} style={btn(true)} onClick={async () => {
            const termino = document.getElementById("termino")?.checked !== false;
            const d = await rpc("consultorio_abri_uno", { p_insumo_id: dialogo.insumo.id, p_termino_anterior: termino }, "Quedó registrado.");
            if (d) setDialogo(null);
          }}>Restar 1</button>
        </Modal>
      )}
      {dialogo?.tipo === "historial" && (
        <Modal titulo={dialogo.insumo.nombre} onClose={() => setDialogo(null)}>
          {historial.length === 0 && <p style={{ color: C.textMid, fontSize: 13 }}>Sin movimientos todavía.</p>}
          {historial.map((m) => (
            <div key={m.id} style={{ padding: "8px 0", borderBottom: `1px solid ${C.border}`, fontSize: 13 }}>
              <strong>{etiquetaMovimiento(m.tipo)}</strong> {Number(m.cantidad) > 0 ? "+" : ""}{m.cantidad}
              <div style={{ color: C.textMid, fontSize: 12 }}>
                {m.created_at ? new Date(m.created_at).toLocaleString("es-MX") : ""} {m.actor ? `· ${m.actor}` : ""} {m.motivo ? `· ${m.motivo}` : ""}
              </div>
            </div>
          ))}
        </Modal>
      )}
      {dialogo?.tipo === "compra" && (
        <Compra insumos={insumos} ocupado={ocupado} onClose={() => setDialogo(null)} onOk={async (datos) => {
          const d = await rpc("admin_compra_directa_consultorio", { p_datos: datos }, "Compra registrada y gasto creado.");
          if (d) setDialogo(null);
        }} />
      )}
      {dialogo?.tipo === "baja" && (
        <Baja insumos={insumos} ocupado={ocupado} onClose={() => setDialogo(null)} onOk={async (payload) => {
          const d = await rpc("admin_baja_insumo_consultorio", payload, "Baja registrada.");
          if (d) setDialogo(null);
        }} />
      )}
      {dialogo?.tipo === "catalogo" && (
        <Catalogo filas={data?.catalogo || []} ocupado={ocupado} onClose={() => setDialogo(null)} onOk={async (id, datos) => {
          const d = await rpc("admin_guardar_insumo_consultorio", { p_id: id, p_datos: datos }, "Catálogo actualizado.");
          if (d) setDialogo(null);
        }} />
      )}
      {dialogo?.tipo === "reporte" && (
        <Reporte reporte={reporte} setReporte={setReporte} ocupado={ocupado} onClose={() => setDialogo(null)} onAplicar={async (id, minimo) => {
          await rpc("admin_guardar_insumo_consultorio", { p_id: id, p_datos: { minimo } }, "Mínimo actualizado.");
        }} />
      )}
    </div>
  );
}

function Aviso({ n, texto, tono }) {
  const col = tono === "rojo" ? "#fee2e2" : "#fef3c7";
  return (
    <div style={{ background: col, borderRadius: 10, padding: "8px 12px", fontSize: 13, fontWeight: 800, color: "#0f172a" }}>
      {n} {texto}
    </div>
  );
}

function Pedir({ data, porPedir, ocupado, onClose, onOk }) {
  const field = fieldStyleInsumo();
  const iniciales = {};
  for (const it of porPedir) {
    if (Number(it.sugerido) > 0) iniciales[it.id] = String(it.sugerido);
  }
  const [cant, setCant] = useState(iniciales);
  const [extra, setExtra] = useState("");
  const insumos = data?.insumos || [];
  return (
    <Modal titulo="Pedir al mostrador" onClose={onClose}>
      <p style={{ fontSize: 12, color: "#475569", marginTop: 0 }}>Los amarillos y rojos ya vienen con la cantidad sugerida. Puedes cambiarla o agregar otro.</p>
      {insumos.filter((i) => cant[i.id] != null).map((it) => (
        <label key={it.id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, fontSize: 13 }}>
          <span style={{ flex: 1 }}>{it.nombre}</span>
          <input className="farmacapital-field-input" inputMode="decimal" value={cant[it.id]} onChange={(e) => setCant((s) => ({ ...s, [it.id]: e.target.value }))} style={{ ...field, width: 88 }} />
          <span style={{ color: "#475569", width: 64 }}>{it.unidad}</span>
        </label>
      ))}
      <select className="farmacapital-field-input farmacapital-field-select" value={extra} onChange={(e) => {
        const id = e.target.value;
        setExtra("");
        if (!id) return;
        setCant((s) => ({ ...s, [id]: s[id] || "1" }));
      }} style={{ ...field, marginBottom: 12 }}>
        <option value="">Agregar otro insumo…</option>
        {insumos.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
      </select>
      <button type="button" disabled={ocupado} style={btn(true)} onClick={() => {
        const items = Object.entries(cant).map(([id, cantidad]) => ({
          insumo_id: Number(id),
          cantidad: Number(String(cantidad).replace(",", ".")),
        })).filter((x) => x.cantidad > 0);
        onOk(items);
      }}>Enviar pedido</button>
    </Modal>
  );
}

function Contar({ insumos, borrador, ocupado, onClose, onOk }) {
  const field = fieldStyleInsumo();
  const prev = {};
  for (const it of borrador?.items || []) prev[it.insumo_id] = it.contado;
  const [vals, setVals] = useState(() => {
    const o = {};
    for (const it of insumos) o[it.id] = prev[it.id] != null ? String(prev[it.id]) : "";
    return o;
  });
  const [completo, setCompleto] = useState({});
  const set = (id, v) => setVals((s) => ({ ...s, [id]: v }));
  const items = () => insumos.map((it) => ({
    insumo_id: it.id,
    contado: vals[it.id] === "" ? null : Number(String(vals[it.id]).replace(",", ".")),
    completo: it.existencia_fija ? completo[it.id] !== false : null,
  })).filter((x) => x.contado != null && !Number.isNaN(x.contado));

  return (
    <Modal titulo="Conteo de insumos" onClose={onClose}>
      <p style={{ fontSize: 12, color: "#475569", marginTop: 0 }}>La existencia del sistema va en gris. Anota lo que contaste. En frascos y rollos puedes usar ¼, ½ y ¾.</p>
      {insumos.filter((i) => !i.existencia_fija).map((it) => (
        <div key={it.id} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 8 }}>
          <div style={{ flex: "1 1 160px", fontSize: 13 }}>
            {it.nombre}
            <div style={{ color: "#94a3b8", fontSize: 11 }}>Esperado {it.existencia} {it.unidad}</div>
          </div>
          {it.es_contenedor && FRACCIONES_CONTENEDOR.map((f) => (
            <button key={f.label} type="button" onClick={() => set(it.id, String(f.valor))} style={{ ...btn(false), padding: "4px 8px" }}>{f.label}</button>
          ))}
          <input className="farmacapital-field-input" inputMode="decimal" value={vals[it.id]} onChange={(e) => set(it.id, e.target.value)} style={{ ...field, width: 88 }} aria-label={`Conté ${it.nombre}`} placeholder="Conté" />
        </div>
      ))}
      <h4 style={{ margin: "14px 0 8px" }}>Botiquín</h4>
      {insumos.filter((i) => i.existencia_fija).map((it) => (
        <label key={it.id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, fontSize: 13 }}>
          <input type="checkbox" checked={completo[it.id] !== false} onChange={(e) => {
            setCompleto((s) => ({ ...s, [it.id]: e.target.checked }));
            if (e.target.checked && vals[it.id] === "") set(it.id, String(it.existencia));
          }} />
          <span style={{ flex: 1 }}>{it.nombre} <span style={{ color: "#94a3b8" }}>fija {it.minimo}, hay {it.existencia}</span></span>
          <input className="farmacapital-field-input" inputMode="decimal" value={vals[it.id]} onChange={(e) => set(it.id, e.target.value)} style={{ ...field, width: 72 }} />
        </label>
      ))}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <button type="button" disabled={ocupado} style={btn(false)} onClick={() => onOk(items(), false)}>Guardar borrador</button>
        <button type="button" disabled={ocupado} style={btn(true)} onClick={() => onOk(items(), true)}>Cerrar conteo</button>
      </div>
    </Modal>
  );
}

function Recibir({ pedidos, ocupado, onClose, onOk }) {
  const field = fieldStyleInsumo();
  const [sel, setSel] = useState(pedidos[0]?.id || null);
  const pedido = pedidos.find((p) => p.id === sel) || pedidos[0];
  const [cant, setCant] = useState(() => {
    const o = {};
    for (const p of pedidos) for (const it of p.items || []) {
      if (it.cantidad_surtida != null && it.cantidad_recibida == null) o[`${p.id}-${it.insumo_id}`] = String(it.cantidad_surtida);
    }
    return o;
  });
  if (!pedido) return null;
  return (
    <Modal titulo="Recibir pedido" onClose={onClose}>
      {pedidos.length > 1 && (
        <select className="farmacapital-field-input farmacapital-field-select" value={pedido.id} onChange={(e) => setSel(Number(e.target.value))} style={{ ...field, marginBottom: 10 }}>
          {pedidos.map((p) => <option key={p.id} value={p.id}>Pedido #{p.id}</option>)}
        </select>
      )}
      {(pedido.items || []).filter((it) => it.cantidad_surtida != null && it.cantidad_recibida == null).map((it) => (
        <label key={it.insumo_id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, fontSize: 13 }}>
          <span style={{ flex: 1 }}>{it.nombre} <span style={{ color: "#94a3b8" }}>subieron {it.cantidad_surtida}</span></span>
          <input className="farmacapital-field-input" inputMode="decimal" value={cant[`${pedido.id}-${it.insumo_id}`] || ""} onChange={(e) => setCant((s) => ({ ...s, [`${pedido.id}-${it.insumo_id}`]: e.target.value }))} style={{ ...field, width: 88 }} />
        </label>
      ))}
      <button type="button" disabled={ocupado} style={btn(true)} onClick={() => {
        const items = (pedido.items || []).filter((it) => it.cantidad_surtida != null && it.cantidad_recibida == null).map((it) => ({
          insumo_id: it.insumo_id,
          cantidad_recibida: Number(String(cant[`${pedido.id}-${it.insumo_id}`] || "0").replace(",", ".")),
        }));
        onOk(pedido.id, items);
      }}>Confirmar recibido</button>
    </Modal>
  );
}

function Compra({ insumos, ocupado, onClose, onOk }) {
  const field = fieldStyleInsumo();
  const compra = insumos.filter((i) => !i.producto_id);
  const lista = compra.length ? compra : insumos;
  const [form, setForm] = useState({ insumo_id: lista[0]?.id || "", cantidad: "", costo_total: "", proveedor: "", caducidad: "", comprobante_url: "" });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal titulo="Compra directa" onClose={onClose}>
      <p style={{ fontSize: 12, color: "#475569" }}>Para lo que la farmacia no vende: papel, jabón, bolsas, botiquín. Entra al consultorio y al gasto.</p>
      <select className="farmacapital-field-input farmacapital-field-select" value={form.insumo_id} onChange={(e) => set("insumo_id", e.target.value)} style={{ ...field, marginBottom: 8 }}>
        {lista.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
      </select>
      <input className="farmacapital-field-input" placeholder="Cantidad" inputMode="decimal" value={form.cantidad} onChange={(e) => set("cantidad", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="Costo total" inputMode="decimal" value={form.costo_total} onChange={(e) => set("costo_total", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="Proveedor" value={form.proveedor} onChange={(e) => set("proveedor", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" type="date" value={form.caducidad} onChange={(e) => set("caducidad", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="URL del comprobante (opcional)" value={form.comprobante_url} onChange={(e) => set("comprobante_url", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <label style={{ fontSize: 12, color: "#475569", display: "block", marginBottom: 10 }}>
        Foto del comprobante
        <input className="farmacapital-field-input" type="file" accept="image/*" style={{ ...field, marginTop: 4 }} onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 400000) {
            showToast("La foto pesa mucho. Usa una más chica o pega el enlace.", "warning");
            return;
          }
          const reader = new FileReader();
          reader.onload = () => set("comprobante_url", String(reader.result || ""));
          reader.readAsDataURL(file);
        }} />
      </label>
      <button type="button" disabled={ocupado} style={btn(true)} onClick={() => onOk({
        insumo_id: Number(form.insumo_id),
        cantidad: Number(String(form.cantidad).replace(",", ".")),
        costo_total: Number(String(form.costo_total).replace(",", ".")),
        proveedor: form.proveedor,
        caducidad: form.caducidad || null,
        comprobante_url: form.comprobante_url || null,
      })}>Registrar compra</button>
    </Modal>
  );
}

function Baja({ insumos, ocupado, onClose, onOk }) {
  const field = fieldStyleInsumo();
  const [form, setForm] = useState({ insumo_id: insumos[0]?.id || "", cantidad: "", tipo: "merma", motivo: "" });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal titulo="Ajuste y baja" onClose={onClose}>
      <select className="farmacapital-field-input farmacapital-field-select" value={form.insumo_id} onChange={(e) => set("insumo_id", e.target.value)} style={{ ...field, marginBottom: 8 }}>
        {insumos.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
      </select>
      <input className="farmacapital-field-input" placeholder="Cantidad" inputMode="decimal" value={form.cantidad} onChange={(e) => set("cantidad", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <select className="farmacapital-field-input farmacapital-field-select" value={form.tipo} onChange={(e) => set("tipo", e.target.value)} style={{ ...field, marginBottom: 8 }}>
        <option value="merma">Merma</option>
        <option value="caducado">Caducado</option>
        <option value="roto">Roto</option>
        <option value="devolucion_farmacia">Devolución a farmacia</option>
      </select>
      <input className="farmacapital-field-input" placeholder="Motivo" value={form.motivo} onChange={(e) => set("motivo", e.target.value)} style={{ ...field, marginBottom: 10 }} />
      <button type="button" disabled={ocupado} style={btn(true)} onClick={() => onOk({
        p_insumo_id: Number(form.insumo_id),
        p_cantidad: Number(String(form.cantidad).replace(",", ".")),
        p_tipo: form.tipo,
        p_motivo: form.motivo,
      })}>Registrar baja</button>
    </Modal>
  );
}

function Catalogo({ filas, ocupado, onClose, onOk }) {
  const field = fieldStyleInsumo();
  const vacio = { id: null, nombre: "", categoria: "proteccion", unidad: "pieza", minimo: "0", maximo: "", producto_id: "", factor: "1", es_contenedor: false, requiere_caducidad: false, existencia_fija: false, activo: true, notas: "" };
  const [form, setForm] = useState(vacio);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Modal titulo="Catálogo" onClose={onClose}>
      <div style={{ maxHeight: 180, overflow: "auto", marginBottom: 10 }}>
        {filas.map((f) => (
          <button key={f.id} type="button" onClick={() => setForm({
            ...f, minimo: String(f.minimo ?? ""), maximo: f.maximo == null ? "" : String(f.maximo),
            producto_id: f.producto_id == null ? "" : String(f.producto_id), factor: String(f.factor ?? 1),
          })} style={{ display: "block", width: "100%", textAlign: "left", background: "#fff", border: "none", borderBottom: "1px solid #e2e8f0", padding: "6px 0", cursor: "pointer", fontSize: 13 }}>
            {f.activo ? "" : "(inactivo) "}{f.nombre} · {etiquetaCategoria(f.categoria)}
          </button>
        ))}
      </div>
      <button type="button" style={{ ...btn(false), marginBottom: 8 }} onClick={() => setForm(vacio)}>Nuevo</button>
      <input className="farmacapital-field-input" placeholder="Nombre" value={form.nombre || ""} onChange={(e) => set("nombre", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <select className="farmacapital-field-input farmacapital-field-select" value={form.categoria} onChange={(e) => set("categoria", e.target.value)} style={{ ...field, marginBottom: 8 }}>
        {CATEGORIAS_INSUMO.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <input className="farmacapital-field-input" placeholder="Unidad" value={form.unidad || ""} onChange={(e) => set("unidad", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="Mínimo" inputMode="decimal" value={form.minimo ?? ""} onChange={(e) => set("minimo", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="Máximo (opcional)" inputMode="decimal" value={form.maximo ?? ""} onChange={(e) => set("maximo", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="Producto de farmacia (id, vacío si es compra)" value={form.producto_id ?? ""} onChange={(e) => set("producto_id", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <input className="farmacapital-field-input" placeholder="Factor" value={form.factor ?? "1"} onChange={(e) => set("factor", e.target.value)} style={{ ...field, marginBottom: 8 }} />
      <label style={{ fontSize: 13, display: "block" }}><input type="checkbox" checked={!!form.es_contenedor} onChange={(e) => set("es_contenedor", e.target.checked)} /> Contenedor (fracciones)</label>
      <label style={{ fontSize: 13, display: "block" }}><input type="checkbox" checked={!!form.requiere_caducidad} onChange={(e) => set("requiere_caducidad", e.target.checked)} /> Pide caducidad</label>
      <label style={{ fontSize: 13, display: "block" }}><input type="checkbox" checked={!!form.existencia_fija} onChange={(e) => set("existencia_fija", e.target.checked)} /> Botiquín (existencia fija)</label>
      <label style={{ fontSize: 13, display: "block", marginBottom: 8 }}><input type="checkbox" checked={form.activo !== false} onChange={(e) => set("activo", e.target.checked)} /> Activo</label>
      <button type="button" disabled={ocupado} style={btn(true)} onClick={() => onOk(form.id || null, {
        nombre: form.nombre, categoria: form.categoria, unidad: form.unidad,
        minimo: form.minimo === "" ? 0 : Number(form.minimo),
        maximo: form.maximo === "" ? null : Number(form.maximo),
        producto_id: form.producto_id === "" ? null : Number(form.producto_id),
        factor: Number(form.factor) || 1,
        es_contenedor: !!form.es_contenedor,
        requiere_caducidad: !!form.requiere_caducidad,
        existencia_fija: !!form.existencia_fija,
        activo: form.activo !== false,
        notas: form.notas || null,
        ...(form.clave ? { clave: form.clave } : {}),
      })}>Guardar</button>
    </Modal>
  );
}

function Reporte({ reporte, setReporte, ocupado, onClose, onAplicar }) {
  const field = fieldStyleInsumo();
  const hoy = new Date();
  const iso = (d) => d.toISOString().slice(0, 10);
  const [desde, setDesde] = useState(iso(new Date(hoy.getTime() - 27 * 86400000)));
  const [hasta, setHasta] = useState(iso(hoy));
  const cargar = async () => {
    const tok = getSessionToken();
    const { data, error } = await supabase.rpc("admin_reporte_insumos_consultorio", {
      p_session_token: tok, p_desde: desde, p_hasta: hasta,
    });
    if (error || data?.success === false) {
      showToast(mensajeRpc(error, data), "error");
      return;
    }
    setReporte(data);
  };
  const r = reporte;
  return (
    <Modal titulo="Reporte" onClose={onClose}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <input className="farmacapital-field-input" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} style={{ ...field, width: 150 }} />
        <input className="farmacapital-field-input" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} style={{ ...field, width: 150 }} />
        <button type="button" style={btn(true)} onClick={cargar}>Ver</button>
        {r && <button type="button" style={btn(false)} onClick={() => descargarInsumosConsultorioExcel(r)}>Excel</button>}
      </div>
      {!r && <p style={{ color: "#475569", fontSize: 13 }}>Elige el periodo. El gasto es lo surtido y lo comprado; el consumo sale de los conteos.</p>}
      {r && (
        <div style={{ fontSize: 13 }}>
          <p>Consultas atendidas: <strong>{r.consultas_atendidas}</strong>. Consumo valuado: <strong>${Number(r.consumo_valuado || 0).toFixed(2)}</strong>. Costo por consulta: <strong>{r.costo_por_consulta == null ? "—" : `$${Number(r.costo_por_consulta).toFixed(2)}`}</strong>.</p>
          <p>Gasto del periodo: ${(r.gasto_mes || []).reduce((s, x) => s + Number(x.total || 0), 0).toFixed(2)} (farmacia + compra directa).</p>
          {(r.alertas?.revisar || []).length > 0 && <p>{r.alertas.revisar.length} insumos marcados para revisión en el conteo.</p>}
          {(r.alertas?.mermas || []).length > 0 && <p>{r.alertas.mermas.length} mermas. {(r.alertas?.caducados || []).length} caducados.</p>}
          {r.puede_sugerir_minimos && (r.consumo || []).filter((x) => x.sugerido_minimo != null).slice(0, 12).map((x) => (
            <div key={x.insumo_id} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
              <span style={{ flex: 1 }}>{x.nombre}: mínimo {x.minimo} → sugerido {x.sugerido_minimo}</span>
              <button type="button" disabled={ocupado} style={btn(false)} onClick={() => onAplicar(x.insumo_id, x.sugerido_minimo)}>Aplicar</button>
            </div>
          ))}
          {!r.puede_sugerir_minimos && <p style={{ color: "#475569" }}>Los mínimos sugeridos aparecen a partir del cuarto conteo semanal.</p>}
        </div>
      )}
    </Modal>
  );
}
