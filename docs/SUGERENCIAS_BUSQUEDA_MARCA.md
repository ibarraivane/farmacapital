# ¿Quisiste decir? + marca en carrito / ticket

Rama: `cursor/sugerencias-marca-busqueda-fc06` (base `main` @ 60fd7df).

## Qué hace

1. **Marca visible** donde antes solo salía el nombre:
   - Helper `nombreConMarca(p)` en `src/lib/nombreMostrador.js`
   - Carrito POS (marca gris arriba), ticket térmico, cotización PDF/correo, listas de Devoluciones / Pedidos / Cotización

2. **Sugerencias de corrección** debajo del buscador:
   - Motor `src/lib/busqueda/sugerir.js` (vocabulario, fonética ES, Damerau-Levenshtein, alias errata)
   - UI `src/components/busqueda/SugerenciasBusqueda.jsx`
   - POS, Inventario, Tienda (catálogo en memoria)
   - Devoluciones, Pedidos, Cotización (vocabulario vía RPC de sesión)

## Aplicar en producción

1. Merge / deploy del frontend (rama arriba).
2. Correr en Supabase el SQL:
   `sql/patch_busqueda_vocabulario_20261209.sql`
3. (Opcional) refrescar la vista:
   `refresh materialized view concurrently public.busqueda_vocabulario;`

## Pruebas

```bash
npm run test:sugerir
# o
CI=true npm test -- --watchAll=false --testPathPattern='sugerir.test|nombreMostrador.test'
```

## Aceptación rápida en POS

- Escribir `paractamol` → «¿Quisiste decir? **paracetamol** (N)»; al tocar, mismos resultados que escribir `paracetamol`.
- Escribir `pastiya del dia siguente` → sugiere `pastilla del día siguiente`.
- Inventario ya no sugiere nombres completos de producto, sino la palabra corregida.
