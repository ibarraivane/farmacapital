import { normalizarConsulta, setAliasBusqueda, sinonimosDeBusqueda, tokensDeConsulta } from "./normalizar";
import { buscarProductos } from "./buscar";
import { cargarAliasBusqueda } from "./alias";

const P = (id, o) => ({ id, activo: true, stock: 5, categoria: "Medicamento", ...o });
const catalogo = [
  P(1, { nombre: "Apósito adhesivo", marca: "Band-Aid", sku: "FC-00000001", codigo_barras: "7501000000011" }),
  P(2, { nombre: "Vitamina C 500 mg", marca: "Genérico", sku: "FC-00000002", codigo_barras: "7501000000028" }),
  P(3, { nombre: "Cubrebocas tricapa", marca: "Genérico", sku: "FC-00000003", codigo_barras: "7501000000035" }),
];

afterEach(() => setAliasBusqueda([]));

describe("alias de búsqueda (busqueda_alias)", () => {
  test("sin alias el término no encuentra nada", () => {
    expect(buscarProductos(catalogo, "tiritas")).toHaveLength(0);
  });

  test("sinónimo: encuentra por el destino y conserva el término", () => {
    setAliasBusqueda([{ termino: "tiritas", apunta_a: "aposito", tipo: "sinonimo", activo: true }]);
    expect(buscarProductos(catalogo, "tiritas").map((p) => p.id)).toEqual([1]);
    expect(normalizarConsulta("tiritas")).toBe("tiritas");
    expect(sinonimosDeBusqueda("tiritas")).toEqual(["aposito"]);
  });

  test("errata: reemplaza la palabra de la consulta", () => {
    setAliasBusqueda([{ termino: "bitamina", apunta_a: "vitamina", tipo: "errata", activo: true }]);
    expect(normalizarConsulta("Bitamina C 500 MG")).toBe("vitamina c 500mg");
    expect(buscarProductos(catalogo, "bitamina c").map((p) => p.id)).toEqual([2]);
  });

  test("abreviatura: reemplaza la palabra", () => {
    setAliasBusqueda([{ termino: "cubre", apunta_a: "cubrebocas", tipo: "abreviatura", activo: true }]);
    expect(buscarProductos(catalogo, "cubre").map((p) => p.id)).toEqual([3]);
  });

  test("un alias inactivo no se usa y editar la tabla vacía la caché", () => {
    setAliasBusqueda([{ termino: "tiritas", apunta_a: "aposito", tipo: "sinonimo", activo: true }]);
    expect(buscarProductos(catalogo, "tiritas")).toHaveLength(1);
    setAliasBusqueda([{ termino: "tiritas", apunta_a: "aposito", tipo: "sinonimo", activo: false }]);
    expect(buscarProductos(catalogo, "tiritas")).toHaveLength(0);
  });

  test("ignora filas inválidas", () => {
    setAliasBusqueda([
      { termino: "", apunta_a: "x", tipo: "errata" },
      { termino: "igual", apunta_a: "igual", tipo: "errata" },
      null,
    ]);
    expect(sinonimosDeBusqueda("igual")).toEqual([]);
    expect(normalizarConsulta("igual")).toBe("igual");
  });
});

