-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Cityfarma S04714 · 26-dic-2026
-- Quita el Ajolotius reforzado con propóleo (EAN 7500462746698 × 3):
-- fue devolución y no se recibe. El ticket sigue en borrador.
-- No toca los 18 renglones ya capturados.
-- No volver a pegar patch_recibir_cityfarma_hacienda_bara_2612: ese Run
-- borra los renglones confirmados de S04714.
-- Sin bloques dollar-quote. Idempotente.
-- =============================================================================

rollback;

begin;

create temp table _fc_s04714_guard (ok boolean not null check (ok)) on commit drop;

insert into _fc_s04714_guard (ok)
select false
where not exists (
  select 1
  from public.recepciones r
  where r.folio = 'S04714'
    and coalesce(r.proveedor, '') ilike '%cityfarma%'
    and r.estado = 'borrador'
);

insert into _fc_s04714_guard (ok)
select false
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
where r.folio = 'S04714'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
  and r.estado = 'borrador'
  and (
    i.codigo_escaneado = '7500462746698'
    or i.producto_id = 431
    or i.nombre_snapshot ilike '%AJOLOTIUS%'
  )
  and (coalesce(i.confirmado, false) or i.lote_id is not null);

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'S04714'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
  and r.estado = 'borrador'
  and (
    i.codigo_escaneado = '7500462746698'
    or i.producto_id = 431
    or i.nombre_snapshot ilike '%AJOLOTIUS%'
  )
  and not coalesce(i.confirmado, false)
  and i.lote_id is null;

update public.recepciones
set total_ticket = 4505.42,
    subtotal_estimado = 4505.42,
    diferencia = 0,
    notas = 'Cityfarma Iztapalapa · Order S04714 · 26-dic-2026 13:33 · Berenice Dominguez · cliente Luis Angel · 18 renglones / 51 pzas · 4505.42 · Ajolotius 250 ml × 3 no entra: devolución · MMAA de la caja · cola Recibir',
    updated_at = now()
where folio = 'S04714'
  and coalesce(proveedor, '') ilike '%cityfarma%'
  and estado = 'borrador';

commit;

select
  r.proveedor,
  r.folio,
  r.estado,
  r.total_ticket,
  r.subtotal_estimado,
  r.diferencia,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (
    where i.codigo_escaneado = '7500462746698'
       or i.producto_id = 431
       or i.nombre_snapshot ilike '%AJOLOTIUS%'
  ) as ajolotius
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = 'S04714'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket, r.subtotal_estimado, r.diferencia;
