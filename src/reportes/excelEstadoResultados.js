/**
 * Descarga en Excel exactamente lo que se ve en «Estado de resultados»:
 * el periodo elegido (mes, trimestre o año), su comparativo, la lectura,
 * las recomendaciones y el detalle de gastos.
 */
import {
  encabezadoColumna,
  etiquetaGasto,
  etiquetaPeriodo,
  filasParaExcel,
  nombreArchivoEstado,
  rangoTexto,
} from "../lib/estadoResultados";

const AZUL = "FF1E3ABA";
const GRIS = "FF64748B";
const MONEDA = '"$"#,##0.00;[Red]-"$"#,##0.00;"—"';
const PCT = '0.0%;[Red]-0.0%;"—"';

export async function descargarEstadoExcel({ periodo, data, estado, lectura }) {
  const mod = await import("exceljs");
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = "FarmaCapital";
  wb.created = new Date();
  const meta = data.meta || {};

  const ws = wb.addWorksheet("Estado de resultados", { views: [{ showGridLines: false }] });
  ws.columns = [
    { key: "concepto", width: 46 },
    { key: "actual", width: 16 },
    { key: "pct", width: 11 },
    { key: "anterior", width: 16 },
    { key: "variacion", width: 12 },
  ];

  ws.addRow(["Farmacia Ventura · FarmaCapital"]).font = { bold: true, color: { argb: GRIS }, size: 10 };
  ws.addRow([`Estado de resultados · ${etiquetaPeriodo(periodo)}`]).font = { bold: true, size: 15 };
  ws.addRow([
    `Del ${rangoTexto(meta.desde, meta.hasta)}`
      + (meta.parcial ? ` · en curso, se compara contra el ${rangoTexto(meta.prev_desde, meta.prev_hasta)}` : ""),
  ]).font = { color: { argb: GRIS }, size: 10 };
  ws.addRow([]);

  const head = ws.addRow(["Concepto", encabezadoColumna(meta, "actual"), "% ventas", encabezadoColumna(meta, "anterior"), "Variación"]);
  head.font = { bold: true, color: { argb: "FFFFFFFF" } };
  head.eachCell((c) => { c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } }; });

  for (const f of filasParaExcel(estado.filas)) {
    const row = ws.addRow([f.concepto, f.actual, f.pct, f.anterior, f.variacion]);
    row.getCell(2).numFmt = MONEDA;
    row.getCell(4).numFmt = MONEDA;
    row.getCell(3).numFmt = PCT;
    row.getCell(5).numFmt = PCT;
    if (f.tipo === "seccion") row.font = { bold: true, color: { argb: GRIS }, size: 10 };
    if (f.tipo === "linea" || f.tipo === "resta") row.getCell(1).alignment = { indent: 1 };
    if (f.tipo === "subtotal" || f.tipo === "total") {
      row.font = { bold: true };
      row.eachCell((c) => { c.border = { top: { style: "thin" }, ...(f.tipo === "total" ? { bottom: { style: "double" } } : {}) }; });
    }
  }

  const a = estado.actual;
  ws.addRow([]);
  ws.addRow(["¿Cuánto dinero entró y salió?"]).font = { bold: true };
  [
    ["Cobrado por ventas (incluye extraordinarias, menos devoluciones)", a.flujo.entroVentas],
    ["Comisiones de pagos de servicio", a.flujo.entroComisiones],
    ["Entró", a.flujo.entro],
    [`Compras de mercancía (${a.flujo.comprasN} tickets de Recibir)`, -a.flujo.compras],
    ["Sueldos", -a.flujo.nomina],
    ["Otros gastos", -a.flujo.otros],
    ["Salió", -a.flujo.salio],
    ["Diferencia", a.flujo.diferencia],
  ].forEach(([t, v]) => {
    const r = ws.addRow([t, v]);
    r.getCell(2).numFmt = MONEDA;
    if (["Entró", "Salió", "Diferencia"].includes(t)) r.font = { bold: true };
  });

  if (lectura?.lectura?.length) {
    ws.addRow([]);
    ws.addRow(["¿Cómo leer este periodo?"]).font = { bold: true };
    for (const t of lectura.lectura) {
      const r = ws.addRow([t]);
      ws.mergeCells(r.number, 1, r.number, 5);
      r.getCell(1).alignment = { wrapText: true, vertical: "top" };
      r.height = Math.max(30, Math.ceil(t.length / 95) * 15);
    }
  }
  if (lectura?.recomendaciones?.length) {
    ws.addRow([]);
    ws.addRow(["Recomendaciones"]).font = { bold: true };
    for (const rec of lectura.recomendaciones) {
      const r = ws.addRow([`${rec.titulo}: ${rec.texto}`]);
      ws.mergeCells(r.number, 1, r.number, 5);
      r.getCell(1).alignment = { wrapText: true, vertical: "top" };
      r.height = Math.max(30, Math.ceil((rec.titulo.length + rec.texto.length) / 95) * 15);
    }
  }

  const wg = wb.addWorksheet("Gastos del periodo");
  wg.columns = [
    { header: "Fecha", key: "fecha", width: 12 },
    { header: "Concepto", key: "concepto", width: 44 },
    { header: "Categoría", key: "categoria", width: 24 },
    { header: "Proveedor", key: "proveedor", width: 22 },
    { header: "Monto", key: "monto", width: 14 },
  ];
  wg.getRow(1).font = { bold: true };
  for (const g of data.gastos_detalle || []) {
    const r = wg.addRow({
      fecha: g.fecha,
      concepto: g.concepto,
      categoria: g.categoria === "compra_inventario" ? "Compra de mercancía" : etiquetaGasto(g.categoria),
      proveedor: g.proveedor || "",
      monto: Number(g.monto) || 0,
    });
    r.getCell("monto").numFmt = MONEDA;
  }

  if ((data.extraordinarias || []).length) {
    const we = wb.addWorksheet("Ventas extraordinarias");
    we.columns = [
      { header: "Venta", key: "id", width: 10 },
      { header: "Fecha", key: "fecha", width: 12 },
      { header: "Cliente / motivo", key: "motivo", width: 40 },
      { header: "Cobrado", key: "total", width: 14 },
      { header: "Costo", key: "costo", width: 14 },
    ];
    we.getRow(1).font = { bold: true };
    for (const x of data.extraordinarias) {
      const r = we.addRow({ id: x.pedido_id, fecha: x.fecha, motivo: [x.cliente, x.motivo].filter(Boolean).join(" · "), total: Number(x.total) || 0, costo: Number(x.costo) || 0 });
      r.getCell("total").numFmt = MONEDA;
      r.getCell("costo").numFmt = MONEDA;
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nombreArchivoEstado(periodo);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
