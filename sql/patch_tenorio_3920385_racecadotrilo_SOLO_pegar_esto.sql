-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Correccion Tenorio 3920385: racecadotrilo que no entro a la cola.
-- Merge a GitHub NO crea la tarjeta. Este Run si.
-- Sin bloques dollar-quote. Caducidad null. Lote no legible: null.
-- Fotos: no hay packshot de esta caja. imagen_url queda vacio.
-- =============================================================================

rollback;

-- Folio 3920385 ya esta confirmada. 12 renglones siguen en Por autorizar.
-- Por autorizar oculta un ticket en borrador, asi que NO se reabre 3920385.
-- La caja omitida entra en el ticket 3920385-FALT, estado borrador.
-- Caja: Racecadotrilo 100 mg, capsulas, Caja con 9 capsulas, Maver.
-- EAN impreso 7503045798480. La clave de la factura 7503045738410 no pasa verificador.
-- Factura: qty 1, importe 75.43. Costo = 75.43. PVP sugerido generico ceil(75.43 * 1.6) = 121
-- solo si el precio queda en 0. Stock 0 hasta pistola y MMAA.
-- No toca los 13 renglones ya confirmados de 3920385.

begin;

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  'Racecadotrilo 100 mg',
  case
    when not exists (
      select 1 from public.productos p where p.sku = 'FC-45798480'
    ) then 'FC-45798480'
    when not exists (
      select 1 from public.productos p where p.sku = 'FC-ND-45798480'
    ) then 'FC-ND-45798480'
    else 'FC-T14-45798480'
  end,
  '7503045798480',
  'Gastro',
  'Gastro',
  'generico',
  'Alta Farmaceuticos Tenorio 3920385 · caja EAN 7503045798480 · listo para pistola',
  75.43,
  121,
  0,
  1,
  true,
  true,
  'Maver',
  'Caja con 9 cápsulas',
  'Cápsulas',
  'Racecadotrilo',
  '100 mg',
  'Maver',
  null,
  null
where public.fc_buscar_producto_escaneo('7503045798480') is null;

update public.productos p
set
  costo = 75.43,
  precio = case
    when coalesce(p.precio, 0) <= 0 then 121
    else p.precio
  end,
  nombre = case
    when length(trim(coalesce(p.nombre, ''))) < 8 then 'Racecadotrilo 100 mg'
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), 'Maver'),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), 'Caja con 9 cápsulas'),
  principio_activo = coalesce(nullif(trim(p.principio_activo), ''), 'Racecadotrilo'),
  concentracion = coalesce(nullif(trim(p.concentracion), ''), '100 mg'),
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), 'Maver'),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), 'Gastro'),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), 'Cápsulas'),
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), '7503045798480'),
  categoria = coalesce(nullif(trim(p.categoria), ''), 'Gastro'),
  tipo = coalesce(nullif(trim(p.tipo), ''), 'generico')
where p.id = public.fc_buscar_producto_escaneo('7503045798480');

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '3920385-FALT',
  '2026-12-11',
  75.43,
  'borrador',
  'Faltante factura Farmaceuticos Tenorio 3920385 · racecadotrilo 100 mg capsulas C/9 Maver · qty 1 · importe 75.43 · EAN caja 7503045798480 · el folio 3920385 ya estaba confirmado · cola Recibir, stock al confirmar pistola y MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '3920385-FALT'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 75.43,
  fecha = '2026-12-11',
  proveedor = 'Farmaceuticos Tenorio',
  estado = 'borrador',
  cerrado_en = null,
  notas = 'Faltante factura Farmaceuticos Tenorio 3920385 · racecadotrilo 100 mg capsulas C/9 Maver · qty 1 · importe 75.43 · EAN caja 7503045798480 · el folio 3920385 ya estaba confirmado · cola Recibir, stock al confirmar pistola y MMAA',
  updated_at = now()
where folio = '3920385-FALT'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador'
  and not exists (
    select 1
    from public.recepcion_items i
    where i.recepcion_id = recepciones.id
      and i.confirmado
  );

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id,
  v.pid,
  '7503045798480',
  'Racecadotrilo 100 mg',
  1,
  null,
  null,
  75.43,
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
from public.recepciones r
left join lateral (
  select public.fc_buscar_producto_escaneo('7503045798480') as pid
) v on true
where r.folio = '3920385-FALT'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
  and r.estado = 'borrador'
  and not exists (
    select 1 from public.recepcion_items i
    where i.recepcion_id = r.id
      and i.codigo_escaneado = '7503045798480'
  );

update public.recepcion_items i
set
  producto_id = v.pid,
  pendiente_alta = (v.pid is null),
  nombre_snapshot = 'Racecadotrilo 100 mg',
  cantidad = 1,
  costo_estimado = 75.43,
  fecha_caducidad = null,
  numero_lote = null
from public.recepciones r
left join lateral (
  select public.fc_buscar_producto_escaneo('7503045798480') as pid
) v on true
where i.recepcion_id = r.id
  and r.folio = '3920385-FALT'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
  and r.estado = 'borrador'
  and i.codigo_escaneado = '7503045798480'
  and not i.confirmado;

update public.recepciones
set
  notas = case
    when coalesce(notas, '') like '%3920385-FALT%' then notas
    else coalesce(notas, '') || ' · racecadotrilo encolado aparte en 3920385-FALT EAN 7503045798480'
  end,
  updated_at = now()
where folio = '3920385'
  and coalesce(proveedor, '') ilike '%tenorio%';

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where coalesce(r.proveedor, '') ilike '%tenorio%'
  and r.folio in ('3920385', '3920385-FALT')
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;

select
  p.id,
  p.sku,
  p.codigo_barras,
  p.nombre,
  p.marca,
  p.presentacion,
  p.concentracion,
  p.costo,
  p.precio,
  p.stock,
  p.imagen_url
from public.productos p
where p.id = public.fc_buscar_producto_escaneo('7503045798480');

commit;
