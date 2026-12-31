# Quitar Ajolotius del ticket Cityfarma S04714

El Ajolotius reforzado con propóleo 250 ml × 3 (EAN `7500462746698`, $163.56) fue devolución. No se recibe.

## Pegar ahora

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_quitar_ajolotius_s04714_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: 1 fila, folio `S04714`, estado `borrador`, 18 renglones, 51 piezas, total `4505.42`, `ajolotius = 0`
4. Tablet: Recibir → recargar → la tarjeta **Cityfarma Iztapalapa · S04714** ya no trae Ajolotius

No volver a pegar `sql/patch_recibir_cityfarma_hacienda_bara_2612_SOLO_pegar_esto.sql`: ese Run borra los renglones ya capturados de S04714.
