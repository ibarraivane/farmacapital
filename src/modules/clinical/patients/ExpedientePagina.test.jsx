import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import ExpedientePagina from "./ExpedientePagina";
import { CLAVE_REPETIR_RECETA } from "./expedienteNavegacion";
import { supabase } from "../../../supabase";
import * as recetaPrint from "../../../utils/recetaPrint";
import * as borrarLib from "../../../lib/borrarPacienteExpediente";

jest.mock("../../../supabase", () => ({ supabase: { rpc: jest.fn() } }));
jest.mock("../../../utils/recetaPrint", () => ({
  ...jest.requireActual("../../../utils/recetaPrint"),
  openRecetaPrint: jest.fn(() => true),
  imprimirRecetaDirecto: jest.fn(() => true),
}));
jest.mock("../../../lib/borrarPacienteExpediente", () => ({
  ...jest.requireActual("../../../lib/borrarPacienteExpediente"),
  pedirConfirmacionBorradoExpediente: jest.fn(),
  borrarPacienteConExpediente: jest.fn(),
}));

const hoyISO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());

const cita = (id, fecha, extra = {}) => ({
  id, fecha, hora: "10:00", estado: "completada", motivo: "Control", diagnostico: `Dx ${id}`,
  signos_vitales: {}, expediente_json: {}, notas_medico: "", ...extra,
});

function expediente(extra = {}) {
  return {
    existe: true,
    paciente: { cliente_id: 5, nombre: "Ana Pérez", telefono: "525512345678", fecha_nacimiento: "1990-03-01", sexo: "F", alergias: "", antecedentes: "", tipo_sangre: null },
    citas: [
      cita(3, "2026-11-20", { signos_vitales: { ta: "135/88", peso: "71", temp: "38", sat: "92" }, notas_medico: "Nota larga de la doctora", duracion_consulta_segundos: 960 }),
      cita(2, "2026-10-10", { signos_vitales: { ta: "128/82", peso: "72" } }),
      cita(1, "2026-09-01", { signos_vitales: { ta: "118/76", peso: "70", talla: "170" } }),
    ],
    recetas: [{ id: 9, cita_id: 3, folio: "FC-RX-2026-000009", created_at: "2026-11-20T18:00:00Z", medicamentos: [{ medicamento: "Losartán 50 mg", frecuencia: "c/24 h", duracion: "tratamiento continuo" }] }],
    cargos: [{ cita_id: 2, tipo: "procedimiento", nombre: "Sutura", precio: 300, estado: "cobrado" }],
    cita_hoy: null,
    ...extra,
  };
}

function montar(data, props = {}) {
  supabase.rpc.mockImplementation((name) => {
    if (name === "medico_expediente_completo") return Promise.resolve({ data, error: null });
    if (name === "empleado_listar_medicos_consultorio") return Promise.resolve({ data: [{ id: 1, nombre: "Dra. X", cedula: "123", activo: true }], error: null });
    return Promise.resolve({ data: { success: true }, error: null });
  });
  const onVolver = jest.fn();
  const onNavigate = jest.fn();
  render(<ExpedientePagina clienteId={5} usuario={{ nombre: "Dra. X" }} onVolver={onVolver} onNavigate={onNavigate} {...props} />);
  return { onVolver, onNavigate };
}

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  sessionStorage.setItem("farmacapital_session_token", "tok");
});

test("abre sin popup, llama una sola RPC con auditoría y «← Expedientes» vuelve", async () => {
  const { onVolver } = montar(expediente());
  await screen.findByRole("heading", { name: "Ana Pérez" });
  expect(supabase.rpc).toHaveBeenCalledWith("medico_expediente_completo", { p_session_token: "tok", p_cliente_id: 5, p_auditar: true });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /← Expedientes/ }));
  expect(onVolver).toHaveBeenCalled();
});

test("sin alergias: píldora gris «Alergias sin registrar»; sin cita hoy: no hay botón de consulta", async () => {
  montar(expediente());
  const pildora = await screen.findByTestId("pildora-alergias");
  expect(pildora).toHaveTextContent("Alergias sin registrar");
  expect(screen.queryByRole("button", { name: /Abrir consulta de hoy/ })).toBeNull();
});

test("con cita hoy aparece «Abrir consulta de hoy · HH:MM» y navega a la ficha", async () => {
  const { onNavigate } = montar(expediente({ cita_hoy: { id: 55, hora: "16:30", fecha: hoyISO, estado: "agendada" } }));
  fireEvent.click(await screen.findByRole("button", { name: /Abrir consulta de hoy · 16:30/ }));
  expect(onNavigate).toHaveBeenCalledWith("consulta", { citaId: 55 });
});

