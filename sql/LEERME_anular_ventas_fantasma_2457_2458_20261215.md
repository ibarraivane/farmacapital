# Anulación VTA-00002457 / VTA-00002458 (15-dic-2026)

Raquel reportó que **no cobró** estas dos ventas que salían en Mi Día (1:05–1:06 p.m.).

| Folio | Id | Producto | Cant | Total |
|---|---:|---|---:|---:|
| VTA-00002457 | 2457 | Sal de Uvas Ixh (pieza) | 2 | $10 |
| VTA-00002458 | 2458 | Velázquez alcanfor C/50 | 3 | $15 |

## Qué se hizo (ya aplicado en Supabase)

1. Pedidos 2457 y 2458 borrados (ya no salen en Mi Día / corte).
2. Alcanfor: `restock_via_lote` lote `1590` (+3). Esa venta sí era por caja.
3. Sal de Uvas: la venta fue **por pieza** (`stock_unidades`), no por caja. El 15-dic se habían sumado 2 cajas por error. El 22-dic se corrigió:
   - cajas / lote `600`: 2 → 0
   - piezas: +2 (quedan las piezas sueltas que el POS sí descuenta)
4. `audit_log`: `eliminar_pedido_fantasma` y `corregir_reintegro_unidad`

No hace falta volver a pegar SQL. Recargar Mi Día: ya no deben salir esas dos líneas.
