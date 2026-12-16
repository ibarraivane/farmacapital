# Nadro 6093479506 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093479506_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Nadro | `6093479506` | 7 | 821.08 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093479506**

## Notas

- CFDI 15-dic-2026 · Nadro México Sur · entrega Chinampac · cliente 0007081820.
- **Altas:** Asepxia Mascarilla Carbón Detox 30 g · Tampax Pearl Super Plus 16. Fotos en `catalogo-propia/` (tras deploy). Patch de fotos: `sql/patch_fotos_nadro_6093479506.sql`.
- **Ya en catálogo:** Cicloferon crema 5% 2 g (`FC-9303047`) · Pridona 250 mg (`FC-84503307`) · Ultra Bengue Gel (`FC-40006647`). El código de caja de Ultra Bengue es `650240006647`; el catálogo lo tiene como `6502400066470` y el escaneo ya lo encuentra.
- Tampax no trae lote en la factura. Los demás lotes sí. MMAA de la caja. Caducidad null.
- Los centavos del total quedaron cortados en la foto. 821.08 = suma de importes 809.63 + IVA 11.45 del renglón Asepxia. El prefijo visible es subtotal 809, IVA 11 y total 821.
- Sin dollar-quote / sin `producto_imagenes`.
