import {
  CLAVE_BORRADOR_RECETA_LIBRE,
  borradorVacio,
  leerBorradorRecetaLibre,
  guardarBorradorRecetaLibre,
  borrarBorradorRecetaLibre,
  resumenFilaMedicamento,
  filaListaParaConfirmar,
} from "./recetaLibreBorrador";

beforeEach(() => {
  sessionStorage.clear();
});

test("guardar y leer borrador", () => {
  expect(leerBorradorRecetaLibre()).toBeNull();
  guardarBorradorRecetaLibre({
    ...borradorVacio(),
    paciente: { ...borradorVacio().paciente, nombre: "Ana" },
    diagnostico: "IRA",
    medsRows: [{ _uid: "1", medicamento: "Paracetamol" }],
  });
  const leido = leerBorradorRecetaLibre();
  expect(leido.paciente.nombre).toBe("Ana");
  expect(leido.diagnostico).toBe("IRA");
  expect(leido.medsRows).toHaveLength(1);
  expect(sessionStorage.getItem(CLAVE_BORRADOR_RECETA_LIBRE)).toBeTruthy();
  borrarBorradorRecetaLibre();
  expect(leerBorradorRecetaLibre()).toBeNull();
});

test("resumen y confirmación de fila", () => {
  expect(filaListaParaConfirmar({ medicamento: "" })).toBe(false);
  expect(filaListaParaConfirmar({ medicamento: "X" })).toBe(true);
  expect(resumenFilaMedicamento({ medicamento: "Amox", dosis: "1 caps", frecuencia: "c/8 h", duracion: "7 días" })).toEqual({
    nombre: "Amox",
    detalle: "1 caps · c/8 h · 7 días",
  });
});
