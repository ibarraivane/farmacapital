# Ticket Nadro 6092984664 (02-dic-2026) → Recibir

Pegar **todo** `sql/patch_nadro_6092984664_SOLO_pegar_esto.sql` en Supabase → SQL Editor → Run.

## Factura

| Proveedor | Folio | Fecha | Total | Renglones |
|---|---|---|---|---|
| Nadro | **6092984664** | 2026-12-02 | **$545.18** | 4 |

Total = suma de renglones con IVA (253.07 + 109.53 + 91.87 + 90.71). Verificar contra el total impreso al pegar.

## Renglones

| EAN | Producto (ficha iNadro) | Cant | Costo | Precio |
|---|---|---|---|---|
| 7502246642073 | Microdacyn antiséptica, solución 60 ml (Sanfer) | 2 | 109.08 | 137 |
| 8400005656 | Optimila H gotas, frasco gotero 15 ml (Grin) | 2 | 47.21 | 60 |
| 7506296400065 | Termómetro Benesta Digit Kidsoso (I-Tecnolog) | 1 | 79.20 | 99 |
| 7502328440467 | Termómetro digital punta rígida (Homecare) | 2 | 39.10 | 49 |

Precio = costo + 25% (marca), redondeado hacia arriba. Stock 0 hasta pistola + MMAA.

## Notas

1. Nombres y fotos salen de la ficha de iNadro por EAN, no del código del ticket.
2. Fotos en `public/catalogo-propia/` (packshots reales). Las URLs apuntan a farmacapital.mx, así que se ven después del deploy.
3. Caducidad y lote quedan vacíos: MMAA de la caja al escanear. No poner `0000`.
4. Benesta: el EAN impreso en el ticket es `7506296400065` (Kidsoso), no `...085`.

## Después del SQL

1. Recargar Recibir en la tablet.
2. Debe aparecer la tarjeta **Nadro 6092984664**.
3. Escanear cada EAN → MMAA → Guardar renglón.
