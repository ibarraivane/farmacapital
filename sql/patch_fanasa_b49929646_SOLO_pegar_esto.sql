-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Fanasa · folio B49929646 · 18-dic-2026 · $791.74 · 3 renglones / 9 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Foto Venlafaxina: public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Fanasa · folio B49929646 · factura 2026-12-18 04:14 · EFECTIVO · pedido 57700216
-- Cliente 483930 · entrega FarmaCapital La Capi Chinampac · brick 1008016
-- Costo = PRECIO FARMACIA unitario. Caducidad NO: MMAA de la caja.
-- Ya estaban: Histofil 4000 UI · Graneodin B Frambuesa.
-- Alta: Venlafaxina 75 mg LP AMSA C/20 (stock 0 hasta pistola).
-- EAN Graneodin en papel se lee mal (check digit); se usa 7501095409004 (RBH / catálogo).
-- SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_fn_b49929646 (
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
  receta boolean not null,
  ya boolean not null,
  imagen text
) on commit drop;

insert into _fc_fn_b49929646 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen
) values
  (1, '7501293201936', 'FC-93201936', 'Histofil 4000 UI', 'HISTOFIL COLECALCIFEROL 4000 UI 60 TAB', 1, 325.90, 408, 'marca', 'Medicamentos', 'Vitaminas', 'Tableta dispersable', 'Histofil', 'Productos Medix', 'Caja con frasco con 60 tabletas', 'Colecalciferol', '4000 UI', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/catalogo-web/20494/2d111259a5cf.webp'),
  (2, '7501095409004', 'FC-58715517', 'Graneodin B Frambuesa', 'GRANEODIN B FRAMBUESA BENZOCAINA 10 g 24 TAB', 2, 119.91, 151, 'marca', 'Respiratorio', 'Dolor de garganta', 'Pastillas', 'Graneodin', 'RB Health', 'Caja con 24 pastillas', 'Benzocaina', '10 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501095409004/1.webp'),
  (3, '7501349025530', 'FC-49025530', 'Venlafaxina 75 mg', 'VENLAFAXINA VENLAFAXINA 75 mg 20 CAP', 6, 37.67, 61, 'generico', 'Medicamentos', 'Sistema nervioso', 'Cápsula de liberación prolongada', 'AMSA', 'AMSA', 'Caja con 20 cápsulas', 'Venlafaxina', '75 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/venlafaxina-75mg-lp-20cap-7501349025530.jpg');

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (
      select 1 from public.productos p where p.sku = t.sku
    ) then t.sku
    when not exists (
      select 1 from public.productos p
      where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Fanasa B49929646 · 2026-12-18 · listo para pistola',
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
  t.laboratorio,
  t.imagen,
  t.imagen
from _fc_fn_b49929646 t
where not t.ya
  and public.fc_buscar_producto_escaneo(t.ean) is null
  and public.fc_buscar_producto_escaneo(t.sku) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from _fc_fn_b49929646 t
where p.id = public.fc_buscar_producto_escaneo(t.ean)
  and (
    p.costo is distinct from t.costo
    or coalesce(p.precio, 0) <= 0
  );

update public.productos p
set
  nombre = case
    when length(trim(coalesce(p.nombre, ''))) < 8 then t.nombre
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  principio_activo = coalesce(nullif(trim(p.principio_activo), ''), t.principio_activo),
  concentracion = coalesce(nullif(trim(p.concentracion), ''), t.concentracion),
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), t.laboratorio),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.imagen),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.imagen),
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from _fc_fn_b49929646 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Fanasa',
  'B49929646',
  '2026-12-18',
  791.74,
  'borrador',
  'Fanasa · folio B49929646 · pedido 57700216 · 18-dic-2026 · EFECTIVO · Chinampac · 3 renglones / 9 pzas · $791.74 · costo = precio farmacia · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'B49929646'
    and coalesce(proveedor, '') ilike '%fanasa%'
);

update public.recepciones
set
  total_ticket = 791.74,
  fecha = '2026-12-18',
  proveedor = 'Fanasa',
  notas = 'Fanasa · folio B49929646 · pedido 57700216 · 18-dic-2026 · EFECTIVO · Chinampac · 3 renglones / 9 pzas · $791.74 · costo = precio farmacia · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = 'B49929646'
  and coalesce(proveedor, '') ilike '%fanasa%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'B49929646'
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
from _fc_fn_b49929646 t
join public.recepciones r
  on r.folio = 'B49929646'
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

-- VERIFICACION
select
  r.proveedor,
  r.folio,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = 'B49929646'
  and coalesce(r.proveedor, '') ilike '%fanasa%'
group by r.id;

select
  i.codigo_escaneado as ean,
  left(i.nombre_snapshot, 48) as snap,
  i.cantidad,
  i.costo_estimado,
  case when i.pendiente_alta then 'ALTA NUEVA' else 'YA EXISTE' end as estado,
  p.sku,
  left(p.nombre, 40) as nombre_catalogo
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = 'B49929646'
  and coalesce(r.proveedor, '') ilike '%fanasa%'
order by i.id;
