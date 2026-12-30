# Nadro 6093983604 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_nadro_6093983604_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (1 fila en `borrador`, 8 renglones, 8 sin confirmar):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Nadro | `6093983604` | 15 | $564.50 |

4. Tablet: Recibir → recargar → tarjeta **Nadro · 6093983604**

## Notas

- CFDI 29-dic-2026 · Chinampac · 8 renglones · subtotal $543.49 · IVA $21.01 · total $564.50.
- **Altas (stock 0):** pomada de árnica Químicos Cali 50 g (`7506246000185`) · celecoxib 200 mg C/10 Camber (`7506442703835`) · Nivea Creme lata 20 mL (`75000950`) · Nivea Men Creme lata 75 mL (`7501054526483`) · etoricoxib 120 mg C/7 AMSA (`7501349027930`) · etoricoxib 90 mg C/28 Camber (`7506442700582`). Fotos en `catalogo-propia/` (se ven tras el deploy).
- **Ya en catálogo:** etoricoxib 90 mg C/14 AMSA (id 909) · toallitas Escudo C/50 (id 426). No se cambia su precio publicado.
- `75000950` es un EAN-8 completo; así viene en la lata.
- La factura dice Amarox; la caja dice Camber. `marca` = Camber, `laboratorio` = Amarox.
- Celecoxib y etoricoxib nuevos van con `requiere_receta` (fracción 04 en la factura).
- Lotes de factura; Escudo no trae. Caducidad null: MMAA de la caja.
- Precio de alta = costo sin IVA + 60% (genérico) o + 25% (marca), redondeado hacia arriba.
