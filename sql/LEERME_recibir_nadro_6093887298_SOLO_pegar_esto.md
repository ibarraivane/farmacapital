# Nadro 6093887298 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093887298_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Nadro | `6093887298` | 21 | $1,972.43 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093887298**

## Notas

- CFDI 27-dic-2026 · Chinampac · 11 renglones · subtotal $1,930.12 · IVA $42.31 · total $1,972.43. La foto no trae el pie de totales; el total es la suma de la columna TOTAL CONCEPTO.
- **Altas (stock 0):** ACC 200 mg (`7502216931220`) · Allegra suspensión pediátrica 60 mL (`3664798055610`) · Syncol Nocturno 650/25 mg (`7501070600587`) · Tukeli jarabe 120 mL (`650240039768`) · Vick VapoShower 3 pastillas (`7500435152976`). Fotos en `catalogo-propia/` (se ven tras el deploy).
- **Ya en catálogo:** Allegra 150 mL · Vandix amoxicilina 250 mg/5 mL 75 mL · Colgate Triple Acción 50 mL · Nivea Soft 100 mL · Normex 60 mL · Tukol-D adulto 125 mL.
- Normex: la factura imprime `7601109790739`. El bote y el catálogo (id 838) son `7501109790739`; el ticket guarda ese código para la pistola.
- Tukol-D: la factura trae `650240010712`. El catálogo cruza con `6502400107128` (id 606).
- Lotes de factura. Caducidad null: MMAA de la caja. Sin dollar-quote y sin `producto_imagenes`.
- El SQL no cambia un precio de venta ya publicado. Precio de alta = costo + 25% (marca), redondeado hacia arriba.
