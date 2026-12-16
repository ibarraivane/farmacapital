import { useMemo, useState } from "react";
import { C_LIGHT } from "../../constants";
import VentasGastosChart from "./VentasGastosChart";
import {
  indexarDias, inicioMes, sumarDias, mismoDiaMesAnterior,
  gastosFijosMes, resumenPeriodo, repartoDelDia, equilibrioFinanzas, pisosDelPeriodo,
  ventaDia, costoDia, DIAS_MES_PROM, ventaParaGanar,
} from "../../lib/finanzasDia";

const fmt = (n) => `$${Math.round(Number(n) || 0).toLocaleString("es-MX")}`;
const fmtK = (n) => { const v = Math.round(Number(n) || 0); return v >= 1000 ? `$${(v / 1000).toFixed(1)}k` : `$${v}`; };
const pct = (x) => `${((Number(x) || 0) * 100).toFixed(0)}%`;

function Fila({ label, value, col, bold, sub }) {
  const C = C_LIGHT;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "4px 0", fontSize: 12 }}>
      <span style={{ color: C.textMid }}>{label}{sub && <span style={{ color: C.textDim, fontSize: 10 }}> · {sub}</span>}</span>
      <span style={{ color: col || C.text, fontWeight: bold ? 800 : 600, whiteSpace: "nowrap" }}>{value}</span>
    </div>
  );
}

function BarraReparto({ partes }) {
  const C = C_LIGHT;
  const total = partes.reduce((a, p) => a + Math.max(0, p.v), 0);
  if (total <= 0) return <div style={{ height: 10, background: C.bg, borderRadius: 5 }} />;
  return (
    <div style={{ display: "flex", height: 10, borderRadius: 5, overflow: "hidden", background: C.bg }}>
      {partes.map((p) => (p.v > 0 ? <div key={p.k} title={`${p.k}: ${fmt(p.v)}`} style={{ width: `${(p.v / total) * 100}%`, background: p.col }} /> : null))}
    </div>
  );
}

/**
 * Cuánto de lo vendido es para reponer, para gastos fijos, para impuesto y
 * cuánto queda de ganancia; punto de equilibrio y retiros contra ganancia.
 *
 * Regla: los pedidos especiales son dinero real, así que la utilidad neta,
 * el ISR y "lo que puedes retirar" los incluyen, en su propia línea. El reparto
 * del día y el punto de equilibrio usan solo la venta del día a día, porque los
 * especiales no se repiten cada mes ni en la misma cantidad.
 */
const DESTINOS = [
  { id: "sin_clasificar", label: "Sin clasificar" },
  { id: "compra_mercancia", label: "Compra de mercancía" },
  { id: "deposito_banco", label: "Depósito al banco" },
  { id: "personal", label: "Uso personal / casa" },
];

const METAS_GANANCIA = [10000, 20000, 30000];

