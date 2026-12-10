-- ============================================================================
-- FARMA CAPITAL — Alta Gerber Etapa 2 ciruela · EAN 7506475102483
-- Fecha: 2026-12-09
--
-- Papilla Gerber Etapa 2 (a partir de 6 meses) · Ciruela · Cont. Net. 100 g
-- Ficha: etiqueta física + packshot Tienda Scorpion (mismo EAN / línea).
--
-- 3 pzas en mano · costo $10.50 · PVP $14 (margen 25% s/venta · marca).
-- Sin MMAA legible en las fotos: lote S/L, caducidad NULL (no inventar).
--
-- SKU: FC-75102483 (últimos 8 del EAN).
-- Si ese SKU ya pertenece a otro EAN → FC-ND-75102483.
--
-- NO confundir con:
--   7506475102421 manzana · 7506475102452 pera · 7506475102469 mango
--   7506475102476 durazno · 7506475102490 frutas mixtas
--
-- Sin bloques dollar-quote. Pegar TODO en Supabase → SQL Editor → Run.
-- Foto: public/catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg
--       (queda viva en CDN tras el deploy de este PR).
-- ============================================================================

begin;

create temp table _fc_gerber_ciruela (
  ean text primary key,
  sku text not null,
  nombre text not null,
  marca text not null,
  presentacion text not null,
  forma text not null,
  categoria text not null,
  subcategoria text not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  qty integer not null,
  lote text not null,
  foto text not null,
  descripcion text not null
) on commit drop;

insert into _fc_gerber_ciruela values (
  '7506475102483',
  'FC-75102483',
  'Gerber Etapa 2 ciruela',
  'Gerber',
  '100 g',
  'Puré',
  'Bebés',
  'Papilla',
  10.50,
  14.00,
  3,
  'S/L',
  'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg',
  'Alta 2026-12-09 · EAN 7506475102483 · Gerber Nestlé · a partir de 6 meses · sin azúcar añadida · hierro y ácido fólico · 3 pzas · costo 10.50 · PVP 14 · lote S/L sin caducidad en foto'
);

-- Alta solo si no hay match por EAN / escaneo / SKU canónico.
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
        and coalesce(p.codigo_barras, '') <> t.ean
    ) then 'FC-ND-' || right(t.ean, 8)
    else t.sku
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  'marca',
  t.descripcion,
  t.costo,
  t.precio,
  0,
  1,
  true,
  false,
  t.marca,
  t.presentacion,
  t.forma,
  t.foto,
  t.foto
from _fc_gerber_ciruela t
where public.fc_buscar_producto_escaneo(t.ean) is null
  and not exists (
    select 1 from public.productos p
    where p.codigo_barras = t.ean
       or p.sku in (t.sku, 'FC-ND-' || right(t.ean, 8))
  );

-- Si ya existía (re-run): completar ficha hueca y fijar costo/PVP de esta compra.
update public.productos p
set
  activo = true,
  nombre = t.nombre,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  categoria = coalesce(nullif(trim(p.categoria), ''), t.categoria),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  tipo = 'marca',
  codigo_barras = t.ean,
  costo = t.costo,
  precio = t.precio,
  stock_minimo = greatest(coalesce(p.stock_minimo, 0), 1),
  descripcion = coalesce(nullif(trim(p.descripcion), ''), t.descripcion),
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.foto),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.foto)
from _fc_gerber_ciruela t
where p.codigo_barras = t.ean
   or p.sku in (t.sku, 'FC-ND-' || right(t.ean, 8));

-- Lote S/L: crear si no hay activo; si ya hay S/L, llevar a 3 (idempotente).
insert into public.lotes (
  producto_id, numero_lote, cantidad_inicial, cantidad_actual,
  fecha_caducidad, costo_unitario, fecha_recepcion, activo
)
select
  p.id,
  t.lote,
  t.qty,
  t.qty,
  null,
  t.costo,
  current_date,
  true
from _fc_gerber_ciruela t
join public.productos p
  on p.codigo_barras = t.ean
  or p.sku in (t.sku, 'FC-ND-' || right(t.ean, 8))
where not exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and coalesce(l.activo, true)
);

update public.lotes l
set
  cantidad_actual = t.qty,
  cantidad_inicial = greatest(coalesce(l.cantidad_inicial, 0), t.qty),
  costo_unitario = coalesce(l.costo_unitario, t.costo),
  activo = true
from _fc_gerber_ciruela t
join public.productos p
  on p.codigo_barras = t.ean
  or p.sku in (t.sku, 'FC-ND-' || right(t.ean, 8))
where l.producto_id = p.id
  and l.numero_lote = t.lote
  and coalesce(l.activo, true)
  and coalesce(l.cantidad_actual, 0) is distinct from t.qty;

-- Alinear productos.stock al sum de lotes activos.
update public.productos p
set stock = coalesce((
  select sum(l.cantidad_actual)::int
  from public.lotes l
  where l.producto_id = p.id
    and coalesce(l.activo, true)
), 0)
from _fc_gerber_ciruela t
where p.codigo_barras = t.ean
   or p.sku in (t.sku, 'FC-ND-' || right(t.ean, 8));

-- Movimiento de entrada solo la primera vez (sin duplicar en re-run).
insert into public.movimientos_inventario (
  producto_id, tipo, cantidad, motivo, referencia
)
select
  p.id,
  'entrada',
  t.qty,
  'Alta Gerber Etapa 2 ciruela 100 g · 3 pzas · costo 10.50 · PVP 14 · lote S/L sin caducidad en foto',
  '20261209-GERBER-CIRUELA'
from _fc_gerber_ciruela t
join public.productos p
  on p.codigo_barras = t.ean
  or p.sku in (t.sku, 'FC-ND-' || right(t.ean, 8))
where not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = p.id
    and m.referencia = '20261209-GERBER-CIRUELA'
);

commit;

-- VERIFICACION
select
  p.id,
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.marca,
  p.presentacion,
  p.categoria,
  p.subcategoria,
  p.costo,
  p.precio,
  round((p.precio - p.costo) / nullif(p.precio, 0) * 100, 1) as margen_pct,
  round((p.precio / nullif(p.costo, 0) - 1) * 100, 1) as recargo_pct,
  p.stock,
  left(coalesce(p.imagen_url, ''), 90) as imagen,
  l.numero_lote,
  l.fecha_caducidad,
  l.cantidad_actual as piezas_lote
from public.productos p
left join public.lotes l
  on l.producto_id = p.id
 and coalesce(l.activo, true)
where p.codigo_barras = '7506475102483'
   or p.sku in ('FC-75102483', 'FC-ND-75102483')
order by p.id, l.id;
