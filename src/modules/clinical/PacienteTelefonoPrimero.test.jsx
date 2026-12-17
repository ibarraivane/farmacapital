import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useState } from "react";
import PacienteTelefonoPrimero, { PACIENTE_VACIO, faltaParaGuardar } from "./PacienteTelefonoPrimero";
import AgendaConsultasModule from "./AgendaConsultasModule";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn(), from: jest.fn() } }));
jest.mock("../../ui", () => ({ ...jest.requireActual("../../ui"), showToast: jest.fn() }));

const JUANA = { cliente_id: 32, nombre: "Juana Ramirez Martinez", telefono: "525525975339", consultas: 2, ultima_consulta: "2026-12-16" };

/** Simula empleado_buscar_paciente_telefono como en producción (probado allá con la cita de Juana). */
function buscarComoServidor({ p_telefono, p_nombre }) {
  const d = String(p_telefono).replace(/\D/g, "").slice(-10);
  if (d === "5525975339") return { exactos: [JUANA], parecidos: [] };
  if (d === "5625975339") return { exactos: [], parecidos: [{ ...JUANA, por: "telefono" }] };
  if (p_nombre && /juan/i.test(p_nombre)) return { exactos: [], parecidos: [{ ...JUANA, por: "nombre" }] };
  return { exactos: [], parecidos: [] };
}

let llamadas;
function mockFrom() {
  const q = { select: () => q, eq: () => q, order: () => Promise.resolve({ data: [], error: null }), in: () => q, limit: () => q };
  supabase.from.mockImplementation(() => q);
}

function mockRpc(extra = {}) {
  mockFrom();
  llamadas = [];
  supabase.rpc.mockImplementation((name, args) => {
    llamadas.push([name, args]);
    if (name === "empleado_buscar_paciente_telefono") return Promise.resolve({ data: buscarComoServidor(args), error: null });
    if (name in extra) return Promise.resolve(extra[name](args));
    if (name === "empleado_agenda_contar_slot_ocupado") return Promise.resolve({ data: 0, error: null });
    if (name === "crear_cita") return Promise.resolve({ data: { success: true, cita_id: 99, cliente_id: args.p_paciente_id }, error: null });
    return Promise.resolve({ data: [], error: null });
  });
}

function Harness({ onValue }) {
  const [v, setV] = useState(PACIENTE_VACIO);
  return <PacienteTelefonoPrimero value={v} onChange={(n) => { setV(n); onValue(n); }} />;
}

function montarBloque() {
  let ultimo = PACIENTE_VACIO;
  render(<Harness onValue={(v) => { ultimo = v; }} />);
  return () => ultimo;
}

const escribirTel = (t) => fireEvent.change(screen.getByLabelText("Teléfono del paciente"), { target: { value: t } });

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  sessionStorage.setItem("farmacapital_session_token", "tok");
});

