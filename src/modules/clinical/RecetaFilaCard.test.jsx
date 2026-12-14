import { fireEvent, render, screen } from "@testing-library/react";
import RecetaFilaCard from "./RecetaFilaCard";

const row = {
  _uid: "a",
  medicamento: "Paracetamol 500 mg",
  producto_id: 9,
  dosis: "",
  via: "",
  frecuencia: "",
  duracion: "",
  indicaciones: "",
  cantidad: 1,
  surtido: "pendiente",
};

test("dosis, vía y cada cuánto son listas, y no hay surtido ni atajos", () => {
  const onChange = jest.fn();
  render(
    <RecetaFilaCard row={row} alergias="" puedeEditar readOnly={false} catalogById={new Map()} onChange={onChange} onQuitar={() => {}} />
  );
  expect(screen.queryByText("Surtido")).toBeNull();
  expect(screen.queryByText("FarmaCapital")).toBeNull();
  expect(screen.queryByText("Otra farmacia")).toBeNull();
  expect(screen.queryByRole("button", { name: "c/8 h" })).toBeNull();
  fireEvent.change(screen.getByLabelText("Dosis"), { target: { value: "1 tableta" } });
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ dosis: "1 tableta" }));
  fireEvent.change(screen.getByLabelText("Cada cuánto"), { target: { value: "c/8 h" } });
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ frecuencia: "c/8 h" }));
  expect(screen.getByRole("option", { name: "Cada 8 horas" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Duración"), { target: { value: "__otro__" } });
  fireEvent.change(screen.getByLabelText("Duración, otro"), { target: { value: "4 días" } });
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ duracion: "4 días" }));
});
