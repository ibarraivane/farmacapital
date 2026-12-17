-- Paciente único por teléfono + recordatorios de citas y seguimientos (2026-12-16)
--
-- Origen: Juana Ramírez Martínez quedó con dos expedientes porque en mostrador se capturó
-- «juanita» y 56 en vez de 55. El formulario aceptaba nombre y teléfono libres y nada buscaba
-- al paciente existente.
--
-- 1. empleado_buscar_paciente_telefono: el mostrador pide primero el teléfono y ve si ya está
--    registrado. Si no hay coincidencia exacta, sugiere pacientes con un dígito distinto o con
--    nombre parecido.
-- 2. crear_cita: si no se manda paciente, liga la cita al cliente que ya tenga ese teléfono.
--    Nunca crea un cliente nuevo aquí.
-- 3. Recordatorios: citas de los próximos días y seguimientos indicados por el médico, con
--    «ya se le avisó» y «agendar seguimiento». La cita de seguimiento se agenda sin cobro
--    adelantado: queda «pendiente» y se paga el día que llega.
--
-- Idempotente. Usa lock_timeout.

set lock_timeout = '5s';

alter table public.citas add column if not exists recordatorio_at timestamptz;
alter table public.citas add column if not exists recordatorio_por bigint;
alter table public.citas add column if not exists seguimiento_recordado_at timestamptz;
alter table public.citas add column if not exists seguimiento_cita_id bigint;

-- Pacientes: clientes no eliminados que ya tienen alguna cita (por cliente o por teléfono).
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
    'telefono', c.telefono,
    'consultas', (
      select count(*) from public.citas ci
       where (ci.cliente_id = c.id or public.fn_digits_mx(ci.telefono) = public.fn_digits_mx(c.telefono))
         and lower(coalesce(ci.estado, '')) in ('completada', 'en_consulta')
    ),
    'ultima_consulta', (
      select max(ci.fecha) from public.citas ci
       where (ci.cliente_id = c.id or public.fn_digits_mx(ci.telefono) = public.fn_digits_mx(c.telefono))
         and lower(coalesce(ci.estado, '')) in ('completada', 'en_consulta')
    )
  )
  from public.clientes c
  where c.id = p_cliente_id;
$$;

create or replace function public.empleado_buscar_paciente_telefono(
  p_session_token uuid,
  p_telefono text,
  p_nombre text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_d10 text := public.fn_digits_mx(p_telefono);
  v_nom text := lower(extensions.unaccent(regexp_replace(trim(coalesce(p_nombre, '')), '\s+', ' ', 'g')));
  v_exactos jsonb;
  v_parecidos jsonb;
begin
  perform public.fn_require_empleado(p_session_token);
  if length(coalesce(v_d10, '')) <> 10 then
    return jsonb_build_object('exactos', '[]'::jsonb, 'parecidos', '[]'::jsonb);
  end if;

  select coalesce(jsonb_agg(public.fn_paciente_resumen(c.id) order by c.id), '[]'::jsonb)
    into v_exactos
    from public.clientes c
   where c.eliminado_at is null
     and public.fn_digits_mx(c.telefono) = v_d10;

  with pacientes as (
    select c.id, c.nombre, public.fn_digits_mx(c.telefono) d10
      from public.clientes c
     where c.eliminado_at is null
       and length(public.fn_digits_mx(c.telefono)) = 10
       and public.fn_digits_mx(c.telefono) <> v_d10
       and exists (
         select 1 from public.citas ci
          where ci.cliente_id = c.id
             or public.fn_digits_mx(ci.telefono) = public.fn_digits_mx(c.telefono)
       )
  )
  select coalesce(jsonb_agg(public.fn_paciente_resumen(p.id) || jsonb_build_object(
           'por', case when extensions.levenshtein(p.d10, v_d10) <= 1 then 'telefono' else 'nombre' end)
         order by p.id), '[]'::jsonb)
    into v_parecidos
    from pacientes p
   where extensions.levenshtein(p.d10, v_d10) <= 1
      or (length(v_nom) >= 5
          and extensions.similarity(lower(extensions.unaccent(p.nombre)), v_nom) >= 0.5);

  return jsonb_build_object('exactos', v_exactos, 'parecidos', v_parecidos);
end;
$$;

-- crear_cita: misma firma. Si no llega paciente, se liga al cliente que ya tenga ese teléfono.
create or replace function public.crear_cita(
  p_session_token uuid,
  p_nombre text,
  p_telefono text,
  p_fecha date,
  p_hora text,
  p_motivo text default null,
  p_canal text default 'mostrador',
  p_paciente_id bigint default null,
  p_medico_id bigint default null,
  p_notas text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor bigint;
  v_cita_id bigint;
  v_canal text;
  v_tel text;
  v_cli bigint;
begin
  v_actor := public.fn_require_empleado(p_session_token);

  if p_nombre is null or length(trim(p_nombre))=0 then raise exception 'Nombre requerido'; end if;
  if p_telefono is null or length(trim(p_telefono))=0 then raise exception 'Teléfono requerido'; end if;
  if p_fecha is null then raise exception 'Fecha requerida'; end if;

  v_tel := public.fn_telefono_mx_whatsapp(p_telefono);
  if v_tel is null or length(public.fn_digits_mx(v_tel)) < 10 then
    raise exception 'Teléfono inválido';
  end if;

  v_canal := lower(trim(coalesce(p_canal, 'mostrador')));
  if v_canal not in ('web', 'mostrador', 'pos') then
    v_canal := 'mostrador';
  end if;

  if p_paciente_id is not null then
    select id into v_cli from public.clientes where id = p_paciente_id and eliminado_at is null;
    if v_cli is null then
      raise exception 'El paciente elegido ya no existe';
    end if;
  else
    v_cli := public.fn_cliente_por_telefono(v_tel, null, false);
  end if;

  insert into public.citas (
    nombre, telefono, fecha, hora, motivo, medico_id, notas, estado,
    canal, cliente_id, pago_estado
  )
  values (
    trim(p_nombre), v_tel, p_fecha, p_hora, p_motivo, p_medico_id, p_notas, 'agendada',
    v_canal, v_cli, 'pendiente'
  )
  returning id into v_cita_id;

  return jsonb_build_object('success', true, 'cita_id', v_cita_id, 'cliente_id', v_cli);
end;
$$;

-- Que fn_cliente_por_telefono no elija un cliente eliminado (duplicado ya unido).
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

-- Recordatorios: citas de los próximos días y seguimientos sin cita.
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
      'nombre', c.nombre,
      'telefono', c.telefono,
      'fecha', c.fecha,
      'hora', c.hora,
      'motivo', c.motivo,
      'dias_faltan', c.fecha - v_hoy,
      'recordado_at', c.recordatorio_at
    ) order by c.fecha, c.hora), '[]'::jsonb)
    into v_citas
    from public.citas c
   where c.fecha > v_hoy
     and c.fecha <= v_hoy + greatest(coalesce(p_dias_cita, 3), 1)
     and lower(coalesce(c.estado, '')) in ('agendada', 'confirmada', 'pendiente');

  select coalesce(jsonb_agg(jsonb_build_object(
      'tipo', 'seguimiento',
      'cita_id', c.id,
      'cliente_id', c.cliente_id,
      'nombre', c.nombre,
      'telefono', c.telefono,
      'fecha', c.seguimiento_fecha,
      'hora', null,
      'motivo', c.seguimiento_nota,
      'consulta_fecha', c.fecha,
      'dias_faltan', c.seguimiento_fecha - v_hoy,
      'recordado_at', c.seguimiento_recordado_at
    ) order by c.seguimiento_fecha, c.id), '[]'::jsonb)
    into v_seg
    from public.citas c
   where c.seguimiento_fecha is not null
     and c.seguimiento_cita_id is null
     and c.seguimiento_fecha >= v_hoy - 7
     and c.seguimiento_fecha <= v_hoy + greatest(coalesce(p_dias_seguimiento, 45), 1)
     and lower(coalesce(c.estado, '')) = 'completada'
     -- Si el paciente ya volvió o ya tiene otra cita después de esta consulta, el seguimiento está cubierto.
     and not exists (
       select 1 from public.citas o
        where o.id <> c.id
          and o.fecha > c.fecha
          and lower(coalesce(o.estado, '')) not in ('cancelada', 'no_asistio')
          and (
            (c.cliente_id is not null and o.cliente_id = c.cliente_id)
            or public.fn_digits_mx(o.telefono) = public.fn_digits_mx(c.telefono)
          )
     );

  return jsonb_build_object('citas', v_citas, 'seguimientos', v_seg);
