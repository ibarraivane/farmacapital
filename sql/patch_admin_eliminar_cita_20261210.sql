-- =====================================================================
-- Admin/gerente: borrar una cita o consulta (pruebas, duplicadas, mal
-- capturadas). Se guarda una copia completa en audit_log (cita, cargos,
-- receta y consumibles). No se borra si ya tiene una venta ligada en
-- caja: primero se hace la devolución.                     10-dic-2026
-- =====================================================================
create or replace function public.admin_eliminar_cita(p_session_token uuid, p_cita_id bigint, p_motivo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  c       public.citas;
  v_copia jsonb;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if trim(coalesce(p_motivo, '')) = '' then
    return jsonb_build_object('success', false, 'error', 'Escribe por qué se borra');
  end if;
  select * into c from public.citas where id = p_cita_id;
  if c.id is null then
    return jsonb_build_object('success', false, 'error', 'Cita no encontrada');
  end if;
  if c.pedido_consulta_id is not null
     or exists (select 1 from public.cita_cargos x where x.cita_id = c.id and x.pedido_id is not null) then
    return jsonb_build_object('success', false, 'error',
      'Esta consulta ya se cobró en caja. Haz primero la devolución de la venta y luego bórrala, o márcala como cancelada.');
  end if;

  v_copia := jsonb_build_object(
    'cita', to_jsonb(c),
    'cargos', coalesce((select jsonb_agg(to_jsonb(x)) from public.cita_cargos x where x.cita_id = c.id), '[]'::jsonb),
    'recetas', coalesce((select jsonb_agg(to_jsonb(r)) from public.recetas_consultorio r where r.cita_id = c.id), '[]'::jsonb),
    'consumibles', coalesce((select jsonb_agg(to_jsonb(k)) from public.consumibles_consulta k where k.cita_id = c.id), '[]'::jsonb),
    'motivo', trim(p_motivo));

  insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
  values (v_actor, (select nombre from public.usuarios where id = v_actor), 'eliminar_cita', 'citas',
          c.id::text, v_copia);

  update public.citas set receta_id = null where id = c.id;
  delete from public.consumibles_consulta where cita_id = c.id
     or cargo_id in (select id from public.cita_cargos where cita_id = c.id);
  delete from public.cita_cargos where cita_id = c.id;
  delete from public.recetas_consultorio where cita_id = c.id;
  delete from public.citas where id = c.id;

  return jsonb_build_object('success', true, 'id', c.id);
end;
$$;

notify pgrst, 'reload schema';
