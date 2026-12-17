-- Expediente por paciente, no por teléfono; búsqueda por nombre o teléfono (2026-12-16)
--
-- Iván: las citas se buscan por nombre o por teléfono; si no está, se registra. Un niño (o alguien
-- sin celular) se registra con el teléfono de mamá, papá o quien lo acompañe, como teléfono de
-- contacto.
--
-- clientes.telefono es UNIQUE (tienda, puntos), así que dos pacientes no pueden tener el mismo
-- teléfono propio. El niño queda con clientes.telefono = null y paciente_ficha.telefono_contacto =
-- el de mamá. La cita lleva ese teléfono (para recordatorios) y cliente_id = el niño.
--
-- Por eso todo lo del consultorio se liga por citas.cliente_id. El teléfono solo sirve de respaldo
-- para citas viejas sin paciente.
--
-- Idempotente. Usa lock_timeout.

set lock_timeout = '5s';

alter table public.paciente_ficha add column if not exists telefono_contacto text;

-- Clientes eliminados liberan su teléfono (como ya hace admin_eliminar_paciente_con_expediente).
-- Si no, crear un cliente con ese número choca con el UNIQUE.
update public.clientes
   set telefono = 'DEL-' || id
 where eliminado_at is not null
   and telefono is not null
   and telefono not like 'DEL-%';

-- Citas viejas con teléfono válido y sin paciente: se ligan.
update public.citas c
   set cliente_id = public.fn_cliente_por_telefono(c.telefono, c.nombre, true)
 where c.cliente_id is null
   and length(public.fn_digits_mx(c.telefono)) = 10;

-- Toda cita nueva con teléfono válido queda ligada a un paciente.
create or replace function public.fn_trg_cita_cliente()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.cliente_id is null and length(coalesce(public.fn_digits_mx(new.telefono), '')) = 10 then
    new.cliente_id := public.fn_cliente_por_telefono(new.telefono, new.nombre, true);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_citas_cliente on public.citas;
create trigger trg_citas_cliente
  before insert on public.citas
  for each row execute function public.fn_trg_cita_cliente();

-- Dueño del teléfono (no incluye contactos). Al crear, libera el número de un cliente eliminado.
create or replace function public.fn_cliente_por_telefono(p_telefono text, p_nombre text default null, p_crear boolean default false)
returns bigint
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_raw text := nullif(trim(coalesce(p_telefono, '')), '');
  v_d10 text := public.fn_digits_mx(p_telefono);
  v_id  bigint;
begin
  if v_raw is null then
    return null;
  end if;
  if length(v_d10) = 10 then
    select id into v_id
    from public.clientes
    where public.fn_digits_mx(telefono) = v_d10
      and eliminado_at is null
    order by id
    limit 1;
  else
    select id into v_id from public.clientes
     where trim(telefono) = v_raw and eliminado_at is null
     order by id limit 1;
  end if;
  if v_id is null and p_crear then
    if length(v_d10) = 10 then
      update public.clientes set telefono = 'DEL-' || id
       where eliminado_at is not null and public.fn_digits_mx(telefono) = v_d10;
    end if;
    insert into public.clientes (nombre, telefono, puntos)
    values (
      coalesce(nullif(trim(coalesce(p_nombre, '')), ''), 'Paciente'),
      coalesce(public.fn_telefono_mx_whatsapp(v_raw), v_raw),
      0
    )
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- Resumen para elegir al paciente correcto.
create or replace function public.fn_paciente_resumen(p_cliente_id bigint)
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select jsonb_build_object(
    'cliente_id', c.id,
    'nombre', c.nombre,
    'telefono', coalesce(nullif(trim(c.telefono), ''), f.telefono_contacto),
    'telefono_es_contacto', nullif(trim(c.telefono), '') is null and f.telefono_contacto is not null,
    'edad', public.fn_edad_anios(f.fecha_nacimiento),
    'consultas', (
      select count(*) from public.citas ci
       where ci.cliente_id = c.id and lower(coalesce(ci.estado, '')) in ('completada', 'en_consulta')
    ),
    'ultima_consulta', (
      select max(ci.fecha) from public.citas ci
       where ci.cliente_id = c.id and lower(coalesce(ci.estado, '')) in ('completada', 'en_consulta')
    )
  )
  from public.clientes c
  left join public.paciente_ficha f on f.cliente_id = c.id
  where c.id = p_cliente_id;
