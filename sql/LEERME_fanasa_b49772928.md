# Fanasa folio B49772928 · 03-dic-2026 · $1,225.05

Factura Fanasa (FARMACAPITAL LA CAPI). Efectivo. Stock **0** hasta pistola + MMAA de la caja.

## Renglones

| EAN | Nombre mostrador | Marca | Qty | Costo (precio farmacia) | PVP (+25%) |
|---|---|---|---|---|---|
| `7350012553791` ⚠️ | Protectis gotas con vitamina D (5 ml) | BioGaia | 1 | $463.39 | $580 |
| `7350012550936` ⚠️ | Protectis probióticos 450 mg (10 tabs) | BioGaia | 1 | $318.07 | $398 |
| `7501289514460` | Indaflex 2.5 % (crema 40 g) | Indaflex / Andrómaco | 1 | $318.56 | $399 |

Total de renglones: $463.39 + $318.07 + $318.56 = $1,100.02 + IVA 16 % sobre gravados ($125.03) = **$1,225.05**.

## Verificar antes de Run (⚠️)

1. **EAN de los dos BioGaia.** En la foto el código no se lee con certeza. Los EAN que se usaron son los de las fichas de Farmacorp y Clínica Médica Elohim, cuyo empaque coincide con el de la factura. Compara el código de barras de la caja con el del SQL. Si no coincide, cambia el literal en las líneas 1 y 2 del `VALUES` y en los `sku` (últimos 8 dígitos).
2. **Indaflex: receta.** Farmapremier dice "Requiere receta: No". La leyenda de Andrómaco dice "Su venta requiere receta médica". Se dejó `requiere_receta = true` por precaución. Corrige en la ficha si la política de la tienda es distinta.
3. **Indaflex: concentración.** La factura imprime `0.025 %`. La ficha del laboratorio dice 2.5 g/100 g, así que el nombre usa `2.5 %`.

## Qué pegar en Supabase

1. `sql/patch_fanasa_b49772928_SOLO_pegar_esto.sql` (altas + cola Recibir borrador).
2. Tras el deploy de Vercel: `sql/patch_fotos_fanasa_b49772928.sql`.

Fotos en `public/catalogo-propia/`:
- `biogaia-protectis-gotas-vitd-5ml-7350012553791.jpg`
- `biogaia-protectis-tabletas-450mg-10-7350012550936.jpg` (se recortó la marca de agua del proveedor)
- `indaflex-2.5-crema-40g-7501289514460.jpg`

Después de Recibir: recargar la pantalla, buscar el botón **Fanasa · B49772928** y escanear cada EAN → MMAA → Guardar renglón.
