# Propuesta: unificar categorías duplicadas (4 dic 2026)

Estado: **solo propuesta**. Este PR no cambia datos ni código de la app. Las consultas de lectura
están en `sql/consulta_categorias_duplicadas_20261204.sql`; los conteos reales los saca Iván al correrlas.

## Qué hay hoy

La revisión del buscador encontró categorías duplicadas por acento, plural o variante:

| Familia | Escrituras vistas | Qué dice el código |
|---|---|---|
| Bebé | `Bebés`, `Bebé`, `Bebes`, `Cuidado bebé` | `CATEGORIA_ALIAS` manda `bebes` y `bebe` a **Higiene**; `clasificarVitrina.js` trata `Bebés` como Higiene y cuidado personal (subsección «Bebé»). `Bebés` no está en `CATEGORIAS_PRODUCTO`. |
| Dermatología | `Dermatología`, `Dermatologia` | `clasificarVitrina.js` y `bajoPedido.js` usan `Dermatología`; **no está** en `CATEGORIAS_PRODUCTO`. Sin alias para la forma sin acento. |
| Botiquín | `Botiquín`, `Botiquin`, `Curación` | `Botiquín` es canónica; `botiquin` y `curacion` ya tienen alias. `clasificarVitrina.js` también reconoce `Curación`. |
| Dispositivos | `Dispositivo médico`, `Dispositivos`, `Dispositivo` | `Dispositivo médico` es canónica; `dispositivo` tiene alias, **`dispositivos` no**. |
| Medicamentos (genérica) | `Medicamentos`, `Medicamento`, `Medicamentos OTC` | `clasificarVitrina.js` las acepta como medicamento; no están en `CATEGORIAS_PRODUCTO`. Son un cubo, no una categoría clínica. |

La función `categoriaCanon()` ya unifica en pantalla lo que tiene alias; el problema es que
**la base sigue guardando las variantes**, y los filtros SQL, reportes y consultas (como la de
medicamentos sin sustancia) las ven como categorías distintas.

## Propuesta de valores canónicos

| Variante en la base | Canónica | Decisión |
|---|---|---|
| `Dermatologia` | `Dermatología` | Segura (solo acento). |
| `Botiquin` | `Botiquín` | Segura (solo acento). |
| `Dispositivos`, `Dispositivo` | `Dispositivo médico` | Segura (la lista canónica ya la usa). |
| `Curación` | `Botiquín` | A confirmar: hoy la vitrina las junta en «Botiquín y equipo médico», pero conviene ver cuántas hay. |
| `Bebé`, `Bebe`, `Bebes`, `Cuidado bebé` | `Bebés` | **A decidir** (ver abajo). |
| `Medicamentos`, `Medicamento`, `Medicamentos OTC` | sin cambio | No unificar a ciegas: reclasificar por ficha con las reglas de `inferirCategoriaCatalogo` (como `patch_categorias_inventario_completo_20260921.sql`). |

### Decisión pendiente: familia Bebé

Dos caminos, ambos consistentes con la vitrina (en los dos, la sección sigue siendo «Higiene y cuidado personal»):

1. **`Bebés` como categoría propia** (recomendado). `clasificarVitrina.js` ya la trata así, y permite
   filtrar por bebé en Inventario. Requiere en el front: agregar `Bebés` a `CATEGORIAS_PRODUCTO` y cambiar el alias
   `bebes`/`bebe` de `Higiene` a `Bebés`, y agregar el alias `cuidado bebe` (hoy no existe).
2. **Mandar todo a `Higiene`**, como ya hace `categoriaCanon()`. Cero cambios de front, pero se pierde la
   distinción de bebé en reportes y filtros.

## Plan de aplicación (cuando se decida; nada de esto corre en este PR)

1. Correr las consultas 1 a 7 y revisar los conteos, en especial la 7 (cuántos productos mueve cada variante).
2. **Front primero** (PR aparte): agregar `Dermatología` y, si se elige el camino 1, `Bebés` a `CATEGORIAS_PRODUCTO`;
   alias para `dermatologia`, `dispositivos`, `cuidado bebe`; tests de `categoriaCanon`. Así, mientras la base
   tenga variantes, la pantalla ya las muestra unificadas.
3. **Base de datos** (SQL aparte, idempotente, con respaldo de `id, categoria` antes del cambio): un `UPDATE`
   por variante con el mapa de arriba, solo sobre las filas que coinciden exactamente con la variante.
4. Probar primero en un branch de Supabase y comparar la consulta 1 antes y después.

### Cuidados al preparar el UPDATE

- `productos.busqueda_texto` incluye la categoría (parte 6) y la mantiene el trigger `trg_productos_busqueda_texto`.
  **No usar `disable trigger user` en este UPDATE**: dejaría el texto de búsqueda viejo. Dejar el trigger encendido
  (la tabla es chica; basta con un lock breve) o recalcular `busqueda_texto` al final.
- El POS carga cambios por `updated_at` (`empleado_listar_productos_pos_delta`). Si `productos.updated_at` se
  actualiza con el `UPDATE` (revisar si hay trigger), los dispositivos descargarán esas filas de nuevo: es lo
  esperado, pero conviene hacerlo fuera de horario.
- `subcategoria` no se toca en la primera pasada. La consulta 5 muestra si tiene duplicados propios.
- Otras tablas con una columna de categoría: la consulta 6 las lista antes de decidir si también hay que migrarlas.
- No tocar los productos de `bajo_pedido` sin revisar `src/lib/bajoPedido.js` (agrupa por categoría para la vitrina `/conseguir`).

## Fuera de alcance

- Cambiar datos en producción.
- Cambiar `CATEGORIAS_PRODUCTO`, `CATEGORIA_ALIAS` o `clasificarVitrina.js` (van en el PR de front del paso 2).
