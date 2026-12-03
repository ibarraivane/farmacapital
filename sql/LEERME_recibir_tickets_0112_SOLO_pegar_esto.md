# Tickets 01-dic-2026 → Recibir

El merge a GitHub **no** crea la cola. Pegar **todo** el SQL en Supabase → SQL Editor → Run.

## Tickets

| Proveedor | Folio | Total | Pzas | Renglones |
|---|---|---|---|---|
| City Mark | **000105** | $320.79 | 10 | 7 |
| Equilibrio | **453690** | $448.30 | 19 | 3 |
| Farma Mayoreo | **V01000006733** | $453.51 | 21 | 6 |

## Pasos

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_tickets_0112_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → pegar → **Run**
3. VERIFICACION FINAL: `000105`, `453690`, `V01000006733` en `borrador`
4. Tablet Recibir → recargar

## Notas

1. **City Mark 000105:** P.U. sin IVA (subtotal $276.54 + impuestos $44.25 = $320.79). Fotos pendientes Nutribela / Elvive / jeringas BD / vaso copro.
2. **Equilibrio 453690:** claves MAV25B / ALP0675 / TEC0550 → EAN ficha. Lote de fábrica sí; caducidad del papel NO. Rosuvastatina ya `EQ-ALP0675` + EAN `7502226293158`.
3. **Farma Mayoreo V01000006733:** EAN GUM con 0 inicial `070942507240` (el térmico corta el 0). P.U. con IVA.
4. **Stock:** 0 hasta pistola + MMAA de la caja.
