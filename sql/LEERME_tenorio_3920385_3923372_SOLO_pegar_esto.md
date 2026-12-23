# Tenorio 3920385 y 3923372 — pegar en Supabase

Facturas Farmacéuticos Tenorio. Cliente **20077**. El pedido de farmaterventas **#0563380** es la factura **3920385**.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_tenorio_3920385_3923372_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (2 filas en `borrador`):

| Folio | Fecha | Renglones | Piezas | Total cola |
|---|---|---|---|---|
| `3920385` | 11-dic-2026 | 14 | 25 | $2,019.75 |
| `3923372` | 14-dic-2026 | 11 | 39 | $1,083.05 |

4. Tablet: Recibir → recargar → las 2 tarjetas

El merge a GitHub no crea la cola. Hace falta este Run.

## 3920385

Factura subtotal **$2,019.75**. En cola **$2,019.75**, 14 renglones.

Racecadotrilo 100 mg cápsulas C/9 Maver, qty 1, importe $75.43. La clave de la factura se lee `7503045738410` y no pasa dígito verificador. El código de la caja es **`7503045798480`**.

Si 3920385 **ya se recibió**, no vuelvas a pegar este archivo. La caja faltante se encola con `sql/patch_tenorio_3920385_racecadotrilo_SOLO_pegar_esto.sql` (tarjeta `3920385-FALT`).

Lercanidipino C/10: la foto deja el último dígito dudoso (`…0265`, no pasa verificador). Se usó `7506412100268`, que imprimen BuscaMed y Emerita para Ultra 10 mg C/10. C/30: `7506412100275`.

Valproato: el portal dice laboratorio **Psicofarma** (gotas 40 ml y suspensión 100 ml).

## 3923372

Subtotal **$1,083.05** + IVA **$48.51** = **$1,131.56**. La cola usa el subtotal. IVA solo en torundas, hisopos, vaso y gasa. Costo = importe / cantidad, sin IVA.

Las dos líneas de dexametasona/neomicina dicen lo mismo en la factura. PVP $70 = frasco 5 ml, ya en catálogo (`7501349029712`). PVP $110 = frasco 10 ml (`7501349029668`).

## Fotos

Tras el deploy, pegar `sql/patch_fotos_tenorio_3920385_3923372.sql`. Solo llena `imagen_url` vacío.

Packshot pendiente (no bloquea Recibir):

- Candesartán 8 mg `7503049078793`
- Candesartán 16 mg `7503049078779`
- Lercanidipino C/10 `7506412100268`
- Lercanidipino C/30 `7506412100275`
- Racecadotrilo 100 mg `7503045798480`

Caducidad null: MMAA de la caja. Lote sí va cuando se lee en la factura. El de racecadotrilo no se lee: queda null. Sin bloques dollar-quote y sin `producto_imagenes` en el mismo Run.
