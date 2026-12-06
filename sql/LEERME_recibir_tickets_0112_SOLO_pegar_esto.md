# Recibir: IFC F8 136511 y Cityfarma S345921 (01-dic-2026)

Pegar **todo** `sql/patch_recibir_tickets_0112_SOLO_pegar_esto.sql` en Supabase → SQL Editor → Run.

| Proveedor | Folio | Renglones | Total |
|---|---|---|---|
| IFC F8 Tienda | **136511** | 2 | $97.50 |
| Cityfarma Iztapalapa | **S345921** | 15 | $2,970.21 (suma de renglones; el papel no trae total) |

Después: recargar Recibir y confirmar que salen los dos tickets en borrador.

## Revisar antes de confirmar

- Cityfarma: el ticket impreso trae EAN distintos a los de la ficha web para **Clamoxin S** (`7502009740140` en el ticket; la ficha dice `7502009745140`) y **Celebitan** (`7501533702962` en el ticket; la ficha dice `7501537102982`). Se usó el EAN del ticket. Si la caja trae otro código, corregir `codigo_barras` del producto.
- Cityfarma: **Prudence exhibidor** (`007502214980541`) no tiene ficha pública; se guardó como `7502214980541`, presentación «Exhibidor». Confirmar contenido y EAN con la caja.
- Cityfarma: **Hipebe 0.4 mg** se marcó como receta. Confirmar con la caja.
- IFC: **Mercurio aceite de aguacate** no tiene EAN; SKU `FC-IFC-83064`. El catálogo ya tiene «Mercurio Aceite Coco 800523 83064» con el mismo código de tienda; confirmar que es otro producto.
- IFC: brocha `FC-IFC-82084` ya existía desde el ticket 123443; solo se actualiza costo.
- Caducidad y lote quedan vacíos: se capturan al escanear con MMAA de la caja.
