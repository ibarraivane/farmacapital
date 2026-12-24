import { render, screen, fireEvent } from "@testing-library/react";
import CatalogoV2, { ordenarCatalogoV2 } from "./CatalogoV2";

const PRODUCTOS = [
  { id: 1, nombre: "Omeprazol 20 mg", precio: 89, stock: 5 },
  { id: 2, nombre: "Paracetamol 500 mg", precio: 28, stock: 9 },
  { id: 3, nombre: "Sin precio", precio: 0, stock: 0, bajo_pedido: true },
];

test("ordena por menor precio y deja el resto como viene", () => {
  expect(ordenarCatalogoV2(PRODUCTOS, "precio").map((p) => p.id)).toEqual([2, 1, 3]);
  expect(ordenarCatalogoV2(PRODUCTOS, "relevancia").map((p) => p.id)).toEqual([1, 2, 3]);
});

test("muestra los productos, el conteo y la salida a cotizar", () => {
  const setPage = jest.fn();
  render(
    <CatalogoV2
      titulo="Medicamentos"
      productos={PRODUCTOS}
      total={3}
      categorias={["Todos", "Gastro"]}
      categoria="Todos"
      setPage={setPage}
      onProducto={() => {}}
    />
  );
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Medicamentos");
  expect(screen.getByRole("status")).toHaveTextContent("3 productos · Precios en línea");
  expect(screen.getByText("Omeprazol 20 mg")).toBeInTheDocument();
  fireEvent.click(screen.getByText("¿No está aquí?"));
  expect(setPage).toHaveBeenCalledWith("cotizar");
});

test("sin resultados no deja la pantalla vacía", () => {
  render(<CatalogoV2 productos={[]} total={0} setPage={() => {}} />);
  expect(screen.getByText("No encontramos esa combinación.")).toBeInTheDocument();
});

test("dermocosmética no pinta un botón por cada marca", () => {
  const marcas = ["Todos", "Solar", ...Array.from({ length: 40 }, (_, i) => `Marca ${String(i).padStart(2, "0")}`)];
  const conteos = { Solar: 355, "Marca 00": 2 };
  render(
    <CatalogoV2
      productos={PRODUCTOS}
      total={3}
      categorias={marcas}
      categoria="Todos"
      conteos={conteos}
      etiquetaMas="Más marcas"
      etiquetaBuscar="Buscar marca"
      setPage={() => {}}
    />
  );
  expect(screen.getByRole("button", { name: "Solar" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Marca 39" })).toBeNull();
  expect(screen.getByRole("button", { name: /Más marcas/ })).toBeInTheDocument();
});

test("al buscar muestra forma, dosis y ¿Quisiste decir?", () => {
  const onForma = jest.fn();
  const onDosis = jest.fn();
  const onHint = jest.fn();
  render(
    <CatalogoV2
      productos={PRODUCTOS}
      total={2}
      busquedaActiva
      opcionesPresentacion={{
        formas: [{ id: "pastillas", label: "Pastillas" }, { id: "jarabe", label: "Jarabe" }],
        dosis: [{ id: "400 mg", label: "400 mg" }, { id: "600 mg", label: "600 mg" }],
      }}
      onFiltroForma={onForma}
      onFiltroDosis={onDosis}
      spellHints={[{ label: "Paracetamol 500 mg" }]}
      onElegirSugerencia={onHint}
      setPage={() => {}}
    />
  );
  expect(screen.getByText(/¿Quisiste decir\?/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Paracetamol 500 mg" }));
  expect(onHint).toHaveBeenCalledWith("Paracetamol 500 mg");
  fireEvent.click(screen.getByRole("button", { name: "Pastillas" }));
  expect(onForma).toHaveBeenCalledWith("pastillas");
  fireEvent.click(screen.getByRole("button", { name: "400 mg" }));
  expect(onDosis).toHaveBeenCalledWith("400 mg");
});

test("el filtro de categoría avisa al contenedor", () => {
  const onCategoria = jest.fn();
  render(
    <CatalogoV2
      productos={PRODUCTOS}
      total={3}
      categorias={["Todos", "Gastro"]}
      categoria="Todos"
      onCategoria={onCategoria}
      setPage={() => {}}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Gastro" }));
  expect(onCategoria).toHaveBeenCalledWith("Gastro");
});

test("dermocosmética no pinta un botón por cada marca", () => {
  const marcas = ["Todos", "Solar", ...Array.from({ length: 40 }, (_, i) => `Marca ${String(i).padStart(2, "0")}`)];
  const conteos = { Solar: 355, "Marca 00": 2 };
  render(
    <CatalogoV2
      productos={PRODUCTOS}
      total={3}
      categorias={marcas}
      categoria="Todos"
      conteos={conteos}
      etiquetaMas="Más marcas"
      etiquetaBuscar="Buscar marca"
      setPage={() => {}}
    />
  );
  expect(screen.getByRole("button", { name: "Solar" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Marca 39" })).toBeNull();
  expect(screen.getByRole("button", { name: /Más marcas/ })).toBeInTheDocument();
});
