# Equilibrio 457085 y 457084 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_equilibrio_457085_457084_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (2 filas en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Equilibrio | `457085` | 25 | $363.50 |
| Equilibrio | `457084` | 20 | $503.42 |

4. Tablet: Recibir → recargar → las 2 tarjetas

## Notas

- **457085:** Cloxan solución 300 mg/120 ml × 5 (EAN `7501573902706`, lote LG2631) y Zensif ceftriaxona I.M. 1 g × 20 (EAN `7506022330574`, lote 3126162). Zensif quedó a costo $15.22; el precio de venta del catálogo sigue en $19.
- **457084:** pedido WER-235064. Sofamix × 3 es alta nueva (EAN `7506353200218`, Nadro). Cilocid × 10, Bresaltec × 4, Kurtosil × 3 ya estaban.
- En este ticket la clave **BRU016** es Cilocid ácido fólico, no Brulin. Escanear el código de la caja de Cilocid `7502208892355`.
- Si Sofamix marca otro código, mándalo.
- Lote de fábrica sí. Caducidad null: MMAA de la caja.
- La foto de Sofamix se ve después del deploy.
