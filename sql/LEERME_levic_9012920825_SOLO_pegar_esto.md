# Levic A 9012920825 — pegar en Supabase

Factura Levic del **16-dic-2026**. Receptor Luis Angel Palillero Ventura. Entrega `833942431`. **6 renglones · 31 piezas**.

Subtotal **$527.52** + IVA **$9.08** (solo el algodón) = total CFDI **$536.60**. La cola usa **$527.52** para que Recibir cuadre con el costo sin IVA.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_levic_9012920825_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: folio `9012920825`, estado `borrador`, 6 renglones, 31 piezas, total `527.52`, `sin_confirmar` 6
4. Tablet: Recibir → recargar → tarjeta **Levic · 9012920825**

El merge a GitHub no crea la cola. Hace falta este Run.

## Renglones

| Clave | Producto | EAN | Cant | Costo | Lote |
|---|---|---|---|---|---|
| AMS004 | Amcef IM ceftriaxona 1 g | `7501349012004` | 10 | 13.61 | J26J086 |
| HIS075 | Terfhicid 100 mg | `7502213042325` | 2 | 47.83 | 6G872 |
| MAI154 | Pralex 10 mg | `785120755442` | 3 | 41.75 | 6E0806 |
| NOV025 | Vermisen 200 mg | `7501075715927` | 3 | 12.50 | 790056 |
| QIR001 | Algodón plisado Quirmex 25 g | `7503003406310` | 12 | 4.73 | A6722626 |
| QUM070 | Drosequim adulto | `7502223111400` | 1 | 76.25 | 26DP29 |

Alta nueva: algodón Quirmex 25 g. PVP sugerido **$6** (marca +25% sobre costo). Los otros cinco ya estaban: se actualiza costo, no el precio de venta.

Caducidad null: MMAA de la caja. Lote sí, el de la factura. Sin bloques dollar-quote.

## Foto

Tras el deploy, pegar `sql/patch_fotos_levic_9012920825.sql`. Solo llena `imagen_url` vacío del algodón `7503003406310`.
