-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6093431886 · 14-dic-2026 · $1,183.65 · 5 renglones / 7 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Fotos en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Nadro · folio 6093431886 · CFDI 2026-12-14 · PUE efectivo · receptor Luis Angel Palillero
-- Entrega Chinampac · 5 renglones · 7 pzas · $1,183.65 (IVA 0)
-- Costo = valor unitario. Lote de factura si legible. Caducidad NO: MMAA de la caja.
-- 4 altas stock 0 (Dimacol Adulto, Dimacol Infantil, Dropropizina/Bromhexina Avivia, Insulina glargina AMSA).
-- Tukol-D ya estaba (FC-40010712). Nombres de ficha, no del ticket.
-- SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_nd_6093431886 (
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

insert into _fc_nd_6093431886 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501065037596', 'FC-65037596', 'Dimacol Adulto', 'DIMACOL ADULTO FCO 150 ML', 1, 139.27, 175, 'marca', 'Respiratorio', null, 'Jarabe', 'Dimacol', 'Haleon', 'Frasco 150 ml', 'Guaifenesina / dextrometorfano / fenilefrina', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/dimacol-adulto-150ml-7501065037596.jpg', 'RC6822'),
  (2, '7501065001375', 'FC-65001375', 'Dimacol Infantil Triple Acción', 'DIMACOL INF TRIPLE-AC SOL 150 ML', 1, 161.26, 202, 'marca', 'Respiratorio', null, 'Solución', 'Dimacol', 'Haleon', 'Frasco 150 ml', 'Guaifenesina / dextrometorfano / fenilefrina', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/dimacol-infantil-triple-accion-150ml-7501065001375.jpg', 'RC6824'),
  (3, '7506513601527', 'FC-13601527', 'Dropropizina / bromhexina fresa', 'DROPRO/BROM AD FRESA 120 ML LGEN', 2, 84.48, 136, 'generico', 'Respiratorio', null, 'Jarabe', 'Avivia', 'Siegfried Rhein', 'Frasco 120 ml sabor fresa', 'Dropropizina / bromhexina', '300/160 mg / 100 ml', false, false, 'https://www.farmacapital.mx/catalogo-propia/dropropizina-bromhexina-fresa-120ml-7506513601527.jpg', '252042'),
  (4, '7501349025158', 'FC-49025158', 'Insulina glargina 100 UI', 'INSULINA GLARG 100UI FA10ML LGEN', 2, 302.04, 484, 'generico', 'Medicamentos', 'Diabetes', 'Solución inyectable', 'AMSA', 'AMSA', 'Frasco ámpula 10 ml', 'Insulina glargina', '100 UI/ml', true, false, 'https://www.farmacapital.mx/catalogo-propia/insulina-glargina-100ui-10ml-amsa-7501349025158.jpg', 'S26J058'),
  (5, '650240010712', 'FC-40010712', 'Tukol-D jarabe adulto', 'TUKOL-D AD JBE 125 ML', 1, 110.08, 138, 'marca', 'Respiratorio', null, 'Jarabe', 'Tukol-D', 'Genomma Lab', 'Frasco 125 ml', 'Guaifenesina / dextrometorfano', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/606/desktop.jpg', '6083022861');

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
  'Alta Nadro 6093431886 · 2026-12-14 · listo para pistola',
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
  from _fc_nd_6093431886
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
  from _fc_nd_6093431886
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
  from _fc_nd_6093431886
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093431886',
  '2026-12-14',
  1183.65,
  'borrador',
  'Nadro México Sur · folio 6093431886 · 14-dic-2026 · entrega Chinampac · PUE efectivo · 5 renglones / 7 pzas · $1,183.65 · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093431886'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 1183.65,
  fecha = '2026-12-14',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093431886 · 14-dic-2026 · entrega Chinampac · PUE efectivo · 5 renglones / 7 pzas · $1,183.65 · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093431886'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093431886'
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
from _fc_nd_6093431886 t
join public.recepciones r
  on r.folio = '6093431886'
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
where r.folio = '6093431886'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
