import {
  EVENTO_RECIBIR_ACTUALIZADO,
  avisarRecibirActualizado,
  contarTicketsRecibirPendientes,
} from "./recibirBadge";

describe("contarTicketsRecibirPendientes", () => {
  test("cuenta tickets con cajas sin confirmar", () => {
    const lista = [
      { renglones: 9, sin_confirmar: 9, estado: "borrador" },
      { renglones: 11, sin_confirmar: 4, estado: "borrador" },
    ];
    expect(contarTicketsRecibirPendientes(lista)).toBe(2);
  });

  test("no cuenta un ticket ya recibido (todo verde) aunque siga en borrador", () => {
    const lista = [
      { renglones: 184, sin_confirmar: 0, sin_caducidad_anaquel: 0, estado: "borrador" },
      { renglones: 5, sin_confirmar: 5, estado: "borrador" },
    ];
    expect(contarTicketsRecibirPendientes(lista)).toBe(1);
  });

  test("cuenta un ticket sin caducidad de anaquel", () => {
    const lista = [{ renglones: 3, sin_confirmar: 0, sin_caducidad_anaquel: 2, estado: "borrador" }];
    expect(contarTicketsRecibirPendientes(lista)).toBe(1);
  });

  test("acepta la lista como texto JSON", () => {
    const raw = JSON.stringify([{ renglones: 2, sin_confirmar: 2, estado: "borrador" }]);
    expect(contarTicketsRecibirPendientes(raw)).toBe(1);
  });

  test("lista vacía o valor inválido da 0", () => {
    expect(contarTicketsRecibirPendientes([])).toBe(0);
    expect(contarTicketsRecibirPendientes(null)).toBe(0);
    expect(contarTicketsRecibirPendientes(undefined)).toBe(0);
    expect(contarTicketsRecibirPendientes("no es json")).toBe(0);
    expect(contarTicketsRecibirPendientes({ error: "x" })).toBe(0);
  });
});

describe("avisarRecibirActualizado", () => {
  test("dispara el evento que escucha el menú", () => {
    const oyente = jest.fn();
    window.addEventListener(EVENTO_RECIBIR_ACTUALIZADO, oyente);
    avisarRecibirActualizado();
    window.removeEventListener(EVENTO_RECIBIR_ACTUALIZADO, oyente);
    expect(oyente).toHaveBeenCalledTimes(1);
  });
});
