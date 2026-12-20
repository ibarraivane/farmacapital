-- ============================================================================
-- FARMA CAPITAL — Alta agua Bonafont natural 500 ml
-- UPC botella: 758104007516 · EAN-13 equivalente: 0758104007516
-- SKU FC-04007516
--
-- No estaba en catálogo. El POS no lo encuentra por nombre ni por escaneo.
--
-- Ficha de la botella en mano (etiqueta trasera, foto mostrador 2026-12-19):
--   Bonafont · agua natural · Cont. Neto 500 ml · Hecho en México.
--   Marca Bonafont (Danone). No se usa el código de barras como nombre.
--
-- Chat mostrador 2026-12-19: costo 5 · PVP 10 · 9 piezas.
-- Caducidad null (la foto no muestra fecha; MMAA de la botella si aparece).
--
-- SIN dollar-quote. Pegar TODO en Supabase → SQL Editor → Run.
-- Foto: el alta no pone imagen_url. Tras deploy →
--   sql/patch_fotos_bonafont_500ml_758104007516.sql
-- ============================================================================

begin;

create temp table _fc_bonafont (
  ean text primary key,
  ean13 text not null,
  sku text not null,
  nombre text not null,
  marca text not null,
  presentacion text not null,
  forma text not null,
  categoria text not null,
  subcategoria text not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  stock_inicial int not null,
  descripcion text not null
) on commit drop;

insert into _fc_bonafont values (
  '758104007516',
  '0758104007516',
  'FC-04007516',
  'Bonafont agua natural',
  'Bonafont',
  '500 ml',
  'Botella',
  'Bebidas',
  'Agua',
  5.00,
  10.00,
  9,
  'Alta mostrador 2026-12-19 · UPC 758104007516 · EAN 0758104007516 · Bonafont agua natural 500 ml · costo 5 · PVP 10 · 9 piezas en mano · sin caducidad en la foto'
);

-- El escaneo se resuelve UNA vez. Meter fc_buscar_producto_escaneo dentro del
-- WHERE de productos lo vuelve a correr por cada fila y el Editor corta a los 2 min.
create temp table _fc_bonafont_scan on commit drop as
select public.fc_buscar_producto_escaneo('758104007516') as producto_id;

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, bajo_pedido, visible_tienda
)
select
  t.nombre,
  case
    when exists (
      select 1 from public.productos p
      where p.sku = t.sku
        and coalesce(p.codigo_barras, '') is distinct from t.ean
        and coalesce(p.codigo_barras, '') is distinct from t.ean13
    ) then 'FC-ND-' || right(t.sku, 8)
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
  2,
  true,
  false,
  t.marca,
  t.presentacion,
  t.forma,
  false,
  true
from _fc_bonafont t
where not exists (
  select 1 from public.productos p
  where p.sku = t.sku
     or p.sku = 'FC-ND-' || right(t.sku, 8)
     or p.codigo_barras = t.ean
     or p.codigo_barras = t.ean13
)
and not exists (
  select 1 from _fc_bonafont_scan s
  where s.producto_id is not null
);

-- Si ya existía sin ficha o sin precio: completar sin pisar PVP ya puesto.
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
  costo = coalesce(p.costo, t.costo),
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end,
  descripcion = coalesce(nullif(trim(p.descripcion), ''), t.descripcion),
  activo = true,
  requiere_receta = false,
  bajo_pedido = false,
  visible_tienda = true
from _fc_bonafont t
where p.sku = t.sku
   or p.sku = 'FC-ND-' || right(t.sku, 8)
   or p.codigo_barras = t.ean
   or p.codigo_barras = t.ean13;

-- Stock 9 vía lote (el trigger sincroniza productos.stock). Idempotente si ya hay piezas.
insert into public.lotes (
  producto_id, numero_lote, cantidad_inicial, cantidad_actual,
  fecha_caducidad, costo_unitario, fecha_recepcion, activo
)
select
  p.id,
  'MOSTRADOR-20261219',
  t.stock_inicial,
  t.stock_inicial,
  null,
  t.costo,
  current_date,
  true
from _fc_bonafont t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
  or p.codigo_barras = t.ean13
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
  'Entrada mostrador Bonafont agua natural 500 ml · 9 piezas · sin ticket · costo 5 · PVP 10',
  '20261219-BONAFONT-500'
from _fc_bonafont t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
  or p.codigo_barras = t.ean13
where exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and l.numero_lote = 'MOSTRADOR-20261219'
    and coalesce(l.activo, true)
)
and not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = p.id
    and m.referencia = '20261219-BONAFONT-500'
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
  p.bajo_pedido,
  public.fc_buscar_producto_escaneo('758104007516') as escaneo_upc,
  public.fc_buscar_producto_escaneo('0758104007516') as escaneo_ean13,
  l.numero_lote,
  l.fecha_caducidad,
  l.cantidad_actual,
  l.costo_unitario
from public.productos p
left join public.lotes l
  on l.producto_id = p.id and coalesce(l.activo, true) = true
where p.codigo_barras in ('758104007516', '0758104007516')
   or p.sku in ('FC-04007516', 'FC-ND-04007516')
order by p.id desc, l.id desc;
