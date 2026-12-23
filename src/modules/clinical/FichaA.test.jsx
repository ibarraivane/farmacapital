import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import BuscadorMedicamentoPanel from "./BuscadorMedicamentoPanel";
import FichaPantalla from "./FichaPantalla";
import { filaDesdeProducto } from "../../utils/recetaFilas";

const mockRpc = jest.fn();
jest.mock("../../supabase", () => ({ supabase: { rpc: (...a) => mockRpc(...a), from: jest.fn() } }));
jest.mock("../../ui", () => {
  const actual = jest.requireActual("react");
  return {
    Inp: ({ value, onChange, placeholder, disabled }) =>
      actual.createElement("input", { className: "farmacapital-field-input", value, onChange, placeholder, disabled }),
    Btn: ({ children, onClick }) => actual.createElement("button", { onClick }, children),
    Tag: ({ children }) => actual.createElement("span", null, children),
    showToast: jest.fn(),
  };
});

const hoyMas = (d) => {
  const f = new Date(Date.now() + d * 86400000);
  return f.toISOString().slice(0, 10);
};

const RESULTADOS = [
  { id: 1, nombre: "Alliviax Garganta 550 mg", principio_activo: "Naproxeno sodico", grupo: "naproxeno", marca: "Alliviax", concentracion: "550 mg", forma_farmaceutica: "Tabletas", contenido: "Caja con 10 tabletas", precio: 120, existencia: 4, caducidad_proxima: hoyMas(27), dias_para_vencer: 27, por_vencer: true },
  { id: 2, nombre: "Bixen 250 mg", principio_activo: "Naproxeno", grupo: "naproxeno", marca: "Bixen", concentracion: "250 mg", forma_farmaceutica: "Tabletas", contenido: "", precio: 90, existencia: 2, caducidad_proxima: null, dias_para_vencer: null },
];

beforeEach(() => {
  sessionStorage.setItem("farmacapital_session_token", "tok");
  mockRpc.mockReset();
  mockRpc.mockResolvedValue({ data: RESULTADOS, error: null });
});

describe("Buscador A", () => {
  it("muestra el grupo y la caducidad en chico, sin el sello de usar primero", async () => {
    const onElegir = jest.fn();
    render(
      <BuscadorMedicamentoPanel open onClose={() => {}} alergias="" idsEnReceta={[]} onResultados={() => {}} onElegir={onElegir} onEscribirAMano={() => {}} porCaducar={[]} />
    );
    fireEvent.change(screen.getByPlaceholderText(/Busca por nombre/i), { target: { value: "naproxeno" } });
    await waitFor(() => expect(screen.getByText("Alliviax")).toBeInTheDocument());
    expect(screen.queryByText(/USAR PRIMERO/)).not.toBeInTheDocument();
    expect(screen.getByText(/Vence ene 2027/)).toBeInTheDocument();
    expect(screen.getByText("Sin fecha de caducidad")).toBeInTheDocument();
    expect(screen.getByText("Contenido sin capturar")).toBeInTheDocument();
    expect(screen.getByText(/No está aquí/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByText("Elegir")[0]);
    expect(onElegir).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), { alergiaConfirmada: false });
  });

  it("con alergia a penicilina la amoxicilina pide «Recetar de todos modos»", async () => {
    mockRpc.mockResolvedValue({
      data: [{ id: 9, nombre: "Amoxicilina 500 mg", principio_activo: "Amoxicilina", grupo: "amoxicilina", marca: "Amoxal", forma_farmaceutica: "Cápsulas", contenido: "Caja con 12 cápsulas", existencia: 5, precio: 80 }],
      error: null,
    });
    const onElegir = jest.fn();
    render(
      <BuscadorMedicamentoPanel open onClose={() => {}} alergias="Penicilina" idsEnReceta={[]} onResultados={() => {}} onElegir={onElegir} onEscribirAMano={() => {}} porCaducar={[]} />
    );
    fireEvent.change(screen.getByPlaceholderText(/Busca por nombre/i), { target: { value: "amoxicilina" } });
    await waitFor(() => expect(screen.getByText("Recetar de todos modos")).toBeInTheDocument());
    fireEvent.click(screen.getByText("Recetar de todos modos"));
    expect(onElegir).toHaveBeenCalledWith(expect.objectContaining({ id: 9 }), { alergiaConfirmada: true });
  });
});

