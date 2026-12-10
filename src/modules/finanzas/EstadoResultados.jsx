import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Printer, RefreshCw } from "lucide-react";
import { C_LIGHT, BRAND } from "../../constants";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";
import { parseRpcJsonObject } from "../../utils/rpcJson";
import { hoyISOMexico } from "../../lib/fecha";
import {
  TIPOS_PERIODO,
  cambiarTipoPeriodo,
  encabezadoColumna,
  etiquetaGasto,
  etiquetaPeriodo,
  finPeriodoKey,
  inicioPeriodoKey,
  moverPeriodo,
  periodoDeFecha,
  fmtMxn,
  fmtPct,
  interpretarEstado,
  lineasEstado,
  notasCalidad,
  rangoTexto,
} from "../../lib/estadoResultados";
import { descargarEstadoExcel } from "../../reportes/excelEstadoResultados";

const C = C_LIGHT;

const CSS = `
.fc-er-hoja { background:#fff; border:1px solid ${C.border}; border-radius:12px; padding:28px 32px; max-width:920px; margin:0 auto; color:${C.text}; }
.fc-er-hoja h2 { margin:0; font-size:20px; font-weight:800; letter-spacing:-.01em; }
.fc-er-sub { color:${C.textMid}; font-size:12.5px; margin-top:3px; }
.fc-er-kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(150px,1fr)); gap:10px; margin:18px 0 20px; }
.fc-er-kpi { border:1px solid ${C.border}; border-radius:10px; padding:10px 12px; }
.fc-er-kpi b { display:block; font-size:18px; font-variant-numeric:tabular-nums; margin-top:2px; }
.fc-er-kpi span { font-size:10.5px; font-weight:700; color:${C.textMid}; text-transform:uppercase; letter-spacing:.04em; }
.fc-er-tabla { width:100%; border-collapse:collapse; font-size:13px; }
.fc-er-tabla th { text-align:right; font-size:10.5px; font-weight:700; color:${C.textMid}; text-transform:uppercase; letter-spacing:.04em; padding:6px 8px; border-bottom:2px solid ${C.text}; white-space:nowrap; }
.fc-er-tabla th:first-child { text-align:left; }
.fc-er-tabla td { padding:6px 8px; text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
.fc-er-tabla td:first-child { text-align:left; white-space:normal; }
.fc-er-tabla tr.seccion td { padding-top:16px; font-size:11px; font-weight:800; color:${C.textMid}; text-transform:uppercase; letter-spacing:.05em; }
.fc-er-tabla tr.linea td:first-child, .fc-er-tabla tr.resta td:first-child { padding-left:22px; }
.fc-er-tabla tr.subtotal td { font-weight:800; border-top:1px solid ${C.text}; }
.fc-er-tabla tr.total td { font-weight:800; border-top:1px solid ${C.text}; border-bottom:3px double ${C.text}; background:${C.cardDark}; }
.fc-er-tabla tr.final td { font-size:15px; }
.fc-er-tabla td.pct, .fc-er-tabla td.var { color:${C.textMid}; font-size:12px; }
.fc-er-nota { font-size:10.5px; color:${C.textDim}; font-weight:600; margin-left:6px; }
.fc-er-neg { color:${C.red}; }
.fc-er-pos { color:${C.green}; }
.fc-er-bloque { margin-top:26px; }
.fc-er-bloque h3 { font-size:13px; font-weight:800; margin:0 0 8px; text-transform:uppercase; letter-spacing:.04em; color:${C.textMid}; }
.fc-er-notas { margin:0; padding-left:18px; font-size:12px; color:${C.textMid}; line-height:1.55; }
.fc-er-lectura p { margin:0 0 9px; font-size:13px; line-height:1.6; color:${C.text}; }
.fc-er-recs { display:grid; gap:8px; }
.fc-er-rec { display:flex; gap:10px; align-items:flex-start; border:1px solid ${C.border}; border-radius:10px; padding:10px 12px; break-inside:avoid; }
.fc-er-rec i { flex:0 0 9px; height:9px; border-radius:50%; margin-top:5px; }
.fc-er-rec b { display:block; font-size:13px; margin-bottom:2px; }
.fc-er-rec span { font-size:12.5px; color:${C.textMid}; line-height:1.5; }
.fc-er-pie { margin-top:24px; font-size:10.5px; color:${C.textDim}; border-top:1px solid ${C.border}; padding-top:8px; }
.fc-er-barra { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:14px; }
.fc-er-mes { display:inline-flex; align-items:center; gap:4px; border:1px solid ${C.border}; border-radius:9px; background:#fff; padding:3px; }
.fc-er-mes button { border:0; background:transparent; cursor:pointer; padding:5px 7px; border-radius:7px; color:${C.text}; display:inline-flex; }
.fc-er-mes button:disabled { color:${C.textDim}; cursor:default; }
.fc-er-mes select { border:0; background:transparent; font-size:13px; font-weight:800; color:${C.text}; min-width:150px; text-align:center; cursor:pointer; padding:4px 2px; }
.fc-er-tipos { display:inline-flex; border:1px solid ${C.border}; border-radius:9px; background:#fff; padding:3px; gap:2px; }
.fc-er-tipos button { border:0; border-radius:7px; padding:6px 12px; font-size:12px; font-weight:700; cursor:pointer; background:transparent; color:${C.textMid}; }
.fc-er-tipos button[aria-pressed="true"] { background:${BRAND.primary}; color:#fff; }
.fc-er-btn { display:inline-flex; align-items:center; gap:6px; padding:7px 12px; border-radius:8px; border:1px solid ${C.border}; background:#fff; color:${C.text}; font-weight:700; font-size:12px; cursor:pointer; }
.fc-er-btn.primario { background:${BRAND.primary}; border-color:${BRAND.primary}; color:#fff; }
.fc-er-mini { border:1px solid ${C.border}; background:#fff; color:${C.textMid}; font-size:11px; font-weight:700; border-radius:6px; padding:3px 7px; cursor:pointer; }
@media (max-width:640px) { .fc-er-hoja { padding:16px 12px; } .fc-er-tabla { font-size:12px; } .fc-er-oculta-movil { display:none; } }
@media print {
  body.fc-er-imprimiendo * { visibility:hidden !important; }
  body.fc-er-imprimiendo .fc-er-hoja, body.fc-er-imprimiendo .fc-er-hoja * { visibility:visible !important; }
  body.fc-er-imprimiendo .fc-er-hoja { position:absolute; left:0; top:0; width:100%; max-width:none; border:0; border-radius:0; padding:0 4mm; }
  body.fc-er-imprimiendo .fc-er-no-imprimir { display:none !important; }
  .fc-er-tabla tr { break-inside:avoid; }
  @page { size:letter; margin:14mm; }
}
`;

