-- El vendedor cierra la alerta de una receta: se surtió, no se surtió, o quitar.
-- No borra la receta ni el expediente. Idempotente. lock_timeout 5s.
begin;
set local lock_timeout = '5s';

create or replace function public.empleado_resolver_receta_mostrador(
  p_session_token uuid,
  p_receta_id     bigint,
  p_decision      text,
  p_pedido_id     bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
  v_row   record;
  v_estado text;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  v_estado := lower(trim(coalesce(p_decision, '')));
  if v_estado not in ('surtida', 'no_surtida', 'quitada') then
    return jsonb_build_object('success', false, 'error', 'Decisión no válida');
  end if;
  select id into v_row from public.recetas_consultorio where id = p_receta_id;
  if v_row.id is null then
    return jsonb_build_object('success', false, 'error', 'Receta no encontrada');
  end if;
  update public.recetas_consultorio
    set estado = v_estado,
        surtida_at = case when v_estado = 'surtida' then coalesce(surtida_at, now()) else surtida_at end,
        pedido_surtido_id = case
          when v_estado = 'surtida' then coalesce(p_pedido_id, pedido_surtido_id)
          else pedido_surtido_id
        end
    where id = p_receta_id;
  return jsonb_build_object('success', true, 'estado', v_estado);
end;
$$;

grant execute on function public.empleado_resolver_receta_mostrador(uuid, bigint, text, bigint) to anon, authenticated;

comment on column public.recetas_consultorio.estado is
  'en_caja | impresa | surtida | no_surtida | quitada | cancelada. La cola del vendedor solo muestra en_caja e impresa.';

commit;
