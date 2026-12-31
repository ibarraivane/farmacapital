# Alta Sico Play Clásico Amor — EAN 7506460101453

Caja con 3. SKU `FC-60101453`. Mostrador 2026-12-25: 10 piezas, costo $10, venta $31.50.

El merge a GitHub **no** crea el SKU. Hay que pegar el SQL y darle Run.

## 1. Alta + stock

Raw:

https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_alta_sico_play_clasico_amor_7506460101453_SOLO_pegar_esto.sql

Supabase → SQL Editor → pegar todo → Run → recargar inventario / POS y escanear `7506460101453`.

La verificación al final debe mostrar SKU `FC-60101453`, precio `31.50`, stock `10`, lote `MK69063301`, caducidad `2028-05-31`.

## 2. Foto (después del deploy)

Cuando esta URL abra el JPG del packshot (no el HTML de la tienda):

https://www.farmacapital.mx/catalogo-propia/sico-play-clasico-amor-3-7506460101453.jpg

pegar y Run:

https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_fotos_sico_play_clasico_amor_7506460101453.sql
