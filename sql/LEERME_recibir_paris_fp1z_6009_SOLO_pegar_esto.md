# Farmacia París FP1Z-6009 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_paris_fp1z_6009_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Farmacia París | `FP1Z-6009` | 1 | $103.00 |

4. Tablet: Recibir → recargar → la tarjeta

## Notas

- Ticket del 26-dic-2026 18:00, efectivo. Un frasco de Similaxol 78, 50 tabletas. Clave del ticket `75020286`.
- No estaba en catálogo. Nombre de mostrador: Similaxol 78. Fenolftaleína 100 mg, frasco con 50 tabletas, Similia. El frasco oficial marca el código `75020286`.
- Costo $103.00, el del ticket. Precio de alta $129 (marca, +25% sobre costo).
- Caducidad null: MMAA de la caja. El ticket no trae lote.
- La foto se ve en tienda después del deploy.