$$;

-- Búsqueda única: nombre o teléfono. Solo pacientes (con cita o ficha), no toda la clientela de la tienda.
create or replace function public.empleado_buscar_paciente(p_session_token uuid, p_q text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_q   text := trim(coalesce(p_q, ''));
  v_d   text := regexp_replace(coalesce(p_q, ''), '\D', '', 'g');
  v_nom text := lower(extensions.unaccent(regexp_replace(trim(coalesce(p_q, '')), '\s+', ' ', 'g')));
  v_res jsonb := '[]'::jsonb;
  v_par jsonb := '[]'::jsonb;
  v_d10 text;
begin
  perform public.fn_require_empleado(p_session_token);

  if length(v_d) >= 4 and length(v_d) >= length(regexp_replace(v_q, '\s', '', 'g')) - 3 then
    -- Teléfono (propio o de contacto).
    v_d10 := right(v_d, 10);
    with pacientes as (
      select c.id,
             public.fn_digits_mx(c.telefono) d_prop,
             public.fn_digits_mx(f.telefono_contacto) d_cont
        from public.clientes c
        left join public.paciente_ficha f on f.cliente_id = c.id
       where c.eliminado_at is null
         and (exists (select 1 from public.citas ci where ci.cliente_id = c.id) or f.cliente_id is not null)
    )
    select coalesce(jsonb_agg(public.fn_paciente_resumen(p.id) order by p.id), '[]'::jsonb) into v_res
      from pacientes p
     where (length(v_d) >= 10 and (p.d_prop = v_d10 or p.d_cont = v_d10))
        or (length(v_d) < 10 and (p.d_prop like '%' || v_d || '%' or p.d_cont like '%' || v_d || '%'));

    if length(v_d) >= 10 then
      with pacientes as (
        select c.id,
               public.fn_digits_mx(c.telefono) d_prop,
               public.fn_digits_mx(f.telefono_contacto) d_cont
          from public.clientes c
          left join public.paciente_ficha f on f.cliente_id = c.id
         where c.eliminado_at is null
           and (exists (select 1 from public.citas ci where ci.cliente_id = c.id) or f.cliente_id is not null)
      )
      select coalesce(jsonb_agg(public.fn_paciente_resumen(p.id) order by p.id), '[]'::jsonb) into v_par
        from pacientes p
       where coalesce(p.d_prop, '') <> v_d10 and coalesce(p.d_cont, '') <> v_d10
         and (
           (length(coalesce(p.d_prop, '')) = 10 and extensions.levenshtein(p.d_prop, v_d10) = 1)
           or (length(coalesce(p.d_cont, '')) = 10 and extensions.levenshtein(p.d_cont, v_d10) = 1)
         );
    end if;
    return jsonb_build_object('modo', 'telefono', 'resultados', v_res, 'parecidos', v_par);
  end if;

  if length(v_nom) >= 3 then
    with pacientes as (
      select c.id, lower(extensions.unaccent(c.nombre)) n
        from public.clientes c
        left join public.paciente_ficha f on f.cliente_id = c.id
       where c.eliminado_at is null
         and (exists (select 1 from public.citas ci where ci.cliente_id = c.id) or f.cliente_id is not null)
    )
    select coalesce(jsonb_agg(public.fn_paciente_resumen(x.id) order by x.s desc, x.id), '[]'::jsonb) into v_res
      from (
        select p.id, extensions.similarity(p.n, v_nom) s
          from pacientes p
         where p.n like '%' || v_nom || '%'
            or extensions.similarity(p.n, v_nom) >= 0.4
         order by extensions.similarity(p.n, v_nom) desc, p.id
         limit 10
      ) x;
    return jsonb_build_object('modo', 'nombre', 'resultados', v_res, 'parecidos', '[]'::jsonb);
  end if;

  return jsonb_build_object('modo', 'vacio', 'resultados', '[]'::jsonb, 'parecidos', '[]'::jsonb);
end;
$$;

-- Registro de paciente nuevo. Si el teléfono ya es de otro paciente (mamá), se guarda como contacto.
create or replace function public.empleado_registrar_paciente(
  p_session_token uuid,
  p_nombre text,
  p_telefono text,
  p_fecha_nacimiento date default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor bigint;
  v_nom text := regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g');
  v_tel text;
  v_d10 text;
  v_cli bigint;
  v_contacto boolean := false;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  if v_nom = '' or position(' ' in v_nom) = 0 then
    raise exception 'Indica nombre y apellido';
  end if;
  v_tel := public.fn_telefono_mx_whatsapp(p_telefono);
  v_d10 := public.fn_digits_mx(v_tel);
  if length(coalesce(v_d10, '')) <> 10 then
    raise exception 'Teléfono inválido: 10 dígitos (si es niño, el de mamá o papá)';
  end if;
  if p_fecha_nacimiento is not null and p_fecha_nacimiento > (now() at time zone 'America/Mexico_City')::date then
    raise exception 'La fecha de nacimiento no puede ser futura';
  end if;

  update public.clientes set telefono = 'DEL-' || id
   where eliminado_at is not null and public.fn_digits_mx(telefono) = v_d10;

  if exists (select 1 from public.clientes where public.fn_digits_mx(telefono) = v_d10 and eliminado_at is null) then
    v_contacto := true;
    insert into public.clientes (nombre, telefono, puntos) values (v_nom, null, 0) returning id into v_cli;
  else
    insert into public.clientes (nombre, telefono, puntos) values (v_nom, v_tel, 0) returning id into v_cli;
  end if;

  insert into public.paciente_ficha (cliente_id, fecha_nacimiento, telefono_contacto, updated_at, updated_by)
  values (v_cli, p_fecha_nacimiento, case when v_contacto then v_tel else null end, now(), v_actor)
  on conflict (cliente_id) do update set
    fecha_nacimiento = coalesce(excluded.fecha_nacimiento, public.paciente_ficha.fecha_nacimiento),
    telefono_contacto = coalesce(excluded.telefono_contacto, public.paciente_ficha.telefono_contacto),
    updated_at = now(),
    updated_by = v_actor;

  return jsonb_build_object(
    'success', true,
    'cliente_id', v_cli,
    'telefono', v_tel,
    'telefono_es_contacto', v_contacto,
    'paciente', public.fn_paciente_resumen(v_cli)
  );
end;
$$;

-- Solo procedimiento: acepta el paciente elegido.
drop function if exists public.empleado_crear_cita_solo_procedimiento(uuid, text, text, date, text, bigint, bigint, text);
create or replace function public.empleado_crear_cita_solo_procedimiento(
  p_session_token uuid,
  p_nombre text,
  p_telefono text,
  p_fecha date,
  p_hora text,
  p_procedimiento_id bigint,
  p_medico_id bigint default null,
  p_notas text default null,
  p_paciente_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor bigint;
  v_cita  bigint;
  v_cli   bigint;
  v_cargo bigint;
  v_nom   text;
begin
  v_actor := public.fn_require_empleado(p_session_token);

  if p_nombre is null or length(trim(p_nombre)) = 0 then raise exception 'Nombre requerido'; end if;
  if p_telefono is null or length(trim(p_telefono)) = 0 then raise exception 'Teléfono requerido'; end if;
  if p_fecha is null then raise exception 'Fecha requerida'; end if;

  select nombre into v_nom from public.procedimientos_medicos where id = p_procedimiento_id;
  if v_nom is null then
    raise exception 'Procedimiento % no encontrado', p_procedimiento_id;
  end if;

  if p_paciente_id is not null then
    select id into v_cli from public.clientes where id = p_paciente_id and eliminado_at is null;
    if v_cli is null then
      raise exception 'El paciente elegido ya no existe';
    end if;
  else
    v_cli := public.fn_cliente_por_telefono(p_telefono, p_nombre, true);
  end if;

  insert into public.citas (
    nombre, telefono, fecha, hora, motivo, medico_id, notas, estado,
    canal, cliente_id, pago_estado, precio_consulta_cobrado
  ) values (
    trim(p_nombre), trim(p_telefono), p_fecha, p_hora,
    'Solo procedimiento: ' || v_nom, p_medico_id, p_notas, 'agendada',
    'mostrador', v_cli, 'pagada', 0
  ) returning id into v_cita;

  v_cargo := public.fn_crear_cargo_procedimiento(v_cita, p_procedimiento_id, p_medico_id, v_actor);

  return jsonb_build_object('success', true, 'cita_id', v_cita, 'cargo_id', v_cargo, 'cliente_id', v_cli);
end;
$$;

-- Historial de consultas para la ficha: por paciente; por teléfono solo si no hay paciente.
drop function if exists public.empleado_listar_citas_expediente_paciente(uuid, text);
create or replace function public.empleado_listar_citas_expediente_paciente(
  p_session_token uuid,
  p_telefono text default null,
  p_cliente_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_tel text := trim(coalesce(p_telefono, ''));
begin
  perform public.fn_require_empleado(p_session_token);
  if p_cliente_id is null and v_tel = '' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(row_js order by fecha_ord desc, hora_ord desc nulls last)
    from (
      select
        jsonb_build_object(
          'id', c.id,
          'nombre', c.nombre,
          'telefono', c.telefono,
          'fecha', c.fecha,
          'hora', c.hora,
          'motivo', c.motivo,
          'estado', c.estado,
          'pago_estado', c.pago_estado,
          'diagnostico', c.diagnostico,
          'notas_medico', c.notas_medico,
          'medicamentos_prescritos', c.medicamentos_prescritos,
          'signos_vitales', c.signos_vitales,
          'expediente_json', c.expediente_json,
          'procedimientos_realizados', c.procedimientos_realizados,
          'duracion_consulta_segundos', c.duracion_consulta_segundos,
          'confirmada_inicio_at', c.confirmada_inicio_at,
          'consulta_fin_at', c.consulta_fin_at,
          'ingreso_doctor', c.ingreso_doctor,
          'precio_consulta_cobrado', c.precio_consulta_cobrado,
          'consumibles_consulta', coalesce(cc.js, '[]'::jsonb)
        ) as row_js,
        c.fecha as fecha_ord,
        c.hora as hora_ord
      from public.citas c
      left join lateral (
        select jsonb_agg(
          jsonb_build_object('id', x.id, 'cantidad', x.cantidad, 'precio', x.precio, 'cobrado', x.cobrado, 'nombre', x.nombre, 'producto_id', x.producto_id)
          order by x.id
        ) as js
        from public.consumibles_consulta x
        where x.cita_id = c.id
      ) cc on true
      where (c.estado)::text <> 'cancelada'
        and (
          (p_cliente_id is not null and c.cliente_id = p_cliente_id)
          or (p_cliente_id is null and public.fn_digits_mx(c.telefono) = public.fn_digits_mx(v_tel))
        )
    ) q
  ), '[]'::jsonb);
end;
$$;

-- Recetas previas para la ficha: por paciente.
drop function if exists public.medico_listar_recetas_paciente(uuid, text, integer);
create or replace function public.medico_listar_recetas_paciente(
  p_session_token uuid,
  p_telefono text default null,
  p_limite integer default 20,
  p_cliente_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_tel text := nullif(trim(coalesce(p_telefono, '')), '');
  v_tel_prop text;
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  if p_cliente_id is null and v_tel is null then
    return '[]'::jsonb;
  end if;
  if p_cliente_id is not null then
    select public.fn_digits_mx(telefono) into v_tel_prop from public.clientes where id = p_cliente_id;
  end if;
  return coalesce((
    select jsonb_agg(row_js order by created_at desc)
    from (
      select
        r.created_at,
        jsonb_build_object(
          'id', r.id,
          'folio', r.folio,
          'cita_id', r.cita_id,
          'fecha', (r.created_at at time zone 'America/Mexico_City')::date,
          'diagnostico', r.diagnostico,
          'medico_nombre', r.medico_nombre,
          'estado', r.estado,
          'medicamentos', r.medicamentos
        ) as row_js
      from public.recetas_consultorio r
      where r.estado <> 'cancelada'
        and (
          (p_cliente_id is not null and (
            r.cita_id in (select ci.id from public.citas ci where ci.cliente_id = p_cliente_id)
            or (r.cita_id is null and length(coalesce(v_tel_prop, '')) = 10 and public.fn_digits_mx(r.paciente_telefono) = v_tel_prop)
          ))
          or (p_cliente_id is null and public.fn_digits_mx(r.paciente_telefono) = public.fn_digits_mx(v_tel))
        )
      order by r.created_at desc
      limit greatest(1, least(coalesce(p_limite, 20), 100))
    ) q
  ), '[]'::jsonb);
end;
$$;

-- Lista de expedientes: un renglón por paciente.
create or replace function public.empleado_listar_pacientes_expedientes(p_session_token uuid, p_limite integer default 500)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_lim int := greatest(1, least(coalesce(p_limite, 500), 2000));
begin
  perform public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
        'cliente_id', g.cliente_id,
        'telefono', g.telefono,
        'telefono_es_contacto', g.es_contacto,
        'nombre', g.nombre,
        'primera', g.primera,
        'ultima', g.ultima,
        'n', g.n,
        'n_completadas', g.n_completadas
      ) order by g.ultima desc nulls last, g.cliente_id)
    from (
      select
        cl.id as cliente_id,
        cl.nombre,
        coalesce(nullif(trim(cl.telefono), ''), f.telefono_contacto, max(c.telefono)) as telefono,
        (nullif(trim(cl.telefono), '') is null) as es_contacto,
        min(c.fecha) as primera,
        max(c.fecha) as ultima,
        count(*)::int as n,
        count(*) filter (
          where (c.estado)::text in ('completada', 'en_consulta')
             or coalesce(trim(c.diagnostico), '') <> ''
             or c.consulta_fin_at is not null
        )::int as n_completadas
      from public.citas c
      join public.clientes cl on cl.id = c.cliente_id and cl.eliminado_at is null
      left join public.paciente_ficha f on f.cliente_id = cl.id
      where (c.estado)::text <> 'cancelada'
      group by cl.id, cl.nombre, cl.telefono, f.telefono_contacto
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

-- Expediente completo: citas del paciente; por teléfono solo las viejas sin paciente.
create or replace function public.medico_expediente_completo(p_session_token uuid, p_cliente_id bigint, p_auditar boolean default true)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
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
  v_docs    jsonb;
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
      or (c.cliente_id is null and length(v_tel10) = 10 and public.fn_digits_mx(c.telefono) = v_tel10)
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
        or (r.cita_id is null and length(v_tel10) = 10 and public.fn_digits_mx(r.paciente_telefono) = v_tel10)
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

  select coalesce(jsonb_agg(
           jsonb_build_object(
             'id', d.id,
             'titulo', d.titulo,
             'tipo', d.tipo,
             'mime', d.mime,
             'storage_path', d.storage_path,
             'url_publica', d.url_publica,
             'bytes', d.bytes,
             'notas', d.notas,
             'created_at', d.created_at
           )
           order by d.created_at desc
         ), '[]'::jsonb)
    into v_docs
  from public.paciente_documentos d
  where d.cliente_id = v_cli.id
    and d.deleted_at is null;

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
      'telefono', coalesce(nullif(trim(v_cli.telefono), ''), v_ficha.telefono_contacto),
      'telefono_es_contacto', nullif(trim(v_cli.telefono), '') is null and v_ficha.telefono_contacto is not null,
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
    'cita_hoy', v_cita_hoy,
    'documentos', v_docs
  );
end;
$$;

-- Borrar paciente: solo sus citas (no las de quien comparte teléfono).
create or replace function public.admin_eliminar_paciente_con_expediente(p_session_token uuid, p_cliente_id bigint, p_confirmacion text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor     bigint;
  v_nombre    text;
  v_telefono  text;
  v_tel10     text;
  v_pedidos   integer := 0;
  v_citas_n   integer := 0;
  v_recetas_n integer := 0;
  v_docs_n    integer := 0;
  v_ids       bigint[];
  v_paths     text[] := '{}';
  v_modo      text;
begin
  v_actor := public.fn_require_admin(p_session_token);

  if upper(btrim(coalesce(p_confirmacion, ''))) <> 'ELIMINAR EXPEDIENTE' then
    return jsonb_build_object('success', false, 'error', 'Escribe exactamente ELIMINAR EXPEDIENTE para confirmar.');
  end if;

  select c.nombre, c.telefono into v_nombre, v_telefono
  from public.clientes c
  where c.id = p_cliente_id and c.eliminado_at is null;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Paciente no encontrado o ya eliminado');
  end if;

  v_tel10 := public.fn_digits_mx(v_telefono);

  select coalesce(array_agg(c.id), '{}'::bigint[]) into v_ids
  from public.citas c
  where c.cliente_id = p_cliente_id
     or (c.cliente_id is null and length(coalesce(v_tel10, '')) = 10 and public.fn_digits_mx(c.telefono) = v_tel10);

  v_citas_n := coalesce(array_length(v_ids, 1), 0);

  if to_regclass('public.paciente_documentos') is not null then
    begin
      execute
        'select coalesce(array_agg(storage_path) filter (where storage_path is not null), ''{}''::text[]) '
        || 'from public.paciente_documentos where cliente_id = $1'
        into v_paths
        using p_cliente_id;
    exception when others then
      v_paths := '{}';
    end;
    delete from public.paciente_documentos where cliente_id = p_cliente_id;
    get diagnostics v_docs_n = row_count;
  end if;

  if to_regclass('public.recetas_consultorio') is not null then
    delete from public.recetas_consultorio r
    where r.cita_id = any(v_ids)
       or (r.cita_id is null and length(coalesce(v_tel10, '')) = 10 and public.fn_digits_mx(r.paciente_telefono) = v_tel10);
    get diagnostics v_recetas_n = row_count;
  end if;

  if to_regclass('public.consumibles_consulta') is not null and v_citas_n > 0 then
    delete from public.consumibles_consulta x where x.cita_id = any(v_ids);
  end if;
  if to_regclass('public.cita_cargos') is not null and v_citas_n > 0 then
    delete from public.cita_cargos g where g.cita_id = any(v_ids);
  end if;

  if v_citas_n > 0 then
    delete from public.citas c where c.id = any(v_ids);
  end if;

  if to_regclass('public.paciente_ficha') is not null then
    delete from public.paciente_ficha where cliente_id = p_cliente_id;
  end if;

  select count(*)::integer into v_pedidos from public.pedidos p where p.cliente_id = p_cliente_id;

  if coalesce(v_pedidos, 0) = 0 then
    delete from public.clientes where id = p_cliente_id;
    v_modo := 'hard';
  else
    update public.clientes set
      nombre = coalesce(nullif(btrim(v_nombre), ''), 'Cliente') || ' (eliminado)',
      telefono = 'DEL-' || p_cliente_id::text,
      email = null,
      notas = null,
      password_hash = null,
      puntos = 0,
      eliminado_at = now()
    where id = p_cliente_id;
    v_modo := 'soft';
  end if;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (
      v_actor,
      (select nombre from public.usuarios where id = v_actor),
      'eliminar_paciente_expediente',
      'clientes',
      p_cliente_id::text,
      jsonb_build_object('modo', v_modo, 'nombre', v_nombre, 'telefono', v_telefono,
        'citas', v_citas_n, 'recetas', v_recetas_n, 'documentos', v_docs_n, 'pedidos', v_pedidos)
    );
  exception when others then null;
  end;

  return jsonb_build_object(
    'success', true,
    'modo', v_modo,
    'cliente_id', p_cliente_id,
    'citas', v_citas_n,
    'recetas', v_recetas_n,
    'documentos', v_docs_n,
    'pedidos', v_pedidos,
    'storage_paths', to_jsonb(v_paths),
    'mensaje', case
      when v_modo = 'hard' then 'Paciente y expediente eliminados.'
      else format('Expediente borrado. El cliente se ocultó del listado porque tiene %s compra(s); el teléfono queda libre.', v_pedidos)
    end
  );
end;
$$;

-- Recordatorios: el seguimiento se cubre con otra cita del mismo paciente (no de quien comparte teléfono).
-- 'es_contacto': el teléfono es de mamá/papá, para redactar «la cita de …».
create or replace function public.empleado_listar_recordatorios(
  p_session_token uuid,
  p_dias_cita int default 3,
  p_dias_seguimiento int default 45
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_citas jsonb;
  v_seg jsonb;
begin
  perform public.fn_require_empleado(p_session_token);

  select coalesce(jsonb_agg(jsonb_build_object(
      'tipo', 'cita',
      'cita_id', c.id,
      'cliente_id', c.cliente_id,
      'nombre', coalesce(cl.nombre, c.nombre),
      'telefono', c.telefono,
      'es_contacto', cl.id is not null and nullif(trim(cl.telefono), '') is null,
      'fecha', c.fecha,
      'hora', c.hora,
      'motivo', c.motivo,
      'dias_faltan', c.fecha - v_hoy,
      'recordado_at', c.recordatorio_at
    ) order by c.fecha, c.hora), '[]'::jsonb)
    into v_citas
    from public.citas c
    left join public.clientes cl on cl.id = c.cliente_id
   where c.fecha > v_hoy
     and c.fecha <= v_hoy + greatest(coalesce(p_dias_cita, 3), 1)
     and lower(coalesce(c.estado, '')) in ('agendada', 'confirmada', 'pendiente');

  select coalesce(jsonb_agg(jsonb_build_object(
      'tipo', 'seguimiento',
      'cita_id', c.id,
      'cliente_id', c.cliente_id,
      'nombre', coalesce(cl.nombre, c.nombre),
      'telefono', c.telefono,
      'es_contacto', cl.id is not null and nullif(trim(cl.telefono), '') is null,
      'fecha', c.seguimiento_fecha,
      'hora', null,
      'motivo', c.seguimiento_nota,
      'consulta_fecha', c.fecha,
      'dias_faltan', c.seguimiento_fecha - v_hoy,
      'recordado_at', c.seguimiento_recordado_at
    ) order by c.seguimiento_fecha, c.id), '[]'::jsonb)
    into v_seg
    from public.citas c
    left join public.clientes cl on cl.id = c.cliente_id
   where c.seguimiento_fecha is not null
     and c.seguimiento_cita_id is null
     and c.seguimiento_fecha >= v_hoy - 7
     and c.seguimiento_fecha <= v_hoy + greatest(coalesce(p_dias_seguimiento, 45), 1)
     and lower(coalesce(c.estado, '')) = 'completada'
     and not exists (
       select 1 from public.citas o
        where o.id <> c.id
          and o.fecha > c.fecha
          and lower(coalesce(o.estado, '')) not in ('cancelada', 'no_asistio')
          and (
            case when c.cliente_id is not null
                 then o.cliente_id = c.cliente_id
                 else public.fn_digits_mx(o.telefono) = public.fn_digits_mx(c.telefono)
            end
          )
     );

  return jsonb_build_object('citas', v_citas, 'seguimientos', v_seg);
end;
$$;