describe("alternativas para el médico", () => {
  it("albendazol sin existencia: muestra combinados y mebendazol de la misma clase, y se pueden elegir", async () => {
    mockRpc.mockImplementation((fn) => {
      if (fn === "empleado_alternativas_medicamento_receta") {
        return Promise.resolve({
          data: {
            grupo: "albendazol",
            clase: { atc: "P02CA", nombre: "Antiparasitarios derivados del bencimidazol" },
            combinados: [
              { id: 1024, nombre: "Lo Bruquin quinfamida, albendazol", principio_activo: "Quinfamida / Albendazol", marca: "Bruluagsa", forma_farmaceutica: "Tableta", existencia: 10, precio: 25 },
            ],
            misma_clase: [
              { id: 20036, nombre: "Exbenzol mebendazol 100 mg", principio_activo: "Mebendazol", marca: "Exbenzol", concentracion: "100 mg", forma_farmaceutica: "Tableta", existencia: 3, precio: 30 },
            ],
          },
          error: null,
        });
      }
      return Promise.resolve({
        data: [{ id: 863, nombre: "Vermisen 200 mg tabletas C/6", principio_activo: "Albendazol 200 mg", grupo: "albendazol", marca: "Novag", forma_farmaceutica: "Tableta", existencia: 0, precio: 22 }],
        error: null,
      });
    });
    const onElegir = jest.fn();
    render(
      <BuscadorMedicamentoPanel open onClose={() => {}} alergias="" idsEnReceta={[]} onResultados={() => {}} onElegir={onElegir} onEscribirAMano={() => {}} porCaducar={[]} />
    );
    fireEvent.change(screen.getByPlaceholderText(/Busca por nombre/i), { target: { value: "alb" } });
    await waitFor(() => expect(screen.getByTestId("alternativas-misma_clase")).toBeInTheDocument());
    expect(screen.getAllByText("Albendazol").length).toBeGreaterThan(0);
    expect(screen.getByText("También contienen albendazol")).toBeInTheDocument();
    expect(screen.getByTestId("alternativas-misma_clase")).toHaveTextContent("Antiparasitarios derivados del bencimidazol");
    expect(screen.getByTestId("alternativas-misma_clase")).toHaveTextContent("Mebendazol");
    expect(screen.getByTestId("aviso-sin-existencia")).toBeInTheDocument();
    expect(mockRpc).toHaveBeenCalledWith("empleado_alternativas_medicamento_receta", expect.objectContaining({ p_grupo: "albendazol" }));
    const botones = screen.getAllByText("Elegir");
    fireEvent.click(botones[botones.length - 1]);
    expect(onElegir).toHaveBeenCalledWith(expect.objectContaining({ id: 20036 }), { alergiaConfirmada: false });
  });
});

describe("línea por caducar", () => {
  const porCaducar = [
    { id: 20513, nombre: "Exbufen apixabán", marca: "Exbufen", forma_farmaceutica: "Tabletas", requiere_receta: true, existencia: 2, caducidad_proxima: "2027-02-28", dias_para_vencer: 76 },
    { id: 935, nombre: "Keraffler ketotifeno", marca: "Loeffler", principio_activo: "Ketotifeno", forma_farmaceutica: "Solución", existencia: 2, caducidad_proxima: "2027-02-28", dias_para_vencer: 76 },
    { id: 20393, nombre: "Aliren jarabe 60 mL", marca: "Aliren", forma_farmaceutica: "Jarabe", existencia: 1, caducidad_proxima: "2027-02-28", dias_para_vencer: 76 },
    { id: 903, nombre: "Dexametasona 0.5 mg tabletas C/20", marca: "beadvance", forma_farmaceutica: "Tableta", principio_activo: "Dexametasona", existencia: 1, caducidad_proxima: "2027-03-03", dias_para_vencer: 79 },
  ];

  it("sigue a la vista aunque el médico ya esté buscando", async () => {
    const onElegir = jest.fn();
    render(
      <BuscadorMedicamentoPanel open onClose={() => {}} alergias="" idsEnReceta={[]} onResultados={() => {}} onElegir={onElegir} onEscribirAMano={() => {}} porCaducar={porCaducar} />
    );
    const lista = screen.getByTestId("por-caducar");
    expect(lista).toHaveTextContent("Por caducar");
    expect(lista).toHaveTextContent("Exbufen apixabán");
    expect(lista).toHaveTextContent("Keraffler ketotifeno");
    expect(lista).toHaveTextContent("Aliren jarabe");
    fireEvent.click(screen.getByRole("button", { name: /Exbufen apixabán/ }));
    expect(onElegir).toHaveBeenCalledWith(expect.objectContaining({ id: 20513 }), { alergiaConfirmada: false });
    fireEvent.change(screen.getByPlaceholderText(/Busca por nombre/i), { target: { value: "naproxeno" } });
    expect(screen.getByTestId("por-caducar")).toHaveTextContent("Dexametasona");
  });
});

