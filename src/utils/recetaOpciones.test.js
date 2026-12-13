import { edadParaLista, pesoParaLista, sexoParaLista } from "./recetaOpciones";

test("edad, sexo y peso coinciden con la lista", () => {
  expect(edadParaLista("34 años")).toBe("34");
  expect(edadParaLista("34")).toBe("34");
  expect(sexoParaLista("F")).toBe("Femenino");
  expect(sexoParaLista("m")).toBe("Masculino");
  expect(pesoParaLista("70 kg")).toBe("70");
  expect(pesoParaLista("70,5")).toBe("70.5");
});
