/**
 * Estado de resultados mensual (formato contador) y gastos fijos.
 * Funciones puras: reciben lo que devuelve `admin_estado_resultados`
 * (bloques `actual` / `anterior` de fn_er_periodo) y arman los renglones.
 */

export const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

export const DIAS_SEMANA = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

const ETIQUETAS_GASTO = {
  renta: "Renta",
  nomina: "Sueldos",
  servicios: "Luz, agua, internet",
  comisiones: "Comisiones",
  mermas: "Mermas",
  mantenimiento: "Mantenimiento",
  publicidad: "Publicidad",
  insumos: "Insumos",
  seguros: "Seguros",
  licencias: "Suscripciones y software",
  impuestos: "Impuestos",
  financieros: "Gastos financieros",
  ajuste_redondeo: "Ajuste por redondeo",
  otros: "Otros gastos",
};

export function n(v) {
  const x = Number(v);
  return Number.isFinite(x) ? x : 0;
}

export function r2(v) {
  return Math.round(n(v) * 100) / 100;
}

/** % de `parte` sobre `base` (0–100), null si no hay base. */
export function pct(parte, base) {
  const b = n(base);
  if (!b) return null;
  return (n(parte) / b) * 100;
}

/** Variación del actual contra el anterior: { dif, pct } (pct null sin base). */
export function variacion(actual, anterior) {
  const a = n(actual);
  const b = n(anterior);
  return { dif: r2(a - b), pct: b ? ((a - b) / Math.abs(b)) * 100 : null };
}

export function etiquetaGasto(categoria) {
  return ETIQUETAS_GASTO[categoria] || categoria || "Otros gastos";
}

/** Totales de un periodo. */
export function calcularPeriodo(p) {
  const x = p || {};
  const ventasBrutas = n(x.ventas_brutas);
  const devoluciones = n(x.devoluciones);
  const ventasNetas = r2(ventasBrutas - devoluciones);
  const costo = n(x.costo_vendido);
  const utilidadBruta = r2(ventasNetas - costo);
  const otrosIngresos = n(x.comisiones_servicio);
  const gastos = Array.isArray(x.gastos_operacion) ? x.gastos_operacion : [];
  const gastosTotal = r2(gastos.reduce((a, g) => a + n(g.monto), 0));
  const utilidadOperacion = r2(utilidadBruta + otrosIngresos - gastosTotal);
  const extraVentas = n(x.extra_ventas);
  const extraCosto = n(x.extra_costo);
  const extraGastos = n(x.extra_gastos);
  const resultadoExtra = r2(extraVentas - extraCosto - extraGastos);
  const utilidadNeta = r2(utilidadOperacion + resultadoExtra);
  const f = x.flujo || {};
  const entro = r2(n(f.entro_ventas) + n(f.entro_comisiones));
  const salio = r2(n(f.compras) + n(f.nomina) + n(f.otros_gastos));
  return {
    tickets: n(x.tickets),
    ventasBrutas,
    devoluciones,
    ventasNetas,
    costo,
    utilidadBruta,
    margenBruto: pct(utilidadBruta, ventasNetas),
    otrosIngresos,
    gastos,
    gastosTotal,
    utilidadOperacion,
    margenOperacion: pct(utilidadOperacion, ventasNetas),
    extraVentas,
    extraCosto,
    extraGastos,
    resultadoExtra,
    utilidadNeta,
    flujo: {
      entro,
      entroVentas: n(f.entro_ventas),
      entroComisiones: n(f.entro_comisiones),
      compras: n(f.compras),
      comprasN: n(f.compras_n),
      nomina: n(f.nomina),
      otros: n(f.otros_gastos),
      salio,
      diferencia: r2(entro - salio),
    },
  };
}

/**
 * Renglones del estado, en orden, con mes actual, % de ventas netas,
 * mes anterior y variación. `tipo`: seccion | linea | resta | subtotal | total.
 */
