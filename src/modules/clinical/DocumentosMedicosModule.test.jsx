import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import DocumentosMedicosModule from "./DocumentosMedicosModule";
import AvisosDocumento from "./AvisosDocumento";
import { abrirDocumentos } from "./documentosNavegacion";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";
import { imprimirDocumento } from "../../utils/documentoPrint";

jest.mock("../../supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("../../ui", () => ({ ...jest.requireActual("../../ui"), showToast: jest.fn() }));
jest.mock("../../utils/documentoPrint", () => ({
  ...jest.requireActual("../../utils/documentoPrint"),
  imprimirDocumento: jest.fn(),
}));

const campos = (lista) => [{ tipo: "campos", campos: lista }];

const PLANTILLAS = [
  { id: 1, clave: "certificado_salud", nombre: "Certificado médico", titulo_impreso: "CERTIFICADO MÉDICO", precio: "100", requiere_consulta: false,
    bloques: campos([
      { clave: "nombre", etiqueta: "Nombre", tipo: "texto", obligatorio: true },
      { clave: "fines", etiqueta: "Fines", tipo: "varias", obligatorio: true, opciones: [{ valor: "escolar", etiqueta: "Escolar" }] },
    ]) },
  { id: 2, clave: "justificante", nombre: "Justificante médico", titulo_impreso: "CONSTANCIA MÉDICA", precio: null, requiere_consulta: true,
    bloques: campos([
      { clave: "diagnostico", etiqueta: "Diagnóstico", tipo: "texto_largo", obligatorio: true },
      { clave: "dias", etiqueta: "Días", tipo: "numero", obligatorio: true },
      { clave: "desde", etiqueta: "Desde", tipo: "fecha", obligatorio: true },
      { clave: "hasta", etiqueta: "Hasta", tipo: "fecha" },
    ]) },
  { id: 3, clave: "constancia_asistencia", nombre: "Constancia de asistencia", titulo_impreso: "CONSTANCIA DE ASISTENCIA", precio: null, requiere_consulta: true,
    bloques: campos([
      { clave: "hora_llegada", etiqueta: "Hora de llegada", tipo: "texto", obligatorio: true },
      { clave: "hora_salida", etiqueta: "Hora de salida", tipo: "texto", obligatorio: true },
    ]) },
  { id: 4, clave: "consentimiento_informado", nombre: "Consentimiento informado", titulo_impreso: "CARTA DE CONSENTIMIENTO", precio: null, requiere_consulta: false,
    bloques: campos([{ clave: "procedimiento", etiqueta: "Procedimiento", tipo: "texto", obligatorio: true }]) },
];

const MEDICOS = [{ id: 6, nombre: "Andrik Rodrigo Pérez Chávez", cedula: "12902081", activo: true }];

function contexto(citaId, clienteId) {
  if (!citaId && !clienteId) {
    return { cliente_id: null, cita_id: null, medico_id: 6, fecha: "16 de diciembre de 2026", hora: "19:00", paciente: { nombre: "" }, sugeridos: {} };
  }
  return {
    cliente_id: clienteId || 39, cita_id: citaId, medico_id: 6, fecha: "16 de diciembre de 2026", hora: "19:00",
    paciente: { nombre: "Pedro Malpica Hernández", edad: "40 años" },
    cita: { diagnostico: "Infección de vías aéreas" },
    sugeridos: { nombre: "Pedro Malpica Hernández", diagnostico: "Infección de vías aéreas", hora_llegada: "17:00", hora_salida: "17:30" },
  };
}

let rpcs;
function mockRpc({ plantillas = PLANTILLAS, obtenerFalla = false } = {}) {
  rpcs = [];
  supabase.rpc.mockImplementation((name, args) => {
    rpcs.push([name, args]);
    if (name === "doctora_listar_plantillas_activas") return Promise.resolve({ data: plantillas, error: null });
    if (name === "doctora_listar_documentos") return Promise.resolve({ data: [], error: null });
    if (name === "empleado_listar_medicos_consultorio") return Promise.resolve({ data: MEDICOS, error: null });
    if (name === "doctora_contexto_documento") return Promise.resolve({ data: contexto(args.p_cita_id, args.p_cliente_id), error: null });
    if (name === "doctora_emitir_documento") return Promise.resolve({ data: { documento_id: 99, folio: "CA-000001", cita_id: args.p_cita_id }, error: null });
    if (name === "doctora_obtener_documento") {
      if (obtenerFalla) return Promise.resolve({ data: null, error: { message: "red" } });
      return Promise.resolve({ data: { folio: "CA-000001", titulo_impreso: "X", clave: "constancia_asistencia", bloques: [], valores: {}, variables: {} }, error: null });
    }
    return Promise.resolve({ data: null, error: null });
  });
}

const emitidas = () => rpcs.filter(([n]) => n === "doctora_emitir_documento").map(([, a]) => a);
const doctora = { rol: "doctora", nombre: "Doctor" };
const avisoConsulta = () => showToast.mock.calls.some(([m]) => /se emite desde la consulta/i.test(m));

async function emitir() {
  fireEvent.click(screen.getByRole("button", { name: "Emitir e imprimir" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Emitir e imprimir" })).toBeNull());
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  sessionStorage.setItem("farmacapital_session_token", "tok");
});

describe("Documentos desde el botón «Documentos» de la consulta (sin formato elegido)", () => {
  test.each([
    ["Constancia de asistencia", 3],
    ["Justificante médico", 2],
    ["Certificado médico", 1],
    ["Consentimiento informado", 4],
  ])("%s: conserva la visita, prellena y emite con la cita", async (nombre, id) => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39 });
    render(<DocumentosMedicosModule usuario={doctora} />);
    expect(await screen.findByText(/Documentos para la consulta de/)).toBeInTheDocument();
    expect(screen.getByText("Pedro Malpica Hernández")).toBeInTheDocument();

    fireEvent.click(screen.getByText(nombre));
    await screen.findByRole("button", { name: "Emitir e imprimir" });
    expect(screen.queryByText(/requiere una consulta/)).toBeNull();
    if (id === 2) fireEvent.change(screen.getByLabelText(/Días/), { target: { value: "2" } });
    if (id === 1) fireEvent.click(screen.getByLabelText("Escolar"));
    await emitir();

    expect(avisoConsulta()).toBe(false);
    const [args] = emitidas();
    expect(args.p_plantilla_id).toBe(id);
    expect(args.p_cita_id).toBe(27);
    expect(args.p_cliente_id).toBe(39);
    expect(args.p_valores.medico_id).toBe("6");
    expect(imprimirDocumento).toHaveBeenCalledTimes(1);
    expect(showToast).toHaveBeenCalledWith("Folio CA-000001", "ok");
  });

  test("el formulario sale con los datos de la consulta", async () => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39 });
    render(<DocumentosMedicosModule usuario={doctora} />);
    fireEvent.click(await screen.findByText("Constancia de asistencia"));
    expect(await screen.findByDisplayValue("17:00")).toBeInTheDocument();
    expect(screen.getByDisplayValue("17:30")).toBeInTheDocument();
    const ctx = rpcs.filter(([n]) => n === "doctora_contexto_documento").map(([, a]) => a);
    expect(ctx.every((a) => a.p_cita_id === 27)).toBe(true);
  });

  test("«Volver» y otro formato siguen en la misma visita", async () => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39 });
    render(<DocumentosMedicosModule usuario={doctora} />);
    fireEvent.click(await screen.findByText("Justificante médico"));
    fireEvent.click(await screen.findByText("← Volver"));
    fireEvent.click(screen.getByRole("button", { name: "Nuevo documento" }));
    fireEvent.click(await screen.findByText("Constancia de asistencia"));
    await screen.findByRole("button", { name: "Emitir e imprimir" });
    await emitir();
    expect(emitidas()[0].p_cita_id).toBe(27);
    expect(avisoConsulta()).toBe(false);
  });

  test("«Quitar» suelta la visita y la constancia vuelve a pedir consulta", async () => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39 });
    render(<DocumentosMedicosModule usuario={doctora} />);
    fireEvent.click(await screen.findByText("Quitar"));
    fireEvent.click(screen.getByText("Constancia de asistencia"));
    await screen.findByRole("button", { name: "Emitir e imprimir" });
    expect(screen.getByText(/requiere una consulta/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Emitir e imprimir" }));
    expect(avisoConsulta()).toBe(true);
    expect(emitidas()).toHaveLength(0);
  });
});

