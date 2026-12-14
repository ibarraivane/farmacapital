/**
 * Excel del reporte de insumos del consultorio. Se arma con lo que
 * devuelve admin_reporte_insumos_consultorio.
 */
const AZUL = "FF1E3ABA";
const MONEDA = '"$"#,##0.00';

function hoja(wb, nombre, columnas, filas) {
  const ws = wb.addWorksheet(nombre);
  ws.columns = columnas;
  ws.addRow(columnas.map((c) => c.header));
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: AZUL } };
  for (const fila of filas) ws.addRow(fila);
  return ws;
}

export async function descargarInsumosConsultorioExcel(reporte) {
  const mod = await import("exceljs");
  const ExcelJS = mod.default ?? mod;
  const wb = new ExcelJS.Workbook();
  wb.creator = "FarmaCapital";
  const r = reporte || {};
  const alertas = r.alertas || {};

  hoja(wb, "Gasto", [
    { header: "Periodo", key: "periodo", width: 16 },
    { header: "Desde farmacia", key: "farmacia", width: 18 },
    { header: "Compra directa", key: "compra", width: 18 },
    { header: "Total", key: "total", width: 14 },
  ], [
    ...(r.gasto_semana || []).map((x) => ({ periodo: `Semana ${x.semana}`, farmacia: Number(x.farmacia) || 0, compra: Number(x.compra) || 0, total: Number(x.total) || 0 })),
    ...(r.gasto_mes || []).map((x) => ({ periodo: x.mes, farmacia: Number(x.farmacia) || 0, compra: Number(x.compra) || 0, total: Number(x.total) || 0 })),
  ]);

  const consumo = hoja(wb, "Consumo", [
    { header: "Insumo", key: "nombre", width: 42 },
    { header: "Unidad", key: "unidad", width: 14 },
    { header: "Promedio semanal", key: "promedio", width: 18 },
    { header: "Mínimo sugerido", key: "sugerido", width: 18 },
  ], (r.consumo || []).map((x) => ({
    nombre: x.nombre,
    unidad: x.unidad,
    promedio: Number(x.promedio) || 0,
    sugerido: x.sugerido_minimo == null ? "" : Number(x.sugerido_minimo),
  })));
  consumo.getColumn("promedio").numFmt = "0.00";

  hoja(wb, "Por consulta", [
    { header: "Desde", key: "desde", width: 14 },
    { header: "Hasta", key: "hasta", width: 14 },
    { header: "Consultas atendidas", key: "consultas", width: 22 },
    { header: "Consumo valuado", key: "consumo", width: 18 },
    { header: "Costo por consulta", key: "costo", width: 20 },
  ], [{
    desde: r.desde,
    hasta: r.hasta,
    consultas: Number(r.consultas_atendidas) || 0,
    consumo: Number(r.consumo_valuado) || 0,
    costo: r.costo_por_consulta == null ? "" : Number(r.costo_por_consulta),
  }]);

  hoja(wb, "Alertas", [
    { header: "Tipo", key: "tipo", width: 22 },
    { header: "Detalle", key: "detalle", width: 64 },
  ], [
    ...(alertas.revisar || []).map((x) => ({ tipo: "Revisar", detalle: `${x.fecha} · ${x.insumo} · esperado ${x.esperado} · contado ${x.contado}` })),
    ...(alertas.semanas_altas || []).map((x) => ({ tipo: "Consumo alto", detalle: `${x.semana} · ${x.insumo} · ${x.consumo} (promedio ${x.promedio})` })),
    ...(alertas.mermas || []).map((x) => ({ tipo: "Merma", detalle: `${x.fecha} · ${x.insumo} · ${x.cantidad} · ${x.motivo || ""}` })),
    ...(alertas.caducados || []).map((x) => ({ tipo: "Caducado", detalle: `${x.fecha} · ${x.insumo} · ${x.cantidad} · ${x.motivo || ""}` })),
  ]);

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Insumos consultorio ${r.desde || ""} a ${r.hasta || ""}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
