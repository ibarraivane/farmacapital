-- ============================================================================
-- FARMA CAPITAL — Alta Pasadores Elva (tarjeta)
-- EAN: 7508304330104 · SKU FC-4330104
--
-- No estaba en catálogo ni en Recibir. El POS no lo encuentra por nombre
-- ni por escaneo.
--
-- Ficha tomada de la tarjeta en mano (frente verde, marca ELVA):
--   nombre Pasadores Elva · marca Elva · presentación 1 tarjeta.
-- El frente no dice cuántos pasadores trae la tarjeta: no se inventa el conteo.
-- La foto muestra un blister con 6 tarjetas; el código de barras está en el
-- canto de la tarjeta verde. Se vende por tarjeta.
--
-- Chat mostrador 2026-12-16: costo 12 · PVP 22 · 5 piezas.
-- Caducidad null (la tarjeta no trae fecha).
--
-- SIN dollar-quote. Pegar TODO en Supabase → SQL Editor → Run.
-- Foto: el alta no pone imagen_url. Tras deploy →
--   sql/patch_fotos_pasadores_elva_7508304330104.sql
-- ============================================================================

begin;

create temp table _fc_elva (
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
  stock_inicial int not null,
  descripcion text not null
) on commit drop;

insert into _fc_elva values (
  '7508304330104',
  'FC-4330104',
  'Pasadores Elva',
  'Elva',
  '1 tarjeta',
  'Pasadores',
  'Cuidado personal',
  'Cabello',
  12.00,
  22.00,
  5,
  'Alta mostrador 2026-12-16 · EAN 7508304330104 · Pasadores Elva · 1 tarjeta · costo 12 · PVP 22 · 5 tarjetas en mano · sin caducidad · conteo de pasadores no visible en el frente'
);

-- El escaneo se resuelve UNA vez. Meter fc_buscar_producto_escaneo dentro del
-- WHERE de productos lo vuelve a correr por cada fila y el Editor corta a los 2 min.
create temp table _fc_elva_scan on commit drop as
select public.fc_buscar_producto_escaneo('7508304330104') as producto_id;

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
from _fc_elva t
where not exists (
  select 1 from public.productos p
  where p.sku = t.sku
     or p.sku = 'FC-ND-' || right(t.sku, 8)
     or p.codigo_barras = t.ean
)
and not exists (
  select 1 from _fc_elva_scan s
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
from _fc_elva t
where p.sku = t.sku
   or p.sku = 'FC-ND-' || right(t.sku, 8)
   or p.codigo_barras = t.ean;

-- Stock 5 vía lote (el trigger sincroniza productos.stock). Idempotente si ya hay piezas.
insert into public.lotes (
  producto_id, numero_lote, cantidad_inicial, cantidad_actual,
  fecha_caducidad, costo_unitario, fecha_recepcion, activo
)
select
  p.id,
  'MOSTRADOR-20261216',
  t.stock_inicial,
  t.stock_inicial,
  null,
  t.costo,
  current_date,
  true
from _fc_elva t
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
  'Entrada mostrador Pasadores Elva · 5 tarjetas · sin ticket · costo 12 · PVP 22',
  '20261216-PASADORES-ELVA'
from _fc_elva t
join public.productos p
  on p.sku in (t.sku, 'FC-ND-' || right(t.sku, 8))
  or p.codigo_barras = t.ean
where exists (
  select 1 from public.lotes l
  where l.producto_id = p.id
    and l.numero_lote = 'MOSTRADOR-20261216'
    and coalesce(l.activo, true)
)
and not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = p.id
    and m.referencia = '20261216-PASADORES-ELVA'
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
  public.fc_buscar_producto_escaneo('7508304330104') as escaneo_id,
  l.numero_lote,
  l.fecha_caducidad,
  l.cantidad_actual
from public.productos p
left join public.lotes l
  on l.producto_id = p.id and coalesce(l.activo, true) = true
where p.codigo_barras = '7508304330104'
   or p.sku in ('FC-4330104', 'FC-ND-4330104')
order by p.id desc, l.id desc;
