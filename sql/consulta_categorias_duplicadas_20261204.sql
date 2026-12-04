-- SOLO LECTURA. No modifica nada. Pegar cada bloque por separado en Supabase SQL Editor.
-- Categorías duplicadas por acento, plural o variante (Bebés/Bebé/Bebes/Cuidado bebé,
-- Dermatología/Dermatologia, Botiquín/Botiquin, Dispositivo médico/Dispositivos).
-- La propuesta de unificación está en docs/propuesta_unificacion_categorias_20261204.md.
-- Clave de comparación: minúsculas, sin acentos, sin espacios repetidos.

-- ── 1. Todas las categorías: cuántos productos tiene cada una ───────────────
select
  categoria,
  count(*) filter (where coalesce(activo, true)) as activos,
  count(*) filter (where not coalesce(activo, true)) as inactivos,
  count(*) filter (where coalesce(activo, true) and coalesce(bajo_pedido, false)) as activos_bajo_pedido,
  count(*) as total
from productos
group by categoria
order by total desc, categoria;

-- ── 2. Grupos con más de una escritura (la misma clave, varias etiquetas) ───
with norm as (
  select
    id,
    activo,
    categoria,
    regexp_replace(
      lower(translate(btrim(coalesce(categoria, '')), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')),
      '\s+', ' ', 'g'
    ) as clave
  from productos
  where nullif(btrim(categoria), '') is not null
)
select
  clave,
  count(distinct categoria) as escrituras,
  array_agg(distinct categoria order by categoria) as etiquetas,
  count(*) filter (where coalesce(activo, true)) as activos,
  count(*) as total
from norm
group by clave
having count(distinct categoria) > 1
order by total desc;

-- ── 3. Familias afines con claves distintas (hay que decidirlas a mano) ─────
-- Bebés/Bebé/Bebes/Cuidado bebé y Dispositivo médico/Dispositivos/Dispositivo.
with norm as (
  select
    id,
    activo,
    categoria,
    regexp_replace(
      lower(translate(btrim(coalesce(categoria, '')), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')),
      '\s+', ' ', 'g'
    ) as clave
  from productos
  where nullif(btrim(categoria), '') is not null
)
select
  case
    when clave ~ '(^|[^a-z])(bebe|bebes)([^a-z]|$)' then 'Familia bebé'
    when clave ~ '^dispositivo' then 'Familia dispositivos'
    when clave ~ '^(botiquin|curacion|material de curacion|hospitalario)$' then 'Familia botiquín / curación'
    when clave ~ '^dermato' then 'Familia dermatología'
    when clave ~ '^(medicamento|medicamentos|medicamentos otc)$' then 'Familia medicamentos genérica'
  end as familia,
  categoria,
  count(*) filter (where coalesce(activo, true)) as activos,
  count(*) as total
from norm
where clave ~ '(^|[^a-z])(bebe|bebes)([^a-z]|$)'
   or clave ~ '^dispositivo'
   or clave ~ '^(botiquin|curacion|material de curacion|hospitalario)$'
   or clave ~ '^dermato'
   or clave ~ '^(medicamento|medicamentos|medicamentos otc)$'
group by 1, 2
order by 1, total desc;

-- ── 4. Categorías que la tienda/POS no reconocen como canónicas ─────────────
-- Lista canónica: src/constants/categoriasProducto.js (CATEGORIAS_PRODUCTO).
-- Aquí aparecen las que NO coinciden con ninguna (ni normalizadas) para decidir
-- si se agregan a la lista o se mueven.
with canon(nombre) as (
  values ('Analgésico'), ('Antiinflamatorio'), ('Antibiótico'), ('Gastro'), ('Diabetes'),
         ('Hipertensión'), ('Alergia'), ('Vitaminas'), ('Suplemento'), ('Herbolario'),
         ('Hidratación'), ('Cardiovascular'), ('Hormonales'), ('Respiratorio'),
         ('Dispositivo médico'), ('Botiquín'), ('Higiene'), ('Bebidas'), ('Básicos'),
         ('Abarrotes'), ('Minisuper'), ('Cuidado personal'), ('Otro')
)
select
  p.categoria,
  count(*) filter (where coalesce(p.activo, true)) as activos,
  count(*) as total
from productos p
where nullif(btrim(p.categoria), '') is not null
  and not exists (select 1 from canon c where c.nombre = p.categoria)
group by p.categoria
order by total desc;

-- ── 5. Lo mismo en subcategoria (misma clave, distintas escrituras) ─────────
with norm as (
  select
    activo,
    subcategoria,
    regexp_replace(
      lower(translate(btrim(coalesce(subcategoria, '')), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')),
      '\s+', ' ', 'g'
    ) as clave
  from productos
  where nullif(btrim(subcategoria), '') is not null
)
select
  clave,
  array_agg(distinct subcategoria order by subcategoria) as etiquetas,
  count(*) filter (where coalesce(activo, true)) as activos,
  count(*) as total
from norm
group by clave
having count(distinct subcategoria) > 1
order by total desc;

-- ── 6. Dónde más vive una columna de categoría (otras tablas a revisar) ─────
select table_name, column_name
from information_schema.columns
where table_schema = 'public'
  and column_name ilike '%categor%'
order by table_name, column_name;

-- ── 7. Cuántos productos activos cambiarían con la propuesta (variante → canónica) ─
-- Mapa de la propuesta; la columna `decidir` marca lo que falta confirmar.
with mapa(variante, canonica, decidir) as (
  values
    ('Dermatologia',      'Dermatología',       false),
    ('Botiquin',          'Botiquín',           false),
    ('Curación',          'Botiquín',           true),
    ('Dispositivos',      'Dispositivo médico', false),
    ('Dispositivo',       'Dispositivo médico', false),
    ('Bebé',              'Bebés',              true),
    ('Bebe',              'Bebés',              true),
    ('Bebes',             'Bebés',              true),
    ('Cuidado bebé',      'Bebés',              true)
)
select
  m.variante,
  m.canonica,
  m.decidir,
  count(p.id) filter (where coalesce(p.activo, true)) as activos_afectados,
  count(p.id) as total_afectados
from mapa m
left join productos p on p.categoria = m.variante
group by m.variante, m.canonica, m.decidir
order by m.canonica, m.variante;
