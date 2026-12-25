# Nadro extra Olopatadina — pegar en Supabase

La pieza llegó el 22-dic-2026 con el envío Nadro `6093711277` y **no venía en la factura**. El ticket de Genoprazol e Histiacil ya está cerrado y en Por autorizar: no se reabre.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093711277_extra_olopatadina_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`):

| Proveedor | Folio | Piezas | Sin confirmar | Sin catálogo |
|---|---|---|---|---|
| Nadro | `6093711277-EXTRA` | 1 | 1 | 0 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093711277-EXTRA**
5. Escanear la caja `7502231321778` y teclear MMAA de la caja. Luego Por autorizar.

## Notas

- SKU ya existente: `FC-31321778`. No se crea otro.
- Caja: Olopatadina 2.0 mg/mL, 2.5 ml, Micromex. El SQL corrige la presentación, que decía 5 ml.
- Costo de referencia $132.72: último costo Nadro guardado (factura 6092422484). Hoy no hay precio en factura. Precio de venta $250 se queda.
- Caducidad null. No inventar MMAA.
- 1 pieza, la caja de las fotos. Si llegaron más, decir cuántas.