export default function UtilidadDiaPanel({ finanzas, hoy, incluirEspeciales = false, onMarcarVenta, onMarcarProducto, onClasificarRetiro }) {
  const [ocupado, setOcupado] = useState(null);
  const [aviso, setAviso] = useState(null);
  const accion = async (clave, fn) => {
    if (!fn) return;
    setOcupado(clave);
    const r = await fn();
    setOcupado(null);
    setAviso(r?.success ? null : (r?.error || "No se pudo guardar"));
  };
  const C = C_LIGHT;
  const calc = useMemo(() => {
    if (!finanzas || !hoy) return null;
    const idx = indexarDias(finanzas.dias);
    const fijosRegistrados = gastosFijosMes(finanzas.fijos, [], false);
    const sinSueldo = Array.isArray(finanzas.personal_sin_sueldo) ? finanzas.personal_sin_sueldo : [];
    const fijosMes = gastosFijosMes(finanzas.fijos, sinSueldo, true);
    const fijosDia = fijosMes / DIAS_MES_PROM;

    const ini = inicioMes(hoy);
    const pctTerminal = Number.isFinite(Number(finanzas.comision_tpv_pct)) && finanzas.comision_tpv_pct != null
      ? Number(finanzas.comision_tpv_pct) : 3.5;
    // Total (con especiales): utilidad neta, ISR y retiros. Base: día a día.
    const mes = resumenPeriodo(idx, { desde: ini, hasta: hoy, incluirEspeciales: true, fijosMes, pctTerminal });
    const mesBase = resumenPeriodo(idx, { desde: ini, hasta: hoy, incluirEspeciales: false, fijosMes, tasaIsr: mes.tasaIsr, pctTerminal });
    const mesSinEsp = mesBase;

    const iniAnt = inicioMes(sumarDias(ini, -1));
    const mesAntAlDia = resumenPeriodo(idx, { desde: iniAnt, hasta: mismoDiaMesAnterior(hoy), incluirEspeciales: true, fijosMes, pctTerminal });

    const rowHoy = idx[hoy];
    const tarjetaHoy = rowHoy ? rowHoy.tarjeta - rowHoy.tarjetaEsp : 0;
    const hoyDia = repartoDelDia({
      ventas: ventaDia(rowHoy, false),
      costo: costoDia(rowHoy, false),
      fijosDia: fijosDia + tarjetaHoy * (pctTerminal / 100),
      tasaIsr: mes.tasaIsr,
    });
    const espHoyVentas = rowHoy ? rowHoy.ventasEsp : 0;
    const espHoyCosto = rowHoy ? rowHoy.costoEsp : 0;

    // Mismo cálculo que el piso del Dashboard (margen normal, terminal e ISR del mes).
    const eq = equilibrioFinanzas(finanzas, hoy);
    const margen = eq.margen;
    const pisos = pisosDelPeriodo({ eqDia: eq.dia, promDow: finanzas.ritmo?.prom_dow, hoy });
    const promDiaMes = mesSinEsp.dias > 0 ? mesSinEsp.ventas / mesSinEsp.dias : 0;

    let espVentas = 0, espCosto = 0;
    for (const [d, r] of Object.entries(idx)) {
      if (d >= ini && d <= hoy) { espVentas += r.ventasEsp; espCosto += r.costoEsp; }
    }

    const objetivos = METAS_GANANCIA.map((ganancia) => ({ ganancia, ...ventaParaGanar({ fijosMes, contribucion: eq.contribucion, ganancia }) }));

    return {
      idx, objetivos,
      fijosMes, fijosRegistrados, sinSueldo, fijosDia, mes, mesBase, mesAntAlDia, hoyDia,
      margen, eq, pisos, promDiaMes, espVentas, espCosto, espHoyVentas, espHoyCosto, pctTerminal,
      retirosLista: (Array.isArray(finanzas.retiros) ? finanzas.retiros : []).filter((r) => r.fecha >= ini),
      sugeridas: Array.isArray(finanzas.sugeridas) ? finanzas.sugeridas : [],
      umbral: Number(finanzas.umbral_especial) || 5000,
    };
  }, [finanzas, hoy]);

  if (!calc) return null;
  const { mes, mesBase, hoyDia, eq, promDiaMes, sinSueldo } = calc;
  const card = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 16, minWidth: 0 };
  const titulo = { color: C.textDim, fontSize: 10, fontWeight: 700, letterSpacing: 1.5, marginBottom: 10 };
  const colores = { reponer: C.blue, fijos: C.amber, impuesto: C.purple, ganancia: C.green };
  const avanceEq = eq.dia ? promDiaMes / eq.dia : 0;
  const retiroExcede = mes.retiros > Math.max(0, mes.utilidadNeta);

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ ...titulo, marginBottom: 12 }}>
        UTILIDAD Y PUNTO DE EQUILIBRIO · LOS PEDIDOS ESPECIALES CUENTAN EN LA UTILIDAD, NO EN EL EQUILIBRIO
      </div>

      <VentasGastosChart
        idx={calc.idx} hoy={hoy} desdeMin={String(finanzas.desde || "").slice(0, 10) || null}
        incluirEspeciales={incluirEspeciales} fijosMes={calc.fijosMes} pctTerminal={calc.pctTerminal}
        tasaIsr={mes.tasaIsr} eqDia={eq.dia} promDow={finanzas.ritmo?.prom_dow}
      />

      {sinSueldo.length > 0 && (
        <div style={{ background: "#fef3c7", border: "1px solid #fcd34d", borderRadius: 10, padding: "8px 12px", marginBottom: 12, fontSize: 12, color: "#92400e", lineHeight: 1.5 }}>
          ⚠️ Falta en gastos fijos el sueldo de {sinSueldo.map((p) => `${p.nombre} (${fmt(p.salario_mes)}/mes)`).join(", ")}.
          Lo incluyo en estas cuentas; agrégalo en Flujo → Gastos fijos para que quede registrado.
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 12 }}>
        <div style={card}>
          <div style={titulo}>DE LO QUE VENDISTE HOY (DÍA A DÍA)</div>
          <div style={{ color: C.text, fontWeight: 800, fontSize: 22, marginBottom: 8 }}>{fmt(hoyDia.ventas)}</div>
          <BarraReparto partes={[
            { k: "Reponer", v: hoyDia.reponer, col: colores.reponer },
            { k: "Gastos fijos", v: hoyDia.fijos, col: colores.fijos },
            { k: "Impuesto", v: hoyDia.impuesto, col: colores.impuesto },
            { k: "Ganancia", v: Math.max(0, hoyDia.ganancia), col: colores.ganancia },
          ]} />
          <div style={{ marginTop: 8 }}>
            <Fila label="🔵 Para volver a comprar" value={fmt(hoyDia.reponer)} sub="costo de lo vendido" />
            <Fila label="🟠 Gastos fijos y terminal" value={fmt(hoyDia.fijos)} sub={`${fmt(calc.fijosMes)}/mes + ${calc.pctTerminal}% tarjeta`} />
            <Fila label="🟣 Apartar para ISR" value={fmt(hoyDia.impuesto)} sub={`RESICO ${(mes.tasaIsr * 100).toFixed(1)}%`} />
            <Fila label="🟢 Ganancia del día" value={fmt(hoyDia.ganancia)} col={hoyDia.ganancia >= 0 ? C.green : C.red} bold />
          </div>
          {calc.espHoyVentas > 0 && (
            <div style={{ marginTop: 6, fontSize: 11, color: C.textDim, lineHeight: 1.5 }}>
              Aparte, pedido especial hoy: {fmt(calc.espHoyVentas)} vendidos, {fmt(calc.espHoyCosto)} para reponerlo y {fmt(calc.espHoyVentas - calc.espHoyCosto)} de margen.
            </div>
          )}
        </div>

        <div style={card}>
          <div style={titulo}>PUNTO DE EQUILIBRIO</div>
          <div style={{ color: C.text, fontWeight: 800, fontSize: 22 }}>{eq.dia ? `${fmt(eq.dia)} / día` : "—"}</div>
          <div style={{ color: C.textDim, fontSize: 11, marginBottom: 8 }}>
            {eq.mes ? `${fmt(eq.mes)} al mes para cubrir gastos fijos e ISR con margen de ${pct(calc.margen)}` : "Sin margen suficiente para calcularlo"}
          </div>
          <div style={{ background: C.bg, borderRadius: 4, height: 8, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${Math.min(100, avanceEq * 100)}%`, background: avanceEq >= 1 ? C.green : avanceEq >= 0.8 ? C.amber : C.red }} />
          </div>
          <Fila label="Vendes en promedio este mes" value={`${fmt(promDiaMes)} / día`} sub="sin especiales" />
          <Fila
            label={avanceEq >= 1 ? "Arriba del equilibrio por" : "Te faltan por día"}
            value={fmt(Math.abs(promDiaMes - (eq.dia || 0)))}
            col={avanceEq >= 1 ? C.green : C.red} bold
          />
          {calc.pisos && (
            <div style={{ marginTop: 8, borderTop: `1px solid ${C.border}`, paddingTop: 6 }}>
              <div style={{ fontSize: 11, color: C.textMid, marginBottom: 4 }}>Piso por día de la semana (según cómo vendes cada día):</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, textAlign: "center", fontSize: 10 }}>
                {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d, i) => (
                  <div key={d}>
                    <div style={{ color: C.textDim }}>{d}</div>
                    <div style={{ color: C.text, fontWeight: 700 }}>{fmtK(calc.pisos.porDow[i + 1])}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div style={{ marginTop: 8, borderTop: `1px solid ${C.border}`, paddingTop: 6 }}>
            <div style={{ fontSize: 11, color: C.textMid, marginBottom: 2 }}>Para ganar además de cubrir gastos:</div>
            {calc.objetivos.map((o) => (
              <Fila key={o.ganancia} label={`${fmt(o.ganancia)} al mes`} value={o.dia ? `${fmt(o.dia)} / día` : "—"}
                col={promDiaMes >= (o.dia || Infinity) ? C.green : C.text} />
            ))}
          </div>
        </div>

        <div style={card}>
          <div style={titulo}>ESTE MES HASTA HOY</div>
          <Fila label="Ventas del día a día" value={fmt(mesBase.ventas)} />
          <Fila label="Costo de lo vendido" value={`− ${fmt(mesBase.costo)}`} />
          <Fila label="Utilidad bruta del día a día" value={fmt(mesBase.utilidadBruta)} sub={`margen ${pct(mesBase.margen)}`} />
          {calc.espVentas > 0 && (
            <Fila label="+ Pedidos especiales" value={fmt(calc.espVentas - calc.espCosto)}
              sub={`vendiste ${fmt(calc.espVentas)}, costo ${fmt(calc.espCosto)}`} />
          )}
          <Fila label="Gastos fijos (prorrateados)" value={`− ${fmt(mes.fijos)}`} />
          <Fila label="Comisión de terminal" value={`− ${fmt(mes.comisionTerminal)}`} sub={`${calc.pctTerminal}% de ${fmt(mes.tarjeta)} con tarjeta`} />
          <Fila label="ISR estimado (sobre todo lo cobrado)" value={`− ${fmt(mes.isr)}`} />
          <Fila label="Utilidad neta total" value={fmt(mes.utilidadNeta)} col={mes.utilidadNeta >= 0 ? C.green : C.red} bold
            sub={`mismo punto mes pasado ${fmt(calc.mesAntAlDia.utilidadNeta)}`} />
          {calc.espVentas > 0 && (
            <div style={{ marginTop: 6, fontSize: 11, color: C.textDim }}>
              Sin pedidos especiales, la utilidad neta sería {fmt(mesBase.utilidadNeta)}.
            </div>
          )}
        </div>

        <div style={card}>
          <div style={titulo}>¿LO QUE SACAS ES GANANCIA?</div>
          <Fila label="Utilidad neta del mes" value={fmt(mes.utilidadNeta)} sub="con pedidos especiales" />
          <Fila label="Retiros para uso personal o casa" value={fmt(mes.retirosPersonal)} col={C.text} bold />
          <Fila label="Retiros para comprar mercancía" value={fmt(mes.retirosCompra)} sub="no es gasto" />
          <Fila label="Depósitos al banco" value={fmt(mes.retirosBanco)} sub="sigue siendo de la farmacia" />
          {mes.retirosSinClasificar > 0 && <Fila label="Retiros sin clasificar" value={fmt(mes.retirosSinClasificar)} col={C.amber} />}
          <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.5, color: mes.retirosPersonal > Math.max(0, mes.utilidadNeta) ? C.red : C.green, fontWeight: 600 }}>
            {mes.retirosPersonal > Math.max(0, mes.utilidadNeta)
              ? `Para uso personal sacaste ${fmt(mes.retirosPersonal - Math.max(0, mes.utilidadNeta))} más de lo que la farmacia ganó este mes. Esa diferencia sale del dinero para reponer.`
              : `Lo que sacaste para uso personal cabe en la ganancia. Quedan ${fmt(mes.utilidadNeta - mes.retirosPersonal)} de ganancia sin retirar.`}
          </div>
          {calc.retirosLista.some((r) => r.categoria === "sin_clasificar") && (
            <div style={{ marginTop: 10, borderTop: `1px solid ${C.border}`, paddingTop: 8 }}>
              <div style={{ fontSize: 11, color: C.textMid, marginBottom: 6 }}>¿Para qué fueron estos retiros?</div>
              {calc.retirosLista.filter((r) => r.categoria === "sin_clasificar").map((r) => (
                <div key={r.id} style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11, marginBottom: 4 }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {String(r.fecha).slice(5)} · {fmt(r.monto)} · {r.concepto || "sin nota"}
                  </span>
                  <select
                    aria-label={`Destino del retiro de ${fmt(r.monto)}`}
                    value={r.categoria}
                    disabled={ocupado === `r${r.id}`}
                    onChange={(e) => accion(`r${r.id}`, () => onClasificarRetiro?.(r.id, e.target.value))}
                    style={{ fontSize: 11, padding: "3px 4px", borderRadius: 6, border: `1px solid ${C.border}` }}
                  >
                    {DESTINOS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
          {mes.compras > mes.costo * 1.2 && (
            <div style={{ marginTop: 6, fontSize: 11, color: C.textDim, lineHeight: 1.5 }}>
              Compraste {fmt(mes.compras - mes.costo)} más de lo que vendiste a costo: ese dinero está en inventario, no perdido.
            </div>
          )}
        </div>
      </div>

      {calc.sugeridas.length > 0 && (
        <div style={{ ...card, marginTop: 12 }}>
          <div style={titulo}>¿SON PEDIDOS ESPECIALES? · TICKETS DE {fmt(calc.umbral)} O MÁS</div>
          <div style={{ fontSize: 11, color: C.textMid, marginBottom: 8, lineHeight: 1.5 }}>
            Un pedido especial sigue contando en tu utilidad, pero no en metas ni en el punto de equilibrio.
            Marca el ticket, o el producto si siempre se pide por paciente.
          </div>
          {calc.sugeridas.map((x) => (
            <div key={x.pedido_id} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", fontSize: 12, padding: "6px 0", borderTop: `1px solid ${C.border}` }}>
              <span style={{ flex: "1 1 180px", minWidth: 0 }}>
                <strong>{fmt(x.total)}</strong> · {String(x.fecha).slice(5)} · ticket #{x.pedido_id}
                {x.producto ? <span style={{ color: C.textDim }}> · {x.producto}</span> : null}
              </span>
              <button type="button" disabled={!!ocupado}
                onClick={() => accion(`v${x.pedido_id}`, () => onMarcarVenta?.(x.pedido_id, true))}
                style={{ padding: "4px 10px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.card, cursor: "pointer", fontSize: 11, fontWeight: 700 }}>
                {ocupado === `v${x.pedido_id}` ? "Guardando…" : "Marcar este ticket"}
              </button>
              {x.producto_id ? (
                <button type="button" disabled={!!ocupado}
                  onClick={() => accion(`p${x.producto_id}`, () => onMarcarProducto?.(x.producto_id, true))}
                  style={{ padding: "4px 10px", borderRadius: 6, border: `1px solid ${C.border}`, background: C.card, cursor: "pointer", fontSize: 11, fontWeight: 700 }}>
                  {ocupado === `p${x.producto_id}` ? "Guardando…" : "Siempre especial (producto)"}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
      {aviso && <div style={{ marginTop: 8, fontSize: 12, color: C.red }}>{aviso}</div>}
      <div style={{ marginTop: 8, fontSize: 10, color: C.textDim, lineHeight: 1.5 }}>
        El costo usa el costo de catálogo corregido por caja/pieza, así que es aproximado. El ISR es una estimación RESICO sobre lo cobrado; confírmalo con tu contador.
      </div>
    </div>
  );
}
