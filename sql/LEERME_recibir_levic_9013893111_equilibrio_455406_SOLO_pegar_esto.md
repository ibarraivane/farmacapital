# Levic 9013893111 + Equilibrio 455406 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_levic_9013893111_equilibrio_455406_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (2 filas en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Levic | `9013893111` | 22 | $794.58 |
| Equilibrio | `455406` | 19 | $410.97 |

4. Tablet: Recibir → recargar → tarjetas **Levic · 9013893111** y **Equilibrio · 455406**

## Notas

- **Levic:** Doc.SAP `9013893111` · entrega `833883219` · CFDI 11-dic-2026. Altas: Ebromin-Plus (`7501825300342`) y Coriver 500 mg C/10 (`EQ-MAV436`, EAN pendiente de la caja).
- **Equilibrio 455406:** Brunadol / Cineprac / Mornin (EAN `7502001162365`, no el SKU viejo Norkin).
- MMAA de la caja. Caducidad null. Sin dollar-quote / sin `producto_imagenes`.
