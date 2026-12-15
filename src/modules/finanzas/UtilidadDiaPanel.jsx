import { useMemo } from "react";
import { C_LIGHT } from "../../constants";
import {
  indexarDias, inicioMes, sumarDias, mismoDiaMesAnterior,
  gastosFijosMes, resumenPeriodo, repartoDelDia, puntoEquilibrio,
  ventaDia, costoDia, DIAS_MES_PROM,
} from "../../lib/finanzasDia";

const fmt = (n) => `$${Math.round(Number(n) || 0).toLocaleString("es-MX")}`;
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
export default function UtilidadDiaPanel({ finanzas, hoy }) {
  const C = C_LIGHT;
  const calc = useMemo(() => {
    if (!finanzas || !hoy) return null;
    const idx = indexarDias(finanzas.dias);
    const fijosRegistrados = gastosFijosMes(finanzas.fijos, [], false);
    const sinSueldo = Array.isArray(finanzas.personal_sin_sueldo) ? finanzas.personal_sin_sueldo : [];
    const fijosMes = gastosFijosMes(finanzas.fijos, sinSueldo, true);
    const fijosDia = fijosMes / DIAS_MES_PROM;

    const ini = inicioMes(hoy);
    // Total (con especiales): utilidad neta, ISR y retiros. Base: día a día.
    const mes = resumenPeriodo(idx, { desde: ini, hasta: hoy, incluirEspeciales: true, fijosMes });
    const mesBase = resumenPeriodo(idx, { desde: ini, hasta: hoy, incluirEspeciales: false, fijosMes, tasaIsr: mes.tasaIsr });
    const mesSinEsp = mesBase;

    const iniAnt = inicioMes(sumarDias(ini, -1));
    const mesAntAlDia = resumenPeriodo(idx, { desde: iniAnt, hasta: mismoDiaMesAnterior(hoy), incluirEspeciales: true, fijosMes });

    const rowHoy = idx[hoy];
    const hoyDia = repartoDelDia({
      ventas: ventaDia(rowHoy, false),
      costo: costoDia(rowHoy, false),
      fijosDia,
      tasaIsr: mes.tasaIsr,
    });
    const espHoyVentas = rowHoy ? rowHoy.ventasEsp : 0;
    const espHoyCosto = rowHoy ? rowHoy.costoEsp : 0;

    // Margen para el equilibrio: el de la venta normal (sin especiales), mes en curso + anterior.
    const baseMargen = resumenPeriodo(idx, { desde: iniAnt, hasta: hoy, incluirEspeciales: false, fijosMes });
    const margen = baseMargen.ventas > 0 ? baseMargen.margen : 0.3;
    const eq = puntoEquilibrio({ fijosMes, margen, tasaIsr: mes.tasaIsr });
    const promDiaMes = mesSinEsp.dias > 0 ? mesSinEsp.ventas / mesSinEsp.dias : 0;

    let espVentas = 0, espCosto = 0;
    for (const [d, r] of Object.entries(idx)) {
      if (d >= ini && d <= hoy) { espVentas += r.ventasEsp; espCosto += r.costoEsp; }
    }

    return {
      fijosMes, fijosRegistrados, sinSueldo, fijosDia, mes, mesBase, mesAntAlDia, hoyDia,
      margen, eq, promDiaMes, espVentas, espCosto, espHoyVentas, espHoyCosto,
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
            <Fila label="🟠 Gastos fijos del día" value={fmt(hoyDia.fijos)} sub={`${fmt(calc.fijosMes)}/mes`} />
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
          <Fila label="Retiros de caja este mes" value={fmt(mes.retiros)} />
          <Fila label="Utilidad neta del mes" value={fmt(mes.utilidadNeta)} sub="con pedidos especiales" />
          <Fila label="Compras a proveedores" value={fmt(mes.compras)} sub={`vendiste a costo ${fmt(mes.costo)}`} />
          <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.5, color: retiroExcede ? C.red : C.green, fontWeight: 600 }}>
            {retiroExcede
              ? `Has retirado ${fmt(mes.retiros - Math.max(0, mes.utilidadNeta))} más de lo que el negocio ha ganado este mes. Esa diferencia sale del dinero para reponer o del capital.`
              : `Tus retiros caben en la ganancia del mes. Puedes sacar hasta ${fmt(mes.utilidadNeta - mes.retiros)} más sin tocar lo de reponer.`}
          </div>
          {mes.compras > mes.costo * 1.2 && (
            <div style={{ marginTop: 6, fontSize: 11, color: C.textDim, lineHeight: 1.5 }}>
              Compraste {fmt(mes.compras - mes.costo)} más de lo que vendiste a costo: ese dinero está en inventario, no perdido.
            </div>
          )}
        </div>
      </div>
      <div style={{ marginTop: 8, fontSize: 10, color: C.textDim, lineHeight: 1.5 }}>
        El costo usa el costo de catálogo corregido por caja/pieza, así que es aproximado. El ISR es una estimación RESICO sobre lo cobrado; confírmalo con tu contador.
      </div>
    </div>
  );
}
