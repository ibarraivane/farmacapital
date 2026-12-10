-- =====================================================================
-- Estado de resultados por mes, trimestre o año · 10-dic-2026
-- admin_estado_resultados_periodo(token, tipo, anio, num)
--   tipo 'mes' (num 1-12) | 'trimestre' (num 1-4) | 'anio' (num ignorado)
-- Compara contra el periodo anterior del mismo tipo; si el periodo va en
-- curso, contra los mismos días del anterior.
-- =====================================================================
create or replace function public.admin_estado_resultados_periodo(
  p_session_token uuid, p_tipo text default 'mes', p_anio int default null, p_num int default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_hoy     date := (now() at time zone 'America/Mexico_City')::date;
  v_tipo    text := case when p_tipo in ('mes','trimestre','anio') then p_tipo else 'mes' end;
  v_anio    int := coalesce(p_anio, extract(year from v_hoy)::int);
  v_num     int;
  v_paso    interval;
  v_desde   date;
  v_fin     date;
  v_hasta   date;
  v_parcial boolean;
  v_dias    int;
  v_pdesde  date;
  v_phasta  date;
  v_primero date;
begin
  perform public.fn_require_admin(p_session_token);
  perform public.fn_gastos_fijos_generar(null);

  if v_tipo = 'mes' then
    v_num := least(greatest(coalesce(p_num, extract(month from v_hoy)::int), 1), 12);
    v_desde := make_date(v_anio, v_num, 1);
    v_paso := interval '1 month';
  elsif v_tipo = 'trimestre' then
    v_num := least(greatest(coalesce(p_num, ((extract(month from v_hoy)::int - 1) / 3) + 1), 1), 4);
    v_desde := make_date(v_anio, (v_num - 1) * 3 + 1, 1);
    v_paso := interval '3 months';
  else
    v_num := null;
    v_desde := make_date(v_anio, 1, 1);
    v_paso := interval '1 year';
  end if;

  v_fin := (v_desde + v_paso)::date;
  v_parcial := v_hoy < v_fin - 1;
  v_hasta := least(v_fin, v_hoy + 1);
  if v_hasta <= v_desde then
    v_hasta := v_desde + 1;
  end if;
  v_dias := v_hasta - v_desde;
  v_pdesde := (v_desde - v_paso)::date;
  v_phasta := case when v_parcial then least(v_pdesde + v_dias, v_desde) else v_desde end;

  select least(
      coalesce((select min(fecha) from gastos where eliminado_at is null), v_hoy),
      coalesce((select min((created_at at time zone 'America/Mexico_City')::date)
                  from pedidos where estado = 'completado'), v_hoy))
    into v_primero;

  return jsonb_build_object(
    'success', true,
    'meta', jsonb_build_object(
      'tipo', v_tipo,
      'anio', v_anio,
      'num', v_num,
      'mes', case when v_tipo = 'mes' then v_num end,
      'desde', v_desde,
      'hasta', v_hasta - 1,
      'parcial', v_parcial,
      'dias', v_dias,
      'dias_periodo', v_fin - v_desde,
      'prev_desde', v_pdesde,
      'prev_hasta', v_phasta - 1,
      'hoy', v_hoy,
      'primer_mes', to_char(date_trunc('month', v_primero), 'YYYY-MM'),
      'generado_por', (select u.nombre from usuarios u join sesiones s on s.usuario_id = u.id
                        where s.token = p_session_token)
    ),
    'actual', public.fn_er_periodo(v_desde, v_hasta),
    'anterior', public.fn_er_periodo(v_pdesde, v_phasta),
    'extraordinarias', coalesce((
      select jsonb_agg(jsonb_build_object(
               'pedido_id', x.pedido_id,
               'fecha', (p.created_at at time zone 'America/Mexico_City')::date,
               'total', p.total,
               'costo', (select round(sum(pa.cantidad * coalesce(nullif(pa.costo_unitario, 0), pr.costo)), 2)
                           from v_rep_partida pa left join productos pr on pr.id = pa.producto_id
                          where pa.venta_id = x.pedido_id),
               'cliente', coalesce(c.nombre, ''),
               'motivo', x.motivo) order by p.created_at)
        from ventas_extraordinarias x
        join pedidos p on p.id = x.pedido_id
        left join clientes c on c.id = p.cliente_id
       where (p.created_at at time zone 'America/Mexico_City')::date >= v_desde
         and (p.created_at at time zone 'America/Mexico_City')::date < v_hasta), '[]'::jsonb),
    'gastos_detalle', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'fecha', g.fecha, 'concepto', g.concepto,
               'categoria', g.categoria, 'monto', g.monto, 'origen', g.origen,
               'proveedor', g.proveedor) order by g.categoria, g.fecha, g.id)
        from gastos g
       where g.eliminado_at is null and g.fecha >= v_desde and g.fecha < v_hasta), '[]'::jsonb),
    'gastos_fijos_mes', coalesce((
      select round(sum(case when p.periodicidad = 'semanal' then p.monto * 52 / 12 else p.monto end), 2)
        from gastos_fijos p where p.activa and p.eliminada_at is null), 0)
  );
end;
$$;

notify pgrst, 'reload schema';
