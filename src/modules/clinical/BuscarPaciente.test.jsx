import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import BuscarPaciente, { PACIENTE_VACIO, faltaParaGuardar, datosCita } from "./BuscarPaciente";
import AgendaConsultasModule from "./AgendaConsultasModule";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
jest.mock("../../ui", () => ({ ...jest.requireActual("../../ui"), showToast: jest.fn() }));

// Igual que respondió empleado_buscar_paciente en producción (prueba en transacción deshecha, 16-dic).
const JUANA = { cliente_id: 32, nombre: "Juana Ramirez Martinez", telefono: "525525975339", telefono_es_contacto: false, edad: null, consultas: 2, ultima_consulta: "2026-12-16" };
const PEDRITO = { cliente_id: 43, nombre: "Pedrito Ramirez Lopez", telefono: "525525975339", telefono_es_contacto: true, edad: 7, consultas: 0, ultima_consulta: null };

function buscarComoServidor(q) {
  const d = String(q).replace(/\D/g, "");
  if (d.length >= 4) {
    if (d.endsWith("5525975339") || "5525975339".includes(d)) return { modo: "telefono", resultados: [JUANA, PEDRITO], parecidos: [] };
    if (d.endsWith("5625975339")) return { modo: "telefono", resultados: [], parecidos: [JUANA, PEDRITO] };
    return { modo: "telefono", resultados: [], parecidos: [] };
  }
  const n = q.toLowerCase();
  if (n.includes("pedrito")) return { modo: "nombre", resultados: [PEDRITO], parecidos: [] };
  if (n.includes("juan")) return { modo: "nombre", resultados: [JUANA], parecidos: [] };
  return { modo: "nombre", resultados: [], parecidos: [] };
}

let llamadas;
function mockSupabase() {
  llamadas = [];
  const q = { select: () => q, eq: () => q, order: () => Promise.resolve({ data: [], error: null }), in: () => q, limit: () => q };
  supabase.from.mockImplementation(() => q);
  supabase.rpc.mockImplementation((name, args) => {
    llamadas.push([name, args]);
    if (name === "empleado_buscar_paciente") return Promise.resolve({ data: buscarComoServidor(args.p_q), error: null });
    if (name === "empleado_registrar_paciente") {
      return Promise.resolve({ data: { success: true, cliente_id: 50, telefono: args.p_telefono, telefono_es_contacto: true,
        paciente: { cliente_id: 50, nombre: args.p_nombre, telefono: args.p_telefono, telefono_es_contacto: true, edad: 3, consultas: 0 } }, error: null });
    }
    if (name === "empleado_agenda_contar_slot_ocupado") return Promise.resolve({ data: 0, error: null });
    if (name === "crear_cita") return Promise.resolve({ data: { success: true, cita_id: 99, cliente_id: args.p_paciente_id }, error: null });
    if (name === "empleado_crear_cita_solo_procedimiento") return Promise.resolve({ data: { success: true, cita_id: 98 }, error: null });
    if (name === "empleado_listar_procedimientos_medicos") return Promise.resolve({ data: [{ id: 14, nombre: "Certificado médico", precio: 100 }], error: null });
    return Promise.resolve({ data: [], error: null });
  });
}
const llamada = (n) => llamadas.find(([x]) => x === n)?.[1];

function Harness({ onValue }) {
  const [v, setV] = useState(PACIENTE_VACIO);
  return <BuscarPaciente value={v} onChange={(n) => { setV(n); onValue(n); }} />;
}
function montar() {
  let ultimo = PACIENTE_VACIO;
  render(<Harness onValue={(v) => { ultimo = v; }} />);
  return () => ultimo;
}
const escribir = (t) => fireEvent.change(screen.getByLabelText("Buscar paciente"), { target: { value: t } });

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  sessionStorage.setItem("farmacapital_session_token", "tok");
});

