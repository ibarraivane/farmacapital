import {
  agruparPorPrincipio,
  avisoCaducidadVsDuracion,
  disponibilidadResultado,
  esControlado,
  etiquetaCaducidad,
  etiquetaGrupo,
  SIN_PRINCIPIO,
  subtituloResultado,
  sugerenciasPorCaducar,
  textoContenido,
} from "./recetaBuscador";
import { aplicarChip, chipActivo, filasDesdeReceta } from "./indicacionesRapidas";

describe("recetaBuscador", () => {
  const items = [
    { id: 1, nombre: "Paracetamol A", principio_activo: "Paracetamol", existencia: 0 },
    { id: 2, nombre: "Paracetamol B", principio_activo: "paracetamol", existencia: 9 },
    { id: 3, nombre: "Vendaje", principio_activo: null, existencia: 4 },
    { id: 4, nombre: "Ibuprofeno", principio_activo: "Ibuprofeno", existencia: 2 },
  ];

  test("agrupa por principio activo sin distinguir mayúsculas y manda sin principio al final", () => {
    const g = agruparPorPrincipio(items);
    expect(g.map((x) => x.principio)).toEqual(["Paracetamol", "Ibuprofeno", SIN_PRINCIPIO]);
    expect(g[0].items.map((i) => i.id)).toEqual([2, 1]);
    expect(g[2].sinPrincipioCatalogo).toBe(true);
  });

  test("ficha sin principio se pega al grupo si el nombre contiene esa clave", () => {
    const g = agruparPorPrincipio([
      { id: 1, nombre: "Tempra 500", principio_activo: "Paracetamol", grupo: "paracetamol", existencia: 5 },
      { id: 2, nombre: "Paracetamol Genérico 500 mg", principio_activo: null, existencia: 3 },
      { id: 3, nombre: "Vendas elásticas", principio_activo: null, existencia: 10 },
    ]);
    expect(g.map((x) => x.principio)).toEqual(["Paracetamol", SIN_PRINCIPIO]);
    expect(g[0].items.map((i) => i.id).sort()).toEqual([1, 2]);
    expect(g[1].items.map((i) => i.id)).toEqual([3]);
  });

  test("etiqueta de disponibilidad usa la existencia real", () => {
    expect(disponibilidadResultado({ existencia: 0 }).hay).toBe(false);
    expect(disponibilidadResultado({ existencia: 2 }).tone).toBe("amber");
    expect(disponibilidadResultado({ existencia: 10 }).tone).toBe("green");
    expect(disponibilidadResultado({ existencia: 0, bajo_pedido: true }).short).toBe("Bajo pedido");
  });

  test("controlado se detecta", () => {
    expect(esControlado({ controlado: true })).toBe(true);
    expect(esControlado({ controlado: false })).toBe(false);
    expect(esControlado(null)).toBe(false);
  });

  test("subtítulo junta dosis, forma, presentación y marca", () => {
    expect(subtituloResultado({ concentracion: "500 mg", presentacion: "20 tabletas", marca: "X" })).toBe(
      "500 mg · 20 tabletas · X"
    );
  });
});

describe("indicaciones rápidas", () => {
  test("frecuencia reemplaza y vuelve a vaciar al repetir", () => {
    expect(aplicarChip({ frecuencia: "" }, "frecuencia", "c/8 h")).toEqual({ frecuencia: "c/8 h" });
    expect(aplicarChip({ frecuencia: "c/8 h" }, "frecuencia", "c/8 h")).toEqual({ frecuencia: "" });
    expect(aplicarChip({ frecuencia: "c/8 h" }, "frecuencia", "c/12 h")).toEqual({ frecuencia: "c/12 h" });
  });

  test("indicaciones se acumulan y se quitan", () => {
    const a = aplicarChip({ indicaciones: "" }, "indicaciones", "con alimentos");
    const b = aplicarChip({ indicaciones: a.indicaciones }, "indicaciones", "no suspender");
    expect(b.indicaciones).toBe("con alimentos, no suspender");
    expect(chipActivo(b, "indicaciones", "con alimentos")).toBe(true);
    expect(aplicarChip(b, "indicaciones", "con alimentos").indicaciones).toBe("no suspender");
  });

  test("repetir receta crea filas pendientes y descarta renglones vacíos", () => {
    let n = 0;
    const filas = filasDesdeReceta(
      [
        { producto_id: 5, medicamento: "Amoxicilina", cantidad: 2, dosis: "500 mg", surtido: "farmacapital", stock_snapshot: 8 },
        { medicamento: "", producto_id: null },
      ],
      () => `u${++n}`
    );
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ producto_id: 5, surtido: "pendiente", stock_snapshot: null, cantidad: 2 });
  });
});

