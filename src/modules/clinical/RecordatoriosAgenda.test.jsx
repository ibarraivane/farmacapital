import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import RecordatoriosAgenda from "./RecordatoriosAgenda";
import { enlaceWhatsApp, mensajeRecordatorio } from "./recordatorioWhatsApp";
import { citasPorCobrarEnCaja } from "../../utils/consultaConstants";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("../../ui", () => ({ ...jest.requireActual("../../ui"), showToast: jest.fn() }));

// Lo que devolvió empleado_listar_recordatorios en producción el 16-dic (prueba en transacción deshecha).
const SEG_JUANA = {
  tipo: "seguimiento", cita_id: 26, cliente_id: 32, nombre: "Juana Ramirez Martinez", telefono: "525525975339",
  fecha: "2027-01-15", hora: null, motivo: null, consulta_fecha: "2026-12-16", dias_faltan: 30, recordado_at: null,
};
const SEG_MIGUEL = {
  tipo: "seguimiento", cita_id: 28, cliente_id: 40, nombre: "miguel escobedo solana", telefono: "525636967375",
  fecha: "2026-12-23", hora: null, motivo: null, consulta_fecha: "2026-12-16", dias_faltan: 7, recordado_at: null,
};
const CITA_MANANA = {
  tipo: "cita", cita_id: 40, cliente_id: 7, nombre: "Ana Pérez", telefono: "525512345678",
  fecha: "2026-12-17", hora: "16:30", motivo: "Control", dias_faltan: 1, recordado_at: null,
};

let llamadas;
let estado;
function mockRpc() {
  llamadas = [];
  estado = { citas: [CITA_MANANA], seguimientos: [SEG_MIGUEL, SEG_JUANA] };
  supabase.rpc.mockImplementation((name, args) => {
    llamadas.push([name, args]);
    if (name === "empleado_listar_recordatorios") return Promise.resolve({ data: estado, error: null });
    if (name === "empleado_marcar_recordatorio") {
      for (const k of ["citas", "seguimientos"]) {
        estado[k] = estado[k].map((r) => (r.cita_id === args.p_cita_id && r.tipo === args.p_tipo ? { ...r, recordado_at: "2026-12-16T20:00:00Z" } : r));
      }
      return Promise.resolve({ data: { success: true }, error: null });
    }
    if (name === "empleado_agendar_seguimiento") {
      estado.seguimientos = estado.seguimientos.filter((r) => r.cita_id !== args.p_cita_id);
      return Promise.resolve({ data: { success: true, cita_id: 31, cliente_id: 32 }, error: null });
    }
    return Promise.resolve({ data: null, error: null });
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.setItem("farmacapital_session_token", "tok");
  jest.useFakeTimers({ now: new Date("2026-12-16T20:00:00Z"), doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "queueMicrotask", "nextTick"] });
});
afterEach(() => jest.useRealTimers());

test("muestra citas próximas y seguimientos con su fecha", async () => {
  mockRpc();
  render(<RecordatoriosAgenda />);
  expect(await screen.findByText("Recordatorios a pacientes")).toBeInTheDocument();
  expect(screen.getByText("3 por avisar")).toBeInTheDocument();
  const juana = screen.getByTestId("recordatorio-seguimiento-26");
  expect(juana).toHaveTextContent("Juana Ramirez Martinez");
  expect(juana).toHaveTextContent(/15 de enero/);
  expect(juana).toHaveTextContent("en 30 días");
  expect(screen.getByTestId("recordatorio-cita-40")).toHaveTextContent("mañana");
});

test("mensajes: texto listo, sin datos clínicos", () => {
  expect(mensajeRecordatorio(SEG_JUANA)).toBe(
    "Hola Juana, el médico te indicó una consulta de seguimiento alrededor del viernes 15 de enero. ¿Qué día y hora te acomodan para agendarla? Responde este mensaje y te la apartamos."
  );
  expect(mensajeRecordatorio(CITA_MANANA)).toBe(
    "Hola Ana, te recordamos tu cita con el médico el jueves 17 de diciembre a las 16:30. Si no puedes asistir, responde este mensaje para cambiarla. ¡Te esperamos!"
  );
  expect(mensajeRecordatorio(SEG_JUANA)).not.toMatch(/diabetes|diagn/i);
  // Niño registrado con el teléfono de mamá: se le escribe a quien lo acompaña.
  expect(mensajeRecordatorio({ ...CITA_MANANA, nombre: "Pedrito Ramirez Lopez", es_contacto: true })).toBe(
    "Hola, le recordamos la cita de Pedrito con el médico el jueves 17 de diciembre a las 16:30. Si no pueden asistir, responda este mensaje para cambiarla. ¡Los esperamos!"
  );
  expect(enlaceWhatsApp({ telefono: "123" })).toBeNull();
});

