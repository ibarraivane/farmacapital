# Bonafont agua natural 500 ml — alta mostrador 2026-12-19

El UPC `758104007516` (EAN-13 `0758104007516`) no estaba en catálogo. En el POS no sale al buscar «bonafont» ni al escanear la botella.

## Orden

El alta ya quedó en la base el 19-dic-2026: producto `20710`, SKU `FC-04007516`, stock 9. El SQL es idempotente si hay que volver a correrlo.

1. Recargar el POS y buscar `bonafont` o escanear `758104007516`.
2. Si no aparece, pegar en Supabase → SQL Editor → Run: `patch_alta_bonafont_500ml_758104007516_SOLO_pegar_esto.sql`
3. Esperar deploy de `public/catalogo-propia/bonafont-agua-natural-500ml-758104007516.jpg`.
4. Pegar: `patch_fotos_bonafont_500ml_758104007516.sql`

Raw del alta (cuando ya esté en main):
https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_alta_bonafont_500ml_758104007516_SOLO_pegar_esto.sql

## Producto

| UPC | SKU | Nombre | Costo | PVP | Stock | Unidad |
|---|---|---|---|---|---|---|
| 758104007516 | FC-04007516 | Bonafont agua natural | **$5** | **$10** | 9 | 500 ml |

- Marca **Bonafont**, según la etiqueta de la botella.
- Presentación **500 ml** (contenido neto de la etiqueta). El volumen va en `presentacion`, no en el nombre.
- Costo 5, precio 10 y 9 piezas salen del chat de mostrador del 19-dic-2026.
- Caducidad null: la foto de la etiqueta no muestra fecha.
- El escáner puede leer el UPC de 12 dígitos o el mismo código con 0 al inicio; ambos encuentran el SKU.

## Foto

- `public/catalogo-propia/bonafont-agua-natural-500ml-758104007516.jpg` (packshot de la botella 500 ml)
