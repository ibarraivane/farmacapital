-- FarmaCapital — Vocabulario de «¿Quisiste decir?» (8/9 dic 2026).
-- Pegar TODO en Supabase → SQL Editor → Run. Idempotente.
-- NO lo corre Cursor en producción: lo aplica Iván.
--
-- Qué hace
--   1. Vista materializada public.busqueda_vocabulario (palabra, peso).
--   2. RPC empleado_listar_vocabulario_busqueda (VOLATILE: llama fn_require_empleado;
--      si se declara STABLE, PostgREST responde 405, igual que con los alias).
--
-- Refresco: pg_cron cada hora, o al final de recepción/importación:
--   refresh materialized view concurrently public.busqueda_vocabulario;

begin;

set local search_path = public, extensions, pg_temp;

create extension if not exists unaccent with schema extensions;

drop materialized view if exists public.busqueda_vocabulario cascade;

create materialized view public.busqueda_vocabulario as
select
  w as palabra,
  count(distinct p.id)
    + 0.5 * count(distinct p.id) filter (where coalesce(p.stock_unidades, 0) > 0)
    as peso
from public.productos p,
     regexp_split_to_table(
       extensions.unaccent(
         lower(
           concat_ws(
             ' ',
             p.nombre,
             p.marca,
             p.principio_activo,
             p.denominacion_generica,
             p.laboratorio
           )
         )
       ),
       '[^a-z]+'
     ) w
where p.activo
  and length(w) >= 4
group by w;

create unique index busqueda_vocabulario_palabra_uidx
  on public.busqueda_vocabulario (palabra);

comment on materialized view public.busqueda_vocabulario is
  'Palabras ≥4 letras del catálogo activo para sugerencias ¿Quisiste decir?. Refrescar concurrentemente.';

create or replace function public.empleado_listar_vocabulario_busqueda(p_session_token uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
begin
  v_uid := public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(
      jsonb_build_object('palabra', v.palabra, 'peso', v.peso)
      order by v.peso desc, v.palabra
    )
    from public.busqueda_vocabulario v
  ), '[]'::jsonb);
end;
$$;

comment on function public.empleado_listar_vocabulario_busqueda(uuid) is
  'Vocabulario {palabra, peso} para ¿Quisiste decir? en pantallas sin catálogo en memoria. VOLATILE.';

revoke all on function public.empleado_listar_vocabulario_busqueda(uuid) from public;
grant execute on function public.empleado_listar_vocabulario_busqueda(uuid) to anon, authenticated;

commit;

-- refresh materialized view concurrently public.busqueda_vocabulario;
