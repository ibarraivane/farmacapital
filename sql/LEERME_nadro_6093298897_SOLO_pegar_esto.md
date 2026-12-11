# Nadro 6093298897 — pegar en Supabase

Factura Nadro **10-dic-2026** · folio **6093298897** · **$2,090.07** (subtotal $2,009.74 + IVA $80.33) · 8 renglones · 21 pzas.

## Pegar ahora

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093298897_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION: folio `6093298897`, estado `borrador`, 8 renglones, 21 piezas
4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093298897**

MMAA de la caja (no se pega la caducidad del PDF). Si Run marca rojo, manda el texto.

## Renglones

| # | Ticket | EAN | Mostrador | Cant | Costo c/IVA | PVP | Estado |
|---|---|---|---|---|---|---|---|
| 1 | ALIREN 500/.020/3G- 100ML JBE 60ML | `7501300420558` | Aliren jarabe 60 mL | 1 | $99.38 | $125 | ya estaba |
| 2 | ARCALION 200 MG 60 CPR | `3594450400215` | Arcalion 200 mg | 1 | $1,181.05 | $1,477 (+25%) | alta |
| 3 | ENJ BUC ORAL-B GING 350ML | `7501086453221` | Oral-B enjuague Gingivitis 350 ml | 1 | $200.80 | $230 | ya estaba |
| 4 | GASA EST QUIRMEX 7.5X5CM C/10 | `7503003406129` | Gasa estéril 7.5×5 (Quirmex) | 10 | $10.42 | $14 (+25%) | alta |
| 5 | PARACETAMOL 500 MG 10 TAB LGEN | `7503004908691` | Paracetamol 500 mg (Alpharma) | 5 | $5.45 | $9 (+60%) | alta |
| 6 | STERIMAR A/MARL NAS SPY 100ML | `7501080912076` | Sterimar agua de mar spray nasal 100 mL | 1 | $219.52 | $258 (tope PMP $258.50) | alta |
| 7 | TEMPRA FEN FSA 2-12 A 100ML SUSP | `7501058715555` | Tempra Fen infantil 100 mL | 1 | $200.06 | $238 | ya estaba |
| 8 | TIN KOL CRA NEGRO 20 | `3614225108709` | Koleston Negro 20 | 1 | $57.84 | $68 | ya estaba |

## Notas

1. Nombres, marca y categoría de la ficha Nadro i22, no del código del ticket. Paracetamol: marca Alpharma (no `LGEN`).
2. Los que ya estaban: solo se actualiza costo y se llenan campos vacíos; **no** se toca el PVP. Ojo margen: Oral-B $230 con costo $200.80 y Tempra Fen $238 con costo $200.06 quedan bajos.
3. Sterimar: +25% daría $275, arriba del precio máximo público de la factura ($258.50); se deja en $258.
4. Lote/caducidad de la factura (referencia para comparar con la caja): Aliren 260512 · 05/2028; Arcalion 6141840 · 03/2028; Oral-B L072028 · 07/2028; Gasa L112030 · 11/2030; Paracetamol 2602018 · 02/2028; Sterimar FE6033 · 02/2029; Tempra Fen AJ8280 · 04/2028.

## Fotos (`public/catalogo-propia/`)

Packshots de Nadro, ya en el SQL como `imagen_url` (cargan tras el deploy de Vercel):

- `arcalion-200mg-60-comprimidos-3594450400215.jpg`
- `quirmex-gasa-esteril-7-5x5-c10-7503003406129.jpg`
- `paracetamol-alpharma-500mg-c10-7503004908691.jpg`
- `sterimar-agua-de-mar-100ml-7501080912076.jpg`
