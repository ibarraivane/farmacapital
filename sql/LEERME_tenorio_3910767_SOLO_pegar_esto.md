# Tenorio folio 3910767 · 07-dic-2026 · $1,146.29 (+ IVA $4.17 = $1,150.46)

Factura Farmacéuticos Tenorio (foto). Cliente **20077** Palillero Ventura. Ref **2191966**.

## Veredicto

**Ticket nuevo.** 10 renglones, 39 piezas. 7 altas, 3 ya en catálogo.

| EAN | Ticket | SKU | Nombre mostrador | Qty | Costo | Match |
|---|---|---|---|---|---|---|
| `7502009745737` | BENEVENTOL 100MG/5ML SUSP 50ML *MVE* | `FC-09745737` | Beneventol 100 mg/5 ml | 2 | $100.72 | alta |
| `7502225092486` | CINA 750MG. TAB C/7 *LAN* | `FC-52200809` | Cina 750 mg | 2 | $28.49 | ya |
| `7502009749490` | CLOTRIMAZOL/DEXAMETASONA | `FC-09749490` | Clotrimazol / dexametasona | 3 | $42.38 | alta |
| `7506494600472` | ABA-PEN 20/400MG TAB C/10 *SHO* | `FC-94600472` | Aba-Pen 20/400 mg | 2 | $34.56 | alta |
| `7502009745485` | IDELIVER PRO 30MG TAB LP C/7 *MVE* | `FC-09745485` | Ideliver Pro 30 mg | 5 | $29.59 | alta |
| `7502001165298` | EXHANTIL 3.7/4.0/0.5GR/100ML SUSP 320ML | `FC-01165298` | Exhantil suspensión | 1 | $36.66 | alta |
| `7502208891549` | TARMIN 2MG. TAB. C/12 *BRU* | `FC-88915491` | Tarmin 2 mg | 20 | $6.22 | ya |
| `759684902154` | BICARBONATO DE SODIO 200GR *JAL* | `FC-84902154` | Bicarbonato de sodio Jaloma | 2 | $13.02 | alta |
| `7501109763078` | HIDROCORTISONA 1% CREMA 60G *QYF* | `FC-09763078` | Hidrocortisona 1% | 1 | $66.34 | alta |
| `7501390911011` | ITALDERMOL 15/1GR CREMA 10GR *ITA* | `FC-90911011` | Italdermol | 1 | $290.22 | ya |

### Notas

1. Costo unitario = importe ÷ cantidad, sin IVA. IVA $4.17 solo en Bicarbonato Jaloma 200 g.
   Sin inserts en `producto_imagenes` en la misma transacción (regla de Recibir). Las fotos van en un patch aparte tras el deploy.
2. Lote de la factura leído de la foto. Caducidad **null** → MMAA de la caja. No `0000`.
3. Cina (`7502225092486`) ya tenía SKU `FC-52200809`. Tarmin `FC-88915491`. Italdermol `FC-90911011`.
4. Bicarbonato Jaloma EAN de 12 dígitos `759684902154` (igual familia que 100 g `759684901058`).
5. Clotrimazol/dexametasona: el papel trunca la descripción; ficha Maver tubo 30 g.

## Fotos pendientes

Altas sin foto en el SQL (cargar tras confirmar packshot):

- Beneventol 100 mg/5 ml (`7502009745737`)
- Clotrimazol / dexametasona (`7502009749490`)
- Aba-Pen 20/400 mg (`7506494600472`)
- Ideliver Pro 30 mg (`7502009745485`)
- Exhantil suspensión (`7502001165298`)
- Bicarbonato de sodio Jaloma (`759684902154`)
- Hidrocortisona 1% (`7501109763078`)

Cina ya tiene packshot en `catalogo-propia/cina-levofloxacino-750mg-7tab.jpg`.

## Qué pegar en Supabase

1. `sql/patch_tenorio_3910767_SOLO_pegar_esto.sql` (altas y cola Recibir borrador).

CSV: `sql/generated/ticket_tenorio_3910767.csv`.

Stock **0** hasta pistola + MMAA.

Regenerar: `python3 scripts/generar_carga_tenorio_3910767.py`