describe("recetaBuscador v2 (caducidad y grupos)", () => {
  test("lista todos los medicamentos que vencen en 90 días, sin tope de 3", () => {
    const out = sugerenciasPorCaducar([
      { id: 1, nombre: "Rexona Men", forma_farmaceutica: "Desodorante", principio_activo: "Antitranspirante", existencia: 2, caducidad_proxima: "2027-03-01", dias_para_vencer: 40 },
      { id: 2, nombre: "Exbufen apixabán", forma_farmaceutica: "Tabletas", requiere_receta: true, existencia: 2, caducidad_proxima: "2027-02-28", dias_para_vencer: 76 },
      { id: 3, nombre: "Aliren jarabe 60 mL", forma_farmaceutica: "Jarabe", existencia: 1, caducidad_proxima: "2027-02-28", dias_para_vencer: 76 },
      { id: 6, nombre: "Dexametasona 0.5 mg tabletas C/20", forma_farmaceutica: "Tableta", principio_activo: "Dexametasona", existencia: 1, caducidad_proxima: "2027-03-03", dias_para_vencer: 79 },
      { id: 4, nombre: "Viejo", forma_farmaceutica: "Tabletas", existencia: 1, caducidad_proxima: "2027-06-01", dias_para_vencer: 170 },
      { id: 5, nombre: "Sin stock", forma_farmaceutica: "Tabletas", existencia: 0, caducidad_proxima: "2027-02-01", dias_para_vencer: 20 },
    ]);
    expect(out.map((x) => x.etiqueta)).toEqual(["Exbufen apixabán", "Aliren jarabe", "Dexametasona 0.5 mg tabletas"]);
    expect(out[0].mes).toBe("feb");
    expect(out[2].mes).toBe("mar");
  });

  test("USAR PRIMERO ≤180 días, normal >180, sin fecha en ámbar", () => {
    const a = etiquetaCaducidad({ caducidad_proxima: "2026-12-31", dias_para_vencer: 27 });
    expect(a.tipo).toBe("usar_primero");
    expect(a.etiqueta).toBe("USAR PRIMERO");
    expect(a.texto).toBe("Vence 31 dic 2026 · en 27 días");
    const b = etiquetaCaducidad({ caducidad_proxima: "2027-08-15", dias_para_vencer: 254 });
    expect(b).toEqual({ tipo: "normal", texto: "Vence ago 2027", etiqueta: null });
    expect(etiquetaCaducidad({}).tipo).toBe("sin_fecha");
    expect(etiquetaCaducidad({}).texto).toBe("Sin fecha de caducidad");
  });

  test("contenido sin capturar", () => {
    expect(textoContenido({ contenido: "Caja con 8 tabletas" })).toBe("Caja con 8 tabletas");
    expect(textoContenido({})).toBe("Contenido sin capturar");
  });

  test("etiqueta del grupo: primera forma bien escrita, con acentos y en oración", () => {
    expect(
      etiquetaGrupo([
        { principio_activo: "AMOXICILINA / ACIDO CLAVULANICO" },
        { principio_activo: "Amoxicilina / Ácido clavulánico" },
      ])
    ).toBe("Amoxicilina / ácido clavulánico");
    expect(etiquetaGrupo([{ principio_activo: "NAPROXENO SODICO" }])).toBe("Naproxeno sodico");
  });

  test("agrupa por `grupo` del servidor y cuenta presentaciones y vencimientos", () => {
    const g = agruparPorPrincipio([
      { id: 1, grupo: "naproxeno sodico", principio_activo: "Naproxeno sódico", forma_farmaceutica: "Tabletas", caducidad_proxima: "2026-12-31", dias_para_vencer: 27, existencia: 5 },
      { id: 2, grupo: "naproxeno sodico", principio_activo: "NAPROXENO SODICO", forma_farmaceutica: "Cápsulas", caducidad_proxima: null, existencia: 3 },
      { id: 3, grupo: "paracetamol", principio_activo: "Paracetamol", existencia: 4 },
    ]);
    expect(g.map((x) => x.presentaciones)).toEqual([2, 1]);
    expect(g[0].vencenPronto).toBe(1);
    expect(g[0].formas).toEqual(["Tabletas", "Cápsulas"]);
    expect(g[0].items.map((i) => i.id)).toEqual([1, 2]);
  });

  test("aviso: lote que vence antes de terminar el tratamiento + 7 días (30 días vs lote en 27)", () => {
    const hoy = new Date(2026, 11, 4);
    const msg = avisoCaducidadVsDuracion({ caducidad_proxima: "2026-12-31" }, 30, hoy);
    expect(msg).toBe("Este lote vence el 31 dic, antes de terminar el tratamiento. Elige otra presentación.");
    expect(avisoCaducidadVsDuracion({ caducidad_proxima: "2027-08-15" }, 30, hoy)).toBe("");
    expect(avisoCaducidadVsDuracion({ caducidad_proxima: "2026-12-31" }, null, hoy)).toBe("");
    expect(avisoCaducidadVsDuracion({}, 30, hoy)).toBe("");
  });
});
