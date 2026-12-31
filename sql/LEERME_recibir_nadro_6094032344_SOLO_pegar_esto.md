# Nadro 6094032344 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6094032344_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`, 4 renglones, 4 sin confirmar):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Nadro | `6094032344` | 9 | $1,236.31 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6094032344**

## Notas

- CFDI 30-dic-2026 · Chinampac · 4 renglones · subtotal $1,214.90 · IVA $21.41 · total $1,236.31.
- IVA 16% solo en los tres geles. Tetralisal va a tasa 0.
- **Altas (stock 0):** Xtreme gel Professional 500 g (`7501199416878`, $38) · Xtreme gel Professional 100 g (`7501199416861`, $16). Fotos en `catalogo-propia/` (se ven tras el deploy).
- **Ya en catálogo:** Xtreme gel Professional 250 g (id 1409, precio publicado $31; costo baja a $19.89) · Tetralisal 300 mg (id 6917).
- Tetralisal estaba inactivo y con precio 0. El Run lo reactiva, marca receta (fracción 04), ficha Limeciclina 300 mg y publica $676 (costo $540.57 + 25%).
- Nadro llama al 100 g «transparente viaje». El tarro dice Xtreme Professional 100 g; así queda el nombre de mostrador.
- `marca` de los geles es Xtreme. HENKELCAP es la casa del mayorista.
- Lote de factura solo en Tetralisal: `4075`. La factura trae caducidad 01/2028; en Recibir queda null y se captura el MMAA de la caja.
- Precio de alta = costo sin IVA + 25% (marca), redondeado hacia arriba.
