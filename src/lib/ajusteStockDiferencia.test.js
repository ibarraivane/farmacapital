import { aplicarDiferenciasAjuste, diferenciaAjuste, stockTrasDiferencia } from "./ajusteStockDiferencia";

test("la diferencia es contado menos lo que el sistema tenía al pedir", () => {
  expect(diferenciaAjuste(4, 5)).toBe(-1);
  expect(diferenciaAjuste(7, 5)).toBe(2);
});

test("si vendieron mientras esperaba, la venta no se borra", () => {
  // Sistema 5, contaron 4. Antes de aprobar se vendieron 2: quedan 3.
  // El stock nuevo es 3 + (4 - 5) = 2, no 4.
  expect(stockTrasDiferencia(3, 4, 5)).toBe(2);
});

test("si el admin corrige el número, la diferencia sale de ese número", () => {
  // Pidieron 4, el admin deja 3. Sistema era 5. Ahora hay 3.
  expect(stockTrasDiferencia(3, 3, 5)).toBe(1);
});

test("aplica la misma regla a cajas, piezas y blisters", () => {
  expect(aplicarDiferenciasAjuste({
    cajasSistema: 5,
    unidadesSistema: 8,
    blistersSistema: 2,
    cajasContadas: 4,
    unidadesContadas: 6,
    blistersContadas: 1,
    cajasAhora: 3,
    unidadesAhora: 5,
    blistersAhora: 2,
  })).toEqual({ cajas: 2, unidades: 3, blisters: 1 });
});
