-- YA APLICADO en producción el 28-dic-2026 (migración recepcion_enviar_olvidados_a_autorizar_20261228).
-- Se puede volver a correr: no duplica nada.
--
-- Ticket con TODO confirmado pero sin cerrar: Recibir ya no lo lista y Por autorizar tampoco
-- (pasó con Cityfarma S04714). Tras 30 min sin movimiento se cierra solo y pasa a
-- Por autorizar cuando un admin entra a Recibir. No crea lotes ni stock.
--
-- Si se redefinen admin_recepcion_por_autorizar o admin_recepcion_por_autorizar_conteo,
-- conservar la llamada a fc_recepcion_enviar_olvidados().
create or replace function public.fc_recepcion_enviar_olvidados()
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  r record;
  v_subtotal numeric;
  v_alta int;
  v_n int := 0;
begin
  for r in
    select x.id, x.folio, x.total_ticket
    from public.recepciones x
    where x.estado = 'borrador'
      and x.updated_at < now() - interval '30 minutes'
      and exists (select 1 from public.recepcion_items i
                   where i.recepcion_id = x.id and i.confirmado and i.revision_estado = 'pendiente')
      and not exists (select 1 from public.recepcion_items i
                       where i.recepcion_id = x.id
                         and (not coalesce(i.confirmado, false) or i.fecha_caducidad is null))
    order by x.id
    for update of x skip locked
  loop
    select coalesce(sum(cantidad * coalesce(costo_estimado, 0)), 0),
           count(*) filter (where pendiente_alta)
      into v_subtotal, v_alta
      from public.recepcion_items where recepcion_id = r.id;

    update public.recepciones
       set estado = case when v_alta > 0 then 'pendiente_alta' else 'confirmada' end,
           subtotal_estimado = round(v_subtotal, 2),
           diferencia = case when r.total_ticket is null then 0 else round(v_subtotal - r.total_ticket, 2) end,
           cerrado_en = now(),
           updated_at = now()
     where id = r.id;

    insert into public.audit_log (usuario_nombre, accion, tabla, registro_id, detalle)
    values ('Sistema', 'recepcion_cierre_automatico', 'recepciones', r.id::text,
            jsonb_build_object('folio', r.folio, 'motivo', 'Todo confirmado y sin cerrar por mas de 30 min'));
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$function$;

revoke all on function public.fc_recepcion_enviar_olvidados() from public, anon, authenticated;

do $do$
declare
  f text;
  d text;
  nuevo text;
begin
  foreach f in array array['admin_recepcion_por_autorizar', 'admin_recepcion_por_autorizar_conteo'] loop
    select pg_get_functiondef(oid) into strict d
      from pg_proc where proname = f and pronamespace = 'public'::regnamespace;
    if position('fc_recepcion_enviar_olvidados' in d) = 0 then
      nuevo := replace(d, 'perform public.fn_require_admin(p_session_token);',
        'perform public.fn_require_admin(p_session_token);' || chr(10) ||
        '  perform public.fc_recepcion_enviar_olvidados();');
      if nuevo = d then raise exception 'No se pudo parchar %', f; end if;
      execute nuevo;
    end if;
  end loop;
end
$do$;
