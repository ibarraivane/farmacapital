# Ticket Nadro 6092944756 → Recibir

Factura Nadro **01-dic-2026** · folio **6092944756** · total **$714.44** (subtotal $707.66 + IVA 16% $6.78). 6 renglones / 10 piezas.

El merge a GitHub **no** crea la cola. Pegar **todo** `sql/patch_recibir_nadro_6092944756_SOLO_pegar_esto.sql` en Supabase → SQL Editor → Run.

## Renglones

| Cant | EAN | Nombre mostrador | Costo (valor unit.) | PVP sugerido | Estado en catálogo |
|---|---|---|---|---|---|
| 1 | `7501108763475` | Advil ibuprofeno 200 mg | $54.47 | $69 (+25%) | ya existe: solo costo |
| 5 | `7501493888302` | Kenciclen doxiciclina 100 mg | $23.86 | $39 (+60%) | ya existe: solo costo |
| 1 | `4104480412103` | Panotos-S jarabe 100 ml | $234.38 | $293 (+25%) | **alta nueva** |
| 1 | `7501159580014` | Sinuberase probióticos C/48 | $185.58 | $232 (+25%) | **alta nueva** |
| 1 | `7506022311924` | Termómetro digital Sensor Clinic | $42.35 | $53 (+25%) | **alta nueva** |
| 1 | `7501537182960` | Tribedoce 50000 UI Amp C/5 | $71.58 | $90 (+25%) | ya existe: solo costo |

Costos sin IVA. Sinuberase ya trae el 10% de descuento aplicado (PR FAR $206.20 → $185.58). Tribedoce tiene 0.07% de descuento (PR FAR $71.63 → $71.58).

## Notas

1. Los EAN pasaron verificación de dígito. Los de altas nuevas salen de la factura y no de una ficha: confirmar en la pistola al recibir.
2. El IVA 16% ($6.78) es solo del termómetro. El costo se guarda sin IVA.
3. Caducidad y lote **no** se toman del PDF (la factura trae lote y caducidad impresos en la descripción). Quedan null: MMAA de la caja.
4. Stock **0** hasta pistola + MMAA de la caja.

## Por revisar (no verificable desde la foto)

- **Panotos-S:** marca `Panotos` y laboratorio `Siegfried` (el proveedor de la factura es Siegfried). Confirmar en la caja.
- **Sinuberase C/48:** la factura dice `SINUBERASE CPR 48`. Forma farmacéutica queda vacía. Ya existe otro Sinuberase (probióticos caja con 10 ampolletas, EAN `7501159580182`). Este EAN es distinto, así que va como alta aparte.
- **Termómetro:** marca `Sensor Clinic` y laboratorio `Jayor` (código de proveedor JAYOR). Confirmar en la caja.

## Fotos pendientes

Ninguna de las tres altas nuevas tiene foto en `public/catalogo-propia/`:

- Panotos-S jarabe 100 ml (`4104480412103`)
- Sinuberase C/48 (`7501159580014`)
- Termómetro Sensor Clinic (`7506022311924`)

Buscar packshot (Nadro, Farmatodo, Farmacorp u otro) y copiar a `public/catalogo-propia/`. El SQL de foto va **después** del deploy.

## Después del SQL

1. Recargar Recibir en la tablet.
2. Debe aparecer el botón **Nadro 6092944756** (no pisa otros tickets vivos).
3. Escanear cada EAN → MMAA de la caja → Guardar renglón.
4. VERIFICACION (último select del SQL): 6 renglones, 3 con `ALTA NUEVA`.
