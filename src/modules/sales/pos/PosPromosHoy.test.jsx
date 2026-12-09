import { render, screen, fireEvent } from "@testing-library/react";
import PosPromosHoy from "./PosPromosHoy";
import { TableroResultados } from "./TableroEquivalentes";
import { C_LIGHT } from "../../../constants";

const promo = { promoId: 1, etiqueta: "2 por $55", piezas: 2, precioPaquete: 55, precioUnitarioPromo: 27.5, precioRegular: 70, max: 1 };
const producto = { id: 131, nombre: "Gelubrin", precio: 35, stock: 28 };

test("franja: no aparece si hoy no hay promos", () => {
  const { container } = render(<PosPromosHoy items={[]} onAgregar={() => {}} C={C_LIGHT} />);
  expect(container).toBeEmptyDOMElement();
});

test("franja: muestra la promo y agrega el paquete con un toque", () => {
  const onAgregar = jest.fn();
  const item = { productoId: "131", producto, promo, enCarrito: 0, aplicada: false, faltan: 2, sinStock: false, ahorro: 15 };
  render(<PosPromosHoy items={[item]} onAgregar={onAgregar} C={C_LIGHT} />);
  expect(screen.getByText(/Promos de hoy/)).toBeInTheDocument();
  expect(screen.getByText("Gelubrin")).toBeInTheDocument();
  expect(screen.getByText("2 por $55")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Agregar 2" }));
  expect(onAgregar).toHaveBeenCalledWith(item);
});

test("franja: con 1 en carrito ofrece +1; aplicada queda deshabilitada", () => {
  const base = { productoId: "131", producto, promo, ahorro: 15, sinStock: false };
  const { rerender } = render(<PosPromosHoy items={[{ ...base, enCarrito: 1, aplicada: false, faltan: 1 }]} onAgregar={() => {}} C={C_LIGHT} />);
  expect(screen.getByRole("button", { name: "+1 para la promo" })).toBeEnabled();
  rerender(<PosPromosHoy items={[{ ...base, enCarrito: 2, aplicada: true, faltan: 0 }]} onAgregar={() => {}} C={C_LIGHT} />);
  expect(screen.getByRole("button", { name: "✓ En el carrito" })).toBeDisabled();
});

test("tarjeta del buscador: etiqueta de promo y botón de paquete", () => {
  const onAddPromo = jest.fn();
  render(
    <TableroResultados
      productos={[producto, { id: 2, nombre: "Otro", precio: 10 }]}
      titulo="Resultados"
      onSelect={() => {}}
      onAdd={() => {}}
      estadoStock={() => ({})}
      promoDe={(p) => (p.id === 131 ? promo : null)}
      onAddPromo={onAddPromo}
    />
  );
  expect(screen.getAllByTestId("promo-hoy-badge")).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: /Agregar 2 por/ }));
  expect(onAddPromo).toHaveBeenCalledWith(producto, promo);
});