describe("Teléfono primero", () => {
  test("sin teléfono no deja seguir y no muestra el nombre todavía", () => {
    mockRpc();
    const valor = montarBloque();
    expect(screen.queryByLabelText("Nombre del paciente")).toBeNull();
    expect(faltaParaGuardar(valor())).toMatch(/Primero escribe el teléfono/);
  });

  test("teléfono registrado: la reconoce y la elige sola, con su nombre", async () => {
    mockRpc();
    const valor = montarBloque();
    escribirTel("55 2597 5339");
    expect(await screen.findByTestId("paciente-registrado")).toHaveTextContent("Juana Ramirez Martinez");
    await waitFor(() => expect(valor().pacienteId).toBe(32));
    expect(screen.getByLabelText("Nombre del paciente")).toHaveValue("Juana Ramirez Martinez");
    expect(faltaParaGuardar(valor())).toBe("");
  });

  test("el caso de Juana: con 56 sugiere a la paciente del 55 y corrige el teléfono", async () => {
    mockRpc();
    const valor = montarBloque();
    escribirTel("5625975339");
    const aviso = await screen.findByTestId("paciente-parecido");
    expect(aviso).toHaveTextContent("Nadie tiene este número");
    expect(aviso).toHaveTextContent("un dígito distinto");
    expect(faltaParaGuardar(valor())).toMatch(/Elige al paciente registrado o confirma/);
    fireEvent.click(screen.getByRole("button", { name: /Juana Ramirez Martinez/ }));
    await waitFor(() => expect(valor().pacienteId).toBe(32));
    expect(screen.getByLabelText("Teléfono del paciente")).toHaveValue("5525975339");
    await waitFor(() => expect(faltaParaGuardar(valor())).toBe(""));
  });

  test("«No, es paciente nuevo» deja escribir el nombre", async () => {
    mockRpc();
    const valor = montarBloque();
    escribirTel("5625975339");
    fireEvent.click(await screen.findByText("No, es paciente nuevo"));
    fireEvent.change(screen.getByLabelText("Nombre del paciente"), { target: { value: "Rosa Pérez López" } });
    expect(valor()).toMatchObject({ pacienteId: null, esNuevo: true, nombre: "Rosa Pérez López" });
    expect(faltaParaGuardar(valor())).toBe("");
  });

  test("teléfono nuevo con nombre parecido a una paciente: pregunta antes de crearla", async () => {
    mockRpc();
    const valor = montarBloque();
    escribirTel("5599999999");
    const nombre = await screen.findByLabelText("Nombre del paciente");
    fireEvent.change(nombre, { target: { value: "juanita ramirez martinez" } });
    fireEvent.blur(nombre);
    expect(await screen.findByTestId("paciente-nombre-parecido")).toHaveTextContent("Juana Ramirez Martinez");
    expect(faltaParaGuardar(valor())).toMatch(/nombre parecido/);
    fireEvent.click(screen.getByRole("button", { name: /Juana Ramirez Martinez/ }));
    await waitFor(() => expect(valor()).toMatchObject({ pacienteId: 32, telefono: "5525975339" }));
  });

  test("teléfono y nombre sin parecidos: paciente nuevo directo", async () => {
    mockRpc();
    const valor = montarBloque();
    escribirTel("5511112222");
    fireEvent.change(await screen.findByLabelText("Nombre del paciente"), { target: { value: "Pedro Gómez" } });
    expect(screen.getByText("Paciente nuevo: nombre y apellido")).toBeInTheDocument();
    expect(faltaParaGuardar(valor())).toBe("");
  });
});

describe("Agenda de mostrador: nueva cita con teléfono primero", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-12-16T18:00:00Z"), doNotFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "setImmediate", "queueMicrotask", "nextTick"] });
  });
  afterEach(() => jest.useRealTimers());

  async function abrirSlot() {
    render(<AgendaConsultasModule usuario={{ rol: "vendedor", nombre: "Caja" }} onNavigate={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "Ver día seleccionado" }));
    const botones = await screen.findAllByRole("button", { name: "Agendar" });
    fireEvent.click(botones[0]);
    return screen.findByLabelText("Teléfono del paciente");
  }

  test("paciente registrada: la cita se guarda ligada a su expediente", async () => {
    mockRpc();
    await abrirSlot();
    escribirTel("55 2597 5339");
    await waitFor(() => expect(screen.getByLabelText("Nombre del paciente")).toHaveValue("Juana Ramirez Martinez"));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamadas.some(([n]) => n === "crear_cita")).toBe(true));
    const [, args] = llamadas.find(([n]) => n === "crear_cita");
    expect(args).toMatchObject({ p_paciente_id: 32, p_nombre: "Juana Ramirez Martinez", p_telefono: "525525975339" });
  });

  test("con el teléfono equivocado no guarda hasta elegir", async () => {
    mockRpc();
    await abrirSlot();
    escribirTel("5625975339");
    await screen.findByTestId("paciente-parecido");
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/Elige al paciente registrado o confirma/), "warning");
    expect(llamadas.some(([n]) => n === "crear_cita")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /Juana Ramirez Martinez/ }));
    await waitFor(() => expect(screen.getByLabelText("Teléfono del paciente")).toHaveValue("5525975339"));
    await waitFor(() => expect(screen.getByLabelText("Nombre del paciente")).toHaveValue("Juana Ramirez Martinez"));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamadas.some(([n]) => n === "crear_cita")).toBe(true));
    expect(llamadas.find(([n]) => n === "crear_cita")[1]).toMatchObject({ p_paciente_id: 32, p_telefono: "525525975339" });
  });

  test("paciente nuevo: se crea sin paciente ligado", async () => {
    mockRpc();
    await abrirSlot();
    escribirTel("5511112222");
    fireEvent.change(await screen.findByLabelText("Nombre del paciente"), { target: { value: "Pedro Gómez" } });
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(llamadas.some(([n]) => n === "crear_cita")).toBe(true));
    expect(llamadas.find(([n]) => n === "crear_cita")[1]).toMatchObject({ p_paciente_id: null, p_nombre: "Pedro Gómez", p_telefono: "525511112222" });
  });
});