export function lineasEstado(actualRaw, anteriorRaw) {
  const a = calcularPeriodo(actualRaw);
  const b = calcularPeriodo(anteriorRaw);
  const filas = [];
  const add = (id, label, tipo, va, vb, extra = {}) => {
    filas.push({
      id,
      label,
      tipo,
      actual: va,
      anterior: vb,
      pctVentas: va == null || extra.sinPct ? null : pct(va, extra.pctBase ?? a.ventasNetas),
      variacion: va == null ? null : variacion(va, vb),
      ...extra,
    });
  };

  add("sec_ingresos", "Ingresos", "seccion", null, null);
  add("ventas_brutas", "Ventas de mostrador y en línea", "linea", a.ventasBrutas, b.ventasBrutas,
    { nota: `${a.tickets} tickets` });
  if (a.devoluciones || b.devoluciones) {
    add("devoluciones", "Devoluciones", "resta", a.devoluciones, b.devoluciones);
  }
  add("ventas_netas", "Ventas netas", "subtotal", a.ventasNetas, b.ventasNetas);
  add("costo", "Costo de lo vendido", "resta", a.costo, b.costo);
  add("utilidad_bruta", "Utilidad bruta", "subtotal", a.utilidadBruta, b.utilidadBruta);
  if (a.otrosIngresos || b.otrosIngresos) {
    add("otros_ingresos", "Comisiones por pagos de servicio y recargas", "linea", a.otrosIngresos, b.otrosIngresos);
  }

  add("sec_gastos", "Gastos de operación", "seccion", null, null);
  const cats = new Map();
  for (const g of a.gastos) cats.set(g.categoria, { a: n(g.monto), b: 0 });
  for (const g of b.gastos) {
    const c = cats.get(g.categoria) || { a: 0, b: 0 };
    c.b = n(g.monto);
    cats.set(g.categoria, c);
  }
  const orden = [...cats.entries()].sort((x, y) => (y[1].a - x[1].a) || (y[1].b - x[1].b));
  if (!orden.length) {
    add("gastos_vacio", "Sin gastos capturados", "linea", 0, 0);
  }
  for (const [cat, v] of orden) {
    add(`gasto_${cat}`, etiquetaGasto(cat), "resta", r2(v.a), r2(v.b), { categoria: cat });
  }
  add("gastos_total", "Total gastos de operación", "subtotal", a.gastosTotal, b.gastosTotal, { resta: true });
  add("utilidad_operacion", "Utilidad de operación", "total", a.utilidadOperacion, b.utilidadOperacion);

  if (a.extraVentas || b.extraVentas || a.extraGastos || b.extraGastos) {
    add("sec_extra", "Partidas extraordinarias", "seccion", null, null);
    if (a.extraVentas || b.extraVentas) {
      add("extra_ventas", "Ventas extraordinarias", "linea", a.extraVentas, b.extraVentas, { sinPct: true });
      add("extra_costo", "Costo de ventas extraordinarias", "resta", a.extraCosto, b.extraCosto, { sinPct: true });
    }
    if (a.extraGastos || b.extraGastos) {
      add("extra_gastos", "Gastos extraordinarios", "resta", a.extraGastos, b.extraGastos, { sinPct: true });
    }
    add("resultado_extra", "Resultado extraordinario", "subtotal", a.resultadoExtra, b.resultadoExtra, { sinPct: true });
  }
  // Con extraordinarias, el % de la utilidad neta es sobre todo lo vendido.
  add("utilidad_neta", "Utilidad neta del mes", "total", a.utilidadNeta, b.utilidadNeta,
    { final: true, pctBase: r2(a.ventasNetas + a.extraVentas) });

  return { filas, actual: a, anterior: b };
}

/** Notas de calidad del dato, para que el número se lea con contexto. */
export function notasCalidad(actualRaw, { gastosFijosMes } = {}) {
  const x = actualRaw || {};
  const notas = [];
  const corr = n(x.costo_corregido_n);
  if (corr > 0) {
    notas.push({
      nivel: "info",
      texto: `${corr} renglones de venta tenían el costo de la caja completa cargado a una pieza suelta `
        + `(inflaban el costo en ${fmtMxn(x.costo_corregido_dif)}). Se calcularon con el costo por pieza.`,
    });
  }
  if (n(x.sin_costo_n) > 0) {
    notas.push({ nivel: "ambar", texto: `${n(x.sin_costo_n)} renglones vendidos no tienen costo: cuentan como $0 de costo.` });
  }
  if (n(x.servicios_descartados_n) > 0) {
    notas.push({
      nivel: "ambar",
      texto: `${n(x.servicios_descartados_n)} pago(s) de servicio con un monto imposible (más de $50,000) se dejaron fuera; `
        + "parece un teléfono tecleado como monto.",
    });
  }
  const gastos = Array.isArray(x.gastos_operacion) ? x.gastos_operacion : [];
  if (!gastos.some((g) => g.categoria === "renta")) {
    notas.push({ nivel: "ambar", texto: "No hay renta capturada este mes. Si se paga renta, agrégala como gasto fijo." });
  }
  if (n(gastosFijosMes) > 0) {
    notas.push({ nivel: "info", texto: `Gastos fijos activos: ${fmtMxn(gastosFijosMes)} al mes (se registran solos).` });
  }
  return notas;
}

