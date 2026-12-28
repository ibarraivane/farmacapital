import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InventarioModule from "./InventarioModule";

jest.mock("./supabase", () => {
  const med = { categoria: "Medicamentos", activo: true, bajo_pedido: false, stock_minimo: 1, costo: 10, precio: 25, presentacion: "Caja con 20 tabletas", forma_farmaceutica: "Tableta" };
  const filas = [
    { ...med, id: 1, nombre: "Urezol", sku: "FC-1", stock: 0, principio_activo: "Fenazopiridina", concentracion: "100 mg" },
    { ...med, id: 2, nombre: "Azolin", sku: "FC-2", stock: 4, principio_activo: "Fenazopiridina", concentracion: "100 mg" },
    { ...med, id: 3, nombre: "Losec", sku: "FC-3", stock: 0, principio_activo: "Omeprazol", concentracion: "20 mg" },
  ];
  // Cualquier filtro encadenado regresa la misma consulta.
  const query = (filasTabla) => {
    let data = filasTabla;
    const q = new Proxy({}, {
      get: (_, k) => (k === "then"
        ? (ok, fail) => Promise.resolve({ data, error: null }).then(ok, fail)
        : (col, val) => {
          if (k === "eq" && col === "tipo" && val === "servicio") data = [];
          return q;
        }),
    });
    return q;
  };
  return {
    supabase: {
      from: (table) => query(table === "productos" ? filas : []),
      rpc: () => Promise.resolve({ data: [], error: null }),
      channel: () => {
        const ch = { on: () => ch, subscribe: () => ch };
        return ch;
      },
      removeChannel: () => {},
    },
  };
});

beforeEach(() => {
  localStorage.setItem("farmacapital_tour_inv_anon", "1");
});

test("buscar en Agotados encuentra lo cubierto por equivalente", async () => {
  render(<InventarioModule />);
  await screen.findByText("Urezol");

  await userEvent.click(screen.getByRole("button", { name: /^\d+\s*Agotados$/ }));
  await waitFor(() => expect(screen.queryByText("Urezol")).not.toBeInTheDocument());
  expect(screen.getByText("Losec")).toBeInTheDocument();

  await userEvent.type(screen.getByPlaceholderText(/SKU FarmaCapital/), "urezol");
  expect(await screen.findByText(/Hay:/)).toBeInTheDocument();
  expect(screen.getByText("Buscando en todos los agotados")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: /Por comprar/ }));
  expect(await screen.findByText("Losec")).toBeInTheDocument();
  expect(screen.queryByText("Urezol")).not.toBeInTheDocument();
});