function token() {
  try { return sessionStorage.getItem("farmacapital_session_token"); } catch { return null; }
}

/** Contable: restas entre paréntesis, negativos en rojo. */
function Celda({ valor, resta }) {
  if (valor == null) return <td />;
  const v = Number(valor) || 0;
  const neg = resta ? false : v < 0;
  const txt = resta
    ? (v === 0 ? "—" : `(${fmtMxn(Math.abs(v)).replace("−", "")})`)
    : (v === 0 ? "—" : fmtMxn(v));
  return <td className={neg ? "fc-er-neg" : undefined}>{txt}</td>;
}

function Variacion({ fila }) {
  if (!fila.variacion || fila.tipo === "seccion") return <td className="var" />;
  const { dif, pct } = fila.variacion;
  if (!dif) return <td className="var">—</td>;
  // Para costos y gastos, subir es malo.
  const malo = (fila.tipo === "resta" || fila.resta) ? dif > 0 : dif < 0;
  return (
    <td className={`var ${malo ? "fc-er-neg" : "fc-er-pos"}`}>
      {dif > 0 ? "▲" : "▼"} {pct == null || Math.abs(pct) >= 1000 ? fmtMxn(Math.abs(dif)) : fmtPct(Math.abs(pct), 0)}
    </td>
  );
}

