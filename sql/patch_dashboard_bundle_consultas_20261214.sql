-- Dashboard admin (pestaña Operación): las dos funciones de lectura fallaban en CADA carga.
-- 14-dic-2026. Idempotente. Solo lectura (no cambia datos).
--
-- Diagnóstico (logs de Supabase, últimas 24 h: 24 de 24 llamadas con error):
--   • empleado_dashboard_operacion_bundle → 400
--       "column p.nombre must appear in the GROUP BY clause" (bajo_stock) y lo mismo
--       en cortes_con_dif: ORDER BY/LIMIT puestos junto a jsonb_agg, fuera de subconsulta.
--   • empleado_admin_home_snapshot → 404
--       "missing FROM-clause entry for table c": ordena por c.hora fuera de la subconsulta q.
--   • empleado_dashboard_ventas_acumuladas → 404: la función no existe en la base.
--
-- Como las ventas salen de otra función (empleado_dashboard_ventas_serie, que sí funciona),
-- el dashboard se veía "bien" pero todo lo que depende del bundle quedaba vacío sin aviso:
--   Consultas hoy (0), Top 10 productos, alertas de stock en 0 y de cortes con diferencia,
--   recetas surtidas / externas, tiempo promedio de consulta, nombres en Ventas por empleado.
--
-- Cambios además de arreglar los errores:
--   • ped_mes trae el nombre del empleado (antes el front mostraba el id numérico).
--   • ped_items_top: solo renglones de pedidos completados del mes (antes: últimos 1000
--     renglones de cualquier fecha y de cualquier estado, incluso cancelados).

begin;

