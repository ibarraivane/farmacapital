# Caja falsa: Total mismatch $72 vs $70

## Qué falló
Raquel no podía cobrar (13-dic-2026): carrito $70, servidor esperaba $72.

- Del Viejito Reumatolum $30
- Venda elástica 7.5 cm colores (caja falsa) mostraba **$20** (pieza)
- Otra venda $20  
- El RPC `precio_caja_cobro_pos` seguía usando `productos.precio` = **$22** → mismatch de $2.

## Arreglo
1. Ya aplicado en Supabase (migración `caja_falsa_precio_cobro_pos_20261213`).
2. Archivo para re-pegar si hace falta: `sql/patch_caja_falsa_precio_cobro_pos_20261213.sql`

## Cómo probar en caja
1. Agregar Venda elástica 7.5 cm colores (+ Reumatolum u otro).
2. Total del carrito = suma de precios de pieza.
3. Cobrar: ya no debe salir “Total mismatch”.
