import { fireEvent, render, screen } from "@testing-library/react";
import { AdminCollapsedTopbar, AdminNavToggle } from "./AdminChrome";

test("AdminNavToggle usa el ícono de 3 líneas y el aria-label pedido", () => {
  const onClick = jest.fn();
  render(<AdminNavToggle expanded={false} onClick={onClick} label="Minimizar menú de navegación" />);
  const btn = screen.getByRole("button", { name: "Minimizar menú de navegación" });
  expect(btn).toHaveTextContent("☰");
  expect(btn).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(btn);
  expect(onClick).toHaveBeenCalledTimes(1);
});

test("topbar minimizado abre el menú y permite fijarlo de nuevo", () => {
  const onToggleNav = jest.fn();
  const onPin = jest.fn();
  render(
    <AdminCollapsedTopbar
      title="Inventario"
      navOpen={false}
      onToggleNav={onToggleNav}
      onPin={onPin}
    />
  );
  expect(screen.getByTestId("admin-collapsed-topbar")).toHaveTextContent("Inventario");
  fireEvent.click(screen.getByRole("button", { name: "Abrir menú de navegación" }));
  expect(onToggleNav).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Fijar menú" }));
  expect(onPin).toHaveBeenCalledTimes(1);
});

test("AdminNavToggle muestra la burbuja roja con los pendientes de Recibir", () => {
  render(<AdminNavToggle expanded={false} onClick={() => {}} badgeCount={3} />);
  const badge = screen.getByTestId("admin-nav-toggle-badge");
  expect(badge).toHaveTextContent("3");
  expect(badge).toHaveAttribute("title", "3 pendientes en Recibir");
  expect(screen.getByRole("button", { name: "Abrir menú de navegación" })).toHaveTextContent("☰");
});

test("AdminNavToggle no muestra burbuja con 0 pendientes y topa en 99+", () => {
  const { rerender } = render(<AdminNavToggle expanded={false} onClick={() => {}} badgeCount={0} />);
  expect(screen.queryByTestId("admin-nav-toggle-badge")).toBeNull();
  rerender(<AdminNavToggle expanded={false} onClick={() => {}} badgeCount={140} />);
  expect(screen.getByTestId("admin-nav-toggle-badge")).toHaveTextContent("99+");
});

test("topbar minimizado muestra la burbuja de Recibir solo con el menú cerrado", () => {
  const props = { title: "Inventario", onToggleNav: () => {}, badgeCount: 2 };
  const { rerender } = render(<AdminCollapsedTopbar {...props} navOpen={false} />);
  expect(screen.getByTestId("admin-nav-toggle-badge")).toHaveTextContent("2");
  rerender(<AdminCollapsedTopbar {...props} navOpen />);
  expect(screen.queryByTestId("admin-nav-toggle-badge")).toBeNull();
});
