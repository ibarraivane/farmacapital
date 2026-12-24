-- Dashboard: la serie de ventas dice cuánto de cada día es pedido especial
-- (Exkruthera). El tablero resta eso aunque el celular no alcance a cargar finanzas.
-- Idempotente. No cambia el total bruto: solo agrega el campo especial.

create or replace function public.empleado_dashboard_ventas_serie(
  p_session_token uuid,
  p_desde date
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $func$
declare
  v_dummy bigint;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  if p_desde is null then
    raise exception 'p_desde requerido';
  end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'dia', d.dia,
      'total', d.total,
      'tickets', d.tickets,
      'devoluciones', d.devoluciones,
      'costo', d.costo,
      'ganancia', d.ganancia,
      'especial', d.especial
    ) order by d.dia)
    from (
      select
        coalesce(v.dia, dv.dia) as dia,
        coalesce(v.total, 0)::numeric as total,
        coalesce(v.tickets, 0)::int as tickets,
        coalesce(dv.devoluciones, 0)::numeric as devoluciones,
        coalesce(c.costo, 0)::numeric as costo,
        (
          coalesce(v.total, 0) - coalesce(dv.devoluciones, 0) - coalesce(c.costo, 0)
        )::numeric as ganancia,
        coalesce(e.especial, 0)::numeric as especial
      from (
        select
          ((p.created_at at time zone 'America/Mexico_City')::date) as dia,
          sum(p.total)::numeric as total,
          count(*)::int as tickets
        from public.pedidos p
        where (p.estado)::text = 'completado'
          and ((p.created_at at time zone 'America/Mexico_City')::date) >= p_desde
        group by 1
      ) v
      full outer join (
        select
          ((d.created_at at time zone 'America/Mexico_City')::date) as dia,
          sum(d.total_devuelto)::numeric as devoluciones
        from public.devoluciones d
        where (d.estado)::text = 'aprobada'
          and ((d.created_at at time zone 'America/Mexico_City')::date) >= p_desde
        group by 1
      ) dv on dv.dia = v.dia
      left join (
        select
          ((p.created_at at time zone 'America/Mexico_City')::date) as dia,
          sum(public.fn_costo_linea_mostrador(
            pi.precio_unitario,
            pi.cantidad,
            l.costo_unitario,
            pr.costo,
            pr.precio,
            pr.precio_unidad,
            pr.precio_blister,
            pr.unidades_por_caja::integer,
            pr.piezas_por_blister::integer,
            coalesce(pr.venta_unidad, false)
          ))::numeric as costo
        from public.pedidos p
        join public.pedido_items pi on pi.pedido_id = p.id
        join public.productos pr on pr.id = pi.producto_id
        left join public.lotes l on l.id = pi.lote_id
        where (p.estado)::text = 'completado'
          and ((p.created_at at time zone 'America/Mexico_City')::date) >= p_desde
        group by 1
      ) c on c.dia = coalesce(v.dia, dv.dia)
      left join (
        select
          ((p.created_at at time zone 'America/Mexico_City')::date) as dia,
          sum(p.total)::numeric as especial
        from public.pedidos p
        where (p.estado)::text = 'completado'
          and ((p.created_at at time zone 'America/Mexico_City')::date) >= p_desde
          and exists (
            select 1 from public.v_ventas_especiales x where x.pedido_id = p.id
          )
        group by 1
      ) e on e.dia = coalesce(v.dia, dv.dia)
    ) d
  ), '[]'::jsonb);
end;
$func$;

grant execute on function public.empleado_dashboard_ventas_serie(uuid, date) to anon, authenticated;