export default function EstadoResultados({ showConfirm }) {
  const hoy = hoyISOMexico();
  const [periodo, setPeriodo] = useState(() => periodoDeFecha("mes", hoy));
  const [descargando, setDescargando] = useState(false);
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [pedidoExtra, setPedidoExtra] = useState("");

  const cargar = useCallback(async () => {
    const tok = token();
    if (!tok) { setError("Sesión no iniciada"); setCargando(false); return; }
    setCargando(true);
    setError(null);
    const { data: d, error: e } = await supabase.rpc("admin_estado_resultados_periodo", {
      p_session_token: tok, p_tipo: periodo.tipo, p_anio: periodo.anio, p_num: periodo.num,
    });
    const out = parseRpcJsonObject(d);
    setCargando(false);
    if (e || !out.success) {
      const msg = e?.message || out.error || "No se pudo cargar";
      setError(/could not find|does not exist|schema cache/i.test(msg)
        ? "Falta aplicar en la base la actualización del estado de resultados."
        : msg);
      return;
    }
    setData(out);
  }, [periodo]);

  useEffect(() => { cargar(); }, [cargar]);

  useEffect(() => {
    const quitar = () => document.body.classList.remove("fc-er-imprimiendo");
    window.addEventListener("afterprint", quitar);
    return () => { window.removeEventListener("afterprint", quitar); quitar(); };
  }, []);

  const imprimir = () => {
    document.body.classList.add("fc-er-imprimiendo");
    window.print();
  };

  const estado = useMemo(() => (data ? lineasEstado(data.actual, data.anterior) : null), [data]);
  const lectura = useMemo(
    () => (data ? interpretarEstado(data.actual, data.anterior, data.meta, { gastosFijosMes: data.gastos_fijos_mes }) : null),
    [data],
  );
  const notas = useMemo(
    () => (data ? notasCalidad(data.actual, { gastosFijosMes: data.gastos_fijos_mes }) : []),
    [data],
  );

  const hoyKey = hoy.slice(0, 7);
  const primerKey = data?.meta?.primer_mes || "2026-08";
  const puedeAtras = inicioPeriodoKey(periodo) > primerKey;
  const puedeAdelante = finPeriodoKey(periodo) < hoyKey;

  // Todos los periodos del tipo elegido, del más reciente al primero con datos.
  const opciones = useMemo(() => {
    const lista = [];
    let p = periodoDeFecha(periodo.tipo, hoy);
    for (let i = 0; i < 60 && finPeriodoKey(p) >= primerKey; i += 1) {
      lista.push(p);
      p = moverPeriodo(p, -1);
    }
    return lista;
  }, [periodo.tipo, hoy, primerKey]);

  const descargar = async () => {
    if (!data || !estado) return;
    setDescargando(true);
    try {
      await descargarEstadoExcel({ periodo, data, estado, lectura });
    } catch (err) {
      showToast(`No se pudo descargar: ${err?.message || err}`, "error");
    } finally {
      setDescargando(false);
    }
  };

  const marcarExtra = async (pedidoId, marcar) => {
    const tok = token();
    if (!tok) return;
    const { data: d, error: e } = await supabase.rpc("admin_marcar_venta_extraordinaria", {
      p_session_token: tok, p_pedido_id: Number(pedidoId), p_marcar: marcar,
      p_motivo: marcar ? "Marcada desde estado de resultados" : null,
    });
    const out = parseRpcJsonObject(d);
    if (e || !out.success) { showToast(out.error || e?.message || "No se pudo", "error"); return; }
    showToast(marcar ? `Venta #${pedidoId} ahora es extraordinaria` : `Venta #${pedidoId} vuelve a ventas normales`, "success");
    setPedidoExtra("");
    cargar();
  };

  const desmarcar = (x) => {
    const run = () => marcarExtra(x.pedido_id, false);
    if (typeof showConfirm === "function") {
      showConfirm("Venta normal", `¿La venta #${x.pedido_id} (${fmtMxn(x.total)}) cuenta como venta normal?`, run, false);
    } else run();
  };

  const meta = data?.meta;
  const a = estado?.actual;
  const unidadTxt = periodo.tipo === "trimestre" ? "trimestre" : periodo.tipo === "anio" ? "año" : "mes";

  return (
    <div>
      <style>{CSS}</style>
      <div className="fc-er-barra fc-er-no-imprimir">
        <div className="fc-er-tipos" role="group" aria-label="Tipo de periodo">
          {TIPOS_PERIODO.map((t) => (
            <button key={t.id} type="button" aria-pressed={periodo.tipo === t.id}
              onClick={() => setPeriodo((p) => (p.tipo === t.id ? p : cambiarTipoPeriodo(p, t.id)))}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="fc-er-mes" role="group" aria-label="Periodo del estado de resultados">
          <button type="button" aria-label="Periodo anterior" disabled={!puedeAtras} onClick={() => setPeriodo((x) => moverPeriodo(x, -1))}><ChevronLeft size={16} /></button>
          <select aria-label="Elegir periodo" value={inicioPeriodoKey(periodo)}
            onChange={(e) => {
              const elegido = opciones.find((o) => inicioPeriodoKey(o) === e.target.value);
              if (elegido) setPeriodo(elegido);
            }}>
            {opciones.map((o) => <option key={inicioPeriodoKey(o)} value={inicioPeriodoKey(o)}>{etiquetaPeriodo(o)}</option>)}
            {!opciones.some((o) => inicioPeriodoKey(o) === inicioPeriodoKey(periodo)) ? (
              <option value={inicioPeriodoKey(periodo)}>{etiquetaPeriodo(periodo)}</option>
            ) : null}
          </select>
          <button type="button" aria-label="Periodo siguiente" disabled={!puedeAdelante} onClick={() => setPeriodo((x) => moverPeriodo(x, 1))}><ChevronRight size={16} /></button>
        </div>
        <div style={{ flex: 1 }} />
        <button type="button" className="fc-er-btn" onClick={cargar}><RefreshCw size={13} /> Actualizar</button>
        <button type="button" className="fc-er-btn" onClick={imprimir} disabled={!data}><Printer size={13} /> Imprimir / PDF</button>
        <button type="button" className="fc-er-btn primario" onClick={descargar} disabled={!data || descargando}>
          <Download size={13} /> {descargando ? "Generando…" : "Descargar Excel"}
        </button>
      </div>

      {error ? (
        <div className="fc-er-hoja" style={{ color: C.red }}>{error}</div>
      ) : cargando && !data ? (
        <div className="fc-er-hoja" style={{ color: C.textMid }}>Calculando el estado de resultados…</div>
      ) : data && estado ? (
        <div className="fc-er-hoja" aria-busy={cargando}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.textMid, textTransform: "uppercase", letterSpacing: ".06em" }}>
            Farmacia Ventura · FarmaCapital
          </div>
          <h2>Estado de resultados · {etiquetaPeriodo(periodo)}</h2>
          <div className="fc-er-sub">
            Del {rangoTexto(meta.desde, meta.hasta)}
            {meta.parcial ? ` · ${unidadTxt} en curso, se compara contra el ${rangoTexto(meta.prev_desde, meta.prev_hasta)}` : ` · se compara contra el ${rangoTexto(meta.prev_desde, meta.prev_hasta)}`}
          </div>

          <div className="fc-er-kpis">
            <div className="fc-er-kpi"><span>Ventas netas</span><b>{fmtMxn(a.ventasNetas)}</b></div>
            <div className="fc-er-kpi"><span>Margen bruto</span><b>{fmtPct(a.margenBruto)}</b></div>
            <div className="fc-er-kpi"><span>Gastos de operación</span><b>{fmtMxn(a.gastosTotal)}</b></div>
            <div className="fc-er-kpi">
              <span>Utilidad neta</span>
              <b className={a.utilidadNeta < 0 ? "fc-er-neg" : undefined}>{fmtMxn(a.utilidadNeta)}</b>
            </div>
          </div>

          <table className="fc-er-tabla">
            <thead>
              <tr>
                <th>Concepto</th>
                <th>{encabezadoColumna(meta, "actual")}</th>
                <th className="fc-er-oculta-movil">% ventas</th>
                <th>{encabezadoColumna(meta, "anterior")}</th>
                <th className="fc-er-oculta-movil">Variación</th>
              </tr>
            </thead>
            <tbody>
              {estado.filas.map((f) => (
                <tr key={f.id} className={`${f.tipo}${f.final ? " final" : ""}`}>
                  <td>
                    {f.tipo === "resta" ? "Menos: " : ""}{f.label}
                    {f.nota ? <span className="fc-er-nota">{f.nota}</span> : null}
                  </td>
                  {f.tipo === "seccion" ? (
                    <><td /><td className="fc-er-oculta-movil" /><td /><td className="fc-er-oculta-movil" /></>
                  ) : (
                    <>
                      <Celda valor={f.actual} resta={f.tipo === "resta" || f.resta} />
                      <td className="pct fc-er-oculta-movil">{fmtPct(f.pctVentas)}</td>
                      <Celda valor={f.anterior} resta={f.tipo === "resta" || f.resta} />
                      <Variacion fila={f} />
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>

          {(data.extraordinarias || []).length ? (
            <div className="fc-er-bloque">
              <h3>Ventas extraordinarias del mes</h3>
              <table className="fc-er-tabla">
                <thead><tr><th>Venta</th><th>Fecha</th><th>Cobrado</th><th>Costo</th><th>Utilidad</th><th className="fc-er-no-imprimir" /></tr></thead>
                <tbody>
                  {data.extraordinarias.map((x) => (
                    <tr key={x.pedido_id} className="linea">
                      <td>#{x.pedido_id}{x.cliente ? ` · ${x.cliente}` : ""}{x.motivo ? <span className="fc-er-nota">{x.motivo}</span> : null}</td>
                      <td>{x.fecha}</td>
                      <td>{fmtMxn(x.total)}</td>
                      <td>{fmtMxn(x.costo)}</td>
                      <td>{fmtMxn((Number(x.total) || 0) - (Number(x.costo) || 0))}</td>
                      <td className="fc-er-no-imprimir"><button type="button" className="fc-er-mini" onClick={() => desmarcar(x)}>Es venta normal</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="fc-er-bloque">
            <h3>¿Cuánto dinero entró y salió?</h3>
            <table className="fc-er-tabla">
              <tbody>
                <tr className="linea"><td>Cobrado por ventas (incluye extraordinarias, menos devoluciones)</td><Celda valor={a.flujo.entroVentas} /></tr>
                <tr className="linea"><td>Comisiones de pagos de servicio</td><Celda valor={a.flujo.entroComisiones} /></tr>
                <tr className="subtotal"><td>Entró</td><Celda valor={a.flujo.entro} /></tr>
                <tr className="resta"><td>Compras de mercancía <span className="fc-er-nota">{a.flujo.comprasN} tickets de Recibir</span></td><Celda valor={a.flujo.compras} resta /></tr>
                <tr className="resta"><td>Sueldos</td><Celda valor={a.flujo.nomina} resta /></tr>
                <tr className="resta"><td>Otros gastos</td><Celda valor={a.flujo.otros} resta /></tr>
                <tr className="subtotal"><td>Salió</td><Celda valor={a.flujo.salio} resta /></tr>
                <tr className="total"><td>Diferencia del mes</td><Celda valor={a.flujo.diferencia} /></tr>
              </tbody>
            </table>
            <p style={{ fontSize: 11.5, color: C.textMid, margin: "8px 0 0", lineHeight: 1.5 }}>
              Comprar mercancía no es gasto del estado de resultados: se vuelve «costo de lo vendido» cuando se vende.
              Por eso la utilidad y el dinero que salió no son el mismo número.
            </p>
          </div>

          {lectura?.lectura?.length ? (
            <div className="fc-er-bloque fc-er-lectura">
              <h3>¿Cómo leer este periodo?</h3>
              {lectura.lectura.map((t) => <p key={t}>{t}</p>)}
            </div>
          ) : null}

          {lectura?.recomendaciones?.length ? (
            <div className="fc-er-bloque">
              <h3>Recomendaciones</h3>
              <div className="fc-er-recs">
                {lectura.recomendaciones.map((r) => (
                  <div key={r.titulo} className="fc-er-rec">
                    <i style={{ background: { alerta: C.red, atencion: C.amber, info: C.blue, bien: C.green }[r.nivel] || C.textDim }} aria-hidden />
                    <div><b>{r.titulo}</b><span>{r.texto}</span></div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {notas.length ? (
            <div className="fc-er-bloque">
              <h3>Notas</h3>
              <ul className="fc-er-notas">
                {notas.map((x) => <li key={x.texto} style={x.nivel === "ambar" ? { color: "#92400e" } : undefined}>{x.texto}</li>)}
              </ul>
            </div>
          ) : null}

          <details className="fc-er-bloque fc-er-no-imprimir">
            <summary style={{ cursor: "pointer", fontSize: 12.5, fontWeight: 700, color: C.text }}>
              Ver todos los gastos del mes ({(data.gastos_detalle || []).length})
            </summary>
            <table className="fc-er-tabla" style={{ marginTop: 8 }}>
              <tbody>
                {(data.gastos_detalle || []).map((g) => (
                  <tr key={g.id} className="linea">
                    <td>{g.concepto}<span className="fc-er-nota">{g.categoria === "compra_inventario" ? "Compra" : etiquetaGasto(g.categoria)}</span></td>
                    <td>{g.fecha}</td>
                    <Celda valor={g.monto} />
                  </tr>
                ))}
              </tbody>
            </table>
          </details>

          <div className="fc-er-bloque fc-er-no-imprimir" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12, color: C.textMid }}>
            ¿Una venta grande que no se repite?
            <input
              aria-label="Número de venta"
              value={pedidoExtra}
              onChange={(e) => setPedidoExtra(e.target.value.replace(/\D/g, ""))}
              placeholder="# de venta"
              style={{ width: 100, padding: "5px 8px", borderRadius: 6, border: `1px solid ${C.border}`, fontSize: 12 }}
            />
            <button type="button" className="fc-er-mini" disabled={!pedidoExtra} onClick={() => marcarExtra(pedidoExtra, true)}>
              Marcar como extraordinaria
            </button>
          </div>

          <div className="fc-er-pie">
            Generado el {hoy}{meta.generado_por ? ` por ${meta.generado_por}` : ""}. Cifras en pesos, hora de Ciudad de México.
            Costo de lo vendido al costo de compra de cada lote.
          </div>
        </div>
      ) : null}
    </div>
  );
}
