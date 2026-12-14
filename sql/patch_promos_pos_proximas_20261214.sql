-- Pantalla del cliente: promos de mostrador del próximo día que tenga (hoy incluido, hasta 7 días).
-- Aplicado en Supabase el 2026-12-14 (migración empleado_promos_pos_proximas_20261214).
create or replace function public.empleado_promos_pos_proximas(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_hoy date := public.fn_hoy_mx();
  v_f   date;
  v_out jsonb;
  v_pid bigint;
  v_pr  jsonb;
begin
  perform public.fn_require_empleado(p_session_token);
  for k in 0..7 loop
    v_f := v_hoy + k;
    v_out := '[]'::jsonb;
    for v_pid in
      select distinct pr.producto_id
        from public.promos_pos_paquete pr
       where pr.activa
         and pr.dia_semana = extract(isodow from v_f)::int
         and pr.fecha_inicio <= v_f
         and (pr.fecha_fin is null or pr.fecha_fin >= v_f)
    loop
      v_pr := public.fn_promo_pos_vigente(v_pid, v_f);
      if v_pr is not null then
        v_out := v_out || jsonb_build_array(v_pr);
      end if;
    end loop;
    if jsonb_array_length(v_out) > 0 then
      return jsonb_build_object('fecha', v_f, 'es_hoy', k = 0, 'promos', v_out);
    end if;
  end loop;
  return jsonb_build_object('fecha', null, 'es_hoy', false, 'promos', '[]'::jsonb);
end;
$fn$;

revoke all on function public.empleado_promos_pos_proximas(uuid) from public;
grant execute on function public.empleado_promos_pos_proximas(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