describe("Buscar paciente por nombre o teléfono", () => {
  test("sin búsqueda no deja guardar", () => {
    mockSupabase();
    const valor = montar();
    expect(faltaParaGuardar(valor())).toMatch(/Busca al paciente por nombre o teléfono/);
  });

  test("por nombre: lo encuentra y se elige", async () => {
    mockSupabase();
    const valor = montar();
    escribir("juana");
    fireEvent.click(await screen.findByRole("button", { name: /Juana Ramirez Martinez/ }));
    expect(screen.getByTestId("paciente-elegido")).toHaveTextContent("Juana Ramirez Martinez");
    expect(faltaParaGuardar(valor())).toBe("");
    expect(datosCita(valor())).toEqual({ pacienteId: 32, nombre: "Juana Ramirez Martinez", telefono: "525525975339", nuevo: null });
  });

  test("por teléfono compartido: salen mamá e hijo y se elige al niño", async () => {
    mockSupabase();
    const valor = montar();
    escribir("55 2597 5339");
    const lista = await screen.findByTestId("resultados-paciente");
    expect(lista).toHaveTextContent("Juana Ramirez Martinez");
    expect(lista).toHaveTextContent("Pedrito Ramirez Lopez · 7 años · 55 2597 5339 (contacto)");
    fireEvent.click(screen.getByRole("button", { name: /Pedrito Ramirez Lopez/ }));
    expect(datosCita(valor())).toMatchObject({ pacienteId: 43, nombre: "Pedrito Ramirez Lopez", telefono: "525525975339" });
  });

  test("teléfono con un dígito distinto: sugiere a los del número correcto", async () => {
    mockSupabase();
    montar();
    escribir("5625975339");
    expect(await screen.findByTestId("paciente-parecido")).toHaveTextContent("un dígito distinto");
  });

  test("no está: registra niño con el teléfono de mamá", async () => {
    mockSupabase();
    const valor = montar();
    escribir("Mateo Ramirez");
    expect(await screen.findByText("No hay ningún paciente con «Mateo Ramirez».")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Registrar paciente nuevo" }));
    expect(screen.getByLabelText("Nombre del paciente")).toHaveValue("Mateo Ramirez");
    expect(screen.getByText(/el de mamá, papá o quien lo acompaña/)).toBeInTheDocument();
    expect(faltaParaGuardar(valor())).toMatch(/teléfono de 10 dígitos/);
    fireEvent.change(screen.getByLabelText("Teléfono del paciente"), { target: { value: "55 2597 5339" } });
    fireEvent.change(screen.getByLabelText("Fecha de nacimiento"), { target: { value: "2023-02-10" } });
    expect(faltaParaGuardar(valor())).toBe("");
    expect(datosCita(valor())).toMatchObject({ pacienteId: null, nombre: "Mateo Ramirez", telefono: "55 2597 5339" });
  });

  test("registrar por teléfono: el número pasa al formulario", async () => {
    mockSupabase();
    montar();
    escribir("5511112222");
    fireEvent.click(await screen.findByRole("button", { name: "Registrar paciente nuevo" }));
    expect(screen.getByLabelText("Teléfono del paciente")).toHaveValue("5511112222");
    expect(screen.getByLabelText("Nombre del paciente")).toHaveValue("");
  });

  test("al registrar con nombre parecido a un paciente, pregunta si es el mismo", async () => {
    mockSupabase();
    const valor = montar();
    escribir("Rosa Perez");
    fireEvent.click(await screen.findByRole("button", { name: "Registrar paciente nuevo" }));
    const nombre = screen.getByLabelText("Nombre del paciente");
    fireEvent.change(nombre, { target: { value: "juanita ramirez martinez" } });
    fireEvent.blur(nombre);
    expect(await screen.findByTestId("paciente-nombre-parecido")).toHaveTextContent("Juana Ramirez Martinez");
    fireEvent.change(screen.getByLabelText("Teléfono del paciente"), { target: { value: "5599999999" } });
    expect(faltaParaGuardar(valor())).toMatch(/nombre parecido/);
    fireEvent.click(screen.getByRole("button", { name: "No, es otra persona" }));
    expect(faltaParaGuardar(valor())).toBe("");
  });
});

describe("Agenda de mostrador: nueva cita", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-16T18:00:00Z"), doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "queueMicrotask", "nextTick"] });
  });
  afterEach(() => jest.useRealTimers());

  async function abrirSlot() {
    render(<AgendaConsultasModule usuario={{ rol: "vendedor", nombre: "Caja" }} onNavigate={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver día seleccionado" }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Agendar" }))[0]);
    return screen.findByLabelText("Buscar paciente");
  }

  test("paciente que ya existe (por nombre): la cita queda en su expediente", async () => {
    mockSupabase();
    await abrirSlot();
    escribir("juana");
    fireEvent.click(await screen.findByRole("button", { name: /Juana Ramirez Martinez/ }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamada("crear_cita")).toBeTruthy());
    expect(llamada("crear_cita")).toMatchObject({ p_paciente_id: 32, p_nombre: "Juana Ramirez Martinez", p_telefono: "525525975339" });
    expect(llamada("empleado_registrar_paciente")).toBeUndefined();
  });

  test("niño con el teléfono de mamá: la cita queda en el expediente del niño", async () => {
    mockSupabase();
    await abrirSlot();
    escribir("5525975339");
    fireEvent.click(await screen.findByRole("button", { name: /Pedrito Ramirez Lopez/ }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamada("crear_cita")).toBeTruthy());
    expect(llamada("crear_cita")).toMatchObject({ p_paciente_id: 43, p_nombre: "Pedrito Ramirez Lopez", p_telefono: "525525975339" });
  });

  test("paciente nuevo: primero se registra y luego se crea la cita con su expediente", async () => {
    mockSupabase();
    await abrirSlot();
    escribir("Mateo Ramirez");
    fireEvent.click(await screen.findByRole("button", { name: "Registrar paciente nuevo" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/teléfono de 10 dígitos/), "warning");
    fireEvent.change(screen.getByLabelText("Teléfono del paciente"), { target: { value: "5525975339" } });
    fireEvent.change(screen.getByLabelText("Fecha de nacimiento"), { target: { value: "2023-02-10" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamada("crear_cita")).toBeTruthy());
    expect(llamada("empleado_registrar_paciente")).toMatchObject({ p_nombre: "Mateo Ramirez", p_telefono: "525525975339", p_fecha_nacimiento: "2023-02-10" });
    expect(llamada("crear_cita")).toMatchObject({ p_paciente_id: 50, p_nombre: "Mateo Ramirez", p_telefono: "525525975339" });
    const orden = llamadas.map(([n]) => n);
    expect(orden.indexOf("empleado_registrar_paciente")).toBeLessThan(orden.indexOf("crear_cita"));
  });

  test("solo procedimiento también va al paciente elegido", async () => {
    mockSupabase();
    await abrirSlot();
    escribir("pedrito");
    fireEvent.click(await screen.findByRole("button", { name: /Pedrito Ramirez Lopez/ }));
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(showToast).toHaveBeenCalledWith("Elige el procedimiento que se va a hacer.", "warning");
    await screen.findByRole("option", { name: /Certificado médico/ });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamada("empleado_crear_cita_solo_procedimiento")).toBeTruthy());
    expect(llamada("empleado_crear_cita_solo_procedimiento")).toMatchObject({ p_paciente_id: 43, p_procedimiento_id: 14, p_telefono: "525525975339" });
  });
});
