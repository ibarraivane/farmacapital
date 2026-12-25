# Tickets 22-dic-2026 — pegar en Supabase

Las fotos no traen encabezado: no hay folio, fecha ni total impreso completo. Folios provisionales. Si el papel dice otro folio, avisa y se renombra.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_tickets_2212_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (3 filas en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Cityfarma Iztapalapa | `221226CF` | 58 | $4,767.11 |
| El Surtidor | `221226SU` | 40 | $1,457.56 |
| Equilibrio | `221226EQ` | 66 | $1,333.66 |

4. Tablet: Recibir → recargar → las 3 tarjetas

## Notas

- **Cityfarma / Farma City:** las dos primeras fotos son el mismo ticket. El renglón 12 subrayado (Seltaferon suspensión 125 ml, $459.06) **no entra**: no lo entregaron. El papel marca subtotal $5,082.25 e incluye ese renglón.
- **Vick Drops miel:** el ticket cobra 1 exhibidor con 5 sobres ($167.26). En Recibir van **5 sobres**. Escanear el sobre `7500435246286`. El código del exhibidor `7500435246316` también queda reconocido.
- **El Surtidor:** foto 3, empleado 3 Fernando, total impreso $1,457.56. Costo = total del renglón entre piezas, ya con descuento.
- **Pedialyte cereza SR30:** el ticket imprime `7501033920134`. Si la botella marca `7501033956638`, ese código queda en la ficha.
- **Equilibrio:** foto 4, cliente Luis Angel, total $1,333.66, 66 piezas. Lote de fábrica sí. Caducidad la pone la caja (MMAA).
- Altas nuevas: Ajolotius jarabe 120 ml, Omron RS1, Broncolin Properlas gordolobo, OneTouch Ultra C/50, Pedialyte cereza, Sinkel, Oseltamivir suspensión 60 ml. Las fotos de catálogo se ven después del deploy.
- MMAA de la caja. Caducidad null. El SQL no usa bloques dollar-quote ni inserta galería en el mismo Run.
