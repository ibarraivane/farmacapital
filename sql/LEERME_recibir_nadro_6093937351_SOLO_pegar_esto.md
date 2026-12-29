# Nadro 6093937351 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093937351_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Nadro | `6093937351` | 4 | $221.79 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093937351**

## Notas

- CFDI 28-dic-2026 · Chinampac · 3 renglones · subtotal $209.10 · IVA $12.69 · total $221.79.
- **Ya en catálogo:** Crema para peinar Sedal Rizos Definidos 135 mL (`7501056342227`, 2 pzas) · Estomaquil polvo C/20 (`7501369200016`, 1 pza) · Labello Mora (`4005900314758`, 1 pza). Sin altas.
- Estomaquil: el costo sube a $129.80 y el precio de venta publicado es $128. Revisar el precio.
- Lote de factura solo en Estomaquil (`40126136`). Caducidad null: MMAA de la caja. Sin dollar-quote y sin `producto_imagenes`.
- El SQL actualiza el costo y no cambia un precio de venta ya publicado.
