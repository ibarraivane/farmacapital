-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Coriver 500 mg C/10 (EQ-MAV436): EAN de la caja Maver 7503045798268
-- Caso: Levic 9013893111 · llegó sin EAN (solo SKU) → pistola no pegaba.
-- Sin dollar-quote. Idempotente.
-- =============================================================================

begin;

update public.productos
set
  codigo_barras = '7503045798268'
where sku = 'EQ-MAV436'
  and id = (
    select id from public.productos where sku = 'EQ-MAV436' limit 1
  )
  and not exists (
    select 1 from public.productos o
    where nullif(btrim(o.codigo_barras), '') = '7503045798268'
      and o.sku <> 'EQ-MAV436'
  )
  and (
    codigo_barras is null
    or nullif(btrim(codigo_barras), '') = ''
    or codigo_barras = 'EQ-MAV436'
    or codigo_barras = '7503045798268'
  );

update public.recepcion_items ri
set codigo_escaneado = '7503045798268'
from public.recepciones r
where ri.recepcion_id = r.id
  and r.folio = '9013893111'
  and coalesce(r.proveedor, '') ilike '%levic%'
  and ri.nombre_snapshot ilike '%MAV436%CORIVER%'
  and ri.codigo_escaneado in ('EQ-MAV436', '7503045798268');

commit;

-- VERIFICACION
select sku, nombre, codigo_barras,
  public.fc_buscar_producto_escaneo('7503045798268') as producto_id
from public.productos
where sku = 'EQ-MAV436';
