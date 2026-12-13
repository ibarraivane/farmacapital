import { fireEvent, render, screen } from "@testing-library/react";
import RecetaPreviewDialog from "./RecetaPreviewDialog";

it("muestra la receta y deja imprimir o cerrar", () => {
  const onClose = jest.fn();
  const onImprimir = jest.fn();
  render(
    <RecetaPreviewDialog
      html="<!DOCTYPE html><html><body><p>Paracetamol 500 mg</p></body></html>"
      onClose={onClose}
      onImprimir={onImprimir}
    />
  );
  expect(screen.getByRole("dialog", { name: "Revisar receta" })).toBeInTheDocument();
  expect(screen.getByTitle("Vista previa de la receta")).toHaveAttribute("srcdoc", expect.stringContaining("Paracetamol 500 mg"));
  expect(screen.getByText(/también queda en farmacia/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
  expect(onImprimir).toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
  expect(onClose).toHaveBeenCalled();
});

it("no se monta sin html", () => {
  const { container } = render(<RecetaPreviewDialog html="" onClose={jest.fn()} onImprimir={jest.fn()} />);
  expect(container).toBeEmptyDOMElement();
});
