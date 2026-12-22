# IFC F8 Tienda 140241 — pegar en Supabase

Ticket del 22-dic-2026 16:32 · cliente Luis · **$508.50** · 4 renglones.

El papel dice 12 artículos (5 paquetes de broche, 1 caja de jeringa 5 ml, 1 caja de insulina, 5 aceites). En Recibir las jeringas entran como pieza: **210 piezas**.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_ifc_140241_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: folio `140241`, estado `borrador`, 4 renglones, **210 piezas**, 4 sin confirmar, 0 sin catálogo, total $508.50
4. Tablet: Recibir → recargar → tarjeta **IFC F8 Tienda · 140241**

| Renglón | Recibir | Costo | Escanear |
|---|---|---|---|
| Broche Saniclip C/12 | 5 paquetes | $12.00 | SKU `FC-IFC-81676` (no trae EAN GS1) |
| Jeringa 5 ml 21G × 32 mm verde | 100 piezas | $1.94 | blíster `7506022300829` |
| Jeringa insulina 0.5 ml 31G × 6 mm lila | 100 piezas | $2.02 | blíster `7506022327338` |
| Aceite de coco Madrid 40 ml | 5 frascos | $10.50 | `7506313000972` · lote `JUL24` |

MMAA de la caja. Caducidad null. Los 4 ya estaban en catálogo: solo se actualiza costo. El precio de venta no se toca.

Si la pistola de la caja de jeringas no abre el renglón, escanea un blíster de adentro. Si el aceite no pega, avisa: el EAN guardado `7506313000972` no cierra el dígito verificador.
