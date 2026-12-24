# Tenorio referencia 2206335 — pegar en Supabase

Factura Farmacéuticos Tenorio. Impresa el 22-dic-2026 a las 12:29. El número de factura no sale en la foto: el encabezado está cortado. La tarjeta usa la referencia impresa **2206335**.

Subtotal **$975.58** + IVA **$27.88** = total **$1,003.46**. La cola usa el subtotal. Costo = importe / cantidad, sin IVA. 10 renglones / 38 piezas.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_tenorio_2206335_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: folio `2206335`, estado `borrador`, 10 renglones, 38 piezas, total `975.58`
4. Tablet: Recibir → recargar → tarjeta **Farmaceuticos Tenorio · 2206335**

El merge a GitHub no crea la cola. Hace falta este Run.

## Altas

- Carvedilol 6.25 mg Maver · EAN `7503045798237` · costo $56.79 · PVP $91 · receta
- Rixoba crema 1% Química Son's · EAN `7502001164826` · costo $13.24 · PVP $22

Los otros 8 ya estaban. Se actualiza costo. No se baja un PVP que ya esté puesto.

Caducidad null: MMAA de la caja. Lote sí, el de la factura.

## Fotos

Tras el deploy, pegar `sql/patch_fotos_tenorio_2206335.sql`. Solo llena `imagen_url` vacío.

- `carvedilol-maver-6-25mg-14-tab-7503045798237.jpg`
- `rixoba-terbinafina-crema-1-15g-7502001164826.jpg`

Si el papel trae el número de factura (arriba de la referencia), avisa y se corrige el folio.