create or replace function public.empleado_dashboard_operacion_bundle(p_session_token uuid, p_ctx jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_dummy bigint;
  v_ts timestamptz;
  v_te timestamptz;
  v_ys timestamptz;
  v_ye timestamptz;
  v_ws timestamptz;
  v_ps timestamptz;
  v_pe timestamptz;
  v_ms timestamptz;
  v_me timestamptz;
  v_hoy_local date;
  v_ayer_local date;
  v_inicio_mes date;
  v_receta jsonb;
begin
  v_dummy := public.fn_require_empleado(p_session_token);

  v_ts := (p_ctx->>'today_start')::timestamptz;
  v_te := (p_ctx->>'today_end')::timestamptz;
  v_ys := (p_ctx->>'yesterday_start')::timestamptz;
  v_ye := (p_ctx->>'yesterday_end')::timestamptz;
  v_ws := (p_ctx->>'week_start')::timestamptz;
  v_ps := (p_ctx->>'week_prev_start')::timestamptz;
  v_pe := (p_ctx->>'week_prev_end')::timestamptz;
  v_ms := (p_ctx->>'month_start')::timestamptz;
  v_me := (p_ctx->>'month_prev_end')::timestamptz;
  v_hoy_local := (p_ctx->>'hoy_local')::date;
  v_ayer_local := (p_ctx->>'ayer_local')::date;
  v_inicio_mes := (p_ctx->>'inicio_mes_local')::date;

  v_receta := coalesce((
    select jsonb_agg(jsonb_build_object('total', p.total))
    from public.pedidos p
    where (p.estado)::text = 'completado'
      and (p.receta_origen)::text = any (array['medico_farmacapital', 'medico_farmax'])
      and p.created_at >= v_ms
  ), '[]'::jsonb);

  return jsonb_build_object(
    'cfg_rows', coalesce((
      select jsonb_agg(jsonb_build_object('clave', c.clave, 'valor', c.valor))
      from public.configuracion c
      where c.clave = any (array[
        'estimado_receta_externa',
        'meta_ventas_dia', 'meta_ventas_semana', 'meta_ventas_mes',
        'meta_ticket_prom', 'meta_consultas_dia', 'meta_consultas_mes'
      ])
    ), '[]'::jsonb),
    'ped_hoy', coalesce((select jsonb_agg(jsonb_build_object('total', p.total)) from public.pedidos p where (p.estado)::text='completado' and p.created_at >= v_ts and p.created_at <= v_te), '[]'::jsonb),
    'ped_ayer', coalesce((select jsonb_agg(jsonb_build_object('total', p.total)) from public.pedidos p where (p.estado)::text='completado' and p.created_at >= v_ys and p.created_at <= v_ye), '[]'::jsonb),
    'ped_semana', coalesce((select jsonb_agg(jsonb_build_object('total', p.total)) from public.pedidos p where (p.estado)::text='completado' and p.created_at >= v_ws), '[]'::jsonb),
    'ped_semana_ant', coalesce((select jsonb_agg(jsonb_build_object('total', p.total)) from public.pedidos p where (p.estado)::text='completado' and p.created_at >= v_ps and p.created_at <= v_pe), '[]'::jsonb),
    'ped_mes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'total', p.total,
        'atendido_por', p.atendido_por,
        'usuarios', case when u.id is null then null else jsonb_build_object('nombre', u.nombre) end
      ))
      from public.pedidos p
      left join public.usuarios u on u.id = p.atendido_por
      where (p.estado)::text='completado' and p.created_at >= v_ms
    ), '[]'::jsonb),
    'ventas_acumuladas', coalesce((select sum(p.total)::numeric from public.pedidos p where (p.estado)::text='completado'), 0),
    'ped_todos', coalesce((
      select case
        when s.t is null then '[]'::jsonb
        else jsonb_build_array(jsonb_build_object('total', s.t))
      end
      from (select sum(p.total)::numeric as t from public.pedidos p where (p.estado)::text = 'completado') s
    ), '[]'::jsonb),
    'ped_mes_ant', coalesce((select jsonb_agg(jsonb_build_object('total', p.total)) from public.pedidos p where (p.estado)::text='completado' and p.created_at >= (p_ctx->>'month_prev_start')::timestamptz and p.created_at <= v_me), '[]'::jsonb),
    'citas_hoy', coalesce((select jsonb_agg(jsonb_build_object('id', c.id)) from public.citas c where c.fecha = v_hoy_local and coalesce(c.estado,'') <> 'cancelada' and ((c.estado)::text = any(array['completada','pagada']) or coalesce(c.pago_estado,'')='pagada')), '[]'::jsonb),
    'citas_ayer', coalesce((select jsonb_agg(jsonb_build_object('id', c.id)) from public.citas c where c.fecha = v_ayer_local and coalesce(c.estado,'') <> 'cancelada' and ((c.estado)::text = any(array['completada','pagada']) or coalesce(c.pago_estado,'')='pagada')), '[]'::jsonb),
    'ped_mes_tipo', coalesce((select jsonb_agg(jsonb_build_object('total', p.total,'tipo', p.tipo)) from public.pedidos p where (p.estado)::text='completado' and p.created_at >= v_ms), '[]'::jsonb),
    'ped_items_top', coalesce((
      select jsonb_agg(row_js)
      from (
        select jsonb_build_object(
          'cantidad', pi.cantidad,
          'precio_unitario', pi.precio_unitario,
          'productos', jsonb_build_object('nombre', pr.nombre)
        ) as row_js
        from public.pedido_items pi
        join public.pedidos pe on pe.id = pi.pedido_id
        join public.productos pr on pr.id = pi.producto_id
        where (pe.estado)::text = 'completado'
          and pe.created_at >= v_ms
        order by pi.id desc
        limit 3000
      ) q
    ), '[]'::jsonb),
    'bajo_stock', coalesce((
      select jsonb_agg(row_js order by nombre_orden nulls last)
      from (
        select
          jsonb_build_object(
            'id', p.id,
            'nombre', p.nombre,
            'stock', p.stock,
            'stock_minimo', p.stock_minimo,
            'bajo_pedido', coalesce(p.bajo_pedido, false)
          ) as row_js,
          p.nombre as nombre_orden
        from public.productos p
        where coalesce(p.activo,true)
          and coalesce(p.stock,0) <= 0
          and not coalesce(p.bajo_pedido, false)
        order by p.nombre nulls last
        limit 5
      ) q
    ), '[]'::jsonb),
    'por_caducar', coalesce((
      select jsonb_agg(row_js)
      from (
        select jsonb_build_object('producto_id', l.producto_id) as row_js
        from public.lotes l
        where coalesce(l.activo,true)
          and coalesce(l.cantidad_actual,0) > 0
          and l.fecha_caducidad is not null
          and l.fecha_caducidad <= (current_date + interval '30 days')
        limit 200
      ) q
    ), '[]'::jsonb),
    'cortes_con_dif', coalesce((
      select jsonb_agg(row_js order by id_orden desc)
      from (
        select jsonb_build_object('id', cc.id,'diferencia', cc.diferencia) as row_js, cc.id as id_orden
        from public.cortes_caja cc
        where cc.diferencia is not null and cc.diferencia <> 0
        order by cc.id desc
        limit 10
      ) q
    ), '[]'::jsonb),
    'ped_receta_farmax', v_receta,
    'ped_receta_farmacapital', v_receta,
    'citas_receta_ext_mes_count', (
      select count(*)::int from public.citas c
      where c.fecha >= v_inicio_mes
        and coalesce(c.receta_surtido_en,'') = 'externa'
        and coalesce(c.estado,'') <> 'cancelada'
        and ((c.estado)::text = any(array['completada','pagada']) or coalesce(c.pago_estado,'')='pagada')
    ),
    'citas_kpi_mes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'medicamentos_prescritos', c.medicamentos_prescritos,
        'duracion_consulta_segundos', c.duracion_consulta_segundos
      ))
      from public.citas c
      where c.fecha >= v_inicio_mes
        and coalesce(c.estado,'') <> 'cancelada'
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.empleado_admin_home_snapshot(p_session_token uuid, p_hoy_local date, p_today_start timestamp with time zone, p_today_end timestamp with time zone, p_week_start timestamp with time zone, p_month_start timestamp with time zone)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_dummy bigint;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  return jsonb_build_object(
    'citas_agenda_hoy', coalesce((
      select jsonb_agg(q.row_js order by q.hora nulls last)
      from (
        select
          jsonb_build_object(
            'id', c.id,
            'nombre', c.nombre,
            'telefono', c.telefono,
            'hora', c.hora,
            'fecha', c.fecha,
            'motivo', c.motivo,
            'estado', c.estado,
            'pago_estado', c.pago_estado,
            'consumibles_consulta', coalesce(cc.js, '[]'::jsonb)
          ) as row_js,
          c.hora
        from public.citas c
        left join lateral (
          select jsonb_agg(
            jsonb_build_object(
              'id', x.id,
              'cantidad', x.cantidad,
              'precio', x.precio,
              'cobrado', x.cobrado,
              'nombre', x.nombre,
              'producto_id', x.producto_id
            )
            order by x.id
          ) as js
          from public.consumibles_consulta x
          where x.cita_id = c.id
        ) cc on true
        where c.fecha = p_hoy_local
          and (c.estado)::text = any (array['confirmada','en_consulta','completada','pagada'])
      ) q
    ), '[]'::jsonb),
    'ventas_hoy', coalesce((
      select jsonb_agg(jsonb_build_object('total', p.total))
      from public.pedidos p
      where (p.estado)::text = 'completado'
        and p.created_at >= p_today_start
        and p.created_at <= p_today_end
    ), '[]'::jsonb),
    'ventas_semana', coalesce((
      select jsonb_agg(jsonb_build_object('total', p.total))
      from public.pedidos p
      where (p.estado)::text = 'completado'
        and p.created_at >= p_week_start
    ), '[]'::jsonb),
    'ventas_mes', coalesce((
      select jsonb_agg(jsonb_build_object('total', p.total))
      from public.pedidos p
      where (p.estado)::text = 'completado'
        and p.created_at >= p_month_start
    ), '[]'::jsonb),
    'citas_completadas_hoy', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id))
      from public.citas c
      where c.fecha = p_hoy_local
        and coalesce(c.estado, '') <> 'cancelada'
        and (
          (c.estado)::text = any (array['completada','pagada'])
          or coalesce(c.pago_estado, '') = 'pagada'
        )
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.empleado_dashboard_ventas_acumuladas(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
  v_ventas numeric;
  v_tickets int;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  select coalesce(sum(p.total), 0)::numeric, count(*)::int
    into v_ventas, v_tickets
  from public.pedidos p
  where (p.estado)::text = 'completado';
  return jsonb_build_object('ventas_acumuladas', v_ventas, 'tickets', v_tickets);
end;
$$;

grant execute on function public.empleado_dashboard_operacion_bundle(uuid, jsonb) to anon, authenticated;
grant execute on function public.empleado_admin_home_snapshot(uuid, date, timestamptz, timestamptz, timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.empleado_dashboard_ventas_acumuladas(uuid) to anon, authenticated;

commit;
