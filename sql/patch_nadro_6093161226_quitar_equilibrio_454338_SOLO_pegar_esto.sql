-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- 1) Quita Equilibrio 454338 de la cola Recibir (ya se había recibido; solo si
--    sigue en borrador tras el reopen de #610 — no toca stock ni confirmadas).
-- 2) Alta / cola Nadro factura 6093161226 · 2026-12-07 · total $749.56.
-- 8 renglones / 21 pzas. Sin dollar-quote. Sin producto_imagenes.
-- Nombres de ficha (iNadro), no del ticket. Caducidad null (MMAA de la caja).
-- Idempotente mientras el ticket Nadro siga en borrador.
-- =============================================================================

-- ========== 0) Quitar Equilibrio 454338 (ya recibido) ==========
begin;

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '454338'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
  and r.estado = 'borrador';

delete from public.recepciones r
where r.folio = '454338'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
  and r.estado = 'borrador';

select
  count(*) as equilibrio_454338_sigue_en_cola
from public.recepciones
where folio = '454338'
  and coalesce(proveedor, '') ilike '%equilibrio%'
  and estado in ('borrador', 'parcial', 'abierto');

commit;

-- ========== 1) Nadro 6093161226 ==========
begin;

create temp table _fc_nd6093161226 (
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
  receta boolean not null default false,
  imagen text
) on commit drop;

insert into _fc_nd6093161226 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, imagen
) values
(1, '7506331301395', 'FC-31301395',
 'Carvedilol 25 mg',
 'CARVEDILOL 25 MG 14 TAB LGEN',
 1, 152.94, 245, 'generico', 'Medicamentos',
 'Cardiovascular', 'Tabletas', 'Aurovida', 'Aurovida',
 '14 tabletas', 'Carvedilol', '25 mg', true,
 'https://www.farmacapital.mx/catalogo-propia/carvedilol-25mg-14tab-7506331301395.jpg'),
(2, '70942302289', 'FC-42302289',
 'GUM Paroex gingivitis',
 'ENJ BUC GUM PAROEX GING 300ML',
 1, 133.00, 167, 'marca', 'Cuidado personal',
 'Salud bucal', 'Enjuague', 'GUM', 'Sunstar',
 '300 ml', 'Clorhexidina', null, false,
 'https://www.farmacapital.mx/catalogo-propia/gum-paroex-gingivitis-300ml-70942302289.jpg'),
(3, '7502304290284', 'FC-04290284',
 'GUM Paroex uso diario',
 'ENJ BUC GUM PAROEX USO-DIAR 300ML',
 1, 54.41, 69, 'marca', 'Cuidado personal',
 'Salud bucal', 'Enjuague', 'GUM', 'Sunstar',
 '300 ml', 'Clorhexidina', '0.06%', false,
 'https://www.farmacapital.mx/catalogo-propia/gum-paroex-uso-diario-300ml-7502304290284.jpg'),
(4, '75004705', 'FC-75004705',
 'Gerber Cosecha Natural Etapa 3 manzana',
 'GERBER 3A E MZNA 170G',
 3, 17.80, 23, 'marca', 'Bebés',
 'Papillas', 'Papilla', 'Gerber', 'Nestlé',
 '170 g', null, null, false,
 'https://www.farmacapital.mx/catalogo-propia/gerber-etapa3-manzana-170g-75004705.jpg'),
(5, '75004767', 'FC-75004767',
 'Gerber Cosecha Natural Etapa 3 pera',
 'GERBER 3A E PERA 170G',
 3, 17.80, 23, 'marca', 'Bebés',
 'Papillas', 'Papilla', 'Gerber', 'Nestlé',
 '170 g', null, null, false,
 'https://www.farmacapital.mx/catalogo-propia/gerber-etapa3-pera-170g-75004767.jpg'),
(6, '7501125100116', 'FC-25100116',
 'Solución CS Pisa cloruro de sodio 0.9%',
 'ISOT CLOR SOD CS 250ML PLAST011',
 5, 25.18, 41, 'generico', 'Medicamentos',
 'Soluciones', 'Solución', 'CS Pisa', 'Pisa',
 '250 ml', 'Cloruro de sodio', '0.9%', false,
 'https://www.farmacapital.mx/catalogo-propia/pisa-cloruro-sodio-250ml-7501125100116.jpg'),
