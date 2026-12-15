-- Nombre con el que la pantalla del cliente dice "Te atendió …".
-- Sin dato, la app usa el primer nombre.
alter table public.usuarios add column if not exists nombre_pantalla text;

update public.usuarios set nombre_pantalla = 'Raquel'  where id = 14 and nombre_pantalla is null;
update public.usuarios set nombre_pantalla = 'Dulce'   where id = 15 and nombre_pantalla is null;
update public.usuarios set nombre_pantalla = 'Cynthia' where id = 13 and nombre_pantalla is null;

create or replace function public.empleado_nombre_pantalla(p_session_token uuid)
returns text
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_id bigint;
  v_out text;
begin
  v_id := public.fn_require_empleado(p_session_token);
  select coalesce(nullif(btrim(nombre_pantalla), ''), split_part(btrim(nombre), ' ', 1))
    into v_out
    from public.usuarios where id = v_id;
  return v_out;
end;
$$;

revoke all on function public.empleado_nombre_pantalla(uuid) from public;
grant execute on function public.empleado_nombre_pantalla(uuid) to anon, authenticated;