describe("Atajos de la consulta con formato ya elegido", () => {
  test("consentimiento: abre directo con la visita", async () => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39, clave: "consentimiento_informado" });
    render(<DocumentosMedicosModule usuario={doctora} />);
    await screen.findByRole("button", { name: "Emitir e imprimir" });
    await emitir();
    expect(emitidas()[0]).toMatchObject({ p_plantilla_id: 4, p_cita_id: 27, p_cliente_id: 39 });
  });

  test("formato desactivado: lo avisa y muestra la lista con la visita", async () => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39, clave: "aviso_privacidad" });
    render(<DocumentosMedicosModule usuario={doctora} />);
    await screen.findByText(/Documentos para la consulta de/);
    expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/desactivado/), "warning");
    expect(screen.getByText("Constancia de asistencia")).toBeInTheDocument();
  });
});

describe("Desde el menú, sin consulta", () => {
  test("certificado se emite sin cita (el servidor crea la visita)", async () => {
    mockRpc();
    render(<DocumentosMedicosModule usuario={doctora} />);
    fireEvent.click(await screen.findByRole("button", { name: "Nuevo documento" }));
    fireEvent.click(screen.getByText("Certificado médico"));
    await screen.findByRole("button", { name: "Emitir e imprimir" });
    fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: "Paciente Mostrador" } });
    fireEvent.click(screen.getByRole("button", { name: "Emitir e imprimir" }));
    expect(showToast).toHaveBeenCalledWith("Elige al menos un fin del certificado.", "warning");
    fireEvent.click(screen.getByLabelText("Escolar"));
    await emitir();
    expect(emitidas()[0]).toMatchObject({ p_plantilla_id: 1, p_cita_id: null, p_cliente_id: null });
    expect(emitidas()[0].p_valores).toMatchObject({ nombre: "Paciente Mostrador", fines: ["escolar"], medico_id: "6" });
  });

  test("constancia sin consulta se bloquea antes de llamar al servidor", async () => {
    mockRpc();
    render(<DocumentosMedicosModule usuario={doctora} />);
    fireEvent.click(await screen.findByRole("button", { name: "Nuevo documento" }));
    fireEvent.click(screen.getByText("Constancia de asistencia"));
    await screen.findByText(/requiere una consulta/);
    fireEvent.click(screen.getByRole("button", { name: "Emitir e imprimir" }));
    expect(avisoConsulta()).toBe(true);
    expect(emitidas()).toHaveLength(0);
  });

  test("cambiar a «Formatos en blanco» suelta la visita", async () => {
    mockRpc();
    abrirDocumentos({ citaId: 27, clienteId: 39 });
    render(<DocumentosMedicosModule usuario={doctora} />);
    await screen.findByText(/Documentos para la consulta de/);
    fireEvent.click(screen.getByRole("button", { name: "Formatos en blanco" }));
    fireEvent.click(screen.getByRole("button", { name: "Emitidos" }));
    expect(screen.queryByText(/Documentos para la consulta de/)).toBeNull();
  });
});

test("si se emite pero no se puede leer para imprimir, lo dice con el folio", async () => {
  mockRpc({ obtenerFalla: true });
  abrirDocumentos({ citaId: 27, clienteId: 39, clave: "constancia_asistencia" });
  render(<DocumentosMedicosModule usuario={doctora} />);
  await screen.findByRole("button", { name: "Emitir e imprimir" });
  await emitir();
  expect(imprimirDocumento).not.toHaveBeenCalled();
  expect(showToast).toHaveBeenCalledWith(expect.stringMatching(/CA-000001.*Reimprimir/), "warning");
});

describe("Avisos en la consulta", () => {
  const cita = { id: 27, cliente_id: 39 };
  const sutura = [{ tipo: "procedimiento", estado: "pendiente", nombre: "Sutura simple" }];

  test("no ofrece el aviso de privacidad si ese formato está desactivado", async () => {
    mockRpc();
    render(<AvisosDocumento cita={cita} cargos={sutura} avisoFirmado={false} />);
    expect(await screen.findByRole("button", { name: "Consentimiento informado" })).toBeInTheDocument();
    expect(screen.queryByText(/aviso de privacidad firmado/)).toBeNull();
  });
});
