# Tickets 26-dic-2026 — pegar en Supabase

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_tickets_2612_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION (4 filas en `borrador`):

| Proveedor | Folio | Piezas | Total |
|---|---|---|---|
| Farmalive | `13306` | 30 | $2,938.06 |
| Sahuayo | `321320` | 1 | $249.98 |
| Dulcería La Victoria | `T260644945` | 1 | $346.62 |
| HS Comercial | `T660743255` | 140 | $144.20 |

4. Tablet: Recibir → recargar → las 4 tarjetas

## Notas

- **Farmalive 13306:** dos fotos del mismo ticket. 17 artículos, 30 piezas. Costo = precio de renglón ya con descuento. Altas: Tesacof infantil, Bisolsek, Bicoestol limón, Vick VapoSports, Nestum trigo con miel, NAN 1 Optimal Pro 2-pack. El NAN se recibe como el paquete de 2 latas, no como lata suelta.
- **Sahuayo 321320:** Huggies Supreme etapa 4, 1 bolsa. El papel no trae EAN; se usa `7501943441767` de la caja, igual que tickets anteriores.
- **Dulcería La Victoria T260644945:** el ticket imprime DULCERIA LA FAMOSA. Es Turin Conejo a granel. El papel nombra la clave de 1/2 kg y cobra 1.00 kg a $346.62. No trae EAN: no se inventa. Es otro producto que el conejo de 600 g. Si la bolsa trae código, mándalo. Si llegaron dos bolsas de 500 g, avisa.
- **HS Comercial T660743255:** el ticket imprime MAYORISTA DE DULCES IZTAPALAPA. El papel cuenta 3 bolsas. En Recibir se abren a pieza de mostrador: 2 bolsas × 20 paletas = 40, y 1 bolsa × 100 gomitas = 100. Escanear la bolsa (`7503030572002` y `759686651012`). Si Pica Fresa marca `759686001619`, es el mismo producto.
- Fotos de las altas nuevas: se ven en tienda después del deploy.
- MMAA de la caja. Caducidad null. El SQL no usa bloques dollar-quote ni inserta galería en el mismo Run.
