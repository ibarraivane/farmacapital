# Reglas de negocio (resumen)

Fuente completa: carpeta `reglas/` de este paquete (= `.cursor/rules/` del repo). Si hay conflicto, gana el archivo de `reglas/`.

## 1. Margen ≠ recargo

- Recargo / “súbele 30%” → `precio = costo × 1.30` (sobre costo).
- Margen 30% → `precio = costo / 0.70` (sobre venta).
- Alta Recibir / piso referencias: genérico **+60%** al costo · patente **+25%** al costo.
- Rappi / dashboard: márgenes sobre venta (pisos distintos; no los “corrijas” sin pedirlo).
- Helpers: `src/lib/margenMarkup.js`.

## 2. Tickets Recibir

- Merge a GitHub **no** crea la tarjeta. Hace falta **Run** del SQL en Supabase.
- SQL sin `$$` / dollar-quote; caducidad **null** (nunca `0000`); sin `producto_imagenes` en el mismo txn.
- Archivo `sql/patch_<proveedor>_<folio>_SOLO_pegar_esto.sql` + SQL en el chat.
- EAN fuera del ticket PDF/CSV: no suma stock (“No corresponde a este ticket”).

## 3. Alta si el EAN no existe

- No mandar solo a “Catálogo a mano”. Crear el producto.
- SKU: `FC-` + últimos 8 del EAN (`skuAltaRecepcion` en `src/lib/recepcionAlta.js`); choque → `FC-ND-…`; sin EAN usable → `FC-` + `Date.now()`.
- Stock 0 hasta Recibir. Ficha completa + foto.

## 4. Ficha partida (mostrador)

| Columna | Va | No va |
|---|---|---|
| `nombre` | Cómo lo piden + dosis si distingue SKU | `C/24`, `40 ml`, código de ticket |
| `marca` | Marca real de caja | Casa Nadro (`LGEN`, `FRABEL`) |
| `presentacion` | Empaque / volumen | Nota de ticket |
| `principio_activo` | DCI | Dosis suelta sola |
| `concentracion` | `400 mg`, `FPS 50+` | Conteo de piezas |

Helpers: `src/lib/nombreMostrador.js` → `partirNombreMostrador` / `aplicarFichaMostrador`.

## 5. Ficha desde proveedor

- Nombre/marca/foto desde la página del mayorista (Nadro i22, Levic, etc.), **no** del PDF.
- Nadro: buen nombre en `metaTagDescription` / slug (`fichaCatalogoDesdeNadro`).
- Alta sin foto = incompleta.

## 6. Fotos

- Prohibido placeholder Fahorro («A» rosa) u otras cadenas.
- No hotlink `fahorro.com`. Copiar packshot real a `catalogo-propia/` o dejar vacío.
- Check: `esPlaceholderImagenCompetencia`.

## 7. Bajo pedido (`/conseguir`)

- `precio` = costo mayoreo + ganancia (+25% marca / +60% genérico) **o** `precio = 0` + CTA Ordenar/Cotizar.
- Prohibido pegar PVP Del Ahorro / Similares / Fahorro como `productos.precio`.

## 8. Recibir en tablet / pistola

- EAN no se queda en el recuadro: abre renglón al beep (~140 ms debounce).
- Safari/iPad: no `disabled` en el input con foco → usar `readOnly`; blur antes de cantidad/MMAA.
- `RecepcionModule` import estático en `InventarioHub` (no `lazy`).
- Un botón por ticket abierto; no auto-abrir un borrador tapando otros.

## 9. Tienda UI

- Inputs: clase `farmacapital-field-input` + fondo `#fff` + `colorScheme: "light"`.
- Bandas home/catálogo: tarjeta en hueco fijo **220px** + flechas (`RecompraStrip`); no quitar el wrapper.

## 10. Producción

- `main` = única rama live. No pisar UI de piso con un main incompleto.
- Tras confirmar con el dueño: commit de ese trabajo + push (sin force a main).
