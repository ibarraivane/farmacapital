# Pasadores Elva — alta mostrador 2026-12-16

El EAN `7508304330104` no estaba en catálogo. En el POS no sale al buscar «pasadores» ni al escanear.

## Orden

El alta ya quedó en la base el 16-dic-2026: producto `20704`, SKU `FC-4330104`, stock 5. El SQL es idempotente si hay que volver a correrlo.

1. Recargar el POS y buscar `pasadores` o escanear `7508304330104`.
2. Si no aparece, pegar en Supabase → SQL Editor → Run: `patch_alta_pasadores_elva_7508304330104_SOLO_pegar_esto.sql`
3. Esperar deploy de `public/catalogo-propia/pasadores-elva-7508304330104.jpg`.
4. Pegar: `patch_fotos_pasadores_elva_7508304330104.sql`

Raw del alta (cuando ya esté en main):
https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_alta_pasadores_elva_7508304330104_SOLO_pegar_esto.sql

## Producto

| EAN | SKU | Nombre | Costo | PVP | Stock | Unidad |
|---|---|---|---|---|---|---|
| 7508304330104 | FC-4330104 | Pasadores Elva | **$12** | **$22** | 5 | 1 tarjeta |

- Marca **Elva**, según el frente de la tarjeta.
- El frente no dice cuántos pasadores trae: la presentación queda en `1 tarjeta`.
- Costo 12, precio 22 y 5 piezas salen del chat de mostrador del 16-dic-2026.
- Caducidad null: la tarjeta no trae fecha.
- No hay otros pasadores en el catálogo (ni Elva ni Jaloma). Lo más cercano en cabello son peines y la brocha para tinte.

## Foto

- `public/catalogo-propia/pasadores-elva-7508304330104.jpg` (foto del blister en mostrador)
