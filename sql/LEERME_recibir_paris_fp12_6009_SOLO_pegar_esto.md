# Farmacia Paris FP12-6009 — pegar en Supabase

Nota de venta del 26-dic-2026 18:00. Un renglón: Similaxol 78, frasco con 50 tabletas, $103.00.

## Pegar ahora

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_paris_fp12_6009_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: 1 fila, folio `FP12-6009`, estado `borrador`, 1 renglón, 1 pieza, total `103.00`, `sin_catalogo = 0`
4. Tablet: Recibir → recargar → tarjeta **Farmacia Paris · FP12-6009**

## Notas

- El papel no trae código. El frasco marca EAN `75020286`. En Recibir se escanea ese código.
- Alta nueva: **Similaxol 78**, marca Similia, fenolftaleína amarilla 100 mg, frasco con 50 tabletas. Precio de mostrador $129 (costo $103 + 25%).
- Foto: packshot oficial Similia. Se ve después del deploy.
- Caducidad null: MMAA de la caja.
