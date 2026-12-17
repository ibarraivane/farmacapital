# Nadro 6093527639 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093527639_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Nadro | `6093527639` | 17 | $1,503.75 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093527639**

## Notas

- CFDI 16-dic-2026 · PUE efectivo · Chinampac · subtotal $1,468.84 + IVA $34.91 (Microdacyn).
- **Altas:** Graneodin B Miel-Limón · Graneodin B Menta Eucalipto · Metamucil Natural 210 g · Metamucil Naranja 174 g. Fotos en `catalogo-propia/` (tras deploy).
- **Ya en catálogo:** Graneodin B Frambuesa · Microdacyn 60 ml · Dualgos 325/200 mg.
- Metamucil: la factura trae `20800790222` y `20800790253`; el alta guarda GTIN `0020800790222` y `0020800790253` para el escaneo del bote.
- Graneodin B Menta usa SKU `FC-ND-58715517` porque `FC-58715517` ya es de la Frambuesa.
- Lote de Metamucil Naranja no se lee en la foto: queda null. MMAA de la caja. Caducidad null. Sin dollar-quote / sin `producto_imagenes`.
- Graneodin B Frambuesa sigue en precio $100; el costo de esta factura es $120.05. El SQL no sube un precio ya publicado.