describe("Ficha A en pantalla", () => {
  const ctxBase = () => ({
    cita: { id: 5, nombre: "Ana Pérez", telefono: "525512345678", hora: "10:30", fecha: "2026-12-04", motivo: "Dolor de garganta" },
    readOnly: false,
    puedeEditar: true,
    pagoOk: true,
    vit: { ta: "120/80", fc: "80", temp: "37", sat: "97", peso: "70", talla: "170" },
    setVit: jest.fn(),
    exp: { alergias: "Penicilina", antecedentes: "", sexo: "F", edad: "34", fecha_nacimiento: "" },
    setExp: jest.fn(),
    diagnostico: "Faringitis",
    setDx: jest.fn(),
    notas: "",
    setNotas: jest.fn(),
    indicGen: "",
    setIndicGen: jest.fn(),
    medsRows: [filaDesdeProducto({ id: 9, nombre: "Amoxicilina 500 mg", principio_activo: "Amoxicilina", marca: "Amoxal", existencia: 5, precio: 80 })],
    setMedRow: jest.fn(),
    quitarMed: jest.fn(),
    limpiarReceta: jest.fn(),
    agregarLineaLibre: jest.fn(),
    abrirBuscador: jest.fn(),
    repetirReceta: jest.fn(),
    citasPrevias: [{ id: 3, fecha: "2026-11-01", diagnostico: "Gripa", signos_vitales: { peso: "72", fc: "70" }, medicamentos_prescritos: [] }],
    recetasPrevias: [],
    catalogById: new Map(),
    procProps: { cargos: [], procsList: [], prodList: [], puedeEditar: true, agregandoProc: false, insumoSel: {}, setInsumoSel: jest.fn(), onAgregarProc: jest.fn(), onQuitarProc: jest.fn(), onAjustarInsumo: jest.fn(), onAgregarInsumo: jest.fn() },
    seguimientoDias: null,
    setSeguimientoDias: jest.fn(),
    seguimientoNota: "",
    setSeguimientoNota: jest.fn(),
    medicos: [],
    medicoId: "",
    setMedicoId: jest.fn(),
    medicoSel: null,
    firmaModo: "digital",
    firmaDataUrl: "data:image/png;base64,AAAA",
    setFirmaModo: jest.fn(),
    firmaDataUrl: "",
    setFirmaDataUrl: jest.fn(),
    recetaEmitida: null,
    enviandoReceta: false,
    revisarReceta: jest.fn(),
    imprimirReceta: jest.fn(),
    emitirRecetaACaja: jest.fn(),
    guardar: jest.fn(),
    terminarConsulta: jest.fn(),
    guardando: false,
    onClose: jest.fn(),
    buscadorPanel: null,
  });

  it("muestra paciente con teléfono formateado, alergia, receta con alerta roja y botones de acción", () => {
    const ctx = ctxBase();
    render(<FichaPantalla ctx={ctx} />);
    expect(screen.getByText("Ana Pérez")).toBeInTheDocument();
    expect(screen.getByText(/55 1234 5678/)).toBeInTheDocument();
    expect(screen.queryByText(/525512345678/)).toBeNull();
    expect(screen.getByText(/ALERGIA: Penicilina/)).toBeInTheDocument();
    expect(screen.getByText("Recetar de todos modos")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Recetar de todos modos"));
    expect(ctx.setMedRow).toHaveBeenCalledWith(ctx.medsRows[0]._uid, { alergia_confirmada: true });
    fireEvent.click(screen.getByRole("button", { name: "Limpiar" }));
    expect(ctx.limpiarReceta).toHaveBeenCalled();
    fireEvent.click(screen.getByText("Revisar"));
    expect(ctx.revisarReceta).toHaveBeenCalled();
    expect(screen.queryByText("Bajar a farmacia")).toBeNull();
    expect(screen.queryByText("Imprimir")).toBeNull();
    fireEvent.click(screen.getByText("Terminar consulta"));
    expect(ctx.terminarConsulta).toHaveBeenCalled();
    fireEvent.click(screen.getByText("← Agenda"));
    expect(ctx.onClose).toHaveBeenCalled();
  });

  it("en el perfil del médico no hay lista: solo Andrik", () => {
    const ctx = ctxBase();
    ctx.perfilDoctor = true;
    ctx.medicos = [
      { id: 2, nombre: "Otra persona", cedula: "111" },
      { id: 6, nombre: "Andrik Rodrigo Pérez Chávez", cedula: "12902081" },
    ];
    render(<FichaPantalla ctx={ctx} />);
    expect(screen.getByTestId("medico-fijo")).toHaveTextContent("Andrik Rodrigo Pérez Chávez");
    expect(screen.getByTestId("medico-fijo")).toHaveTextContent("12902081");
    expect(screen.queryByRole("option", { name: /Otra persona/ })).toBeNull();
    expect(screen.queryByText("Selecciona médico")).toBeNull();
  });

  it("«Ver expediente completo» abre /admin/expediente/:clienteId en una pestaña nueva", async () => {
    window.innerWidth = 1440;
    mockRpc.mockResolvedValue({ data: { success: true, cliente_id: 61 }, error: null });
    const pestana = { location: { href: "" }, close: jest.fn() };
    const abrir = jest.spyOn(window, "open").mockReturnValue(pestana);
    const ctx = ctxBase();
    render(<FichaPantalla ctx={ctx} />);
    fireEvent.click(screen.getByText(/Ver expediente completo/));
    expect(abrir).toHaveBeenCalledWith("about:blank", "_blank");
    await waitFor(() => expect(pestana.location.href).toBe("/admin/expediente/61"));
    expect(mockRpc).toHaveBeenCalledWith("medico_resolver_cliente_expediente", expect.objectContaining({ p_telefono: "525512345678" }));
    abrir.mockRestore();
  });
});
