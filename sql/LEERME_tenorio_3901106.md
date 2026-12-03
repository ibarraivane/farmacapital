# Tenorio folio 3901106 · 02-dic-2026 · $2,577.68 (+ IVA $142.89 = $2,720.57)

Factura Farmacéuticos Tenorio (foto). Cliente **20077** Palillero Ventura. Ref **2186227**.

## Veredicto

**Ticket nuevo.** 9 renglones, 20 piezas. 5 altas, 4 ya en catálogo.

| EAN | Ticket | SKU | Nombre mostrador | Qty | Costo | Match |
|---|---|---|---|---|---|---|
| `7502226291857` | DOXICICLINA 100MG TAB C/10 *ALP* | `FC-26291857` | Doxiciclina Alpharma 100 mg | 5 | $28.80 | ya |
| `7502227870259` | ROXIDOLIN 100MG CAP C/10 *RAM* | `FC-27870259` | Roxidolin 100 mg | 2 | $22.96 | ya |
| `4104480706196` | PANOTO-S 0.7GR/100ML JBE 200ML *SGF* | `FC-80706196` | Panoto-S jarabe | 1 | $328.25 | alta |
| `7501109769063` | AGECAPS HOMBRE 5% SOL 60ML *QYF* | `EQ-QUI139` | Agecaps minoxidil hombre 5% | 2 | $99.81 | ya |
| `7506353200287` | ENDOESTAT 10GR/100ML SOLUC 300ML *NUC* | `FC-53200287` | Endoestat levetiracetam 10 g/100 ml | 1 | $248.84 | alta |
| `7501563381160` | ESPIRONOLACTONA 25MG TAB C/30 *RND* | `FC-63381160` | Espironolactona 25 mg | 5 | $27.08 | alta |
| `7501298234601` | EUTIROX 100MCG TAB C/50 *MRK* | `FC-98234601` | Eutirox 100 mcg | 1 | $582.56 | alta |
| `300651431681` | SYSTANE ULTRA 1 GTS OFT 10ML *ALC* | `FC-51431681` | Systane Ultra gotas | 1 | $403.75 | alta |
| `300651429312` | SYSTANE 4/3-1.9MG GTS OFT CADP 12-2027 | `FC-51429312` | Systane gotas lubricantes 4/3/1.9 | 2 | $244.67 | ya |

### Notas

1. Costo unitario = importe ÷ cantidad, sin IVA. IVA $142.89 solo en los dos renglones Systane.
   Sin inserts en `producto_imagenes` en la misma transacción (regla de Recibir). Las fotos van en un patch aparte tras el deploy.
2. Lote de la factura leído de la foto. Caducidad **null** → MMAA de la caja. No `0000`.
3. `300651429312` (Systane 4/3/1.9) ya existe con nombre **Systane Ultra** (alta del 09-nov). La ficha es Systane 4/3/1.9 mg/ml, no Ultra. El SQL no renombra productos existentes; revisar a mano.
4. Roxidolin (`7502227870259`) y Doxiciclina Alpharma (`7502226291857`) ya tenían SKU en tickets previos (`FC-27870259`, `FC-26291857`). El SQL detecta el existente por EAN o SKU; no depende de la marca `ya`.
5. Systane Ultra 10 ml (`300651431681`): 12 dígitos UPC, mismo formato que `300651429312`.

## Fotos pendientes

Altas sin foto en el SQL (cargar tras confirmar packshot):

- Panoto-S jarabe 200 ml (`4104480706196`)
- Endoestat 300 ml (`7506353200287`)
- Espironolactona 25 mg C/30 Randall (`7501563381160`)
- Eutirox 100 mcg C/50 (`7501298234601`)
- Systane Ultra 10 ml (`300651431681`)

Ya tenían ficha de catálogo con imagen: Doxiciclina, Roxidolin, Agecaps, Systane 4/3/1.9. Verificar en tienda.

## Qué pegar en Supabase

1. `sql/patch_carga_tenorio_3901106.sql` (altas y cola Recibir borrador).

CSV: `sql/generated/ticket_tenorio_3901106.csv`.

Stock **0** hasta pistola + MMAA.

Regenerar: `python3 scripts/generar_carga_tenorio_3901106.py`
