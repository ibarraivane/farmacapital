# Chupón Ternura: precio de mostrador $8

El POS cobraba $6 porque `precio_unidad` estaba en 6. Inventario ya mostraba $8.

## Pegar ahora

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_chupon_ternura_precio_8_20261226.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: `FC-26462092`, `precio` 8, `precio_unidad` 8, `cobro_pos` 8
4. POS: recargar y buscar `7501026462238`. La ficha debe decir $8.00.
