-- =====================================================================
-- 1) Quitar el pago de servicio #271 (31-oct 14:56, Raquel): se tecleó un
--    teléfono (5542768717) como monto de una recarga. Inflaba el corte #150
--    (efectivo_sistema 5,542,769,885) y el «En caja hoy» de Flujo.
--    Se respalda en audit_log; el corte #150 queda con su efectivo real
--    (1,168 → diferencia +$52, que probablemente es la recarga real).
-- 2) Candado: montos imposibles en pagos de servicio ya no entran.
-- 3) Flujo: «Efectivo en el cajón» (turnos abiertos: fondo + efectivo del
--    turno − salidas) además del acumulado desde la apertura.
--                                                    10-dic-2026
-- =====================================================================

do $$
declare v_row jsonb;
begin
  select to_jsonb(ps) into v_row from public.pagos_servicio ps where id = 271 and monto_servicio > 1000000;
  if v_row is not null then
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (2, 'Iván (vía Claude)', 'eliminar_pago_servicio_erroneo', 'pagos_servicio', '271',
      jsonb_build_object('motivo', 'Teléfono tecleado como monto de recarga; Iván pidió quitarlo',
                         'registro', v_row)::text);
    delete from public.pagos_servicio where id = 271;

    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    select 2, 'Iván (vía Claude)', 'corregir_efectivo_sistema', 'cortes_caja', '150',
           jsonb_build_object('antes', c.efectivo_sistema, 'despues', c.efectivo_sistema - 5542768717,
                              'motivo', 'Quitar recarga #271 tecleada con un teléfono')::text
      from public.cortes_caja c where c.id = 150 and c.efectivo_sistema > 1000000;
    update public.cortes_caja set efectivo_sistema = efectivo_sistema - 5542768717
     where id = 150 and efectivo_sistema > 1000000;
  end if;
end $$;

alter table public.pagos_servicio drop constraint if exists pagos_servicio_monto_razonable_chk;
alter table public.pagos_servicio add constraint pagos_servicio_monto_razonable_chk check (
  monto_servicio is null
  or (monto_servicio <= 50000 and (coalesce(categoria, '') <> 'recarga' or monto_servicio <= 3000)));

-- 3) Efectivo en el cajón ahora
create or replace function public.fn_efectivo_cajon_ahora()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public','pg_temp'
as $$
declare
  s        record;
  v_total  numeric := 0;
  v_n      int := 0;
  v_vent   jsonb;
  v_r      jsonb;
  v_desde  timestamptz;
  v_det    jsonb := '[]'::jsonb;
  c        public.cortes_caja;
begin
  for s in select cs.*, u.nombre from public.caja_sesiones cs
             left join public.usuarios u on u.id = cs.empleado_id
            where cs.estado = 'abierta' order by cs.abierta_at loop
    v_vent := public.fn_ventana_corte(s.id, now());
    v_r := public.reconcile_cash_rango((v_vent->>'inicio')::timestamptz, now());
    v_total := v_total + coalesce(s.fondo_contado, 0) + coalesce((v_r->>'efectivo_sistema')::numeric, 0);
    v_n := v_n + 1;
    v_desde := coalesce(v_desde, s.abierta_at);
    v_det := v_det || jsonb_build_array(jsonb_build_object(
      'empleado', s.nombre, 'abierta_at', s.abierta_at, 'fondo', s.fondo_contado,
      'efectivo_turno', coalesce((v_r->>'efectivo_sistema')::numeric, 0),
      'salidas', coalesce((v_r->>'salidas_efectivo')::numeric, 0)));
  end loop;

  if v_n > 0 then
    return jsonb_build_object('fuente', 'turno_abierto', 'monto', round(v_total, 2),
      'desde', v_desde, 'turnos', v_det);
  end if;

  select * into c from public.cortes_caja where anulado_at is null order by created_at desc limit 1;
  return jsonb_build_object('fuente', 'ultimo_corte', 'monto', round(coalesce(c.efectivo_declarado, 0), 2),
    'desde', c.created_at, 'turnos', '[]'::jsonb);
end;
$$;
revoke all on function public.fn_efectivo_cajon_ahora() from public, anon, authenticated;

create or replace function pg_temp.fc_parche(p_fn regprocedure, p_old text, p_new text, p_veces int default 1)
returns void language plpgsql as $f$
declare v_def text; v_n int;
begin
  v_def := pg_get_functiondef(p_fn);
  v_n := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_n <> p_veces then
    raise exception 'fc_parche %: se esperaban % coincidencias y hay %', p_fn, p_veces, v_n;
  end if;
  execute replace(v_def, p_old, p_new);
end $f$;

select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$    'en_caja_hoy', round(v_en_caja, 2),$o$,
  $n$    'en_caja_hoy', round(v_en_caja, 2),
    'efectivo_cajon', public.fn_efectivo_cajon_ahora(),$n$);

notify pgrst, 'reload schema';
