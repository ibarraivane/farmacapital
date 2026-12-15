# Tickets 14-dic-2026 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_tickets_1412_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (3 filas en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Cityfarma Iztapalapa | `S04948` | 33 | $3,829.81 |
| Sahuayo | `373364` | 2 | $499.64 |
| Nadro | `0093382520` | 9 | $1,461.23 |

4. Tablet: Recibir → recargar → las 3 tarjetas

## Notas

- **Cityfarma S04948:** Order # con garabato; se leyó `S04948` (la S a veces parece 9). Si el papel dice otro, avisa.
- **Dibar GASA 100:** EAN canónico `7501868900134` (OCR 8/9 del ticket falla check digit).
- **Altas nuevas:** Arcoxia 90 mg C/28 · Opti-Free Express 120 ml · Tukolmuc 600 mg · Coriver 650 mg C/24 · Kalamyn loción 180 ml. Fotos pendientes de packshot (no bloquean Recibir).
- **Equilibrio** (Brunadol / Cineprac / Mornin · $410.97 · cliente 307513): el folio **no sale** en la foto (cortada arriba). Mándalo y lo agrego al tiro.
- MMAA de la caja. Caducidad null. Sin bloques dollar-quote / sin `producto_imagenes`.
