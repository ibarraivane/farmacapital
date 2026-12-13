# Revivir tickets 05-dic-2026 → Recibir

El merge a GitHub **no** crea la cola. Pegar **todo** `sql/patch_revivir_tickets_0512_SOLO_pegar_esto.sql` en Supabase → SQL Editor → **Run**.

## Qué hace

1. Fuerza `estado = borrador` en los 6 folios de hoy (revivir si quedaron cerrados).
2. Crea / rearma renglones grises (caducidad null, MMAA de la caja).

## VERIFICACION

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Equilibrio | `454338` | 43 | $1,608.05 |
| Farma Mayoreo | `V01000007625` | 15 | $1,037.56 |
| El Surtidor | `171453` | 14 | $497.10 |
| Farmalive | `15175` | 76 | $3,368.30 |
| City Mark | `000655` | 27 | $1,257.48 |
| Baracentro | `79156` | 3 | $223.50 |

Luego: tablet Recibir → recargar → 6 tarjetas.

Nadro `6092984664` (02-dic) es otro SQL: `sql/patch_nadro_6092984664_SOLO_pegar_esto.sql` (PR #595).
