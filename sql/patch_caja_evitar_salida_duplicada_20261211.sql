-- Evitar sobrante fantasma: misma FACTURA registrada dos veces
-- (POS «Salida de efectivo» + Recibir «Efectivo de la caja, ahora»).
-- Caso 2026-12-11 corte #226: folio 6093298897 → $2090 + $2090.07.
--
-- Regla: pueden ir dos facturas del mismo proveedor; no dos del mismo folio.
-- 1) recepcion_registrar_pago: si el folio del ticket ya está en una salida
--    sin ticket, obliga a ligarla (salida_previa).
-- 2) admin_anular_salida_caja: admin puede anular aunque ya haya corte;
--    luego admin_recalcular_corte actualiza el efectivo_sistema.

create or replace function public.recepcion_registrar_pago(
  p_session_token uuid, p_recepcion_id bigint, p_metodo text,
  p_monto numeric default null, p_salida_id bigint default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  r       public.recepciones;
  v_monto numeric;
  v_s     public.caja_salidas;
  v_met   text;
  v_dup   public.caja_salidas;
  v_folio text;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  select * into r from public.recepciones where id = p_recepcion_id;
  if r.id is null then
    return jsonb_build_object('success', false, 'error', 'Ticket no encontrado');
  end if;
  if p_metodo not in ('efectivo_caja','salida_previa','transferencia','tarjeta','credito','otro') then
    return jsonb_build_object('success', false, 'error', 'Forma de pago inválida');
  end if;
  if exists (select 1 from public.caja_salidas where recepcion_id = r.id and anulada_at is null) then
    return jsonb_build_object('success', false, 'error', 'Este ticket ya tiene registrado su pago con efectivo de caja');
  end if;

  v_met := case when p_metodo = 'salida_previa' then 'efectivo_caja' else p_metodo end;
  v_folio := upper(trim(both from coalesce(r.folio, '')));

  if p_metodo = 'efectivo_caja' then
    v_monto := round(coalesce(nullif(p_monto, 0), nullif(r.total_ticket, 0), r.subtotal_estimado, 0), 2);
    if v_monto <= 0 then
      return jsonb_build_object('success', false, 'error', 'Escribe cuánto se pagó');
    end if;
    -- Misma factura (folio), no solo el mismo proveedor.
    if length(v_folio) >= 5 then
      select s.* into v_dup
        from public.caja_salidas s
       where s.tipo = 'pago_proveedor'
         and s.recepcion_id is null
         and s.anulada_at is null
         and s.created_at > now() - interval '15 days'
         and upper(coalesce(s.concepto, '')) like '%' || v_folio || '%'
       order by s.created_at desc
       limit 1;
      if v_dup.id is not null then
        return jsonb_build_object(
          'success', false,
          'error', format(
            'La factura %s ya tiene una salida de caja ($%s). Elige «Ya se pagó con efectivo de la caja» y lígala. Pueden ir dos facturas del mismo proveedor; no dos veces la misma.',
            v_folio,
            to_char(v_dup.monto, 'FM999999990.00')),
          'salida_sugerida_id', v_dup.id);
      end if;
    end if;
    v_s := public.fn_caja_registrar_salida(v_actor, 'pago_proveedor', v_monto, r.proveedor,
      concat_ws(' · ', 'Pago ticket', nullif(trim(r.folio), '')), null, r.id);
  elsif p_metodo = 'salida_previa' then
    update public.caja_salidas
       set recepcion_id = r.id
     where id = p_salida_id and tipo = 'pago_proveedor' and recepcion_id is null and anulada_at is null
    returning * into v_s;
    if v_s.id is null then
      return jsonb_build_object('success', false, 'error', 'Esa salida ya no está disponible');
    end if;
  end if;

  update public.recepciones
     set pago_metodo = v_met, pago_registrado_at = now(), pago_registrado_por = v_actor
   where id = r.id;
  update public.gastos set metodo_pago = v_met
   where origen = 'recepcion' and ref_id = r.id and eliminado_at is null;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'recepcion_pago',
      'recepciones', r.id::text, jsonb_build_object('metodo', p_metodo, 'salida_id', v_s.id,
        'monto', v_s.monto)::text);
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'pago_metodo', v_met,
    'salida', case when v_s.id is not null then public.fc_caja_salida_json(v_s) end);
end;
$$;

revoke all on function public.recepcion_registrar_pago(uuid, bigint, text, numeric, bigint) from public, anon, authenticated;
grant execute on function public.recepcion_registrar_pago(uuid, bigint, text, numeric, bigint) to service_role;

-- Admin puede anular una salida aunque ya haya corte; recalcular actualiza el cuadre.
create or replace function public.admin_anular_salida_caja(p_session_token uuid, p_id bigint, p_motivo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  v_s     public.caja_salidas;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if trim(coalesce(p_motivo, '')) = '' then
    return jsonb_build_object('success', false, 'error', 'Escribe el motivo');
  end if;
  select * into v_s from public.caja_salidas where id = p_id and anulada_at is null;
  if v_s.id is null then
    return jsonb_build_object('success', false, 'error', 'Salida no encontrada');
  end if;
  update public.caja_salidas
     set anulada_at = now(), anulada_por = v_actor, anulada_motivo = trim(p_motivo)
   where id = p_id;
  if v_s.gasto_id is not null then
    update public.gastos set eliminado_at = now() where id = v_s.gasto_id and eliminado_at is null;
  end if;
  if v_s.recepcion_id is not null then
    update public.recepciones set pago_metodo = null where id = v_s.recepcion_id and pago_metodo = 'efectivo_caja';
    update public.gastos set metodo_pago = null
     where origen = 'recepcion' and ref_id = v_s.recepcion_id;
  end if;
  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'anular_salida_caja',
      'caja_salidas', p_id::text, trim(p_motivo));
  exception when others then null;
  end;
  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.admin_anular_salida_caja(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.admin_anular_salida_caja(uuid, bigint, text) to service_role;