describe("alias de varias palabras (3.6)", () => {
  const productos = [
    P(10, { nombre: "Agua Oxigenada", marca: "Genérico", sku: "FC-00000010", codigo_barras: "7501000000103" }),
    P(11, { nombre: "Peróxido de Hidrógeno 3 %", marca: "Genérico", sku: "FC-00000011", codigo_barras: "7501000000110" }),
    P(12, { nombre: "Postday", marca: "Genérico", principio_activo: "Levonorgestrel", sku: "FC-00000012", codigo_barras: "7501000000127" }),
    P(13, { nombre: "Pastilla Masticable de Vitamina C", marca: "Genérico", sku: "FC-00000013", codigo_barras: "7501000000134" }),
  ];

  test("sinónimo de frase: la frase tal cual O sus equivalentes", () => {
    setAliasBusqueda([{ termino: "Agua oxigenada", apunta_a: "peroxido de hidrogeno", tipo: "sinonimo", activo: true }]);
    expect(tokensDeConsulta("agua oxigenada")).toEqual(["agua oxigenada"]);
    expect(buscarProductos(productos, "agua oxigenada").map((p) => p.id).sort()).toEqual([10, 11]);
  });

  test("sinónimo de frase con otra palabra alrededor", () => {
    setAliasBusqueda([{ termino: "pastilla del dia siguiente", apunta_a: "levonorgestrel", tipo: "sinonimo", activo: true }]);
    expect(tokensDeConsulta("pastilla del dia siguiente")).toEqual(["pastilla del dia siguiente"]);
    expect(buscarProductos(productos, "pastilla del día siguiente").map((p) => p.id)).toEqual([12]);
  });

  test("errata de frase: se sustituye entera antes de partir en palabras", () => {
    setAliasBusqueda([{ termino: "pastilla de emergencia", apunta_a: "levonorgestrel", tipo: "errata", activo: true }]);
    expect(normalizarConsulta("Pastilla de emergencia")).toBe("levonorgestrel");
    expect(normalizarConsulta("comprar pastilla de emergencia hoy")).toBe("comprar levonorgestrel hoy");
    expect(buscarProductos(productos, "pastilla de emergencia").map((p) => p.id)).toEqual([12]);
  });

  test("gana la frase más larga y una frase inactiva no se usa", () => {
    setAliasBusqueda([
      { termino: "agua oxigenada", apunta_a: "peroxido de hidrogeno", tipo: "sinonimo", activo: true },
      { termino: "agua oxigenada grande", apunta_a: "peroxido de hidrogeno", tipo: "sinonimo", activo: true },
    ]);
    expect(tokensDeConsulta("agua oxigenada grande")).toEqual(["agua oxigenada grande"]);
    setAliasBusqueda([{ termino: "agua oxigenada", apunta_a: "peroxido de hidrogeno", tipo: "sinonimo", activo: false }]);
    expect(tokensDeConsulta("agua oxigenada")).toEqual(["agua", "oxigenada"]);
    expect(buscarProductos(productos, "agua oxigenada").map((p) => p.id)).toEqual([10]);
  });
});

describe("cargarAliasBusqueda", () => {
  test("aplica lo que devuelve el RPC", async () => {
    const supabase = {
      rpc: jest.fn().mockResolvedValue({
        data: [{ termino: "tiritas", apunta_a: "aposito", tipo: "sinonimo" }],
        error: null,
      }),
    };
    await cargarAliasBusqueda(supabase, "tok");
    expect(supabase.rpc).toHaveBeenCalledWith("empleado_listar_busqueda_alias", { p_session_token: "tok" });
    expect(buscarProductos(catalogo, "tiritas")).toHaveLength(1);
  });

  test("si el RPC no existe todavía no truena ni toca los alias", async () => {
    const supabase = { rpc: jest.fn().mockResolvedValue({ data: null, error: { message: "does not exist" } }) };
    await expect(cargarAliasBusqueda(supabase, "tok")).resolves.toBeNull();
    const caido = { rpc: jest.fn().mockRejectedValue(new Error("red")) };
    await expect(cargarAliasBusqueda(caido, "tok")).resolves.toBeNull();
  });

  test("registra el error en consola en vez de callarlo", async () => {
    const espia = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      const supabase = { rpc: jest.fn().mockResolvedValue({ data: null, error: { message: "405" } }) };
      await cargarAliasBusqueda(supabase, "tok");
      await cargarAliasBusqueda({ rpc: jest.fn().mockRejectedValue(new Error("red")) }, "tok");
      expect(espia).toHaveBeenCalledTimes(2);
    } finally {
      espia.mockRestore();
    }
  });
});
