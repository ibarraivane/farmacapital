-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro factura 6092984664 · 2026-12-02 · total $545.18 → cola Recibir.
-- 4 renglones. Sin dollar-quote. Sin producto_imagenes.
-- Nombres de ficha (iNadro), no del ticket. Caducidad null (MMAA de la caja).
-- Idempotente mientras el ticket siga en borrador.
-- Al final: VERIFICACION con folio 6092984664 en borrador.
-- Luego: tablet Recibir → recargar → aparece la tarjeta Nadro 6092984664.
-- =============================================================================

begin;

create temp table _fc_nd6092984664 (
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

insert into _fc_nd6092984664 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, imagen
) values
(1, '7502246642073', 'FC-42642073',
 'Microdacyn antiséptica',
 'MICRODACYN ANTISEPTICA 60ML SOL',
 2, 109.08, 137, 'marca', 'Botiquín',
 'Antiséptico', 'Solución', 'Microdacyn', 'Sanfer',
 'Solución 60 ml', null, null, false,
 'https://www.farmacapital.mx/catalogo-propia/microdacyn-antiseptica-60ml-7502246642073.jpg'),
(2, '8400005656', 'FC-00005656',
 'Optimila H gotas',
 'OPTIMILA-H FCO GOTERO 15 ML',
 2, 47.21, 60, 'marca', 'Medicamentos',
 'Oftálmico', 'Gotas', 'Optimila', 'Grin',
 'Frasco gotero 15 ml', 'Hialuronato de sodio', null, false,
 'https://www.farmacapital.mx/catalogo-propia/optimila-h-gotas-15ml-8400005656.jpg'),
(3, '7506296400065', 'FC-96400065',
 'Termómetro Benesta Digit Kidsoso',
 'TERMOMETRO BENESTA DIGIT KIDSOSO',
 1, 79.20, 99, 'marca', 'Botiquín',
 'Termómetros', 'Aparato', 'Benesta', 'I-Tecnolog',
 '1 pieza', null, null, false,
 'https://www.farmacapital.mx/catalogo-propia/termometro-benesta-kidsoso-7506296400065.jpg'),
(4, '7502328440467', 'FC-28440467',
 'Termómetro digital punta rígida',
 'TERMOMETRO H C PUNTA RIGI MT-502AN',
 2, 39.10, 49, 'marca', 'Botiquín',
 'Termómetros', 'Aparato', 'Homecare', null,
 '1 pieza', null, null, false,
 'https://www.farmacapital.mx/catalogo-propia/termometro-homecare-punta-rigida-7502328440467.jpg');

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
  'Alta Nadro 6092984664 · 2026-12-02 · listo para pistola',
  t.costo,
  t.precio,
  0, 1, true, t.receta,
  t.marca, t.presentacion, t.forma, t.principio_activo, t.concentracion,
  t.laboratorio, t.imagen, t.imagen
from _fc_nd6092984664 t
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
from _fc_nd6092984664 t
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
from _fc_nd6092984664 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6092984664',
  '2026-12-02',
  545.18,
  'borrador',
  'Factura Nadro 6092984664 · 02-dic-2026 · Microdacyn · Optimila H · Termómetros Benesta y Homecare · total $545.18 (suma de renglones con IVA) · Nadro Mexico Sur · caducidad null (MMAA de la caja) · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6092984664'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 545.18,
  fecha = '2026-12-02',
  proveedor = 'Nadro',
  notas = 'Factura Nadro 6092984664 · 02-dic-2026 · Microdacyn · Optimila H · Termómetros Benesta y Homecare · total $545.18 (suma de renglones con IVA) · Nadro Mexico Sur · caducidad null (MMAA de la caja) · cola Recibir',
  updated_at = now()
where folio = '6092984664'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6092984664'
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
from _fc_nd6092984664 t
join public.recepciones r
  on r.folio = '6092984664'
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
from _fc_nd6092984664 t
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
where r.folio = '6092984664'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;
