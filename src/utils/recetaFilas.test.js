import {
  filaDesdeProducto,
  filaLibre,
  fraseFila,
  parcheCantidadAuto,
  parseMedsPrescritos,
  serializeMeds,
} from "./recetaFilas";

const uid = () => "u";

describe("recetaFilas", () => {
  it("conserva ficha del producto, frase y confirmación de alergia al serializar y volver a leer", () => {
    const fila = filaDesdeProducto(
      {
        id: 7,
        nombre: "Clamoxin 875/125",
        principio_activo: "Amoxicilina / ácido clavulánico",
        marca: "Clamoxin",
        contenido: "Caja con 14 tabletas",
        precio: 210,
        caducidad_proxima: "2026-12-31",
        existencia: 3,
      },
      { alergiaConfirmada: true, uid }
    );
    const json = serializeMeds([{ ...fila, frase: "Tomar con alimentos.", frase_editada: true }]);
    const [vuelta] = parseMedsPrescritos(json, uid);
    expect(vuelta).toMatchObject({
      producto_id: 7,
      marca: "Clamoxin",
      contenido: "Caja con 14 tabletas",
      precio: 210,
      caducidad_proxima: "2026-12-31",
      alergia_confirmada: true,
      frase_editada: true,
      stock_snapshot: 3,
    });
    expect(fraseFila(vuelta)).toBe("Tomar con alimentos.");
  });

  it("lee recetas viejas (texto y JSON sin campos nuevos)", () => {
    expect(parseMedsPrescritos("Paracetamol 500\nIbuprofeno", uid)).toHaveLength(2);
    const [m] = parseMedsPrescritos([{ medicamento: "Amoxicilina", cantidad: 2 }], uid);
    expect(m).toMatchObject({ cantidad: 2, alergia_confirmada: false, surtido: "pendiente", precio: null });
  });

  it("cantidad a surtir: se recalcula sola y deja de hacerlo si la doctora la editó", () => {
    const base = { ...filaLibre(uid), contenido: "Caja con 14 tabletas", dosis: "1 tableta", frecuencia: "c/8 h", cantidad: 1 };
    expect(parcheCantidadAuto(base, { duracion: "7 días" })).toMatchObject({ duracion: "7 días", cantidad: 2 });
    expect(parcheCantidadAuto({ ...base, cantidad_editada: true }, { duracion: "7 días" })).toEqual({ duracion: "7 días" });
  });
});
