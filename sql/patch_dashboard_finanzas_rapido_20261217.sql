-- =====================================================================
-- Dashboard finanzas más rápido · 17-dic-2026
--
-- admin_dashboard_finanzas a veces se cancelaba por tiempo (la llamada del
-- navegador tiene 3 s) y entonces el Dashboard escondía el botón de pedidos
-- especiales y el panel de utilidad. La parte por día hacía 6 subconsultas
-- por cada uno de los ~180 días; ahora suma por día una sola vez.
-- El resultado es el mismo, solo cambia cómo se calcula.
--
-- Reverso: sql/rollback_dashboard_finanzas_rapido_20261217.sql
-- =====================================================================

create or replace function pg_temp.fc_reemplazos(p_def text, p_pares text[])
returns text language plpgsql as $f$
declare v text := p_def; i int; n int;
begin
  for i in 1 .. array_length(p_pares, 1) / 2 loop
    n := (length(v) - length(replace(v, p_pares[2*i-1], ''))) / length(p_pares[2*i-1]);
    if n <> 1 then
      raise exception 'Reemplazo %: se esperaba 1 coincidencia y hay %', i, n;
    end if;
    v := replace(v, p_pares[2*i-1], p_pares[2*i]);
  end loop;
  return v;
end $f$;

create or replace function pg_temp.fc_pares_rapido() returns text[] language sql as $q$
select array[
  E'      dias as (\n        select d::date dia from generate_series',
  E'      vd as (\n        select dia, sum(total) ventas, sum(total) filter (where esp) ventas_esp,\n               count(*) filter (where not esp) tickets, count(*) filter (where esp) tickets_esp\n          from v group by 1\n      ),\n      pd as (\n        select dia, sum(costo) costo, sum(costo) filter (where esp) costo_esp\n          from pa group by 1\n      ),\n      dias as (\n        select d::date dia from generate_series',
  'round(coalesce((select sum(total) from v where v.dia = dias.dia), 0), 2)',
  'round(coalesce(vd.ventas, 0), 2)',
  'round(coalesce((select sum(total) from v where v.dia = dias.dia and v.esp), 0), 2)',
  'round(coalesce(vd.ventas_esp, 0), 2)',
  '(select count(*) from v where v.dia = dias.dia and not v.esp)',
  'coalesce(vd.tickets, 0)',
  '(select count(*) from v where v.dia = dias.dia and v.esp)',
  'coalesce(vd.tickets_esp, 0)',
  'round(coalesce((select sum(costo) from pa where pa.dia = dias.dia), 0), 2)',
  'round(coalesce(pd.costo, 0), 2)',
  'round(coalesce((select sum(costo) from pa where pa.dia = dias.dia and pa.esp), 0), 2)',
  'round(coalesce(pd.costo_esp, 0), 2)',
  E'        from dias\n        left join tj on tj.dia = dias.dia',
  E'        from dias\n        left join vd on vd.dia = dias.dia\n        left join pd on pd.dia = dias.dia\n        left join tj on tj.dia = dias.dia'
]
$q$;

do $$ begin
  execute pg_temp.fc_reemplazos(
    pg_get_functiondef('public.admin_dashboard_finanzas(uuid,date,numeric)'::regprocedure),
    pg_temp.fc_pares_rapido());
end $$;

notify pgrst, 'reload schema';