test("«Copiar mensaje» copia el texto del paciente", async () => {
  mockRpc();
  const writeText = jest.fn().mockResolvedValue();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(<RecordatoriosAgenda />);
  const fila = await screen.findByTestId("recordatorio-seguimiento-26");
  fireEvent.click(within(fila).getByRole("button", { name: "Copiar mensaje" }));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith(mensajeRecordatorio(SEG_JUANA)));
  await waitFor(() => expect(showToast).toHaveBeenCalledWith("Mensaje copiado. Pégalo en el WhatsApp de 55 2597 5339.", "success"));
});

test("si el navegador no deja copiar, muestra el texto para copiarlo a mano", async () => {
  mockRpc();
  Object.defineProperty(navigator, "clipboard", { value: { writeText: jest.fn().mockRejectedValue(new Error("no")) }, configurable: true });
  document.execCommand = jest.fn(() => false);
  render(<RecordatoriosAgenda />);
  const fila = await screen.findByTestId("recordatorio-cita-40");
  fireEvent.click(within(fila).getByRole("button", { name: "Copiar mensaje" }));
  expect(await within(fila).findByLabelText("Mensaje para el paciente")).toHaveValue(mensajeRecordatorio(CITA_MANANA));
  expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/Selecciona el texto/), "warning");
});

test("«Ver mensaje» muestra el texto; «Abrir en WhatsApp» va al número correcto", async () => {
  mockRpc();
  render(<RecordatoriosAgenda />);
  const fila = await screen.findByTestId("recordatorio-seguimiento-26");
  fireEvent.click(within(fila).getByRole("button", { name: "Ver mensaje" }));
  expect(within(fila).getByLabelText("Mensaje para el paciente")).toHaveValue(mensajeRecordatorio(SEG_JUANA));
  const link = within(fila).getByRole("link", { name: "Abrir en WhatsApp" });
  expect(link.getAttribute("href")).toBe(`https://wa.me/525525975339?text=${encodeURIComponent(mensajeRecordatorio(SEG_JUANA))}`);
});

test("«Ya se le avisó» lo marca y queda como avisado", async () => {
  mockRpc();
  render(<RecordatoriosAgenda />);
  const fila = await screen.findByTestId("recordatorio-cita-40");
  fireEvent.click(within(fila).getByRole("button", { name: "Ya se le avisó" }));
  await waitFor(() => expect(screen.getByTestId("recordatorio-cita-40")).toHaveTextContent("Avisado"));
  expect(llamadas.find(([n]) => n === "empleado_marcar_recordatorio")[1]).toMatchObject({ p_cita_id: 40, p_tipo: "cita" });
  expect(screen.getByText("2 por avisar")).toBeInTheDocument();
});

test("Agendar el seguimiento de Juana: 15 de enero 17:00, sin cobro adelantado", async () => {
  mockRpc();
  const onAgendado = jest.fn();
  render(<RecordatoriosAgenda onAgendado={onAgendado} />);
  const fila = await screen.findByTestId("recordatorio-seguimiento-26");
  fireEvent.click(within(fila).getByRole("button", { name: "Agendar cita" }));
  expect(within(fila).getByLabelText("Fecha del seguimiento")).toHaveValue("2027-01-15");
  expect(within(fila).getByText(/Se cobra cuando llegue/)).toBeInTheDocument();
  fireEvent.click(within(fila).getByRole("button", { name: "Guardar cita" }));
  expect(showToast).toHaveBeenCalledWith("Elige la hora.", "warning");
  fireEvent.change(within(fila).getByLabelText("Hora del seguimiento"), { target: { value: "17:00" } });
  fireEvent.click(within(fila).getByRole("button", { name: "Guardar cita" }));
  await waitFor(() => expect(screen.queryByTestId("recordatorio-seguimiento-26")).toBeNull());
  expect(llamadas.find(([n]) => n === "empleado_agendar_seguimiento")[1]).toMatchObject({ p_cita_id: 26, p_fecha: "2027-01-15", p_hora: "17:00" });
  expect(onAgendado).toHaveBeenCalled();
});

test("sin recordatorios no ocupa espacio en la agenda", async () => {
  supabase.rpc.mockResolvedValue({ data: { citas: [], seguimientos: [] }, error: null });
  const { container } = render(<RecordatoriosAgenda />);
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});

describe("Caja: qué consultas se cobran", () => {
  const hoy = "2026-12-16";
  const base = { estado: "agendada", pago_estado: "pendiente" };
  test("la cita de seguimiento futura no aparece por cobrar; la de hoy sí", () => {
    const lista = citasPorCobrarEnCaja([
      { ...base, id: 1, fecha: "2026-12-16" },
      { ...base, id: 31, fecha: "2027-01-15" },
      { ...base, id: 2, fecha: "2026-12-10" },
      { ...base, id: 3, fecha: "2026-12-16", estado: "cancelada" },
      { ...base, id: 4, fecha: "2026-12-16", pago_estado: "pagada" },
    ], hoy).map((c) => c.id);
    expect(lista).toEqual([1, 2]);
  });
});
