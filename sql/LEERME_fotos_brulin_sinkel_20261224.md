# Fotos Brulin C/1 y Sinkel (2026-12-24)

En el punto de venta, al buscar dexametasona:

- **Brulin 8 mg/2 ml, caja con 1 ampolleta** (EAN `7501537103767`, id 20652) no tenía foto. Salía el recuadro amarillo con la marca.
- **Sinkel 8 mg/2 ml** (EAN `7502256040067`, id 20717) sí tenía foto, pero la caja ocupaba una fracción del cuadro y en la ficha se veía diminuta.

Las fotos nuevas están en `public/catalogo-propia/`:

- `brulin-dexametasona-8mg-c1-7501537103767.jpg` — caja con 1 ampolleta, no la de 3.
- `sinkel-dexametasona-8mg-7502256040067-v2.jpg` — la misma caja, recortada para que se lea.

El SQL `sql/patch_fotos_brulin_sinkel_20261224.sql` apunta a jsDelivr del commit que ya trae esos archivos, para que el mostrador las vea sin esperar el deploy. No cambia precio ni stock.

Después de pegarlo: recargar el punto de venta y buscar `dexamet`.
