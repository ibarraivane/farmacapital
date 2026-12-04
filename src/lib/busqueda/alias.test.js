import { normalizarConsulta, setAliasBusqueda, sinonimosDeBusqueda } from "./normalizar";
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

  test("ignora términos de varias palabras y filas inválidas", () => {
    setAliasBusqueda([
      { termino: "dos palabras", apunta_a: "aposito", tipo: "sinonimo", activo: true },
      { termino: "", apunta_a: "x", tipo: "errata" },
      null,
    ]);
    expect(sinonimosDeBusqueda("dos")).toEqual([]);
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
});