(7, '7503008344303', 'FC-08344303',
 'Ladexgel 300/2/10 mg',
 'LADEXGE PARA/LORA/DEX 12CAPSLGEN',
 2, 21.16, 34, 'generico', 'Medicamentos',
 'Respiratorio', 'Cápsulas', 'Ladexgel', 'Progela',
 '12 cápsulas', 'Paracetamol / Loratadina / Dextrometorfano', '300/2/10 mg', false,
 'https://www.farmacapital.mx/catalogo-propia/ladexgel-12caps-7503008344303.jpg'),
(8, '7501125115479', 'FC-25115479',
 'Solución CS Pisa Miniova cloruro de sodio 0.9%',
 'SOLUCION CS .9% MINIOVA INY 100ML',
 5, 20.84, 34, 'generico', 'Medicamentos',
 'Soluciones', 'Solución', 'CS Pisa', 'Pisa',
 '100 ml', 'Cloruro de sodio', '0.9%', false,
 'https://www.farmacapital.mx/catalogo-propia/pisa-miniova-100ml-7501125115479.jpg');

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when exists (
      select 1 from public.productos p
      where p.sku = t.sku and coalesce(p.codigo_barras, '') is distinct from t.ean
    ) then 'FC-ND-' || right(t.ean, 8)
    else t.sku
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Nadro 6093161226 · 2026-12-07 · listo para pistola',
  t.costo,
  t.precio,
  0, 1, true, t.receta,
  t.marca, t.presentacion, t.forma, t.principio_activo, t.concentracion,
  t.laboratorio, t.imagen, t.imagen
from _fc_nd6093161226 t
where public.fc_buscar_producto_escaneo(t.ean) is null
  and public.fc_buscar_producto_escaneo(t.sku) is null
  and not exists (
    select 1 from public.productos p
    where p.codigo_barras = t.ean or p.sku = t.sku
  );

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 1 then t.precio
    else p.precio
  end,
  codigo_barras = coalesce(nullif(btrim(p.codigo_barras), ''), t.ean)
from _fc_nd6093161226 t
where p.id = public.fc_buscar_producto_escaneo(t.ean)
  and (
    p.costo is distinct from t.costo
    or coalesce(p.precio, 0) <= 1
    or nullif(btrim(p.codigo_barras), '') is null
  );

update public.productos p
set
  nombre = case
    when length(trim(coalesce(p.nombre, ''))) < 8
      or p.nombre = t.snap
      then t.nombre
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  principio_activo = coalesce(nullif(trim(p.principio_activo), ''), t.principio_activo),
  concentracion = coalesce(nullif(trim(p.concentracion), ''), t.concentracion),
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), t.laboratorio),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  categoria = coalesce(nullif(trim(p.categoria), ''), t.categoria),
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.imagen),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.imagen),
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from _fc_nd6093161226 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093161226',
  '2026-12-07',
  749.56,
  'borrador',
  'Factura Nadro 6093161226 · 07-dic-2026 · Carvedilol · Paroex GUM · Gerber Etapa 3 · Pisa CS · Ladexgel · Miniova · 8 renglones / 21 pzas · total $749.56 · Nadro Mexico Sur · caducidad null (MMAA de la caja) · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093161226'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 749.56,
  fecha = '2026-12-07',
  proveedor = 'Nadro',
  notas = 'Factura Nadro 6093161226 · 07-dic-2026 · Carvedilol · Paroex GUM · Gerber Etapa 3 · Pisa CS · Ladexgel · Miniova · 8 renglones / 21 pzas · total $749.56 · Nadro Mexico Sur · caducidad null (MMAA de la caja) · cola Recibir',
  updated_at = now()
where folio = '6093161226'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093161226'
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
  t.nombre,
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
from _fc_nd6093161226 t
join public.recepciones r
  on r.folio = '6093161226'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  t.linea,
  t.ean,
  t.sku,
  t.nombre,
  t.qty,
  t.costo,
  t.precio,
  case when public.fc_buscar_producto_escaneo(t.ean) is null then 'PENDIENTE_ALTA' else 'OK' end as match
from _fc_nd6093161226 t
order by t.linea;

commit;


-- ========== VERIFICACION FINAL ==========
select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where (
    r.folio = '6093161226' and coalesce(r.proveedor, '') ilike '%nadro%'
  )
  or (
    r.folio = '454338' and coalesce(r.proveedor, '') ilike '%equilibrio%'
  )
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;
