-- =============================================================================
-- FarmaCapital — Expediente en página completa (2026-12-04)
-- Corre Iván en el SQL Editor de Supabase. Idempotente; se puede pegar dos veces.
-- Requiere sql/patch_consultorio_20261204.sql y sql/patch_consultorio_v2_20261204.sql.
--
--  1. empleado_listar_pacientes_expedientes: agrega cliente_id (la lista navega
--     a /admin/expediente/:clienteId). Las llaves anteriores no cambian.
--  2. medico_resolver_cliente_expediente: pacientes viejos que solo tienen
--     teléfono se ligan a su cliente_id (últimos 10 dígitos).
--  3. medico_expediente_completo: una sola llamada con paciente, citas, recetas,
--     cargos y cita de hoy. Cada apertura queda en audit_log ('ver_expediente').
--
-- No borra funciones ni columnas que use el frontend de producción.
-- =============================================================================

begin;

set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 1. Lista de expedientes con cliente_id
-- ---------------------------------------------------------------------------
create or replace function public.empleado_listar_pacientes_expedientes(
  p_session_token uuid,
  p_limite        int default 500
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
  v_lim   int;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  v_lim := greatest(1, least(coalesce(p_limite, 500), 2000));

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'telefono', g.telefono,
        'nombre', g.nombre,
        'primera', g.primera,
        'ultima', g.ultima,
        'n', g.n,
        'n_completadas', g.n_completadas,
        'cliente_id', public.fn_cliente_por_telefono(g.telefono, null, false)
      )
      order by g.ultima desc nulls last
    )
    from (
      select
        trim(c.telefono) as telefono,
        coalesce(
          max(nullif(trim(c.nombre), '')) filter (where c.fecha = sub.ultima),
          max(nullif(trim(c.nombre), ''))
        ) as nombre,
        min(c.fecha) as primera,
        max(c.fecha) as ultima,
        count(*)::int as n,
        count(*) filter (
          where (c.estado)::text in ('completada', 'en_consulta')
             or coalesce(trim(c.diagnostico), '') <> ''
             or c.consulta_fin_at is not null
        )::int as n_completadas
      from public.citas c
      inner join (
        select trim(telefono) as telefono, max(fecha) as ultima
        from public.citas
        where trim(coalesce(telefono, '')) <> ''
          and (estado)::text <> 'cancelada'
        group by trim(telefono)
      ) sub on trim(c.telefono) = sub.telefono
      where trim(coalesce(c.telefono, '')) <> ''
        and (c.estado)::text <> 'cancelada'
      group by trim(c.telefono), sub.ultima
      having count(*) filter (
        where (c.estado)::text in ('completada', 'en_consulta')
           or coalesce(trim(c.diagnostico), '') <> ''
           or c.consulta_fin_at is not null
      ) > 0
      order by max(c.fecha) desc nulls last
      limit v_lim
    ) g
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_listar_pacientes_expedientes(uuid, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Teléfono → cliente_id (crea el cliente si el paciente solo existe en citas)
-- ---------------------------------------------------------------------------
create or replace function public.medico_resolver_cliente_expediente(
  p_session_token uuid,
  p_telefono      text,
  p_nombre        text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cli bigint;
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  v_cli := public.fn_cliente_por_telefono(p_telefono, p_nombre, true);
  if v_cli is null then
    return jsonb_build_object('success', false, 'error', 'Falta un teléfono válido para ligar al paciente');
  end if;
  return jsonb_build_object('success', true, 'cliente_id', v_cli);
end;
$$;

grant execute on function public.medico_resolver_cliente_expediente(uuid, text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Expediente completo en una llamada
--    p_auditar = false solo para refrescar la pantalla ya abierta (p. ej. tras Editar).
-- ---------------------------------------------------------------------------
create or replace function public.medico_expediente_completo(
  p_session_token uuid,
  p_cliente_id    bigint,
  p_auditar       boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor   bigint;
  v_cli     record;
  v_ficha   record;
  v_tel10   text;
  v_hoy     date := (now() at time zone 'America/Mexico_City')::date;
  v_ids     bigint[];
  v_citas   jsonb;
  v_recetas jsonb;
  v_cargos  jsonb;
  v_cita_hoy jsonb;
begin
  v_actor := public.fn_require_medico_o_admin(p_session_token);

  select id, nombre, telefono into v_cli from public.clientes where id = p_cliente_id;
  if v_cli.id is null then
    return jsonb_build_object('existe', false);
  end if;

  v_tel10 := public.fn_digits_mx(v_cli.telefono);
  select * into v_ficha from public.paciente_ficha where cliente_id = v_cli.id;

  select coalesce(array_agg(c.id), '{}'::bigint[]) into v_ids
  from public.citas c
  where (c.estado)::text <> 'cancelada'
    and (
      c.cliente_id = v_cli.id
      or (length(v_tel10) = 10 and public.fn_digits_mx(c.telefono) = v_tel10)
    );

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'id', q.id,
             'fecha', q.fecha,
             'hora', q.hora,
             'estado', q.estado,
             'motivo', q.motivo,
             'diagnostico', q.diagnostico,
             'signos_vitales', q.signos_vitales,
             'notas_medico', q.notas_medico,
             'expediente_json', q.expediente_json,
             'medicamentos_prescritos', q.medicamentos_prescritos,
             'duracion_consulta_segundos', q.duracion_consulta_segundos,
             'seguimiento_fecha', q.seguimiento_fecha,
             'seguimiento_nota', q.seguimiento_nota,
             'consulta_fin_at', q.consulta_fin_at
           )
           order by q.fecha desc, q.hora desc nulls last
         ), '[]'::jsonb)
    into v_citas
  from (
    select c.*
    from public.citas c
    where c.id = any(v_ids)
    order by c.fecha desc, c.hora desc nulls last
    limit 500
  ) q;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]'::jsonb)
    into v_recetas
  from (
    select r.*
    from public.recetas_consultorio r
    where (r.estado)::text <> 'cancelada'
      and (
        r.cita_id = any(v_ids)
        or (length(v_tel10) = 10 and public.fn_digits_mx(r.paciente_telefono) = v_tel10)
      )
    order by r.created_at desc
    limit 200
  ) r;

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'id', g.id,
             'cita_id', g.cita_id,
             'tipo', g.tipo,
             'nombre', g.nombre,
             'precio', g.precio,
             'estado', g.estado
           )
           order by g.created_at
         ), '[]'::jsonb)
    into v_cargos
  from public.cita_cargos g
  where g.cita_id = any(v_ids)
    and (g.estado)::text <> 'cancelado';

  select jsonb_build_object(
           'id', c.id, 'fecha', c.fecha, 'hora', c.hora,
           'estado', c.estado, 'motivo', c.motivo
         )
    into v_cita_hoy
  from public.citas c
  where c.id = any(v_ids)
    and c.fecha::date = v_hoy
  order by case when (c.estado)::text in ('completada', 'no_asistio') then 1 else 0 end,
           c.hora
  limit 1;

  if coalesce(p_auditar, true) then
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (
      v_actor,
      (select nombre from public.usuarios where id = v_actor),
      'ver_expediente',
      'clientes',
      v_cli.id::text,
      '{}'
    );
  end if;

  return jsonb_build_object(
    'existe', true,
    'paciente', jsonb_build_object(
      'cliente_id', v_cli.id,
      'nombre', v_cli.nombre,
      'telefono', v_cli.telefono,
      'ficha_existe', v_ficha.cliente_id is not null,
      'fecha_nacimiento', v_ficha.fecha_nacimiento,
      'edad', public.fn_edad_anios(v_ficha.fecha_nacimiento),
      'sexo', v_ficha.sexo,
      'alergias', v_ficha.alergias,
      'antecedentes', v_ficha.antecedentes,
      'tipo_sangre', v_ficha.tipo_sangre,
      'ficha_updated_at', v_ficha.updated_at
    ),
    'citas', v_citas,
    'recetas', v_recetas,
    'cargos', v_cargos,
    'cita_hoy', v_cita_hoy
  );
end;
$$;

grant execute on function public.medico_expediente_completo(uuid, bigint, boolean) to anon, authenticated;

commit;

-- =============================================================================
-- VERIFICACION (solo lectura)
-- =============================================================================
select
  (select count(*) from pg_proc where proname in (
     'medico_expediente_completo', 'medico_resolver_cliente_expediente',
     'empleado_listar_pacientes_expedientes', 'fn_cliente_por_telefono'))
                                                                          as funciones_ok,
  (select count(*) from public.audit_log where accion = 'ver_expediente') as aperturas_auditadas;