test("alergias: píldora roja y familias que avisan", async () => {
  montar(expediente({ paciente: { ...expediente().paciente, alergias: "Penicilina" } }));
  const pildora = await screen.findByTestId("pildora-alergias");
  expect(pildora).toHaveTextContent("ALERGIA: Penicilina");
  expect(within(screen.getByTestId("caja-alergias")).getByText(/Avisa también con amoxicilina y cefalosporinas/)).toBeInTheDocument();
});

test("3 consultas con signos: TA con 2 líneas y referencias 120/80; peso con cambio", async () => {
  montar(expediente());
  await screen.findByTestId("grafica-ta");
  expect(screen.getByTestId("linea-sistolica")).toBeInTheDocument();
  expect(screen.getByTestId("linea-diastolica")).toBeInTheDocument();
  expect(screen.getByTestId("ref-120")).toBeInTheDocument();
  expect(screen.getByTestId("ref-80")).toBeInTheDocument();
  expect(screen.getByTestId("grafica-peso")).toBeInTheDocument();
  expect(screen.getByTestId("cambio-peso")).toHaveTextContent("+1 kg");
  expect(screen.getByText("arriba de 120/80")).toBeInTheDocument();
});

test("1 consulta: valores sin gráfica y aviso de la segunda consulta", async () => {
  montar(expediente({ citas: [expediente().citas[2]], recetas: [], cargos: [] }));
  await screen.findByTestId("pildora-alergias");
  expect(screen.getAllByText(/118\/76/).length).toBeGreaterThan(0);
  expect(screen.queryByTestId("grafica-ta")).toBeNull();
  expect(screen.queryByTestId("grafica-peso")).toBeNull();
  expect(screen.getAllByText("La gráfica aparece desde la segunda consulta")).toHaveLength(2);
});

