# Alta Gerber Etapa 2 ciruela — EAN `7506475102483`

Piezas en mostrador: **3** · costo **$10.50** · PVP **$14**.

## Qué hace

1. Da de alta `Gerber Etapa 2 ciruela` (SKU `FC-75102483`) si no existe.
2. Entra stock **3** con lote `S/L` y caducidad **null** (no había MMAA en las fotos).
3. Apunta `imagen_url` a `catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg` (packshot Scorpion; vive en CDN tras deploy).

## Estado

El alta **ya se corrió** en Supabase (producto id 20633, stock 3). El SQL sigue siendo idempotente por si hay que re-pegarlo.

## Cómo correrlo (si hace falta de nuevo)

1. Merge / deploy de este PR (para que la foto salga en `farmacapital.mx`).
2. Abre el Raw de **main**:
   - https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_alta_gerber_ciruela_7506475102483_SOLO_pegar_esto.sql
3. Supabase → SQL Editor → pega TODO → **Run**.
4. Tras deploy, opcional: `sql/patch_foto_gerber_ciruela_7506475102483.sql` (galería).
5. Recarga Inventario / POS y busca `ciruela` o escanea `7506475102483`.

## Verificación esperada

| Campo | Valor |
|---|---|
| SKU | `FC-75102483` |
| EAN | `7506475102483` |
| stock / piezas_lote | `3` |
| costo / precio | `10.50` / `14` |
| margen | `25%` s/venta |
| caducidad | `null` |

Si más adelante lees el MMAA de la tapa, ajusta el lote en Inventario (no inventar `0000`).
