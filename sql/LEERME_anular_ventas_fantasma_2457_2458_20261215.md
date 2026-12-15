# Anulación VTA-00002457 / VTA-00002458 (15-dic-2026)

Raquel reportó que **no cobró** estas dos ventas que salían en Mi Día (1:05–1:06 p.m.).

| Folio | Id | Producto | Cant | Total |
|---|---:|---|---:|---:|
| VTA-00002457 | 2457 | Sal de Uvas Ixh (pieza) | 2 | $10 |
| VTA-00002458 | 2458 | Velázquez alcanfor C/50 | 3 | $15 |

## Qué se hizo (ya aplicado en Supabase)

1. `restock_via_lote` Sal de Uvas → lote `600` (+2) · stock 0→2  
2. `restock_via_lote` Alcanfor → lote `1590` REINTEGRO-20260830 (+3) · stock 43→46  
3. Borrados `pedido_items` + `pedidos` 2457 y 2458  
4. `audit_log` acción `eliminar_pedido_fantasma`

No hace falta volver a pegar SQL. Recargar Mi Día: ya no deben salir esas dos líneas.
