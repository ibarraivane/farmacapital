import { devolucionTicketInner, normalizarDevolucionTicket } from "./devolucionTicket";

describe("ticket de devolución", () => {
  test("reembolso en efectivo: título, DEVUELVE y monto entregado", () => {
    const html = devolucionTicketInner({
      folio: "DEV-000021",
      created_at: "2026-12-08T15:30:00.000Z",
      estado: "aprobada",
      motivo: "Producto en mal estado",
      atendio_nombre: "Mary",
      venta_original: { id: 123, fecha: "2026-12-07T12:00:00.000Z" },
      cliente: { nombre: "Ana", telefono_ult4: "5035" },
      devueltos: [{ nombre: "Paracetamol 500 mg", cantidad: 2, monto: 40 }],
      entregados: [],
      montos: { efectivo_entregado: 40, credito_otorgado: 0 },
    }, {});
    expect(html).toContain("COMPROBANTE DE DEVOLUCIÓN");
    expect(html).not.toContain("CAMBIO DE PRODUCTO");
    expect(html).toContain("DEV-000021");
    expect(html).toContain("VTA-00000123");
    expect(html).toContain("Atendió: Mary");
    expect(html).toContain("Motivo: Producto en mal estado");
    expect(html).toContain("DEVUELVE");
    expect(html).toContain("Paracetamol 500 mg");
    expect(html).toContain("Efectivo entregado");
    expect(html).toContain("$40.00");
    expect(html).toContain("Recibí conforme");
    expect(html).toContain("Conserve este comprobante");
    expect(html).not.toContain("SE LLEVA");
    expect(html).not.toContain("PENDIENTE DE AUTORIZACIÓN");
  });

  test("cambio con diferencia pagada muestra SE LLEVA y diferencia", () => {
    const html = devolucionTicketInner({
      folio: "DEV-000030",
      createdAt: "2026-12-08T16:00:00.000Z",
      estado: "aprobada",
      motivo: "Cambio de presentación",
      atendioNombre: "Rene",
      ventaOriginal: { id: 50, fecha: "2026-12-08T10:00:00.000Z" },
      cliente: { nombre: "Luis" },
      itemsDevueltos: [{ nombre: "Genérico A", cantidad: 1, monto: 80 }],
      itemsEntregados: [{ nombre: "Marca B", cantidad: 1, monto: 120 }],
      montos: {
        efectivo_entregado: 0,
        diferencia_efectivo: 40,
        diferencia_tarjeta: 0,
      },
    }, {});
    expect(html).toContain("CAMBIO DE PRODUCTO");
    expect(html).toContain("DEVUELVE");
    expect(html).toContain("Genérico A");
    expect(html).toContain("SE LLEVA");
    expect(html).toContain("Marca B");
    expect(html).toContain("Diferencia pagada");
    expect(html).toContain("$40.00");
  });

  test("crédito muestra ••••últimos 4", () => {
    const html = devolucionTicketInner({
      folio: "DEV-000040",
      created_at: "2026-12-08T17:00:00.000Z",
      estado: "aprobada",
      motivo: "Ya no lo necesita",
      venta_original: { id: 9, fecha: "2026-12-01T09:00:00.000Z" },
      cliente: { nombre: "Pedro", telefono_ult4: "1234" },
      devueltos: [{ nombre: "Vitamina C", cantidad: 1, precio_unitario: 95 }],
      montos: { credito_otorgado: 95, credito_usado: 0 },
    }, {});
    expect(html).toContain("COMPROBANTE DE DEVOLUCIÓN");
    expect(html).toContain("Crédito ••••1234");
    expect(html).toContain("$95.00");
    expect(html).not.toContain("Efectivo entregado");
  });

  test("pendiente imprime aviso y no montos de entrega", () => {
    const html = devolucionTicketInner({
      folio: "DEV-000050",
      fecha: "2026-12-08T18:00:00.000Z",
      estado: "pendiente",
      motivo: "Monto alto",
      venta_original: { id: 200, fecha: "2026-12-08T11:00:00.000Z" },
      devueltos: [{ nombre: "Insulina", cantidad: 1, monto: 1200 }],
      montos: { efectivo_entregado: 0, credito_otorgado: 0, total_devuelto: 1200 },
    }, {});
    expect(html).toContain("PENDIENTE DE AUTORIZACIÓN — no se entregó dinero ni producto");
    expect(html).toContain("DEVUELVE");
    expect(html).toContain("Insulina");
    expect(html).not.toContain("Efectivo entregado");
  });

  test("normaliza snake_case y camelCase del RPC", () => {
    const d = normalizarDevolucionTicket({
      folio: "DEV-1",
      estado: "aprobada",
      venta_original: { id: 7, fecha: "2026-01-01" },
      montos: { efectivoEntregado: 10, creditoUsado: 5 },
      devolucion_items: [
        { producto_nombre: "A", cantidad: 1, precio_unitario: 10, es_entrada: false },
        { producto_nombre: "B", cantidad: 1, precio_unitario: 15, es_entrada: true },
      ],
    });
    expect(d.montos.efectivo_entregado).toBe(10);
    expect(d.montos.credito_usado).toBe(5);
    expect(d.devueltos[0].nombre).toBe("A");
    expect(d.entregados[0].nombre).toBe("B");
    expect(d.pendiente).toBe(false);
  });
});
