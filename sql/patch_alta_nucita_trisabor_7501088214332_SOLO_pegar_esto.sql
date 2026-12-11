-- ============================================================================
-- FARMA CAPITAL — Alta Nucita Trisabor (pieza)
-- EAN caja exhibidor: 7501088214332 · SKU FC-08821433
--
-- Venta por pieza individual (tubito con palita), no la caja.
-- Caja en mano: 16 pzs · PVP $5 c/u · sin costo de compra (entrada mostrador).
-- Caducidad null (no legible en foto; MMAA de la caja si aparece después).
--
-- Ficha: Nutresa / Nucita · dulce cremoso chocolate, vainilla y fresa · 14 g/pza
-- Cont. neto caja 224 g · 16 piezas.
--
-- SIN do $$. Pegar TODO en Supabase → SQL Editor → Run.
-- Foto CDN inmediata; tras deploy → patch_fotos_nucita_trisabor_7501088214332.sql
-- ============================================================================

begin;

create temp table _fc_nucita (
  ean text primary key,
  sku text not null,
  nombre text not null,
  marca text not null,
  presentacion text not null,
  forma text not null,
  categoria text not null,
  subcategoria text not null,
  precio numeric(12,2) not null,
  stock_inicial int not null,
  foto_url text not null,
  descripcion text not null
) on commit drop;

insert into _fc_nucita values (
  '7501088214332',
  'FC-08821433',
  'Nucita Trisabor',
  'Nucita',
  '1 pieza · 14 g',
  'Dulce',
  'Impulso',
  'Dulces',
  5.00,
  16,
  'https://shop.nutresausa.com/cdn/shop/files/CopyofMain_Mesadetrabajo1_1200x1200.png?v=1749594546',
  'Alta mostrador 2026-12-11 · EAN caja 7501088214332 · Nutresa Nucita Trisabor dulce cremoso chocolate/vainilla/fresa · venta por pieza · 16 pzs en mano · PVP 5 · sin costo'
);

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
  t.descripcion,
  null,
  t.precio,
  0,
  2,
  true,
  false,
  t.marca,
  t.presentacion,
  t.forma,
  t.foto_url,
  t.foto_url
from _fc_nucita t
where not exists (
  select 1 from public.productos p
  where p.sku = t.sku
     or p.sku = 'FC-ND-' || right(t.sku, 8)
     or p.codigo_barras = t.ean
     or public.fc_buscar_producto_escaneo(t.ean) is not null
);

-- Si ya existía sin ficha/precio: completar sin pisar PVP ya puesto.
update public.productos p
set
  nombre = case
    when length(trim(coalesce(p.nombre, ''))) < 6 then t.nombre
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  categoria = coalesce(nullif(trim(p.categoria), ''), t.categoria),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  tipo = coalesce(nullif(trim(p.tipo), ''), 'marca'),
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean),
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end,
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.foto_url),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.foto_url),
  descripcion = coalesce(nullif(trim(p.descripcion), ''), t.descripcion),
  activo = true,
  requiere_receta = false
from _fc_nucita t
where p.sku = t.sku
   or p.sku = 'FC-ND-' || right(t.sku, 8)
   or p.codigo_barras = t.ean;

-- Stock 16 vía lote (trigger sync a productos.stock). Idempotente si ya hay piezas.
insert into public.lotes (
  producto_id, numero_lote, cantidad_inicial, cantidad_actual,
  fecha_caducidad, costo_unitario, fecha_recepcion, activo
)
select
  p.id,
  'MOSTRADOR-20261211',
  t.stock_inicial,
  t.stock_inicial,
  null,
  null,
  current_date,
  true
from _fc_nucita t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
where (
  select coalesce(sum(l.cantidad_actual), 0)
  from public.lotes l
  where l.producto_id = p.id and coalesce(l.activo, true)
) = 0;

insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, referencia)
select
  p.id,
  'entrada',
  t.stock_inicial,
  'Entrada mostrador Nucita Trisabor · 16 pzs · sin ticket · PVP 5',
  '20261211-NUCITA-TRISABOR'
from _fc_nucita t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
where exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and l.numero_lote = 'MOSTRADOR-20261211'
    and coalesce(l.activo, true)
)
and not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = p.id
    and m.referencia = '20261211-NUCITA-TRISABOR'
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
  p.forma_farmaceutica,
  p.categoria,
  p.subcategoria,
  p.costo,
  p.precio,
  p.stock,
  p.activo,
  left(p.imagen_url, 80) as foto,
  l.numero_lote,
  l.fecha_caducidad,
  l.cantidad_actual
from public.productos p
left join public.lotes l
  on l.producto_id = p.id and coalesce(l.activo, true) = true
where p.codigo_barras = '7501088214332'
   or p.sku in ('FC-08821433', 'FC-ND-08821433')
order by p.id desc, l.id desc;
