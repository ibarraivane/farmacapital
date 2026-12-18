-- =============================================================================
-- PEGAR en Supabase → SQL Editor → Run (si aún falla el CeraVe en Nadro 6093341904)
-- CeraVe EAN 3337875773430 / SKU FC-75773430 estaba activo=false.
-- fc_buscar_producto_escaneo ignora inactivos → Recibir: “NO registrado”.
-- Este patch reactiva, pone ficha de mostrador + costo Nadro, enlaza el renglón.
-- Sin dollar-quote. Idempotente.
-- =============================================================================

begin;

update public.productos
set
  activo = true,
  nombre = 'CeraVe limpiador espumoso hidratante',
  marca = 'CeraVe',
  presentacion = 'Frasco 236 ml',
  forma_farmaceutica = coalesce(nullif(trim(forma_farmaceutica), ''), 'Gel limpiador'),
  categoria = coalesce(nullif(trim(categoria), ''), 'Cuidado de la piel'),
  tipo = 'marca',
  costo = 195.93,
  precio = case when coalesce(precio, 0) <= 0 then 245 else precio end,
  laboratorio = coalesce(nullif(trim(laboratorio), ''), 'L''Oréal'),
  codigo_barras = '3337875773430',
  updated_at = now()
where sku = 'FC-75773430'
  and coalesce(codigo_barras, '') in ('', '3337875773430');

insert into public.productos (
  nombre, sku, codigo_barras, categoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, laboratorio
)
select
  'CeraVe limpiador espumoso hidratante',
  'FC-75773430',
  '3337875773430',
  'Cuidado de la piel',
  'marca',
  'Alta / reactivación CeraVe · Nadro 6093341904 · listo para pistola',
  195.93,
  245,
  0,
  1,
  true,
  false,
  'CeraVe',
  'Frasco 236 ml',
  'Gel limpiador',
  'L''Oréal'
where public.fc_buscar_producto_escaneo('3337875773430') is null
  and not exists (
    select 1 from public.productos p
    where p.sku = 'FC-75773430' or p.codigo_barras = '3337875773430'
  );

update public.recepcion_items i
set
  producto_id = public.fc_buscar_producto_escaneo('3337875773430'),
  pendiente_alta = false,
  codigo_escaneado = '3337875773430'
from public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093341904'
  and coalesce(r.proveedor, '') ilike '%nadro%'
  and r.estado = 'borrador'
  and i.codigo_escaneado = '3337875773430'
  and public.fc_buscar_producto_escaneo('3337875773430') is not null
  and (i.producto_id is null or i.pendiente_alta or i.producto_id is distinct from public.fc_buscar_producto_escaneo('3337875773430'));

-- VERIFICACION
select
  public.fc_buscar_producto_escaneo('3337875773430') as pid,
  p.sku,
  p.nombre,
  p.activo,
  p.costo,
  p.precio
from public.productos p
where p.id = public.fc_buscar_producto_escaneo('3337875773430');

select
  i.codigo_escaneado,
  i.producto_id,
  i.pendiente_alta,
  i.nombre_snapshot
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
where r.folio = '6093341904'
  and coalesce(r.proveedor, '') ilike '%nadro%'
  and i.codigo_escaneado = '3337875773430';

commit;
