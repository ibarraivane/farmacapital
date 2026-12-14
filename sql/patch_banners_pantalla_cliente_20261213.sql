-- Pantalla del cliente (2026-12-13)
--
-- 1) admin_upsert_banner ya escribe video_url e imagen_url_mobile, pero esas columnas no
--    existían en public.banners: guardar un banner fallaba con
--    «column "video_url" of relation "banners" does not exist». Se agregan.
-- 2) La zona nueva «pantalla» (slot = 'pantalla') no necesita cambio de esquema:
--    slot es texto libre. La tienda la ignora y /pantalla-cliente la usa.
--
-- Idempotente. Solo agrega columnas que aceptan null.

set lock_timeout = '5s';

alter table public.banners add column if not exists video_url text;
alter table public.banners add column if not exists imagen_url_mobile text;

comment on column public.banners.video_url is
  'Video (mp4) del banner. En /pantalla-cliente se reproduce completo y sin sonido; imagen_url sirve de portada.';
comment on column public.banners.slot is
  'hero | strip | tile | popup | semana | pantalla (pantalla = solo en /pantalla-cliente, no en la tienda).';

-- 3) La franja del médico en la pantalla dice «Atendiendo a un paciente» cuando hay una
--    consulta iniciada y sin terminar. El POS ya recarga las citas cada 30 s con esta RPC;
--    solo se le agregan dos campos (inicio y fin de la consulta). Nada más cambia.
create or replace function public.empleado_listar_citas_ventana_pos(p_session_token uuid, p_desde date, p_hasta date)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_dummy bigint;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(row_js order by fecha_ord, hora_ord nulls last)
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
          'canal', c.canal,
          'pago_estado', c.pago_estado,
          'pedido_consulta_id', c.pedido_consulta_id,
          'precio_consulta_cobrado', c.precio_consulta_cobrado,
          'ingreso_doctor', c.ingreso_doctor,
          'ingreso_farmacia', c.ingreso_farmacia,
          'confirmada_inicio_at', c.confirmada_inicio_at,
          'consulta_fin_at', c.consulta_fin_at,
          'consumibles_consulta', coalesce(cc.js, '[]'::jsonb)
        ) as row_js,
        c.fecha as fecha_ord,
        c.hora as hora_ord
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
          ) order by x.id
        ) as js
        from public.consumibles_consulta x
        where x.cita_id = c.id
      ) cc on true
      where c.fecha >= p_desde and c.fecha <= p_hasta
        and coalesce(c.estado, '') <> 'cancelada'
    ) q
  ), '[]'::jsonb);
end;
$function$;
