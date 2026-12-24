import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import EncabezadoV2, { decidirCompacto } from "./EncabezadoV2";
import { SECCIONES_VITRINA } from "../../../constants/vitrinaTienda";

test("las secciones del menú son enlaces reales", () => {
  render(<EncabezadoV2 setPage={() => {}} cart={[]} />);
  expect(screen.getByRole("link", { name: "Medicamentos" })).toHaveAttribute("href", "/medicamentos");
  expect(screen.getByRole("link", { name: "Ver carrito" })).toHaveAttribute("href", "/carrito");
  expect(screen.getByLabelText("Inicio FarmaCapital")).toHaveAttribute("href", "/");
});

test("franja, menú y buscador del prototipo ChatGPT", () => {
  render(<EncabezadoV2 setPage={() => {}} cart={[]} />);
  expect(screen.getByText("Farmacia y consultorio · Ciudad de México")).toBeInTheDocument();
  expect(screen.getByText(/Atención en sucursal · /)).toBeInTheDocument();
  expect(screen.queryByText(/Desde 2016/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/Chinampac/i)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Buscar producto, sustancia o marca")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Buscar" })).toBeInTheDocument();
  expect(screen.getByLabelText("Ver carrito")).toBeInTheDocument();
  SECCIONES_VITRINA.forEach((sec) => {
    expect(screen.getByRole("link", { name: sec.nombre })).toBeInTheDocument();
  });
  expect(screen.queryByRole("link", { name: "Farmacia" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Otro" })).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Iniciar sesión" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Abrir menú" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Cotizar especializado" })).toHaveClass("fc-nav-quote");
  expect(screen.getByRole("link", { name: /Sucursal CDMX · Ver ubicación/ })).toBeInTheDocument();
});

test("el contador del carrito y el logo abren las pantallas", () => {
  const setPage = jest.fn();
  const { container } = render(
    <EncabezadoV2 setPage={setPage} cart={[{ qty: 2 }, { qty: 1 }]} />
  );
  expect(container.querySelector(".fc-cartnum")).toHaveTextContent("3");
  fireEvent.click(screen.getByLabelText("Inicio FarmaCapital"));
  expect(setPage).toHaveBeenCalledWith("home");
  fireEvent.click(screen.getByLabelText("Ver carrito"));
  expect(setPage).toHaveBeenCalledWith("carrito");
});

test("buscar escribe ?q= en el catálogo", () => {
  const setPage = jest.fn();
  render(
    <EncabezadoV2
      setPage={setPage}
      setBusqHero={() => {}}
      busqHero="paracetamo"
    />
  );
  fireEvent.submit(screen.getByRole("search"));
  expect(setPage).toHaveBeenCalledWith("catalogo", { search: "paracetamo" });
});

test("en fiestas el encabezado muestra el horario de ese día", () => {
  render(<EncabezadoV2 setPage={() => {}} cart={[]} hoyISO="2026-12-24" />);
  expect(screen.getByText("Atención en sucursal · 10:00–22:00")).toBeInTheDocument();
});

test("el buscador reusa las sugerencias del catálogo", () => {
  window.scrollTo = jest.fn();
  const setPage = jest.fn();
  const setProdDetalle = jest.fn();
  render(
    <EncabezadoV2
      setPage={setPage}
      setBusqHero={() => {}}
      setProdDetalle={setProdDetalle}
      busqHero="omepra"
      productos={[{ id: 11, nombre: "Omeprazol 20 mg", stock: 4, activo: true }]}
    />
  );
  fireEvent.focus(screen.getByLabelText("Buscar producto, sustancia o marca"));
  expect(screen.getByRole("option", { name: /Omeprazol/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("option", { name: /Omeprazol/ }));
  expect(setProdDetalle).toHaveBeenCalled();
  expect(setPage).toHaveBeenCalledWith("detalle", { productId: 11 });
});

test("el menú abre la sección de vitrina, no el catálogo completo", () => {
  const setPage = jest.fn();
  render(<EncabezadoV2 setPage={setPage} cart={[]} />);
  fireEvent.click(screen.getByRole("link", { name: "Medicamentos" }));
  expect(sessionStorage.getItem("farmacapital_vitrina")).toBe("Medicamentos");
  fireEvent.click(screen.getByRole("link", { name: "Nutrición deportiva" }));
  expect(sessionStorage.getItem("farmacapital_vitrina")).toBe("Nutrición deportiva");
  expect(setPage).toHaveBeenCalledWith("catalogo", {
    rx: false,
    catalogoScroll: "top",
    seccion: "Nutrición deportiva",
  });
});

test("la cuenta y el menú están en la barra", () => {
  const setPage = jest.fn();
  const onMenu = jest.fn();
  const { rerender } = render(<EncabezadoV2 setPage={setPage} cart={[]} onMenu={onMenu} />);
  fireEvent.click(screen.getByRole("link", { name: "Iniciar sesión" }));
  expect(setPage).toHaveBeenCalledWith("login");
  fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
  expect(onMenu).toHaveBeenCalled();
  rerender(<EncabezadoV2 setPage={setPage} cart={[]} user={{ nombre: "Ivan" }} />);
  fireEvent.click(screen.getByRole("link", { name: "Mi cuenta" }));
  expect(setPage).toHaveBeenCalledWith("cuenta");
});

test("Cotizar especializado abre la pantalla de cotización", () => {
  const setPage = jest.fn();
  render(<EncabezadoV2 setPage={setPage} cart={[]} />);
  fireEvent.click(screen.getByRole("link", { name: "Cotizar especializado" }));
  expect(setPage).toHaveBeenCalledWith("cotizar");
});

test("en celular el encabezado no se compacta al bajar", () => {
  expect(decidirCompacto()).toBe(false);
  expect(decidirCompacto(false, 400, 0, { estrecho: true })).toBe(false);
  const original = window.matchMedia;
  window.matchMedia = (query) => ({
    matches: String(query).includes("max-width: 760px"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent() { return false; },
  });
  try {
    const { container } = render(<EncabezadoV2 setPage={() => {}} cart={[]} />);
    Object.defineProperty(window, "scrollY", { configurable: true, value: 480 });
    fireEvent.scroll(window);
    expect(container.querySelector(".fc-sticky")).not.toHaveClass("fc-sticky--compact");
  } finally {
    window.matchMedia = original;
    Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
  }
});

test("bajar la página no compacta el encabezado", () => {
  expect(decidirCompacto(false, 200, 0)).toBe(false);
  const { container } = render(<EncabezadoV2 setPage={() => {}} cart={[]} />);
  Object.defineProperty(window, "scrollY", { configurable: true, value: 220 });
  fireEvent.scroll(window);
  expect(container.querySelector(".fc-sticky")).not.toHaveClass("fc-sticky--compact");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 80 });
  fireEvent.scroll(window);
  expect(container.querySelector(".fc-sticky")).not.toHaveClass("fc-sticky--compact");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
});