end;
$$;

create or replace function public.empleado_marcar_recordatorio(
  p_session_token uuid,
  p_cita_id bigint,
  p_tipo text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor bigint;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  if p_tipo = 'seguimiento' then
    update public.citas set seguimiento_recordado_at = now(), recordatorio_por = v_actor where id = p_cita_id;
  elsif p_tipo = 'cita' then
    update public.citas set recordatorio_at = now(), recordatorio_por = v_actor where id = p_cita_id;
  else
    raise exception 'Tipo de recordatorio inválido';
  end if;
  if not found then
    raise exception 'Cita no encontrada';
  end if;
  return jsonb_build_object('success', true);
end;
$$;

-- Agenda la cita de seguimiento con los datos de la consulta original. Sin cobro adelantado.
create or replace function public.empleado_agendar_seguimiento(
  p_session_token uuid,
  p_cita_id bigint,
  p_fecha date,
  p_hora text
)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor bigint;
  v_orig public.citas%rowtype;
  v_cli bigint;
  v_n int;
  v_nueva bigint;
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  select * into v_orig from public.citas where id = p_cita_id for update;
  if v_orig.id is null then
    raise exception 'Consulta no encontrada';
  end if;
  if v_orig.seguimiento_cita_id is not null then
    raise exception 'Ese seguimiento ya tiene cita (#%)', v_orig.seguimiento_cita_id;
  end if;
  if p_fecha is null or p_fecha < v_hoy then
    raise exception 'Elige una fecha de hoy en adelante';
  end if;
  if coalesce(trim(p_hora), '') = '' then
    raise exception 'Elige la hora';
  end if;

  select count(*)::int into v_n
    from public.citas c
   where c.fecha = p_fecha
     and left(trim(coalesce(c.hora::text, '')), 5) = left(trim(p_hora), 5)
     and coalesce(c.estado, '') <> 'cancelada';
  if v_n > 0 then
    raise exception 'Ese horario ya está ocupado';
  end if;

  v_cli := coalesce(v_orig.cliente_id, public.fn_cliente_de_cita(v_orig.id));

  insert into public.citas (
    nombre, telefono, fecha, hora, motivo, medico_id, estado, canal, cliente_id, pago_estado
  ) values (
    v_orig.nombre, v_orig.telefono, p_fecha, left(trim(p_hora), 5),
    'Seguimiento' || coalesce(': ' || nullif(trim(v_orig.seguimiento_nota), ''), ''),
    v_orig.medico_id, 'agendada', 'mostrador', v_cli, 'pendiente'
  ) returning id into v_nueva;

  update public.citas set seguimiento_cita_id = v_nueva where id = v_orig.id;

  return jsonb_build_object('success', true, 'cita_id', v_nueva, 'cliente_id', v_cli);
end;
$$;
