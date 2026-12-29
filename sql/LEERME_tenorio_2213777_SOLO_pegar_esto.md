# Tenorio referencia 2213777 — pegar en Supabase

Factura Farmacéuticos Tenorio. Impresa el 28-dic-2026 a las 08:21. El número de factura no sale en la foto: el encabezado está cortado. La tarjeta usa la referencia impresa **2213777**.

Subtotal **$1,217.07** + IVA **$93.75** = total **$1,310.82**. La cola usa el subtotal. Costo = importe / cantidad, sin IVA. 9 renglones / 22 piezas.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_tenorio_2213777_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: folio `2213777`, estado `borrador`, 9 renglones, 22 piezas, total `1217.07`
4. Tablet: Recibir → recargar → tarjeta **Farmaceuticos Tenorio · 2213777**

El merge a GitHub no crea la cola. Hace falta este Run.

## Altas

- Labello Cereza · EAN `7501054502777` · costo $50.87 · PVP $64
- Ansof sulfato ferroso 200 mg Victory · EAN `656599041315` · costo $24.44 · PVP $40

Fotos en `public/catalogo-propia/`; se ven tras el deploy.

Los otros 7 ya estaban. Se actualiza costo. No se cambia un PVP que ya esté puesto.

Caducidad null: MMAA de la caja. Lote sí, el de la factura. El lote de Syncol Max queda sobre el doblez del papel y no se lee completo, así que va vacío.

Si el papel trae el número de factura (arriba de la referencia), avisa y se corrige el folio.
