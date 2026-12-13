-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Levic A 9012896442 · 11-dic-2026 · $562.43 · 4 renglones / 6 pzas
-- Merge a GitHub NO crea la cola. Este Run sí.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- =============================================================================

rollback;

-- Levic · factura interna A 9012896442 · CFDI 2026-12-11
-- Folio fiscal 0F0C2E69-8AC3-441D-8C8B-CD0FCAF254A9 · PUE efectivo
-- Receptor LUIS ANGEL PALILLERO VENTURA · TOT 6 pzas.
-- Subtotal neto $536.92 + IVA 16% Nailex $25.51 = $562.43.
-- Costo = Precio neto unitario. Lote de fabrica en el papel.
-- Caducidad del papel NO se escribe: Recibir captura MMAA de la caja. 0000 invalido.
-- Altas: Telmisartan/Amlodipino Maver + Trankitec (EANs sin catálogo).
-- Ya existen: Nailex 7502234764053 · Felodipino 7502216796348.

begin;

create temp table _fc_rx_levic9012896442 (
  linea integer primary key,
  clave text not null,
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
  stock_minimo integer not null,
  lote text,
  imagen text
) on commit drop;

insert into _fc_rx_levic9012896442 (
  linea, clave, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, stock_minimo, lote, imagen
) values
  (1, 'MAV416', '7502009749711', 'FC-09749711',
   'Telmisartán / Amlodipino 80/5 mg',
   'TELMISARTAN, AMLODIPINO 28 TAB 80/5 MG',
   1, 237.48, 380, 'generico', 'Medicamentos', 'Hipertensión', 'Tabletas',
   'Maver', 'Laboratorios Maver', 'Caja con 28 tabletas',
   'Telmisartán / Amlodipino', '80 mg / 5 mg', true, 1, '264825',
   'https://www.farmacapital.mx/catalogo-propia/telmisartan-amlodipino-80-5-maver-7502009749711.jpg'),
  (2, 'PIS195', '7502234764053', 'FC-47640531',
   'Nailex El Recuperador',
   'NAILEX UNA AMARILLA 15 ML',
   3, 53.14, 67, 'marca', 'Cuidado personal', 'Uñas', 'Esmalte',
   'Nailex', 'Pisa', 'Frasco 15 ml',
   null, null, false, 2, 'N260405',
   null),
  (3, 'TEC0320', '7501471887969', 'FC-71887969',
   'Trankitec 200 mg',
   'TRANKITEC 40 TAB 200 MG',
   1, 115.89, 145, 'marca', 'Medicamentos', 'Neurología', 'Tableta gastrorresistente',
   'Trankitec', 'Tecnofarma', 'Caja con 40 tabletas',
   'Valproato de magnesio', '200 mg', true, 1, '443588',
   'https://www.farmacapital.mx/catalogo-propia/trankitec-200mg-40-tecnofarma-7501471887969.jpg'),
  (4, 'ULT188', '7502216796348', 'FC-16796348',
   'Felodipino LP 5 mg',
   'FELODIPINO 20 TAB 5 MG',
   1, 24.13, 39, 'generico', 'Medicamentos', 'Hipertensión', 'Tableta liberación prolongada',
   'Ultra', 'Ultra', 'Caja con 20 tabletas LP',
   'Felodipino', '5 mg', true, 1, '6DN237A',
   null);

-- Reactivar por EAN aunque fc_buscar ignore activo=false (caso CeraVe).
update public.productos p
set activo = true
from _fc_rx_levic9012896442 t
where nullif(btrim(p.codigo_barras), '') = t.ean
  and p.activo is distinct from true;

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
  'Alta Levic 9012896442 · clave ' || t.clave || ' · listo para pistola',
  t.costo,
  t.precio,
  0,
  t.stock_minimo,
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
  from _fc_rx_levic9012896442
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
  stock_minimo = greatest(coalesce(p.stock_minimo, 0), t.stock_minimo),
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end,
  activo = true,
  codigo_barras = case
    when t.ean is not null then coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
    else p.codigo_barras
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_rx_levic9012896442
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku),
  (
    select p2.id from public.productos p2
    where t.ean is not null
      and nullif(btrim(p2.codigo_barras), '') = t.ean
    order by p2.id
    limit 1
  )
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
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.imagen)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_rx_levic9012896442
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku),
  (
    select p2.id from public.productos p2
    where t.ean is not null
      and nullif(btrim(p2.codigo_barras), '') = t.ean
    order by p2.id
    limit 1
  )
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Levic',
  '9012896442',
  '2026-12-11',
  562.43,
  'borrador',
  'Factura Levic A 9012896442 · CFDI 0F0C2E69-8AC3-441D-8C8B-CD0FCAF254A9 · 11-dic-2026 · PUE efectivo · 4 renglones / 6 pzas · $562.43 · costo = neto · lote en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '9012896442'
    and coalesce(proveedor, '') ilike '%levic%'
);

update public.recepciones
set
  total_ticket = 562.43,
  fecha = '2026-12-11',
  proveedor = 'Levic',
  notas = 'Factura Levic A 9012896442 · CFDI 0F0C2E69-8AC3-441D-8C8B-CD0FCAF254A9 · 11-dic-2026 · PUE efectivo · 4 renglones / 6 pzas · $562.43 · costo = neto · lote en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '9012896442'
  and coalesce(proveedor, '') ilike '%levic%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '9012896442'
  and coalesce(r.proveedor, '') ilike '%levic%'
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
from _fc_rx_levic9012896442 t
join public.recepciones r
  on r.folio = '9012896442'
 and coalesce(r.proveedor, '') ilike '%levic%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku),
    (
      select p2.id from public.productos p2
      where t.ean is not null
        and nullif(btrim(p2.codigo_barras), '') = t.ean
      order by case when coalesce(p2.activo, true) then 0 else 1 end, p2.id
      limit 1
    )
  ) as pid
) v on true
order by t.linea;

commit;

-- VERIFICACION
select
  r.id as recepcion_id,
  r.proveedor,
  r.folio,
  r.fecha,
  r.estado,
  r.total_ticket,
  count(i.id) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where i.pendiente_alta) as sin_confirmar_alta,
  count(*) filter (where i.producto_id is null) as sin_producto
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '9012896442'
  and coalesce(r.proveedor, '') ilike '%levic%'
group by r.id, r.proveedor, r.folio, r.fecha, r.estado, r.total_ticket;

select
  i.id,
  i.codigo_escaneado as ean,
  left(i.nombre_snapshot, 56) as nombre,
  i.cantidad,
  i.costo_estimado,
  i.numero_lote,
  case when i.pendiente_alta then 'ALTA NUEVA' else 'YA EXISTE' end as estado,
  p.sku,
  p.activo,
  public.fc_buscar_producto_escaneo(i.codigo_escaneado) as busca_id
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = '9012896442'
  and coalesce(r.proveedor, '') ilike '%levic%'
order by i.id;
