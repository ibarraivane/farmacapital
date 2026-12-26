# Fanasa B49929646 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_fanasa_b49929646_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Fanasa | `B49929646` | 9 | $791.74 |

4. Tablet: Recibir → recargar → tarjeta **Fanasa · B49929646**

## Renglones

| EAN | Ticket | SKU | Nombre mostrador | Qty | Costo | Estado |
|---|---|---|---|---|---|---|
| `7501293201936` | HISTOFIL COLECALCIFEROL 4000 UI 60 TAB | `FC-93201936` | Histofil 4000 UI | 1 | $325.90 | Ya existe |
| `7501095409004` | GRANEODIN B FRAMBUESA… 24 TAB | `FC-58715517` | Graneodin B Frambuesa | 2 | $119.91 | Ya existe |
| `7501349025530` | VENLAFAXINA 75 mg 20 CAP | `FC-49025530` | Venlafaxina 75 mg | 6 | $37.67 | **Alta** (+60% → $61) |

## Notas

- Factura 18-dic-2026 · EFECTIVO · pedido **57700216** · Chinampac · $791.74.
- Graneodin: el código impreso se lee a veces como `…0904` (check digit inválido). Se usa `7501095409004` (RB Health / catálogo / pistola).
- Graneodin B Frambuesa sigue en precio $100; el costo de esta factura es $119.91. El SQL no sube un precio ya publicado.
- Alta Venlafaxina LP AMSA C/20. Foto en `catalogo-propia/venlafaxina-75mg-lp-20cap-7501349025530.jpg` (tras deploy).
- Caducidad null → MMAA de la caja. Sin dollar-quote / sin `producto_imagenes`.
