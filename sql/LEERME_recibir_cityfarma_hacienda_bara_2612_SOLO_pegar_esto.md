# Tickets 26-dic — Cityfarma, La Hacienda y Baracentro

## Pegar ahora

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_cityfarma_hacienda_bara_2612_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (4 filas en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Cityfarma Iztapalapa | `S04714` | 51 | $4,505.42 |
| Cityfarma Iztapalapa | `S04769` | 1 | $538.48 |
| La Hacienda | `46766` | 1 | $145.00 |
| Baracentro | `79821` | 2 | $79.00 |

4. Tablet: Recibir → recargar → las 4 tarjetas

## Notas

- **S04714:** altas nuevas Advil Max 400 mg, Clamoxin 12H C/14, kit HomeCare, Melox Plus cereza C/50, nifedipino Ultra 30 mg, salbutamol AMSA 10 ml y Terramicina 500 mg C/16. El resto ya estaba. Ajolotius reforzado con propóleo × 3 no entra: fue devolución. Si el ticket ya se está recibiendo, no volver a pegar este SQL: usar `sql/patch_quitar_ajolotius_s04714_SOLO_pegar_esto.sql`.
- Alliviax `650240070839` ya estaba a $34 con costo $14.70. El ticket trae costo $60.51. El Run actualiza el costo y deja el precio de venta. Hay que revisar ese precio.
- **S04769:** Betnovate 50 ml estaba inactivo y en precio $0. El Run lo reactiva y, como no tenía precio, publica $674 (costo $538.48 + 25%).
- **46766:** el ticket no trae código. El tarro de 60 g es EAN `7502235960003`.
- **79821:** el papel dice ONO PIOJIN RETIC y el código `7502278001275`. El blister Incredible es el peine de acero reticulado No-Piojo.
- Caducidad null: MMAA de la caja.
- Las fotos nuevas se ven después del deploy.
