-- =====================================================================
-- Detalle de un corte (admin/gerente): entrar al corte, ver todas las
-- ventas, recargas, devoluciones y salidas de ese turno, corregirlas y
-- recalcular el corte con los cambios.                     10-dic-2026
--
-- · fn_corte_ventana(corte): la misma ventana que usó el corte al hacerse
--   (bitácora del corte → sesión de caja → corte previo / inicio del día).
-- · admin_corte_detalle(token, corte): números guardados vs. números con
--   lo que hay hoy en el sistema (si se corrigió una venta, se nota).
-- · admin_recalcular_corte(token, corte): vuelve a calcular efectivo del
--   sistema, tarjeta, SPEI y Mercado Pago de esa ventana. El conteo que
--   hizo la vendedora (declarado y fondo) no se toca. Queda en bitácora.
-- =====================================================================

create or replace function public.fn_corte_ventana(p_corte_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public','pg_temp'
as $$
declare
  c       public.cortes_caja;
  v_ini   timestamptz;
  v_fin   timestamptz;
  v_fuente text;
begin
  select * into c from public.cortes_caja where id = p_corte_id;
  if c.id is null then
    return null;
  end if;

  select (a.detalle->>'ventana_inicio')::timestamptz, (a.detalle->>'ventana_fin')::timestamptz
    into v_ini, v_fin
    from public.audit_log a
   where a.accion = 'corte_caja' and a.tabla = 'cortes_caja' and a.registro_id = c.id::text
     and jsonb_typeof(a.detalle) = 'object' and a.detalle ? 'ventana_inicio'
   order by a.id desc limit 1;
  v_fuente := 'bitacora';

  if v_ini is null then
    select s.abierta_at into v_ini from public.caja_sesiones s where s.corte_id = c.id limit 1;
    v_fin := c.created_at;
    v_fuente := 'sesion';
  end if;
  if v_ini is null then
    v_ini := coalesce(
      (select max(x.created_at) from public.cortes_caja x
        where x.created_at < c.created_at and x.anulado_at is null),
      ((c.fecha)::timestamp at time zone 'America/Mexico_City'));
    v_fin := c.created_at;
    v_fuente := 'corte_previo';
  end if;

  return jsonb_build_object('inicio', v_ini, 'fin', coalesce(v_fin, c.created_at), 'fuente', v_fuente);
end;
$$;
revoke all on function public.fn_corte_ventana(bigint) from public, anon, authenticated;

create or replace function public.admin_corte_detalle(p_session_token uuid, p_corte_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  c      public.cortes_caja;
  v_vent jsonb;
  v_r    jsonb;
  v_ajus numeric;
  v_sis  numeric;
begin
  perform public.fn_require_admin(p_session_token);
  select * into c from public.cortes_caja where id = p_corte_id and anulado_at is null;
  if c.id is null then
    return jsonb_build_object('success', false, 'error', 'Corte no encontrado');
  end if;
  v_vent := public.fn_corte_ventana(c.id);
  v_r := public.reconcile_cash_rango((v_vent->>'inicio')::timestamptz, (v_vent->>'fin')::timestamptz);
  select coalesce(sum(efecto), 0) into v_ajus from public.cortes_ajustes where corte_id = c.id and anulado_at is null;
  v_sis := coalesce((v_r->>'efectivo_sistema')::numeric, 0);

  return jsonb_build_object(
    'success', true,
    'corte', jsonb_build_object(
      'id', c.id, 'fecha', c.fecha, 'turno', c.turno,
      'cajero', (select nombre from public.usuarios where id = c.empleado_id),
      'hora_apertura', c.hora_apertura, 'hora_cierre', c.hora_cierre,
      'fondo_inicial', c.fondo_inicial, 'efectivo_declarado', c.efectivo_declarado,
      'efectivo_sistema', c.efectivo_sistema, 'tarjeta', c.total_tarjeta, 'spei', c.total_spei,
      'mercadopago', c.total_mercadopago, 'diferencia', c.diferencia,
      'ajuste_total', v_ajus, 'diferencia_ajustada', c.diferencia + v_ajus,
      'notas', c.notas),
    'ventana', v_vent,
    'actual', jsonb_build_object(
      'efectivo_sistema', round(v_sis, 2),
      'tarjeta', round(coalesce((v_r->>'tarjeta')::numeric, 0), 2),
      'spei', round(coalesce((v_r->>'spei')::numeric, 0), 2),
      'mercadopago', round(coalesce((v_r->>'mercadopago')::numeric, 0), 2),
      'salidas_efectivo', round(coalesce((v_r->>'salidas_efectivo')::numeric, 0), 2),
      'diferencia', round(c.efectivo_declarado - (c.fondo_inicial + v_sis), 2),
      'diferencia_ajustada', round(c.efectivo_declarado - (c.fondo_inicial + v_sis) + v_ajus, 2),
      'desglose', v_r),
    'cambio', (abs(v_sis - c.efectivo_sistema) >= 0.005
               or abs(coalesce((v_r->>'tarjeta')::numeric, 0) - c.total_tarjeta) >= 0.005
               or abs(coalesce((v_r->>'spei')::numeric, 0) - c.total_spei) >= 0.005
               or abs(coalesce((v_r->>'mercadopago')::numeric, 0) - c.total_mercadopago) >= 0.005),
    'ajustes', public.fn_corte_ajustes_json(c.id),
    'salidas', coalesce((
      select jsonb_agg(public.fc_caja_salida_json(s) order by s.created_at)
        from public.caja_salidas s
       where s.anulada_at is null
         and s.created_at > (v_vent->>'inicio')::timestamptz
         and s.created_at <= (v_vent->>'fin')::timestamptz), '[]'::jsonb),
    'devoluciones', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'pedido_id', d.pedido_id, 'motivo', d.motivo,
               'efectivo', d.monto_efectivo, 'created_at', d.created_at) order by d.created_at)
        from public.devoluciones d
       where d.estado = 'aprobada'
         and d.created_at > (v_vent->>'inicio')::timestamptz
         and d.created_at <= (v_vent->>'fin')::timestamptz), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_recalcular_corte(p_session_token uuid, p_corte_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  c       public.cortes_caja;
  v_vent  jsonb;
  v_r     jsonb;
  n       public.cortes_caja;
  v_ajus  numeric;
begin
  v_actor := public.fn_require_admin(p_session_token);
  select * into c from public.cortes_caja where id = p_corte_id and anulado_at is null for update;
  if c.id is null then
    return jsonb_build_object('success', false, 'error', 'Corte no encontrado');
  end if;
  v_vent := public.fn_corte_ventana(c.id);
  v_r := public.reconcile_cash_rango((v_vent->>'inicio')::timestamptz, (v_vent->>'fin')::timestamptz);

  update public.cortes_caja
     set efectivo_sistema = round(coalesce((v_r->>'efectivo_sistema')::numeric, 0), 2),
         total_tarjeta = round(coalesce((v_r->>'tarjeta')::numeric, 0), 2),
         total_spei = round(coalesce((v_r->>'spei')::numeric, 0), 2),
         total_mercadopago = round(coalesce((v_r->>'mercadopago')::numeric, 0), 2)
   where id = c.id
  returning * into n;

  select coalesce(sum(efecto), 0) into v_ajus from public.cortes_ajustes where corte_id = c.id and anulado_at is null;
  update public.cortes_caja
     set diferencia_revisada = (abs(n.diferencia + v_ajus) < 0.5) or coalesce(diferencia_revisada, false)
   where id = c.id;

  if (c.efectivo_sistema, c.total_tarjeta, c.total_spei, c.total_mercadopago)
     is distinct from (n.efectivo_sistema, n.total_tarjeta, n.total_spei, n.total_mercadopago) then
    begin
      insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
      values (v_actor, (select nombre from public.usuarios where id = v_actor), 'recalcular_corte',
        'cortes_caja', c.id::text, jsonb_build_object(
          'antes', jsonb_build_object('efectivo_sistema', c.efectivo_sistema, 'tarjeta', c.total_tarjeta,
                                      'spei', c.total_spei, 'mercadopago', c.total_mercadopago, 'diferencia', c.diferencia),
          'despues', jsonb_build_object('efectivo_sistema', n.efectivo_sistema, 'tarjeta', n.total_tarjeta,
                                        'spei', n.total_spei, 'mercadopago', n.total_mercadopago, 'diferencia', n.diferencia),
          'ventana', v_vent));
    exception when others then null;
    end;
  end if;

  return jsonb_build_object('success', true, 'corte_id', c.id,
    'diferencia_antes', c.diferencia, 'diferencia', n.diferencia,
    'diferencia_ajustada', round(n.diferencia + v_ajus, 2),
    'cambio', (c.efectivo_sistema, c.total_tarjeta, c.total_spei, c.total_mercadopago)
              is distinct from (n.efectivo_sistema, n.total_tarjeta, n.total_spei, n.total_mercadopago));
end;
$$;

notify pgrst, 'reload schema';
