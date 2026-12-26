-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tickets 27/28-nov-2026 → cola Recibir (borrador).
-- Nadro 6092813650 (27-nov, $66.54) · Fanasa B49726095 (28-nov, $243.38)
-- Merge a GitHub NO los crea. Sin dollar-quote. Sin producto_imagenes.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- Cada ticket es begin/commit independiente. Idempotente mientras siga en borrador.
-- Producto ya en catálogo: solo costo (y PVP si estaba en 0/1). No toca nombre ni marca.
-- =============================================================================

rollback;


-- ========== Nadro 6092813650 ==========
-- Nadro · folio 6092813650 · 2026-11-27 · total $66.54 · 1 renglón (3 pzas)
-- Lidocaina unguento 5% tubo 35 g ya en catálogo (FC-04908738): costo 22.18. PVP se queda.

begin;

create temp table _fc_nd6092813650 (
  linea integer primary key,
  ean text not null,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  tipo text not null,
  categoria text not null,
  subcategoria text,
  forma text,
  marca text,
  laboratorio text,
  presentacion text,
  principio_activo text,
  concentracion text,
  receta boolean not null
) on commit drop;

insert into _fc_nd6092813650 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta
) values
  (1, '7503004908738', 'FC-04908738', 'Lidocaina unguento 5% tubo 35 g', 'LIDOCAINA 5% UNG TB 35 G LGEN', 3, 22.18, 38, 'generico', 'Medicamentos', 'Dermatológico', 'Ungüento', null, null, 'Tubo 35 g', 'Lidocaína', '5%', false);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio
)
select
  t.nombre,
  case
    when exists (
      select 1 from public.productos p
      where p.sku = t.sku and coalesce(p.codigo_barras, '') <> t.ean
    ) then 'FC-ND-' || right(t.ean, 8)
    else t.sku
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Nadro 6092813650 · 2026-11-27 · listo para pistola',
  t.costo,
  t.precio,
  0,
  1,
  true,
  t.receta,
  t.marca,
  t.presentacion,
  t.forma,
  t.principio_activo,
  t.concentracion,
  t.laboratorio
from _fc_nd6092813650 t
where public.fc_buscar_producto_escaneo(t.ean) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 1 then t.precio
    else p.precio
  end
from _fc_nd6092813650 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6092813650',
  '2026-11-27',
  66.54,
  'borrador',
  'Factura Nadro 6092813650 · 27-nov-2026 · Lidocaina ungüento 5% · $66.54 · cola Recibir; stock al confirmar pistola + MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '6092813650' and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 66.54,
  fecha = '2026-11-27',
  proveedor = 'Nadro',
  notas = 'Factura Nadro 6092813650 · 27-nov-2026 · Lidocaina ungüento 5% · $66.54 · cola Recibir; stock al confirmar pistola + MMAA',
  updated_at = now()
where folio = '6092813650'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6092813650'
  and coalesce(r.proveedor, '') ilike '%nadro%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id,
  v.pid,
  t.ean,
  t.snap,
  t.qty,
  null,
  null,
  t.costo,
  (v.pid is null),
  'pdf',
  false,
  (
    v.pid is not null and exists (
      select 1 from public.lotes l
      where l.producto_id = v.pid
        and coalesce(l.activo, true)
        and coalesce(l.cantidad_actual, 0) > 0
    )
  ),
  null
from _fc_nd6092813650 t
join public.recepciones r
  on r.folio = '6092813650'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

select
  i.id,
  i.codigo_escaneado as ean,
  left(i.nombre_snapshot, 48) as nombre,
  i.cantidad,
  i.costo_estimado,
  case when i.pendiente_alta then 'ALTA NUEVA' else 'YA EXISTE' end as estado,
  p.sku,
  left(p.nombre, 48) as nombre_catalogo
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = '6092813650' and coalesce(r.proveedor, '') ilike '%nadro%'
order by i.id;


