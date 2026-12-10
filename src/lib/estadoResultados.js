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
  if (n(x.servicios_descartados_n) > 0) {
    notas.push({
      nivel: "ambar",
      texto: `${n(x.servicios_descartados_n)} pago(s) de servicio con un monto imposible (más de $50,000) se dejaron fuera; `
        + "parece un teléfono tecleado como monto.",
    });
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

/* ------------------- Explicación y recomendaciones ------------------- */

function diasDelMes(iso) {
  const [y, m] = String(iso || "").slice(0, 7).split("-").map(Number);
  if (!y || !m) return 30;
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function pesos(v) {
  const x = Math.round(n(v));
  return `${x < 0 ? "−" : ""}$${Math.abs(x).toLocaleString("es-MX")}`;
}

function pct0(v) {
  return v == null || !Number.isFinite(v) ? "—" : `${Math.round(v)}%`;
}

/**
 * Explicación en palabras simples y recomendaciones a partir de los números.
 * Devuelve { lectura: [texto], recomendaciones: [{ nivel, titulo, texto }] }.
 * nivel: "alerta" | "atencion" | "bien" | "info".
 */
export function interpretarEstado(actualRaw, anteriorRaw, meta = {}, { gastosFijosMes } = {}) {
  const a = calcularPeriodo(actualRaw);
  const b = calcularPeriodo(anteriorRaw);
  const x = actualRaw || {};
  const lectura = [];
  const recs = [];
  const parcial = Boolean(meta.parcial);
  const dias = Math.max(1, n(meta.dias) || 1);
  const tipo = meta.tipo || "mes";
  const unidad = tipo === "trimestre" ? "trimestre" : tipo === "anio" ? "año" : "mes";
  const diasPeriodo = n(meta.dias_periodo) || diasDelMes(meta.desde);
  // Todo lo de «al mes» se lleva a un mes promedio (30.4 días).
  const DIAS_MES = 30.4;
  const mensualizar = (v) => (!parcial && tipo === "mes" ? n(v) : (n(v) / dias) * DIAS_MES);

  if (!a.ventasNetas && !a.gastosTotal) {
    return { lectura: ["Todavía no hay ventas ni gastos en este periodo."], recomendaciones: [] };
  }

  // 1. Ventas
  const ticketProm = a.tickets ? a.ventasNetas / a.tickets : 0;
  const varVentas = variacion(a.ventasNetas, b.ventasNetas).pct;
  let t1 = `${parcial ? `En los primeros ${dias} días del ${unidad}` : `En el ${unidad}`} vendiste ${pesos(a.ventasNetas)} `
    + `en ${a.tickets} tickets (en promedio ${pesos(ticketProm)} por ticket).`;
  if (varVentas != null && b.ventasNetas > 0) {
    t1 += ` Contra ${parcial ? `los mismos días del ${unidad} anterior` : `el ${unidad} anterior`} `
      + (Math.abs(varVentas) < 3 ? "vendiste prácticamente lo mismo."
        : `${varVentas > 0 ? "subiste" : "bajaste"} ${pct0(Math.abs(varVentas))}.`);
  }
  if (parcial && dias < diasPeriodo) {
    t1 += ` A este ritmo cerrarías el ${unidad} cerca de ${pesos((a.ventasNetas / dias) * diasPeriodo)}.`;
  }
  if (tipo !== "mes") {
    t1 += ` En promedio, ${pesos(mensualizar(a.ventasNetas))} al mes.`;
  }
  lectura.push(t1);

  // 2. Margen
  if (a.ventasNetas > 0) {
    const costo100 = (a.costo / a.ventasNetas) * 100;
    lectura.push(`De cada $100 que cobraste, unos $${Math.round(costo100)} fueron lo que te costó la mercancía `
      + `y te quedaron $${Math.round(100 - costo100)} para pagar sueldos y gastos (margen bruto de ${pct0(a.margenBruto)}).`);
  }

  // 3. Gastos
  if (a.gastosTotal > 0) {
    const top = [...a.gastos].sort((p, q) => n(q.monto) - n(p.monto)).slice(0, 3)
      .map((g) => `${etiquetaGasto(g.categoria).toLowerCase()} ${pesos(g.monto)}`).join(", ");
    lectura.push(`Los gastos de operación fueron ${pesos(a.gastosTotal)}`
      + (a.ventasNetas > 0 ? ` (${pct0((a.gastosTotal / a.ventasNetas) * 100)} de lo vendido)` : "")
      + `: ${top}.`);
  }

  // 4. Resultado
  const gano = a.utilidadOperacion >= 0;
  let t4 = `Restando mercancía y gastos, la operación normal de la farmacia ${gano ? "ganó" : "perdió"} `
    + `${pesos(Math.abs(a.utilidadOperacion))}`;
  if (a.otrosIngresos > 0) t4 += ` (incluye ${pesos(a.otrosIngresos)} de comisiones por servicios)`;
  t4 += ".";
  if (a.extraVentas > 0 || a.extraGastos > 0) {
    t4 += ` Aparte, las partidas extraordinarias dejaron ${pesos(a.resultadoExtra)}; por eso la utilidad neta fue `
      + `${pesos(a.utilidadNeta)}. Esa venta no se repite cada mes, así que para saber cómo va el negocio fíjate en `
      + `la utilidad de operación.`;
  }
  lectura.push(t4);

  // 5. Punto de equilibrio
  const margenFrac = a.ventasNetas > 0 ? (a.ventasNetas - a.costo) / a.ventasNetas : 0;
  const gastosMes = parcial
    ? Math.max(mensualizar(a.gastosTotal), n(gastosFijosMes))
    : mensualizar(a.gastosTotal);
  let equilibrio = null;
  if (margenFrac > 0.05 && gastosMes > 0) {
    equilibrio = (gastosMes - mensualizar(a.otrosIngresos)) / margenFrac;
    lectura.push(`Punto de equilibrio: con un margen de ${pct0(margenFrac * 100)} y gastos de unos ${pesos(gastosMes)} al mes, `
      + `necesitas vender al menos ${pesos(equilibrio)} al mes (unos ${pesos(equilibrio / DIAS_MES)} diarios) para no perder.`);
  }

  // 6. Dinero vs utilidad
  const f = a.flujo;
  if (f.entro > 0 || f.salio > 0) {
    let t6 = `En dinero: entraron ${pesos(f.entro)} y salieron ${pesos(f.salio)} `
      + `(${pesos(f.compras)} en compras de mercancía, ${pesos(f.nomina)} en sueldos y ${pesos(f.otros)} en otros gastos).`;
    const costoTotal = a.costo + a.extraCosto;
    if (f.compras > costoTotal * 1.15 && f.compras - costoTotal > 1000) {
      t6 += ` Compraste ${pesos(f.compras - costoTotal)} más de mercancía de lo que vendiste a costo: ese dinero no se perdió, `
        + "se quedó en el anaquel como inventario.";
    } else if (costoTotal > f.compras * 1.15 && costoTotal - f.compras > 1000) {
      t6 += ` Vendiste más mercancía (a costo ${pesos(costoTotal)}) de la que compraste: estás usando inventario que ya tenías; `
        + "habrá que reponerlo.";
    }
    lectura.push(t6);
  }

  // ---------------- Recomendaciones ----------------
  const mb = a.margenBruto;
  if (mb != null && a.ventasNetas > 0) {
    if (mb < 25) {
      recs.push({ nivel: "alerta", titulo: "Margen bajo",
        texto: `Te queda el ${pct0(mb)} de cada venta. Revisa en «Margen» los productos que más vendes y sube los que estén por debajo de 30 %; un par de pesos en los más vendidos se nota mucho.` });
    } else if (mb < 32) {
      recs.push({ nivel: "atencion", titulo: "Margen ajustado",
        texto: `El margen es de ${pct0(mb)}. Una farmacia de barrio suele moverse entre 30 % y 40 %. Cuida que los productos nuevos de Recibir se publiquen con buen margen al autorizarlos.` });
    } else {
      recs.push({ nivel: "bien", titulo: "Margen sano", texto: `Te queda el ${pct0(mb)} de cada venta. Mantén la revisión de precios al autorizar compras.` });
    }
    if (b.margenBruto != null && b.ventasNetas > 0 && b.margenBruto - mb >= 5) {
      recs.push({ nivel: "atencion", titulo: "El margen bajó",
        texto: `Pasó de ${pct0(b.margenBruto)} a ${pct0(mb)}. Suele pasar por promociones, por vender más de lo barato o porque subió el costo de compra y no el precio.` });
    }
  }
  if (equilibrio != null) {
    const ventasMes = mensualizar(a.ventasNetas);
    if (ventasMes < equilibrio) {
      recs.push({ nivel: "alerta", titulo: "Por debajo del punto de equilibrio",
        texto: `Al ritmo actual vendes unos ${pesos(ventasMes)} al mes y necesitas ${pesos(equilibrio)}. Te faltan unos ${pesos((equilibrio - ventasMes) / DIAS_MES)} diarios: más venta por ticket (ofrecer las promos, complementos), más clientes o menos gasto.` });
    } else {
      recs.push({ nivel: "bien", titulo: "Arriba del punto de equilibrio",
        texto: `Vendes unos ${pesos(ventasMes)} al mes contra ${pesos(equilibrio)} que necesitas para no perder.` });
    }
  }
  if (a.ventasNetas > 0 && f.nomina / a.ventasNetas > 0.3) {
    recs.push({ nivel: "atencion", titulo: "Los sueldos pesan mucho",
      texto: `Los sueldos son ${pct0((f.nomina / a.ventasNetas) * 100)} de lo vendido. Lo sano es que no pasen de 15 %–20 %: la salida es vender más con el mismo equipo (horarios con más clientes, pedidos en línea).` });
  }
  const costoTotal = a.costo + a.extraCosto;
  if (f.compras > costoTotal * 1.3 && f.compras - costoTotal > 3000) {
    recs.push({ nivel: "atencion", titulo: "Estás comprando más de lo que vendes",
      texto: `Entraron ${pesos(f.compras)} de mercancía y salió (a costo) ${pesos(costoTotal)}. Pide más seguido y en menor cantidad lo que rota poco, para no tener dinero detenido en el anaquel.` });
  }
  const pagosServ = n(x.pagos_servicio_monto);
  if (pagosServ > 2000 && a.otrosIngresos / pagosServ < 0.03) {
    recs.push({ nivel: "info", titulo: "Recargas y servicios dejan muy poco",
      texto: `Movieron ${pesos(pagosServ)} y dejaron ${pesos(a.otrosIngresos)} (${(a.otrosIngresos / pagosServ * 100).toFixed(1)} %). Atraen gente, pero usan tu saldo de Mercado Pago y tiempo de caja. Aprovecha para ofrecer algo más en cada recarga.` });
  }
  if (n(x.costo_corregido_n) > 0) {
    recs.push({ nivel: "info", titulo: "Costos de piezas sueltas",
      texto: `${n(x.costo_corregido_n)} ventas de piezas sueltas tenían el costo de la caja completa (inflaban el costo en ${pesos(x.costo_corregido_dif)}). Ya se corrigieron en este reporte; al autorizar compras de productos que se venden por pieza, revisa que el costo sea por pieza.` });
  }
  if (n(x.sin_costo_n) > 0) {
    recs.push({ nivel: "info", titulo: "Productos sin costo",
      texto: `${n(x.sin_costo_n)} renglones vendidos no tienen costo y cuentan como ganancia completa. Ponles costo en Inventario.` });
  }
  if (!a.gastos.some((g) => g.categoria === "comisiones")) {
    recs.push({ nivel: "info", titulo: "Comisiones de la terminal",
      texto: "Lo que cobra la terminal por cada pago con tarjeta todavía no se registra como gasto, así que la utilidad real es un poco menor a la que se ve aquí." });
  }

  const orden = { alerta: 0, atencion: 1, info: 2, bien: 3 };
  recs.sort((p, q) => orden[p.nivel] - orden[q.nivel]);
  return { lectura, recomendaciones: recs };
}

/* ------------------------- Periodos ------------------------- */

export const TIPOS_PERIODO = [
  { id: "mes", label: "Mes" },
  { id: "trimestre", label: "Trimestre" },
  { id: "anio", label: "Año" },
];

/** Periodo que contiene la fecha ISO (YYYY-MM-DD). */
export function periodoDeFecha(tipo, iso) {
  const anio = Number(String(iso).slice(0, 4));
  const mes = Number(String(iso).slice(5, 7));
  if (tipo === "anio") return { tipo, anio, num: null };
  if (tipo === "trimestre") return { tipo, anio, num: Math.floor((mes - 1) / 3) + 1 };
  return { tipo: "mes", anio, num: mes };
}

function mesInicio(per) {
  return per.tipo === "anio" ? 1 : per.tipo === "trimestre" ? (per.num - 1) * 3 + 1 : per.num;
}

/** Cambia el tipo conservando el mes en que empieza el periodo actual. */
export function cambiarTipoPeriodo(per, tipo) {
  return periodoDeFecha(tipo, `${per.anio}-${String(mesInicio(per)).padStart(2, "0")}-01`);
}

export function moverPeriodo(per, delta) {
  if (per.tipo === "anio") return { ...per, anio: per.anio + delta };
  const tam = per.tipo === "trimestre" ? 4 : 12;
  const t = per.anio * tam + (per.num - 1) + delta;
  return { ...per, anio: Math.floor(t / tam), num: (t % tam) + 1 };
}

/** Clave YYYY-MM del mes en que empieza el periodo. */
export function inicioPeriodoKey(per) {
  return `${per.anio}-${String(mesInicio(per)).padStart(2, "0")}`;
}

/** Clave YYYY-MM del último mes del periodo. */
export function finPeriodoKey(per) {
  const mes = per.tipo === "anio" ? 12 : per.tipo === "trimestre" ? per.num * 3 : per.num;
  return `${per.anio}-${String(mes).padStart(2, "0")}`;
}

const ORDINAL_T = ["1er", "2º", "3er", "4º"];

export function etiquetaPeriodo(per) {
  if (!per) return "";
  if (per.tipo === "anio") return `Año ${per.anio}`;
  if (per.tipo === "trimestre") {
    const ini = MESES[(per.num - 1) * 3];
    const fin = MESES[per.num * 3 - 1];
    return `${ORDINAL_T[per.num - 1]} trimestre ${per.anio} (${ini.slice(0, 3)}–${fin.slice(0, 3)})`;
  }
  return etiquetaMes(per.anio, per.num);
}

/** Encabezado corto de columna: «Noviembre», «T4 2026», «2026» o «1–10 dic.». */
export function encabezadoColumna(meta, cual = "actual") {
  if (!meta) return "";
  const desde = cual === "actual" ? meta.desde : meta.prev_desde;
  const hasta = cual === "actual" ? meta.hasta : meta.prev_hasta;
  const mesTxt = (iso) => {
    const m = MESES[Number(String(iso).slice(5, 7)) - 1] || "";
    return m.charAt(0).toUpperCase() + m.slice(1);
  };
  if (meta.parcial) {
    const d1 = Number(String(desde).slice(8, 10));
    const d2 = Number(String(hasta).slice(8, 10));
    const m1 = mesTxt(desde).slice(0, 3).toLowerCase();
    const m2 = mesTxt(hasta).slice(0, 3).toLowerCase();
    return m1 === m2 ? `${d1}–${d2} ${m1}.` : `${d1} ${m1}–${d2} ${m2}`;
  }
  if (meta.tipo === "anio") return String(desde).slice(0, 4);
  if (meta.tipo === "trimestre") {
    const q = Math.floor((Number(String(desde).slice(5, 7)) - 1) / 3) + 1;
    return `T${q} ${String(desde).slice(0, 4)}`;
  }
  return mesTxt(desde);
}

/* ------------------------- Descarga ------------------------- */

/** «Estado de resultados - Noviembre 2026.xlsx» (solo letras, números, espacios, . _ -). */
export function nombreArchivoEstado(per) {
  const base = `Estado de resultados - ${etiquetaPeriodo(per)}`
    .replace(/–/g, "-")
    .replace(/[()]/g, "")
    .replace(/º/g, "o")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return `${base}.xlsx`;
}

/** Renglones planos de lo que se ve en pantalla (restas en negativo, % como fracción). */
export function filasParaExcel(filas) {
  const signo = (f, v) => (v == null ? null : (f.tipo === "resta" || f.resta ? -Math.abs(n(v)) : n(v)));
  return (filas || []).map((f) => ({
    tipo: f.tipo,
    concepto: f.tipo === "seccion" ? f.label.toUpperCase() : `${f.tipo === "resta" ? "Menos: " : ""}${f.label}`,
    actual: f.tipo === "seccion" ? null : signo(f, f.actual),
    pct: f.pctVentas == null ? null : Math.round(f.pctVentas * 10) / 1000,
    anterior: f.tipo === "seccion" ? null : signo(f, f.anterior),
    variacion: f.variacion?.pct == null ? null : Math.round(f.variacion.pct * 10) / 1000,
  }));
}