test("chips ámbar fuera de rango; «Ver nota completa» expande dentro de la tarjeta", async () => {
  montar(expediente());
  const tarjetas = await screen.findAllByTestId("tarjeta-consulta");
  expect(tarjetas).toHaveLength(3);
  const chips = tarjetas[0].querySelectorAll('[data-fuera="true"]');
  expect(Array.from(chips).map((c) => c.textContent)).toEqual(expect.arrayContaining([expect.stringContaining("135/88"), expect.stringContaining("38"), expect.stringContaining("92")]));
  expect(screen.queryByTestId("nota-completa")).toBeNull();
  fireEvent.click(within(tarjetas[0]).getByRole("button", { name: /Ver nota completa/ }));
  expect(within(tarjetas[0]).getByTestId("nota-completa")).toHaveTextContent("Nota larga de la doctora");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("«Ver receta» abre la hoja carta con su folio; «Repetir» está deshabilitado sin consulta hoy", async () => {
  montar(expediente());
  const tarjetas = await screen.findAllByTestId("tarjeta-consulta");
  fireEvent.click(within(tarjetas[0]).getByRole("button", { name: "Ver receta" }));
  expect(recetaPrint.openRecetaPrint).toHaveBeenCalledTimes(1);
  expect(recetaPrint.openRecetaPrint.mock.calls[0][0]).toContain("FC-RX-2026-000009");
  expect(within(tarjetas[0]).getByRole("button", { name: "Repetir" })).toBeDisabled();
});

test("«Repetir» con consulta hoy deja los medicamentos para la ficha y navega", async () => {
  const { onNavigate } = montar(expediente({ cita_hoy: { id: 55, hora: "16:30", fecha: hoyISO, estado: "en_consulta" } }));
  const tarjetas = await screen.findAllByTestId("tarjeta-consulta");
  fireEvent.click(within(tarjetas[0]).getByRole("button", { name: "Repetir" }));
  const guardado = JSON.parse(sessionStorage.getItem(CLAVE_REPETIR_RECETA));
  expect(guardado.citaId).toBe(55);
  expect(guardado.medicamentos[0].medicamento).toBe("Losartán 50 mg");
  expect(onNavigate).toHaveBeenCalledWith("consulta", { citaId: 55 });
});

test("el filtro «Recetas» deja solo tarjetas con receta; «Procedimientos» solo con cargos", async () => {
  montar(expediente());
  await screen.findAllByTestId("tarjeta-consulta");
  fireEvent.click(screen.getByRole("tab", { name: "Recetas" }));
  expect(screen.getAllByTestId("tarjeta-consulta")).toHaveLength(1);
  fireEvent.click(screen.getByRole("tab", { name: "Procedimientos" }));
  const unica = screen.getAllByTestId("tarjeta-consulta");
  expect(unica).toHaveLength(1);
  expect(within(unica[0]).getByText("Sutura")).toBeInTheDocument();
});

test("paginación de 10 con «Ver consultas anteriores»", async () => {
  const muchas = Array.from({ length: 12 }, (_, i) => cita(100 + i, `2026-0${1 + (i % 9)}-1${i % 9}`, { hora: `${10 + (i % 8)}:00` }));
  montar(expediente({ citas: muchas, recetas: [], cargos: [] }));
  await screen.findAllByTestId("tarjeta-consulta");
  expect(screen.getAllByTestId("tarjeta-consulta")).toHaveLength(10);
  fireEvent.click(screen.getByRole("button", { name: /Ver consultas anteriores/ }));
  expect(screen.getAllByTestId("tarjeta-consulta")).toHaveLength(12);
});

test("«Imprimir resumen» manda un HTML en blanco y negro con el pie confidencial", async () => {
  montar(expediente());
  fireEvent.click(await screen.findByRole("button", { name: "Imprimir resumen" }));
  const html = recetaPrint.imprimirRecetaDirecto.mock.calls[0][0];
  expect(html).toContain("Documento confidencial · expediente clínico");
  expect(html).toContain("Ana Pérez");
  expect(html).toContain("Dra. X");
});

test("Editar guarda el perfil con medico_guardar_paciente_ficha y recarga sin auditar de nuevo", async () => {
  montar(expediente());
  fireEvent.click(await screen.findByRole("button", { name: "Editar" }));
  fireEvent.change(screen.getByLabelText("Alergias"), { target: { value: "Látex" } });
  fireEvent.change(screen.getByLabelText("Tipo de sangre"), { target: { value: "O+" } });
  fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
  await waitFor(() =>
    expect(supabase.rpc).toHaveBeenCalledWith(
      "medico_guardar_paciente_ficha",
      expect.objectContaining({ p_cliente_id: 5, p_payload: expect.objectContaining({ alergias: "Látex", tipo_sangre: "O+" }) })
    )
  );
  await waitFor(() => expect(supabase.rpc).toHaveBeenCalledWith("medico_expediente_completo", expect.objectContaining({ p_auditar: false })));
});

test("paciente inexistente muestra el error y deja volver", async () => {
  montar({ existe: false });
  expect(await screen.findByText("No se encontró ese paciente.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /← Expedientes/ })).toBeInTheDocument();
});

test("admin ve «Borrar paciente» y al confirmar vuelve a la lista", async () => {
  borrarLib.pedirConfirmacionBorradoExpediente.mockReturnValue("ELIMINAR EXPEDIENTE");
  borrarLib.borrarPacienteConExpediente.mockResolvedValue({ success: true, mensaje: "ok" });
  const { onVolver } = montar(expediente(), { usuario: { nombre: "Iván", rol: "admin" } });
  await screen.findByRole("heading", { name: "Ana Pérez" });
  fireEvent.click(screen.getByTestId("borrar-paciente-expediente"));
  await waitFor(() =>
    expect(borrarLib.borrarPacienteConExpediente).toHaveBeenCalledWith(
      expect.objectContaining({ clienteId: 5, confirmacion: "ELIMINAR EXPEDIENTE" })
    )
  );
  expect(onVolver).toHaveBeenCalled();
});

test("médico no ve el botón de borrar paciente", async () => {
  montar(expediente(), { usuario: { nombre: "Dra. X", rol: "medico" } });
  await screen.findByRole("heading", { name: "Ana Pérez" });
  expect(screen.queryByTestId("borrar-paciente-expediente")).toBeNull();
});

test("sección Documentos muestra anexos y botón Anexar", async () => {
  montar(
    expediente({
      documentos: [
        {
          id: 1,
          titulo: "Química sanguínea",
          tipo: "analisis",
          mime: "application/pdf",
          url_publica: "https://example.com/a.pdf",
          bytes: 12000,
          created_at: "2026-12-05T12:00:00Z",
        },
      ],
    })
  );
  const sec = await screen.findByTestId("expediente-documentos");
  expect(within(sec).getByText("Química sanguínea")).toBeInTheDocument();
  expect(within(sec).getByRole("button", { name: "Anexar" })).toBeInTheDocument();
});
