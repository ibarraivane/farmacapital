-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- IFC F8 Tienda · folio 140241 · 22-dic-2026 16:32 · $508.50 · 4 renglones
-- Papel: 12 articulos (5+1+1+5). Recibir: 210 piezas de mostrador.
-- Las 2 cajas de jeringa C/100 se abren a 100 piezas; costo = caja / 100.
-- Los 4 productos ya estaban en catalogo. No hay alta nueva.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- =============================================================================

rollback;

-- IFC F8 Tienda / Farma Centre · San Bernabe · folio 140241 · cliente Luis
-- MAYOREO + MENUDEO · total $508.50
-- Broche Saniclip: clave IFC 81676, SKU FC-IFC-81676, sin EAN GS1.
-- Jeringas Jayor = SensiMedical ya en catalogo (pieza).
-- Aceite coco Madrid: EAN de catalogo 7506313000972. JUL24 va como lote del papel.

begin;

create temp table _fc_ifc_140241 (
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

insert into _fc_ifc_140241 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, null, 'FC-IFC-81676', 'Broche para venda economico Saniclip', 'BROCHE VENDA ECONOMICO C/12 SANICLIP 2953 81676', 5, 12.00, 24, 'marca', 'Material de curacion', null, null, 'Saniclip', 'IFC', 'Paquete con 12 broches', null, null, false, true, null, null),
  (2, '7506022300829', 'FMX-506389', 'Jeringa 5 ml 21G x 32 mm verde', 'JAYOR JERINGA 5ML VERDE 21X32 C/100 2601973709 84039', 100, 1.94, 5, 'marca', 'Botiquin', 'Jeringa hipodermica', 'Jeringa', 'SensiMedical', 'Jayor', '1 pieza (caja C/100)', null, '5 ml', false, true, null, null),
  (3, '7506022327338', 'FC-23273451', 'Jeringa insulina 0.5 ml 31G x 6 mm', 'JAYOR JERINGA INSULI 0.5ML 31GX6MM C/100 LILA 26061025702 84190', 100, 2.02, 5, 'marca', 'Botiquin', 'Jeringa insulina', 'Jeringa', 'SensiMedical', 'Jayor', '1 pieza (caja C/100)', null, '0.5 ml', false, true, null, null),
  (4, '7506313000972', 'FC-13000972', 'Aceite de coco', 'MADRID ACEITE COCO C/25 JUL24 82518', 5, 10.50, 18, 'marca', 'Cuidado personal', 'Piel', 'Aceite', 'Madrid', 'AMSA', '40 ml', 'Aceite de coco', null, false, true, null, 'JUL24');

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
  'Alta IFC F8 Tienda 140241 · 2026-12-22 · listo para pistola',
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
  from _fc_ifc_140241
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
  from _fc_ifc_140241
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
  from _fc_ifc_140241
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'IFC F8 Tienda',
  '140241',
  '2026-12-22',
  508.50,
  'borrador',
  'IFC F8 Tienda / Farma Centre · folio 140241 · 22-dic-2026 16:32 · cliente Luis · MAYOREO+MENUDEO · 4 renglones · papel 12 articulos · Recibir 210 pzas · $508.50 · jeringas C/100 abiertas a pieza (100 x $1.94 y 100 x $2.02) · broche Saniclip sin EAN GS1 SKU FC-IFC-81676 · aceite coco Madrid EAN catalogo 7506313000972 lote JUL24 · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '140241'
    and coalesce(proveedor, '') ilike '%ifc%'
);

update public.recepciones
set
  total_ticket = 508.50,
  fecha = '2026-12-22',
  proveedor = 'IFC F8 Tienda',
  notas = 'IFC F8 Tienda / Farma Centre · folio 140241 · 22-dic-2026 16:32 · cliente Luis · MAYOREO+MENUDEO · 4 renglones · papel 12 articulos · Recibir 210 pzas · $508.50 · jeringas C/100 abiertas a pieza (100 x $1.94 y 100 x $2.02) · broche Saniclip sin EAN GS1 SKU FC-IFC-81676 · aceite coco Madrid EAN catalogo 7506313000972 lote JUL24 · cola Recibir',
  updated_at = now()
where folio = '140241'
  and coalesce(proveedor, '') ilike '%ifc%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '140241'
  and coalesce(r.proveedor, '') ilike '%ifc%'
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
from _fc_ifc_140241 t
join public.recepciones r
  on r.folio = '140241'
 and coalesce(r.proveedor, '') ilike '%ifc%'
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
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.producto_id is null or i.pendiente_alta) as sin_catalogo
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '140241'
  and coalesce(r.proveedor, '') ilike '%ifc%'
group by r.id;

select
  i.nombre_snapshot,
  i.codigo_escaneado,
  i.cantidad,
  i.costo_estimado,
  i.numero_lote,
  p.sku,
  p.nombre,
  i.pendiente_alta
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = '140241'
  and coalesce(r.proveedor, '') ilike '%ifc%'
order by i.id;
