-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6093937351 · 28-dic-2026 · $221.79 · 3 renglones / 4 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- =============================================================================

rollback;

-- Nadro · folio 6093937351 · CFDI 2026-12-28 · PUE efectivo
-- Entrega Chinampac · 3 renglones · 4 pzas · $221.79 (subtotal 209.10 + IVA 12.69)
-- IVA solo en Sedal y Labello. Costo = valor unitario.
-- Los 3 productos ya están en catálogo (ids 241, 637, 705). Sin altas.
-- Lote de factura solo en Estomaquil (40126136). Caducidad NO: MMAA de la caja.
-- Estomaquil: costo nuevo 129.80 y precio de venta publicado 128. Revisar precio.

begin;

create temp table _fc_nd_6093937351 (
  linea integer primary key,
  ean text,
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
  imagen text,
  lote text
) on commit drop;

insert into _fc_nd_6093937351 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501056342227', 'FC-56342227', 'Crema Para Peinar Sedal Rizos Definidos', 'CRA SEDAL RIZOS OBEDIENTES 135ML', 2, 16.00, 28, 'marca', 'Higiene', 'Capilar', 'Crema', 'Sedal', 'Unilever', '135 ML', null, null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501056342227/1.webp', null),
  (2, '7501369200016', 'FC-69200016', 'Estomaquil polvo C/20', 'ESTOMAQUIL 20 SB PVO', 1, 129.80, 128, 'generico', 'Gastro', 'Digestivo / antiácido', 'Polvo', 'Higia', 'LAB HIGIA', 'C/20 sobres 3 g', 'Bismuto subsalicilato; Hidróxido de magnesio; Carbonato de calcio', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501369200016/1.webp', '40126136'),
  (3, '4005900314758', 'FC-90031475', 'Balsamo para Labios Labello Mora', 'POM LAB LABELLO BLACKBERRY 4.8G', 1, 47.30, 80, 'marca', 'Cuidado personal', 'Emolientes labiales', 'Balsamo labial', 'Labello', 'BDF MEXICO', '1 pz', null, null, false, true, 'https://img.nivea.com/-/media/miscellaneous/media-center-items/f/2/8/019e046d060d7515b26da2839a8961c8-web_1010x1180_transparent_png.png', null);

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
    when t.ean is not null and not exists (
      select 1 from public.productos p
      where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    when t.ean is not null then
      'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.sku, 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Nadro 6093937351 · 2026-12-28 · listo para pistola',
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
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6093937351
  order by coalesce(ean, sku), linea
) t
where (t.ean is null or not exists (
    select 1 from public.productos p
    where nullif(btrim(p.codigo_barras), '') = t.ean
  ))
  and not exists (
    select 1 from public.productos p
    where p.sku = t.sku
      and (
        t.ean is null
        or nullif(btrim(p.codigo_barras), '') is null
        or nullif(btrim(p.codigo_barras), '') = t.ean
      )
  )
  and (t.ean is null or public.fc_buscar_producto_escaneo(t.ean) is null)
  and public.fc_buscar_producto_escaneo(t.sku) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6093937351
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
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
  codigo_barras = case
    when t.ean is not null then coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
    else p.codigo_barras
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6093937351
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093937351',
  '2026-12-28',
  221.79,
  'borrador',
  'Nadro México Sur · folio 6093937351 · 28-dic-2026 · entrega Chinampac · PUE efectivo · 3 renglones / 4 pzas · $221.79 (subtotal 209.10 + IVA 12.69) · costo = valor unitario · lote de Estomaquil en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093937351'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 221.79,
  fecha = '2026-12-28',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093937351 · 28-dic-2026 · entrega Chinampac · PUE efectivo · 3 renglones / 4 pzas · $221.79 (subtotal 209.10 + IVA 12.69) · costo = valor unitario · lote de Estomaquil en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093937351'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093937351'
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
  coalesce(nullif(btrim(t.ean), ''), t.sku),
  t.snap,
  t.qty,
  null,
  t.lote,
  t.costo,
  (v.pid is null),
  'pdf',
  false,
  false,
  null
from _fc_nd_6093937351 t
join public.recepciones r
  on r.folio = '6093937351'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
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
where r.folio = '6093937351'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
