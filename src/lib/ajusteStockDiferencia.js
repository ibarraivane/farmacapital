/**
 * Al aprobar un conteo del POS, el stock no se pisa con el número contado.
 * Se aplica la diferencia contra lo que el sistema tenía cuando se pidió,
 * sobre el stock de ahora. Así una venta hecha mientras esperaba no se borra.
 *
 * Si el admin corrige el número, la diferencia sale de ese número corregido.
 */
export function diferenciaAjuste(contado, sistema) {
  return (Number(contado) || 0) - (Number(sistema) || 0);
}

export function stockTrasDiferencia(actual, contado, sistema) {
  return (Number(actual) || 0) + diferenciaAjuste(contado, sistema);
}

export function aplicarDiferenciasAjuste({
  cajasSistema,
  unidadesSistema,
  blistersSistema,
  cajasContadas,
  unidadesContadas,
  blistersContadas,
  cajasAhora,
  unidadesAhora,
  blistersAhora,
}) {
  return {
    cajas: stockTrasDiferencia(cajasAhora, cajasContadas, cajasSistema),
    unidades: stockTrasDiferencia(unidadesAhora, unidadesContadas, unidadesSistema),
    blisters: stockTrasDiferencia(blistersAhora, blistersContadas, blistersSistema),
  };
}