-- ========== Fanasa B49726095 ==========
-- Fanasa · folio B49726095 · 2026-11-28 · total $243.38 · 1 renglón (2 pzas)
-- Contour Plus tiras reactivas 25 pzas ya en catálogo (FC-03770500): costo 121.69. PVP se queda.

begin;

create temp table _fc_fnb49726095 (
  linea integer primary key,
  ean text not null,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  tipo text not null,
  categoria text not null,
  subcategoria text,
  forma text,
  marca text,
  laboratorio text,
  presentacion text,
  principio_activo text,
  concentracion text,
  receta boolean not null
) on commit drop;

insert into _fc_fnb49726095 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta
) values
  (1, '5016003770500', 'FC-03770500', 'Contour Plus tiras reactivas', 'CONTOUR PLUS TIRAS REACTIVAS 25 PZA', 2, 121.69, 171, 'marca', 'Dispositivos', 'Diabetes', 'Tiras', 'Contour Plus', 'Ascensia', 'Caja con 25 tiras', null, null, false);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio
)
select
  t.nombre,
  case
    when exists (
      select 1 from public.productos p
      where p.sku = t.sku and coalesce(p.codigo_barras, '') <> t.ean
    ) then 'FC-ND-' || right(t.ean, 8)
    else t.sku
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Fanasa B49726095 · 2026-11-28 · listo para pistola',
  t.costo,
  t.precio,
  0,
  1,
  true,
  t.receta,
  t.marca,
  t.presentacion,
  t.forma,
  t.principio_activo,
  t.concentracion,
  t.laboratorio
from _fc_fnb49726095 t
where public.fc_buscar_producto_escaneo(t.ean) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 1 then t.precio
    else p.precio
  end
from _fc_fnb49726095 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Fanasa',
  'B49726095',
  '2026-11-28',
  243.38,
  'borrador',
  'Factura Fanasa B49726095 · pedido 57446169 · 28-nov-2026 · Contour Plus tiras · $243.38 · cola Recibir; stock al confirmar pistola + MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = 'B49726095' and coalesce(proveedor, '') ilike '%fanasa%'
);

update public.recepciones
set
  total_ticket = 243.38,
  fecha = '2026-11-28',
  proveedor = 'Fanasa',
  notas = 'Factura Fanasa B49726095 · pedido 57446169 · 28-nov-2026 · Contour Plus tiras · $243.38 · cola Recibir; stock al confirmar pistola + MMAA',
  updated_at = now()
where folio = 'B49726095'
  and coalesce(proveedor, '') ilike '%fanasa%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'B49726095'
  and coalesce(r.proveedor, '') ilike '%fanasa%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id,
  v.pid,
  t.ean,
  t.snap,
  t.qty,
  null,
  null,
  t.costo,
  (v.pid is null),
  'pdf',
  false,
  (
    v.pid is not null and exists (
      select 1 from public.lotes l
      where l.producto_id = v.pid
        and coalesce(l.activo, true)
        and coalesce(l.cantidad_actual, 0) > 0
    )
  ),
  null
from _fc_fnb49726095 t
join public.recepciones r
  on r.folio = 'B49726095'
 and coalesce(r.proveedor, '') ilike '%fanasa%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

select
  i.id,
  i.codigo_escaneado as ean,
  left(i.nombre_snapshot, 48) as nombre,
  i.cantidad,
  i.costo_estimado,
  case when i.pendiente_alta then 'ALTA NUEVA' else 'YA EXISTE' end as estado,
  p.sku,
  left(p.nombre, 48) as nombre_catalogo
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = 'B49726095' and coalesce(r.proveedor, '') ilike '%fanasa%'
order by i.id;

-- VERIFICACION FINAL: ambos folios en borrador
select folio, proveedor, fecha, total_ticket, estado
from public.recepciones
where folio in ('6092813650', 'B49726095')
order by fecha;
