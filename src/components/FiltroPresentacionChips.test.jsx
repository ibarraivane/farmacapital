import { fireEvent, render, screen } from "@testing-library/react";
import FiltroPresentacionChips from "./FiltroPresentacionChips";

const C = { blue: "#1d4ed8", border: "#e2e8f0", card: "#fff", text: "#0f172a" };

const opciones = {
  formas: [
    { id: "pastillas", label: "Pastillas" },
    { id: "jarabe", label: "Jarabe" },
    { id: "gotas", label: "Gotas" },
  ],
  dosis: [
    { id: "200 mg", label: "200 mg" },
    { id: "400 mg", label: "400 mg" },
    { id: "600 mg", label: "600 mg" },
  ],
};

test("sin forma elegida no muestra las dosis", () => {
  render(
    <FiltroPresentacionChips
      opciones={opciones}
      forma=""
      dosis=""
      onForma={() => {}}
      onDosis={() => {}}
      C={C}
    />
  );
  expect(screen.getByRole("button", { name: "Pastillas" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "400 mg" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Cualquier dosis" })).not.toBeInTheDocument();
});

test("al elegir forma aparecen solo las dosis de esa forma", () => {
  const onForma = jest.fn();
  const { rerender } = render(
    <FiltroPresentacionChips
      opciones={opciones}
      forma=""
      dosis=""
      onForma={onForma}
      onDosis={() => {}}
      C={C}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Pastillas" }));
  expect(onForma).toHaveBeenCalledWith("pastillas");
  rerender(
    <FiltroPresentacionChips
      opciones={{ ...opciones, dosis: [{ id: "400 mg", label: "400 mg" }, { id: "600 mg", label: "600 mg" }] }}
      forma="pastillas"
      dosis=""
      onForma={onForma}
      onDosis={() => {}}
      C={C}
    />
  );
  expect(screen.getByRole("button", { name: "400 mg" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "200 mg" })).not.toBeInTheDocument();
});
