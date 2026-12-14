-- Lista del buscador del médico: medicamentos con existencia que vencen en 90 días.
-- El cliente descarta desodorante, leche, shampoo y lo que no es forma de medicamento.
-- Idempotente. lock_timeout 5s.
begin;
set local lock_timeout = '5s';

create or replace function public.empleado_listar_por_caducar_receta(
  p_session_token uuid,
  p_dias          int default 90
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoy  date := (now() at time zone 'America/Mexico_City')::date;
  v_dias int := greatest(1, least(coalesce(p_dias, 90), 180));
begin
  perform public.fn_require_empleado(p_session_token);

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.dias_para_vencer, x.id)
    from (
      select
        p.id,
        p.nombre,
        p.principio_activo,
        p.concentracion,
        p.forma_farmaceutica,
        p.presentacion,
        public.fn_contenido_empaque(p.presentacion, p.nombre, p.forma_farmaceutica) as contenido,
        p.marca,
        p.precio,
        coalesce(p.requiere_receta, false) as requiere_receta,
        coalesce(p.controlado, false) as controlado,
        lt.existencia,
        lt.caducidad_proxima,
        (lt.caducidad_proxima - v_hoy) as dias_para_vencer
      from public.productos p
      join lateral (
        select
          coalesce(sum(l.cantidad_actual) filter (
            where coalesce(l.activo, true)
              and l.cantidad_actual > 0
              and (l.fecha_caducidad is null or l.fecha_caducidad >= v_hoy)
          ), 0)::int as existencia,
          min(l.fecha_caducidad) filter (
            where coalesce(l.activo, true)
              and l.cantidad_actual > 0
              and l.fecha_caducidad >= v_hoy
          ) as caducidad_proxima
        from public.lotes l
        where l.producto_id = p.id
      ) lt on true
      where coalesce(p.activo, true)
        and coalesce(p.tipo, '') <> 'servicio'
        and lt.existencia > 0
        and lt.caducidad_proxima is not null
        and lt.caducidad_proxima <= v_hoy + v_dias
    ) x
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_listar_por_caducar_receta(uuid, int) to anon, authenticated;

commit;
