# Fanasa B49979177 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_fanasa_b49979177_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Fanasa | `B49979177` | 2 | $651.80 |

4. Tablet: Recibir → recargar → tarjeta **Fanasa · B49979177**
5. Escanear `7501293201936` → MMAA de la caja → Guardar renglón.

## Renglones

| EAN | Ticket | SKU | Nombre mostrador | Qty | Costo | Estado |
|---|---|---|---|---|---|---|
| `7501293201936` | HISTOFIL COLECALCIFEROL 4000 UI 60 TAB | `FC-93201936` | Histofil 4000 UI | 2 | $325.90 | Ya existe |

## Notas

- Factura 23-dic-2026 05:27 · EFECTIVO · pedido **57827153** · Chinampac · $651.80.
- Costo = precio farmacia $325.90. Precio de mostrador ya publicado $410; el SQL no lo pisa.
- Caducidad null → MMAA de la caja. Sin dollar-quote / sin `producto_imagenes`.
- Merge a GitHub no crea la cola. El Run sí.
