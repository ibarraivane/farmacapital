-- ============================================================================
-- FARMA CAPITAL — Alta Sico Play Clásico Amor (caja con 3)
-- EAN: 7506460101453 · SKU FC-60101453
--
-- No estaba en catálogo. El POS no lo encuentra por escaneo.
-- Nadro no devolvió ficha (búsqueda vacía / 429). Nombre y rubro salen de
-- la caja en mano y de fichas Benavides / San Juditas / Boners.
--
-- Caja: Durex Sico Play Clásico Amor · condones de hule látex natural
--   lubricados · ancho 52 mm · grosor regular · contenido 3.
-- Chat mostrador 2026-12-25: 10 piezas · costo 10 · PVP 31.50
-- Lote de la caja fotografiada: MK69063301 · CAD 05/28 → 2028-05-31
--
-- SIN dollar-quote. Pegar TODO en Supabase → SQL Editor → Run.
-- Foto: el alta no pone imagen_url. Tras deploy →
--   sql/patch_fotos_sico_play_clasico_amor_7506460101453.sql
-- ============================================================================

begin;

create temp table _fc_sico_clasico (
  ean text primary key,
  sku text not null,
  nombre text not null,
  marca text not null,
  laboratorio text not null,
  presentacion text not null,
  forma text not null,
  categoria text not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  stock_inicial int not null,
  numero_lote text not null,
  fecha_caducidad date not null,
  descripcion text not null
) on commit drop;

insert into _fc_sico_clasico values (
  '7506460101453',
  'FC-60101453',
  'Sico Play Clásico Amor',
  'Sico',
  'Sico',
  'Caja con 3',
  'Preservativo',
  'Salud sexual',
  10.00,
  31.50,
  10,
  'MK69063301',
  '2028-05-31',
  'Alta mostrador 2026-12-25 · EAN 7506460101453 · Durex Sico Play Clásico Amor · condones de hule látex natural lubricados · caja con 3 · ancho 52 mm · grosor regular · 10 pzs · costo 10 · PVP 31.50 · lote MK69063301 · CAD 05/28'
);

-- El escaneo se resuelve UNA vez. Meter fc_buscar_producto_escaneo dentro del
-- WHERE de productos lo vuelve a correr por cada fila y el Editor corta a los 2 min.
create temp table _fc_sico_clasico_scan on commit drop as
select public.fc_buscar_producto_escaneo('7506460101453') as producto_id;

insert into public.productos (
  nombre, sku, codigo_barras, categoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, laboratorio, presentacion, forma_farmaceutica,
  bajo_pedido, visible_tienda, manual_price_override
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
  'marca',
  t.descripcion,
  t.costo,
  t.precio,
  0,
  2,
  true,
  false,
  t.marca,
  t.laboratorio,
  t.presentacion,
  t.forma,
  false,
  true,
  true
from _fc_sico_clasico t
where not exists (
  select 1 from public.productos p
  where p.sku = t.sku
     or p.sku = 'FC-ND-' || right(t.sku, 8)
     or p.codigo_barras = t.ean
)
and not exists (
  select 1 from _fc_sico_clasico_scan s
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
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), t.laboratorio),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  categoria = coalesce(nullif(trim(p.categoria), ''), t.categoria),
  tipo = coalesce(nullif(trim(p.tipo), ''), 'marca'),
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean),
  costo = coalesce(p.costo, t.costo),
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end,
  manual_price_override = case
    when coalesce(p.precio, 0) <= 0 then true
    else p.manual_price_override
  end,
  descripcion = coalesce(nullif(trim(p.descripcion), ''), t.descripcion),
  activo = true,
  requiere_receta = false,
  bajo_pedido = false,
  visible_tienda = true
from _fc_sico_clasico t
where p.sku = t.sku
   or p.sku = 'FC-ND-' || right(t.sku, 8)
   or p.codigo_barras = t.ean
   or p.id = (select s.producto_id from _fc_sico_clasico_scan s);

-- Stock 10 vía lote (el trigger sincroniza productos.stock). Idempotente si ya hay piezas.
insert into public.lotes (
  producto_id, numero_lote, cantidad_inicial, cantidad_actual,
  fecha_caducidad, costo_unitario, fecha_recepcion, activo
)
select
  p.id,
  t.numero_lote,
  t.stock_inicial,
  t.stock_inicial,
  t.fecha_caducidad,
  t.costo,
  current_date,
  true
from _fc_sico_clasico t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
  or p.id = (select s.producto_id from _fc_sico_clasico_scan s)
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
  'Entrada mostrador Sico Play Clásico Amor · 10 pzs · sin ticket · costo 10 · PVP 31.50 · lote MK69063301 · CAD 05/28',
  '20261225-SICO-PLAY-CLASICO-AMOR'
from _fc_sico_clasico t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
  or p.id = (select s.producto_id from _fc_sico_clasico_scan s)
where exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and l.numero_lote = t.numero_lote
    and coalesce(l.activo, true)
)
and not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = p.id
    and m.referencia = '20261225-SICO-PLAY-CLASICO-AMOR'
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
  p.costo,
  p.precio,
  p.stock,
  p.activo,
  p.bajo_pedido,
  p.manual_price_override,
  public.fc_buscar_producto_escaneo('7506460101453') as escaneo_id,
  l.numero_lote,
  l.fecha_caducidad,
  l.cantidad_actual
from public.productos p
left join public.lotes l
  on l.producto_id = p.id and coalesce(l.activo, true) = true
where p.codigo_barras = '7506460101453'
   or p.sku in ('FC-60101453', 'FC-ND-60101453')
order by p.id desc, l.id desc;
