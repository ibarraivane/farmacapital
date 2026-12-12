-- ============================================================================
-- FARMA CAPITAL — Entrada Gerber Etapa 2 (Raquel / mostrador)
-- 2026-12-11 · WhatsApp fotos + qty + cad mes/año
--
-- Los 7 EANs YA existen (Exprezo / catálogo). Este SQL:
--   1) Completa ficha (marca Gerber, presentación 113 g) sin pisar PVP/costo.
--   2) Da entrada de stock con NUEVO lote por caducidad (fin de mes).
--
-- Cantidades (Durazno solo una vez; sale en 2 capturas):
--   7506475102537 pollo+verduras+arroz · 5 · Cad Nov/2028
--   7506475102520 res+verduras+arroz   · 5 · Cad Nov/2028
--   7506475102421 manzana              · 4 · Cad Oct/2028
--   7506475102452 pera                 · 4 · Cad Oct/2028
--   7506475102490 frutas mixtas        · 4 · Cad Oct/2028
--   7506475102476 durazno              · 4 · Cad Sep/2028
--   7506475102469 mango                · 4 · Cad Ago/2028
--
-- SIN bloques dollar-quote. Pegar TODO en Supabase → SQL Editor → Run.
-- Idempotente: mismo numero_lote / referencia no duplica.
-- ============================================================================

begin;

create temp table _fc_gerber_raquel (
  ean text primary key,
  sku text not null,
  nombre text not null,
  presentacion text not null,
  forma text not null,
  categoria text not null,
  subcategoria text not null,
  qty int not null,
  caducidad date not null,
  numero_lote text not null,
  foto_url text not null
) on commit drop;

insert into _fc_gerber_raquel values
  (
    '7506475102537',
    'FC-75102537',
    'Gerber Etapa 2 verduras, pollo y arroz',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    5,
    '2028-11-30',
    'RAQUEL-20261211-75102537',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa-2-pollo-verduras-y-arroz-7506475102537.jpg'
  ),
  (
    '7506475102520',
    'FC-75102520',
    'Gerber Etapa 2 verduras, res y arroz',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    5,
    '2028-11-30',
    'RAQUEL-20261211-75102520',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa-2-res-verduras-y-arroz-7506475102520.jpg'
  ),
  (
    '7506475102421',
    'FC-75102421',
    'Gerber Etapa 2 manzana',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    4,
    '2028-10-31',
    'RAQUEL-20261211-75102421',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-manzana-100g.jpg'
  ),
  (
    '7506475102452',
    'FC-75102452',
    'Gerber Etapa 2 pera',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    4,
    '2028-10-31',
    'RAQUEL-20261211-75102452',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-pera-100g.jpg'
  ),
  (
    '7506475102490',
    'FC-75102490',
    'Gerber Etapa 2 Frutas Mixtas',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    4,
    '2028-10-31',
    'RAQUEL-20261211-75102490',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-frutas-mixtas-100g.jpg'
  ),
  (
    '7506475102476',
    'FC-75102476',
    'Gerber Etapa 2 durazno',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    4,
    '2028-09-30',
    'RAQUEL-20261211-75102476',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa-2-durazno-7506475102476.jpg'
  ),
  (
    '7506475102469',
    'FC-75102469',
    'Gerber Etapa 2 mango',
    '113 g',
    'Papilla',
    'Bebés',
    'Papilla',
    4,
    '2028-08-31',
    'RAQUEL-20261211-75102469',
    'https://www.farmacapital.mx/catalogo-propia/gerber-etapa-2-mango-7506475102469.jpg'
  );

-- Alta solo si faltara (hoy ya están).
insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when exists (
      select 1 from public.productos p
      where p.sku = t.sku
        and coalesce(p.codigo_barras, '') is distinct from t.ean
    ) then 'FC-ND-' || right(t.sku, 8)
    else t.sku
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  'marca',
  'Entrada mostrador Raquel 2026-12-11 · Gerber Etapa 2 · cad de tapa',
  10.68,
  14.00,
  0,
  2,
  true,
  false,
  'Gerber',
  t.presentacion,
  t.forma,
  t.foto_url,
  t.foto_url
from _fc_gerber_raquel t
where not exists (
  select 1 from public.productos p
  where p.sku = t.sku
     or p.sku = 'FC-ND-' || right(t.sku, 8)
     or p.codigo_barras = t.ean
     or public.fc_buscar_producto_escaneo(t.ean) is not null
);

-- Completar ficha sin pisar PVP/costo ya puestos.
update public.productos p
set
  nombre = case
    when p.nombre ilike '%100 g%' then t.nombre
    when length(trim(coalesce(p.nombre, ''))) < 8 then t.nombre
    when p.nombre ilike '%comida casera%' then t.nombre
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), 'Gerber'),
  presentacion = case
    when coalesce(nullif(trim(p.presentacion), ''), '') in ('', '100 g', 'Frasco 100 g')
      then t.presentacion
    else p.presentacion
  end,
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  categoria = coalesce(nullif(trim(p.categoria), ''), t.categoria),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  tipo = coalesce(nullif(trim(p.tipo), ''), 'marca'),
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean),
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.foto_url),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.foto_url),
  activo = true,
  requiere_receta = false
from _fc_gerber_raquel t
where p.sku = t.sku
   or p.sku = 'FC-ND-' || right(t.sku, 8)
   or p.codigo_barras = t.ean;

-- Nuevo lote por caducidad (trigger sync a productos.stock).
insert into public.lotes (
  producto_id, numero_lote, cantidad_inicial, cantidad_actual,
  fecha_caducidad, costo_unitario, fecha_recepcion, activo
)
select
  p.id,
  t.numero_lote,
  t.qty,
  t.qty,
  t.caducidad,
  nullif(p.costo, 0),
  current_date,
  true
from _fc_gerber_raquel t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
where not exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and l.numero_lote = t.numero_lote
    and coalesce(l.activo, true)
);

insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, referencia)
select
  p.id,
  'entrada',
  t.qty,
  'Entrada mostrador Raquel Gerber Etapa 2 · '
    || t.qty::text || ' pzs · cad '
    || to_char(t.caducidad, 'MM/YYYY'),
  '20261211-RAQUEL-GERBER'
from _fc_gerber_raquel t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
where exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and l.numero_lote = t.numero_lote
    and coalesce(l.activo, true)
)
and not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = p.id
    and m.referencia = '20261211-RAQUEL-GERBER'
);

commit;

-- VERIFICACION (temp ya dropeada; filtra por EAN / lote Raquel)
select
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.marca,
  p.presentacion,
  p.precio,
  p.stock,
  l.numero_lote,
  l.fecha_caducidad,
  l.cantidad_actual as qty_lote
from public.productos p
left join public.lotes l
  on l.producto_id = p.id
 and l.numero_lote like 'RAQUEL-20261211-%'
 and coalesce(l.activo, true)
where p.codigo_barras in (
  '7506475102537',
  '7506475102520',
  '7506475102421',
  '7506475102452',
  '7506475102490',
  '7506475102476',
  '7506475102469'
)
order by p.codigo_barras;