export function fmtMxn(v) {
  const x = n(v);
  const s = Math.abs(x).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${x < 0 ? "−" : ""}$${s}`;
}

export function fmtPct(v, dec = 1) {
  if (v == null || !Number.isFinite(v)) return "—";
  return `${v.toFixed(dec)}%`;
}

function ymd(iso) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  return y && m && d ? { y, m, d } : null;
}

/** "1 al 10 de diciembre de 2026" */
export function rangoTexto(desde, hasta) {
  const a = ymd(desde);
  const b = ymd(hasta);
  if (!a || !b) return "";
  if (a.y === b.y && a.m === b.m) return `${a.d} al ${b.d} de ${MESES[a.m - 1]} de ${a.y}`;
  return `${a.d} de ${MESES[a.m - 1]} al ${b.d} de ${MESES[b.m - 1]} de ${b.y}`;
}

export function etiquetaMes(anio, mes) {
  if (!anio || !mes) return "";
  const nom = MESES[mes - 1] || "";
  return `${nom.charAt(0).toUpperCase()}${nom.slice(1)} ${anio}`;
}

/** Suma/resta meses a { anio, mes }. */
export function moverMes({ anio, mes }, delta) {
  const t = anio * 12 + (mes - 1) + delta;
  return { anio: Math.floor(t / 12), mes: (t % 12) + 1 };
}

export function ymKey({ anio, mes }) {
  return `${anio}-${String(mes).padStart(2, "0")}`;
}

/* ------------------------- Gastos fijos ------------------------- */

export function textoFrecuencia(p) {
  if (!p) return "";
  if (p.periodicidad === "semanal") {
    const d = DIAS_SEMANA[n(p.dia) - 1];
    return d ? `Cada ${d}` : "Cada semana";
  }
  const dia = n(p.dia);
  if (dia >= 28) return dia === 31 ? "Último día de cada mes" : `Día ${dia} de cada mes (o el último)`;
  return `Día ${dia} de cada mes`;
}

export function formPlantillaVacio(hoyIso) {
  return {
    id: null,
    concepto: "",
    categoria: "licencias",
    monto: "",
    monto_usd: "",
    periodicidad: "mensual",
    dia: "1",
    fecha_inicio: hoyIso || "",
    activa: true,
    notas: "",
  };
}

export function formDesdePlantilla(p) {
  return {
    id: p.id,
    concepto: p.concepto || "",
    categoria: p.categoria || "otros",
    monto: p.monto != null ? String(p.monto) : "",
    monto_usd: p.monto_usd != null ? String(p.monto_usd) : "",
    periodicidad: p.periodicidad || "mensual",
    dia: p.dia != null ? String(p.dia) : "1",
    fecha_inicio: String(p.fecha_inicio || "").slice(0, 10),
    activa: p.activa !== false,
    notas: p.notas || "",
    aplicar_mes: true,
  };
}

function num(s) {
  const x = parseFloat(String(s ?? "").replace(",", "."));
  return Number.isFinite(x) ? x : NaN;
}

export function validarPlantilla(f) {
  if (!String(f.concepto || "").trim()) return "Escribe el concepto.";
  const m = num(f.monto);
  if (!(m > 0)) return "El monto en pesos debe ser mayor a 0.";
  if (String(f.monto_usd || "").trim() && !(num(f.monto_usd) > 0)) return "El monto en dólares no es válido.";
  const d = Number(f.dia);
  if (f.periodicidad === "semanal" && !(d >= 1 && d <= 7)) return "Elige el día de la semana.";
  if (f.periodicidad === "mensual" && !(d >= 1 && d <= 31)) return "El día del mes va de 1 a 31.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(f.fecha_inicio || ""))) return "Pon desde qué fecha aplica.";
  return null;
}

/**
 * `inicioMes` (YYYY-MM-01): si se edita una plantilla con «aplicar a este
 * mes», el servidor corrige también lo ya registrado desde esa fecha.
 */
export function payloadPlantilla(f, { inicioMes } = {}) {
  const usd = String(f.monto_usd || "").trim();
  return {
    ...(f.id && f.aplicar_mes && inicioMes ? { aplicar_desde: inicioMes } : {}),
    ...(f.id ? { id: f.id } : {}),
    concepto: String(f.concepto).trim(),
    categoria: f.categoria,
    monto: r2(num(f.monto)),
    monto_usd: usd ? r2(num(usd)) : null,
    periodicidad: f.periodicidad,
    dia: Number(f.dia),
    fecha_inicio: f.fecha_inicio,
    activa: f.activa !== false,
    notas: String(f.notas || "").trim() || null,
  };
}

/** Al cambiar de semanal a mensual (o al revés) el día deja de tener sentido. */
export function cambiarPeriodicidad(f, periodicidad) {
  if (f.periodicidad === periodicidad) return f;
  return { ...f, periodicidad, dia: periodicidad === "semanal" ? "5" : "1" };
}
