import { render, screen, fireEvent } from "@testing-library/react";
import RecetaColaMostrador from "./RecetaColaMostrador";

const receta = {
  id: 9,
  folio: "FC-RX-2026-000042",
  paciente_nombre: "Ana Pérez",
  paciente_telefono: "525512345678",
  medico_nombre: "Dra. Lucio",
  estado: "en_caja",
  medicamentos: [
    { producto_id: 1, medicamento: "Amoxicilina 500", cantidad: 1, dosis: "1 cáps", frecuencia: "c/8 h" },
    { producto_id: null, medicamento: "Crema externa", dosis: "aplicar" },
  ],
};

describe("RecetaColaMostrador", () => {
  test("pone el nombre del paciente grande para cruzarlo en mostrador", () => {
    const onImprimir = jest.fn();
    const onResolver = jest.fn();
    render(<RecetaColaMostrador recetas={[receta]} onImprimir={onImprimir} onResolver={onResolver} />);
    expect(screen.getByTestId("cola-nombre-9")).toHaveTextContent("Ana Pérez");
    expect(screen.getByTestId("cola-tel-9")).toHaveTextContent(/55/);
    expect(screen.getByText(/FC-RX-2026-000042/)).toBeInTheDocument();
    expect(screen.getByText(/Amoxicilina 500/)).toBeInTheDocument();
    expect(screen.getByText(/no lo vendemos/i)).toBeInTheDocument();
    expect(screen.getByText(/¿Se surtió aquí?/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Imprimir en Brother/i }));
    fireEvent.click(screen.getByRole("button", { name: "Sí" }));
    fireEvent.click(screen.getByRole("button", { name: "No" }));
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    expect(onImprimir).toHaveBeenCalledWith(receta);
    expect(onResolver).toHaveBeenNthCalledWith(1, receta, "surtida");
    expect(onResolver).toHaveBeenNthCalledWith(2, receta, "no_surtida");
    expect(onResolver).toHaveBeenNthCalledWith(3, receta, "quitada");
  });

  test("compacto lista nombres de pacientes", () => {
    const onVerTodas = jest.fn();
    render(<RecetaColaMostrador compact recetas={[receta]} onVerTodas={onVerTodas} />);
    expect(screen.getByTestId("cola-nombres-compact")).toHaveTextContent("Ana Pérez");
    fireEvent.click(screen.getByRole("button", { name: /Ver pacientes/i }));
    expect(onVerTodas).toHaveBeenCalled();
  });

  test("muestra procedimientos pendientes con monto antes de surtir", () => {
    const conCita = { ...receta, cita_id: 10, id: 9 };
    const citasCargos = [
      {
        cita_id: 10,
        telefono: "5512345678",
        cargos: [{ id: 1, nombre: "Sutura", precio: 300, estado: "pendiente", tipo: "procedimiento" }],
      },
    ];
    render(<RecetaColaMostrador recetas={[conCita]} citasCargos={citasCargos} />);
    expect(screen.getByTestId("proc-tag-9")).toHaveTextContent(/procedimiento/);
    expect(screen.getByTestId("proc-lista-9")).toHaveTextContent("Sutura");
    expect(screen.getByTestId("proc-lista-9")).toHaveTextContent(/300/);
    expect(screen.getByText(/Por cobrar del consultorio/i)).toBeInTheDocument();
  });

  test("sin recetas, el compacto avisa el adeudo de procedimiento", () => {
    const onVerTodas = jest.fn();
    render(
      <RecetaColaMostrador
        compact
        recetas={[]}
        citasCargos={[{ cita_id: 10, nombre: "Ana Pérez", cargos: [{ id: 1, nombre: "Sutura", precio: 300 }] }]}
        onVerTodas={onVerTodas}
      />
    );
    expect(screen.getByText(/debe un procedimiento/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ver pacientes/i }));
    expect(onVerTodas).toHaveBeenCalled();
  });

  test("en Consultas, sin recetas, explica dónde imprimir y cobrar", () => {
    render(<RecetaColaMostrador recetas={[]} />);
    expect(screen.getByTestId("cola-vacia")).toHaveTextContent(/imprimir en Brother/i);
    expect(screen.getByTestId("cola-vacia")).toHaveTextContent(/procedimiento/i);
  });

  test("compacto menciona si hay procedimiento por cobrar", () => {
    const conCita = { ...receta, cita_id: 10 };
    render(
      <RecetaColaMostrador
        compact
        recetas={[conCita]}
        citasCargos={[{ cita_id: 10, cargos: [{ id: 1, nombre: "Sutura", precio: 300 }] }]}
        onVerTodas={jest.fn()}
      />
    );
    expect(screen.getByText(/con procedimiento/i)).toBeInTheDocument();
  });
});
