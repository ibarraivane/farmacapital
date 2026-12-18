# Nadro folio 6093206663 · 08-dic-2026 · $990.85

Factura CFDI (foto). Emisor NADRO · Receptor Luis Ángel Paulliero Ventura · entrega FarmaCapital (LA CAP).

## Veredicto

**Ticket nuevo.** 7 renglones / 8 pzas. Ficha (no el código del PDF). LGEN no va como marca.

| EAN | Ticket | SKU | Nombre mostrador | Acción |
|---|---|---|---|---|
| `7501318645080` | CANESTEN VAG 20 G CRA ×1 · $149.50 | `FC-8645080` | Canesten V | Ya existía → costo |
| `7501318646223` | CANESTEN-V 3 DIAS 200MG 3 OV ×1 · $162.50 | `FC-8646223` | Canesten V 200 mg | **Alta nueva** |
| `7502226293929` | METFORMINA LP 500 MG 30 TAB LGEN ×1 · $77.82 | `FC-26293929` | Metformina LP 500 mg | Ya existía → costo |
| `7503046016514` | METFORMINA LP 500 MG 60 TAB LGEN ×1 · $56.40 | `FC-04601651` | Metformina 500 mg | **Alta nueva** (Ascend) |
| `7501019039355` | PARCHES SABA TERMICOS 3 PZ ×2 · $46.19 | `FC-19039355` | Parches Saba térmicos | Ya existía → costo |
| `7501289511438` | PASTA-LASSAR ANDROM TB 60 G ×1 · $61.45 | `FC-89511438` | Pasta Lassar | Ya existía → costo |
| `7501384503307` | PRIDONA 250 MG 50 TAB ×1 · $376.02 | `FC-84503307` | Pridona 250 mg | **Alta nueva** (Psicofarma) |

## Qué pegar en Supabase

1. `sql/patch_nadro_6093206663_SOLO_pegar_esto.sql` — altas + cola Recibir borrador.

Stock **0** hasta escanear con pistola y capturar MMAA de la caja. No poner `0000`.

## Totales factura

Subtotal conceptos + IVA 16% solo Saba ($14.78) · **Total $990.85**.

## Raw de main (tras merge)

https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_nadro_6093206663_SOLO_pegar_esto.sql
