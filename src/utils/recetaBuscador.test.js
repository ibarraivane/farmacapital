import {
  agruparPorPrincipio,
  disponibilidadResultado,
  esControlado,
  SIN_PRINCIPIO,
  subtituloResultado,
} from "./recetaBuscador";
import { aplicarChip, chipActivo, filasDesdeReceta } from "./indicacionesRapidas";

describe("recetaBuscador", () => {
  const items = [
    { id: 1, nombre: "Paracetamol A", principio_activo: "Paracetamol", existencia: 0 },
    { id: 2, nombre: "Paracetamol B", principio_activo: "paracetamol", existencia: 9 },
    { id: 3, nombre: "Vendaje", principio_activo: null, existencia: 4 },
    { id: 4, nombre: "Ibuprofeno", principio_activo: "Ibuprofeno", existencia: 2 },
  ];

  test("agrupa por principio activo sin distinguir mayúsculas y manda «otros» al final", () => {
    const g = agruparPorPrincipio(items);
    expect(g.map((x) => x.principio)).toEqual(["Paracetamol", "Ibuprofeno", SIN_PRINCIPIO]);
    expect(g[0].items.map((i) => i.id)).toEqual([2, 1]);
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
