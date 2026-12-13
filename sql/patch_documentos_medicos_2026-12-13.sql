-- FarmaCapital — Documentos médicos con plantillas editables.
-- Correr TODO este archivo en Supabase → SQL Editor → Run.
-- Idempotente. No borra documentos emitidos ni pisa una plantilla ya editada.
-- consultorio_domicilio y consultorio_telefono quedan vacíos si todavía no existen.
-- El procedimiento «Resumen clínico» queda en $150 y activo.
-- «Certificado médico» se crea a $120 solo si no existe; el enlace es por nombre, no por id.

begin;
set local lock_timeout = '5s';

insert into public.configuracion (clave, valor)
values
  ('consultorio_nombre', 'Consultorio Médico'),
  ('consultorio_domicilio', ''),
  ('consultorio_telefono', '')
on conflict (clave) do nothing;

insert into public.procedimientos_medicos (nombre, precio, activo)
select 'Certificado médico', 120, true
where not exists (
  select 1 from public.procedimientos_medicos where lower(nombre) = lower('Certificado médico')
);

insert into public.procedimientos_medicos (nombre, precio, activo)
select 'Resumen clínico', 150, true
where not exists (
  select 1 from public.procedimientos_medicos where lower(nombre) = lower('Resumen clínico')
);

update public.procedimientos_medicos
   set precio = 150, activo = true
 where lower(nombre) = lower('Resumen clínico');

alter table public.paciente_ficha
  add column if not exists aviso_privacidad_firmado_at timestamptz;

create table if not exists public.documentos_plantillas (
  id              bigint generated always as identity primary key,
  clave           text not null unique,
  nombre          text not null,
  titulo_impreso  text not null,
  prefijo_folio   text not null,
  bloques         jsonb not null default '[]'::jsonb,
  procedimiento_id bigint references public.procedimientos_medicos(id) on delete set null,
  requiere_consulta boolean not null default false,
  activo          boolean not null default true,
  orden           int not null default 0,
  version         int not null default 1,
  updated_at      timestamptz not null default now(),
  updated_by      bigint
);

create table if not exists public.documentos_plantillas_versiones (
  id              bigint generated always as identity primary key,
  plantilla_id    bigint not null references public.documentos_plantillas(id) on delete cascade,
  version         int not null,
  bloques         jsonb not null,
  titulo_impreso  text not null,
  created_at      timestamptz not null default now(),
  created_by      bigint,
  unique (plantilla_id, version)
);

create table if not exists public.documentos_folios (
  prefijo text primary key,
  ultimo  integer not null default 0
);

create table if not exists public.documentos_medicos (
  id                bigint generated always as identity primary key,
  folio             text not null unique,
  plantilla_id      bigint not null references public.documentos_plantillas(id),
  plantilla_version int not null,
  cita_id           bigint references public.citas(id),
  cliente_id        bigint references public.clientes(id),
  medico_id         bigint references public.medicos(id),
  fecha             date not null,
  valores           jsonb not null default '{}'::jsonb,
  variables         jsonb not null default '{}'::jsonb,
  cargo_id          bigint references public.cita_cargos(id),
  created_by        bigint,
  created_at        timestamptz not null default now(),
  anulado_at        timestamptz,
  anulado_por       bigint,
  motivo_anulacion  text
);

create index if not exists documentos_medicos_cliente_idx on public.documentos_medicos (cliente_id, fecha desc);
create index if not exists documentos_medicos_cita_idx on public.documentos_medicos (cita_id);

alter table public.documentos_plantillas enable row level security;
alter table public.documentos_plantillas_versiones enable row level security;
alter table public.documentos_folios enable row level security;
alter table public.documentos_medicos enable row level security;
revoke all on public.documentos_plantillas from public, anon, authenticated;
revoke all on public.documentos_plantillas_versiones from public, anon, authenticated;
revoke all on public.documentos_folios from public, anon, authenticated;
revoke all on public.documentos_medicos from public, anon, authenticated;

create or replace function public.fn_fecha_larga_es(p_fecha date)
returns text
language sql
immutable
as $$
  select extract(day from p_fecha)::int::text || ' de ' ||
    (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from p_fecha)::int]
    || ' de ' || extract(year from p_fecha)::int::text;
$$;

create or replace function public.fn_variable_documento_valida(p_token text)
returns boolean
language plpgsql
immutable
as $$
declare
  v text := lower(trim(coalesce(p_token, '')));
  v_a text;
  v_b text;
begin
  if v in ('fecha', 'hora', 'folio') then
    return true;
  end if;
  if split_part(v, '.', 3) <> '' then
    return false;
  end if;
  v_a := split_part(v, '.', 1);
  v_b := split_part(v, '.', 2);
  if v_b = '' then
    return false;
  end if;
  if v_a = 'campo' then
    return v_b ~ '^[a-z][a-z0-9_]*$';
  end if;
  if v_a = 'paciente' and v_b in ('nombre', 'edad', 'sexo', 'telefono', 'fecha_nacimiento') then
    return true;
  end if;
  if v_a = 'medico' and v_b in ('nombre', 'cedula', 'especialidad', 'institucion') then
    return true;
  end if;
  if v_a = 'consultorio' and v_b in ('nombre', 'domicilio', 'telefono') then
    return true;
  end if;
  if v_a = 'cita' and v_b in ('motivo', 'diagnostico', 'tratamiento', 'procedimientos') then
    return true;
  end if;
  return false;
end;
$$;

create or replace function public.fn_validar_bloques_documento(p_bloques jsonb)
returns void
language plpgsql
as $$
declare
  v_bloque jsonb;
  v_campo jsonb;
  v_tok text;
begin
  if jsonb_typeof(p_bloques) <> 'array' then
    raise exception 'Los bloques deben ser una lista';
  end if;
  for v_bloque in select value from jsonb_array_elements(p_bloques)
  loop
    if coalesce(v_bloque->>'tipo', '') = 'campos' then
      for v_campo in select value from jsonb_array_elements(coalesce(v_bloque->'campos', '[]'::jsonb))
      loop
        if coalesce(v_campo->>'clave', '') !~ '^[a-z][a-z0-9_]*$' then
          raise exception 'Clave de campo inválida: %', coalesce(v_campo->>'clave', '');
        end if;
      end loop;
    end if;
  end loop;
  for v_tok in
    select m[1] from regexp_matches(p_bloques::text, '\{\{([^}]+)\}\}', 'g') as m
  loop
    if not public.fn_variable_documento_valida(v_tok) then
      raise exception 'Variable desconocida: %', trim(v_tok);
    end if;
  end loop;
end;
$$;

create or replace function public.fn_documento_campo_lleno(p_valores jsonb, p_clave text)
returns boolean
language plpgsql
immutable
as $$
declare
  v jsonb;
begin
  if p_valores is null or p_clave is null or not (p_valores ? p_clave) then
    return false;
  end if;
  v := p_valores->p_clave;
  if v is null or jsonb_typeof(v) = 'null' then
    return false;
  end if;
  if jsonb_typeof(v) = 'array' then
    return jsonb_array_length(v) > 0;
  end if;
  return length(trim(coalesce(p_valores->>p_clave, ''))) > 0;
end;
$$;

-- La ficha ahora incluye la fecha del aviso, para no volver a pedirlo.
create or replace function public.medico_obtener_paciente_ficha(
  p_session_token uuid,
  p_cliente_id    bigint default null,
  p_telefono      text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cli  bigint;
  v_row  record;
  v_nom  text;
  v_tel  text;
begin
  perform public.fn_require_medico_o_admin(p_session_token);

  v_cli := p_cliente_id;
  if v_cli is null then
    v_cli := public.fn_cliente_por_telefono(p_telefono, null, false);
  end if;
  if v_cli is null then
    return jsonb_build_object('existe', false);
  end if;

  select nombre, telefono into v_nom, v_tel from public.clientes where id = v_cli;
  select * into v_row from public.paciente_ficha where cliente_id = v_cli;

  return jsonb_build_object(
    'existe', v_row.cliente_id is not null,
    'cliente_id', v_cli,
    'nombre', v_nom,
    'telefono', v_tel,
    'fecha_nacimiento', v_row.fecha_nacimiento,
    'edad', public.fn_edad_anios(v_row.fecha_nacimiento),
    'sexo', v_row.sexo,
    'alergias', v_row.alergias,
    'antecedentes', v_row.antecedentes,
    'tipo_sangre', v_row.tipo_sangre,
    'aviso_privacidad_firmado_at', v_row.aviso_privacidad_firmado_at,
    'updated_at', v_row.updated_at
  );
end;
$$;

create or replace function public.doctora_listar_plantillas_activas(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'clave', p.clave,
      'nombre', p.nombre,
      'titulo_impreso', p.titulo_impreso,
      'prefijo_folio', p.prefijo_folio,
      'bloques', p.bloques,
      'procedimiento_id', p.procedimiento_id,
      'procedimiento_nombre', pr.nombre,
      'precio', pr.precio,
      'requiere_consulta', p.requiere_consulta,
      'orden', p.orden,
      'version', p.version
    ) order by p.orden, p.id)
    from public.documentos_plantillas p
    left join public.procedimientos_medicos pr on pr.id = p.procedimiento_id
    where p.activo
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_listar_plantillas_documento(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id,
      'clave', p.clave,
      'nombre', p.nombre,
      'titulo_impreso', p.titulo_impreso,
      'prefijo_folio', p.prefijo_folio,
      'bloques', p.bloques,
      'procedimiento_id', p.procedimiento_id,
      'requiere_consulta', p.requiere_consulta,
      'activo', p.activo,
      'orden', p.orden,
      'version', p.version,
      'versiones', coalesce((
        select jsonb_agg(jsonb_build_object('version', v.version, 'created_at', v.created_at) order by v.version desc)
        from public.documentos_plantillas_versiones v
        where v.plantilla_id = p.id
      ), '[]'::jsonb)
    ) order by p.orden, p.id)
    from public.documentos_plantillas p
  ), '[]'::jsonb);
end;
$$;

create or replace function public.doctora_contexto_documento(
  p_session_token uuid,
  p_cita_id       bigint default null,
  p_cliente_id    bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cita public.citas%rowtype;
  v_cli bigint;
  v_med bigint;
  v_nom text;
  v_tel text;
  v_ficha public.paciente_ficha%rowtype;
  v_med_row public.medicos%rowtype;
  v_cnom text;
  v_cdom text;
  v_ctel text;
  v_procs text;
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_hora text := to_char(now() at time zone 'America/Mexico_City', 'HH24:MI');
  v_salida text;
  v_edad int;
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  if p_cita_id is not null then
    select * into v_cita from public.citas where id = p_cita_id;
  end if;
  v_cli := coalesce(p_cliente_id, v_cita.cliente_id);
  if v_cli is null and v_cita.id is not null then
    v_cli := public.fn_cliente_de_cita(v_cita.id);
  end if;
  if v_cli is not null then
    select nombre, telefono into v_nom, v_tel from public.clientes where id = v_cli;
    select * into v_ficha from public.paciente_ficha where cliente_id = v_cli;
  end if;
  v_nom := coalesce(v_nom, v_cita.nombre, '');
  v_tel := coalesce(v_tel, v_cita.telefono, '');
  v_med := coalesce(v_cita.medico_id, public.fn_medico_unico_activo());
  if v_med is not null then
    select * into v_med_row from public.medicos where id = v_med;
  end if;
  select valor into v_cnom from public.configuracion where clave = 'consultorio_nombre';
  select valor into v_cdom from public.configuracion where clave = 'consultorio_domicilio';
  select valor into v_ctel from public.configuracion where clave = 'consultorio_telefono';
  if v_cita.id is not null then
    select string_agg(nombre, ', ' order by id) into v_procs
      from public.cita_cargos
     where cita_id = v_cita.id and tipo = 'procedimiento' and estado <> 'cancelado';
  end if;
  v_edad := public.fn_edad_anios(v_ficha.fecha_nacimiento);
  v_salida := case
    when v_cita.consulta_fin_at is not null then to_char(v_cita.consulta_fin_at at time zone 'America/Mexico_City', 'HH24:MI')
    else v_hora
  end;
  return jsonb_build_object(
    'cliente_id', v_cli,
    'cita_id', v_cita.id,
    'medico_id', v_med,
    'fecha', public.fn_fecha_larga_es(coalesce(v_cita.fecha, v_hoy)),
    'hora', v_hora,
    'paciente', jsonb_build_object(
      'nombre', coalesce(v_nom, ''),
      'edad', case when v_edad is null then '' else v_edad::text || ' años' end,
      'sexo', coalesce(v_ficha.sexo, ''),
      'telefono', coalesce(v_tel, ''),
      'fecha_nacimiento', case when v_ficha.fecha_nacimiento is null then '' else public.fn_fecha_larga_es(v_ficha.fecha_nacimiento) end
    ),
    'medico', jsonb_build_object(
      'nombre', coalesce(v_med_row.nombre, ''),
      'cedula', coalesce(v_med_row.cedula, ''),
      'especialidad', coalesce(v_med_row.especialidad, ''),
      'institucion', coalesce(v_med_row.institucion, '')
    ),
    'consultorio', jsonb_build_object(
      'nombre', coalesce(nullif(trim(v_cnom), ''), 'Consultorio Médico'),
      'domicilio', coalesce(v_cdom, ''),
      'telefono', coalesce(v_ctel, '')
    ),
    'cita', case when v_cita.id is null then null else jsonb_build_object(
      'motivo', coalesce(v_cita.motivo, ''),
      'diagnostico', coalesce(v_cita.diagnostico, ''),
      'tratamiento', coalesce(v_cita.notas_medico, ''),
      'procedimientos', coalesce(v_procs, ''),
      'estado', coalesce(v_cita.estado, ''),
      'hora', coalesce(v_cita.hora, '')
    ) end,
    'sugeridos', jsonb_strip_nulls(jsonb_build_object(
      'nombre', nullif(v_nom, ''),
      'edad_sexo', nullif(trim(concat_ws(', ', case when v_edad is null then null else v_edad::text || ' años' end, nullif(v_ficha.sexo, ''))), ''),
      'fecha_nacimiento', case when v_ficha.fecha_nacimiento is null then null else to_char(v_ficha.fecha_nacimiento, 'YYYY-MM-DD') end,
      'diagnostico', nullif(v_cita.diagnostico, ''),
      'alergias', nullif(v_ficha.alergias, ''),
      'antecedentes', nullif(v_ficha.antecedentes, ''),
      'hora_llegada', nullif(v_cita.hora, ''),
      'hora_salida', nullif(v_salida, ''),
      'procedimiento', nullif(v_procs, ''),
      'ta', v_cita.signos_vitales->>'ta',
      'fc', v_cita.signos_vitales->>'fc',
      'fr', v_cita.signos_vitales->>'fr',
      'temp', v_cita.signos_vitales->>'temp',
      'sat', v_cita.signos_vitales->>'sat',
      'peso', v_cita.signos_vitales->>'peso',
      'talla', v_cita.signos_vitales->>'talla'
    ))
  );
end;
$$;
create or replace function public.doctora_emitir_documento(
  p_session_token uuid,
  p_plantilla_id  bigint,
  p_cliente_id    bigint,
  p_cita_id       bigint,
  p_valores       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_plantilla public.documentos_plantillas%rowtype;
  v_cita public.citas%rowtype;
  v_valores jsonb := coalesce(p_valores, '{}'::jsonb);
  v_bloque jsonb;
  v_campo jsonb;
  v_cita_id bigint;
  v_cliente bigint;
  v_medico bigint;
  v_nombre text;
  v_tel text;
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_hora text := to_char(now() at time zone 'America/Mexico_City', 'HH24:MI');
  v_n int;
  v_folio text;
  v_cargo bigint;
  v_doc bigint;
  v_med public.medicos%rowtype;
  v_ficha public.paciente_ficha%rowtype;
  v_edad int;
  v_procs text;
  v_cnom text;
  v_cdom text;
  v_ctel text;
  v_dias int;
  v_fines jsonb;
begin
  v_actor := public.fn_require_medico_o_admin(p_session_token);

  select * into v_plantilla
    from public.documentos_plantillas
   where id = p_plantilla_id and activo;
  if v_plantilla.id is null then
    raise exception 'Plantilla no encontrada o inactiva';
  end if;

  for v_bloque in select value from jsonb_array_elements(v_plantilla.bloques)
  loop
    if coalesce(v_bloque->>'tipo', '') = 'campos' then
      for v_campo in select value from jsonb_array_elements(coalesce(v_bloque->'campos', '[]'::jsonb))
      loop
        if coalesce(v_campo->>'obligatorio', 'false') = 'true'
           and not public.fn_documento_campo_lleno(v_valores, v_campo->>'clave') then
          raise exception 'Falta el campo %', coalesce(v_campo->>'etiqueta', v_campo->>'clave');
        end if;
      end loop;
    end if;
  end loop;

  if v_plantilla.clave = 'certificado_salud' then
    v_fines := v_valores->'fines';
    if jsonb_typeof(v_fines) is distinct from 'array' or jsonb_array_length(v_fines) = 0 then
      raise exception 'Elige al menos un fin del certificado';
    end if;
    if coalesce(v_valores->>'resultado', '') in ('apto_restricciones', 'no_apto')
       and length(trim(coalesce(v_valores->>'observaciones', ''))) = 0 then
      raise exception 'Apto con restricciones o no apto requiere observaciones';
    end if;
  end if;

  if v_plantilla.clave = 'justificante' then
    v_dias := nullif(v_valores->>'dias', '')::int;
    if v_dias is null or v_dias < 1 then
      raise exception 'Indica los días de reposo, de 1 a 7';
    end if;
    if v_dias > 7 and coalesce(v_valores->>'confirmar_dias', '') <> 'si' then
      raise exception 'Más de 7 días: confirma para continuar';
    end if;
  end if;

  v_cita_id := p_cita_id;
  if v_cita_id is not null then
    select * into v_cita from public.citas where id = v_cita_id for update;
    if v_cita.id is null then
      raise exception 'No se encontró la visita';
    end if;
    if lower(coalesce(v_cita.estado, '')) in ('cancelada', 'no_asistio') then
      raise exception 'La visita está cancelada';
    end if;
  end if;

  if v_plantilla.requiere_consulta then
    if v_cita_id is null then
      raise exception 'Esta constancia requiere una consulta. Ábrela desde la visita';
    end if;
    if lower(coalesce(v_cita.estado, '')) not in ('en_consulta', 'completada') then
      raise exception 'Elige una visita en la que ya hubo consulta';
    end if;
  end if;

  v_medico := nullif(v_valores->>'medico_id', '')::bigint;
  if v_medico is null then
    v_medico := coalesce(v_cita.medico_id, public.fn_medico_unico_activo());
  end if;
  if v_medico is null then
    raise exception 'Elige al médico que firma';
  end if;

  v_cliente := coalesce(p_cliente_id, v_cita.cliente_id);
  if v_cliente is null and v_cita.id is not null then
    v_cliente := public.fn_cliente_de_cita(v_cita.id);
  end if;

  if v_cita_id is null and v_plantilla.procedimiento_id is not null then
    if v_cliente is not null then
      select nombre, telefono into v_nombre, v_tel from public.clientes where id = v_cliente;
    end if;
    v_nombre := coalesce(nullif(trim(v_nombre), ''), nullif(trim(v_valores->>'nombre'), ''), 'Paciente');
    v_tel := coalesce(nullif(trim(v_tel), ''), nullif(trim(v_valores->>'telefono'), ''), 'sin teléfono');
    if v_cliente is null and v_tel <> 'sin teléfono' then
      v_cliente := public.fn_cliente_por_telefono(v_tel, v_nombre, true);
    end if;
    insert into public.citas (
      nombre, telefono, fecha, hora, motivo, medico_id, estado,
      canal, cliente_id, pago_estado, precio_consulta_cobrado
    ) values (
      v_nombre, v_tel, v_hoy, v_hora,
      'Solo procedimiento', v_medico, 'completada',
      'consultorio', v_cliente, 'pagada', 0
    ) returning id into v_cita_id;
    select * into v_cita from public.citas where id = v_cita_id;
  end if;

  insert into public.documentos_folios (prefijo, ultimo)
  values (v_plantilla.prefijo_folio, 1)
  on conflict (prefijo) do update
    set ultimo = public.documentos_folios.ultimo + 1
  returning ultimo into v_n;
  v_folio := v_plantilla.prefijo_folio || '-' || lpad(v_n::text, 6, '0');

  if v_plantilla.procedimiento_id is not null and v_cita_id is not null then
    select id into v_cargo
      from public.cita_cargos
     where cita_id = v_cita_id
       and procedimiento_id = v_plantilla.procedimiento_id
       and estado <> 'cancelado'
     order by id
     limit 1;
    if v_cargo is null then
      v_cargo := public.fn_crear_cargo_procedimiento(v_cita_id, v_plantilla.procedimiento_id, v_medico, v_actor);
    end if;
  end if;

  select * into v_med from public.medicos where id = v_medico;
  if v_cliente is not null then
    select * into v_ficha from public.paciente_ficha where cliente_id = v_cliente;
    if v_nombre is null then
      select nombre, telefono into v_nombre, v_tel from public.clientes where id = v_cliente;
    end if;
  end if;
  v_nombre := coalesce(v_nombre, v_cita.nombre, '');
  v_tel := coalesce(v_tel, v_cita.telefono, '');
  v_edad := public.fn_edad_anios(v_ficha.fecha_nacimiento);
  if v_cita_id is not null then
    select string_agg(nombre, ', ' order by id) into v_procs
      from public.cita_cargos
     where cita_id = v_cita_id and tipo = 'procedimiento' and estado <> 'cancelado';
  end if;
  select valor into v_cnom from public.configuracion where clave = 'consultorio_nombre';
  select valor into v_cdom from public.configuracion where clave = 'consultorio_domicilio';
  select valor into v_ctel from public.configuracion where clave = 'consultorio_telefono';

  insert into public.documentos_medicos (
    folio, plantilla_id, plantilla_version, cita_id, cliente_id, medico_id,
    fecha, valores, variables, cargo_id, created_by
  ) values (
    v_folio, v_plantilla.id, v_plantilla.version, v_cita_id, v_cliente, v_medico,
    coalesce(v_cita.fecha, v_hoy), v_valores,
    jsonb_build_object(
      'folio', v_folio,
      'fecha', public.fn_fecha_larga_es(coalesce(v_cita.fecha, v_hoy)),
      'hora', v_hora,
      'paciente', jsonb_build_object(
        'nombre', coalesce(v_nombre, ''),
        'edad', case when v_edad is null then '' else v_edad::text || ' años' end,
        'sexo', coalesce(v_ficha.sexo, ''),
        'telefono', coalesce(v_tel, ''),
        'fecha_nacimiento', case when v_ficha.fecha_nacimiento is null then '' else public.fn_fecha_larga_es(v_ficha.fecha_nacimiento) end
      ),
      'medico', jsonb_build_object(
        'nombre', coalesce(v_med.nombre, ''),
        'cedula', coalesce(v_med.cedula, ''),
        'especialidad', coalesce(v_med.especialidad, ''),
        'institucion', coalesce(v_med.institucion, '')
      ),
      'consultorio', jsonb_build_object(
        'nombre', coalesce(nullif(trim(v_cnom), ''), 'Consultorio Médico'),
        'domicilio', coalesce(v_cdom, ''),
        'telefono', coalesce(v_ctel, '')
      ),
      'cita', jsonb_build_object(
        'motivo', coalesce(v_cita.motivo, ''),
        'diagnostico', coalesce(v_cita.diagnostico, ''),
        'tratamiento', coalesce(v_cita.notas_medico, ''),
        'procedimientos', coalesce(v_procs, '')
      )
    ),
    v_cargo, v_actor
  ) returning id into v_doc;

  if v_plantilla.clave = 'aviso_privacidad' and v_cliente is not null then
    insert into public.paciente_ficha (cliente_id, aviso_privacidad_firmado_at, updated_at, updated_by)
    values (v_cliente, now(), now(), v_actor)
    on conflict (cliente_id) do update
      set aviso_privacidad_firmado_at = now(),
          updated_at = now(),
          updated_by = v_actor;
  end if;

  return jsonb_build_object(
    'success', true,
    'documento_id', v_doc,
    'folio', v_folio,
    'cita_id', v_cita_id,
    'cargo_id', v_cargo,
    'plantilla_version', v_plantilla.version
  );
end;
$$;

create or replace function public.doctora_listar_documentos(
  p_session_token uuid,
  p_desde date default null,
  p_hasta date default null,
  p_tipo text default null,
  p_q text default null,
  p_cliente_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_q text := nullif(lower(trim(coalesce(p_q, ''))), '');
  v_tipo text := nullif(trim(coalesce(p_tipo, '')), '');
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', d.id,
      'folio', d.folio,
      'fecha', d.fecha,
      'plantilla_id', d.plantilla_id,
      'plantilla_version', d.plantilla_version,
      'clave', p.clave,
      'nombre', p.nombre,
      'titulo_impreso', p.titulo_impreso,
      'paciente', d.variables#>>'{paciente,nombre}',
      'cita_id', d.cita_id,
      'cliente_id', d.cliente_id,
      'cargo_id', d.cargo_id,
      'anulado_at', d.anulado_at,
      'motivo_anulacion', d.motivo_anulacion
    ) order by d.fecha desc, d.id desc)
    from public.documentos_medicos d
    join public.documentos_plantillas p on p.id = d.plantilla_id
    where (p_desde is null or d.fecha >= p_desde)
      and (p_hasta is null or d.fecha <= p_hasta)
      and (p_cliente_id is null or d.cliente_id = p_cliente_id)
      and (v_tipo is null or p.clave = v_tipo or d.plantilla_id::text = v_tipo)
      and (v_q is null or lower(d.folio) like '%' || v_q || '%'
           or lower(coalesce(d.variables#>>'{paciente,nombre}', '')) like '%' || v_q || '%')
  ), '[]'::jsonb);
end;
$$;

create or replace function public.doctora_obtener_documento(
  p_session_token uuid,
  p_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_doc public.documentos_medicos%rowtype;
  v_bloques jsonb;
  v_titulo text;
  v_clave text;
  v_nombre text;
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  select * into v_doc from public.documentos_medicos where id = p_id;
  if v_doc.id is null then
    raise exception 'Documento no encontrado';
  end if;
  select v.bloques, v.titulo_impreso into v_bloques, v_titulo
    from public.documentos_plantillas_versiones v
   where v.plantilla_id = v_doc.plantilla_id and v.version = v_doc.plantilla_version;
  if v_bloques is null then
    select bloques, titulo_impreso into v_bloques, v_titulo
      from public.documentos_plantillas where id = v_doc.plantilla_id;
  end if;
  select clave, nombre into v_clave, v_nombre
    from public.documentos_plantillas where id = v_doc.plantilla_id;
  return jsonb_build_object(
    'id', v_doc.id,
    'folio', v_doc.folio,
    'fecha', v_doc.fecha,
    'clave', v_clave,
    'nombre', v_nombre,
    'titulo_impreso', v_titulo,
    'plantilla_version', v_doc.plantilla_version,
    'bloques', v_bloques,
    'valores', v_doc.valores,
    'variables', v_doc.variables,
    'cita_id', v_doc.cita_id,
    'cliente_id', v_doc.cliente_id,
    'cargo_id', v_doc.cargo_id,
    'anulado_at', v_doc.anulado_at,
    'motivo_anulacion', v_doc.motivo_anulacion
  );
end;
$$;

create or replace function public.admin_anular_documento(
  p_session_token uuid,
  p_id bigint,
  p_motivo text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_doc public.documentos_medicos%rowtype;
  v_estado text;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if length(trim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Escribe el motivo de la anulación';
  end if;
  select * into v_doc from public.documentos_medicos where id = p_id for update;
  if v_doc.id is null then
    raise exception 'Documento no encontrado';
  end if;
  if v_doc.anulado_at is not null then
    raise exception 'Ese documento ya está anulado';
  end if;
  update public.documentos_medicos
     set anulado_at = now(), anulado_por = v_actor, motivo_anulacion = trim(p_motivo)
   where id = p_id;
  if v_doc.cargo_id is not null then
    select estado into v_estado from public.cita_cargos where id = v_doc.cargo_id;
    if v_estado = 'pendiente' then
      update public.cita_cargos set estado = 'cancelado' where id = v_doc.cargo_id and estado = 'pendiente';
    end if;
  end if;
  return jsonb_build_object('success', true, 'id', p_id);
end;
$$;

create or replace function public.admin_guardar_plantilla_documento(
  p_session_token uuid,
  p_id bigint,
  p_datos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_id bigint;
  v_ver int;
  v_bloques jsonb;
  v_clave text;
  v_pref text;
  v_titulo text;
begin
  v_actor := public.fn_require_admin(p_session_token);
  v_bloques := p_datos->'bloques';
  perform public.fn_validar_bloques_documento(v_bloques);
  v_titulo := nullif(trim(coalesce(p_datos->>'titulo_impreso', '')), '');
  if v_titulo is null then
    raise exception 'Falta el título impreso';
  end if;

  if p_id is null then
    v_clave := lower(trim(coalesce(p_datos->>'clave', '')));
    v_pref := upper(trim(coalesce(p_datos->>'prefijo_folio', '')));
    if v_clave !~ '^[a-z][a-z0-9_]*$' then
      raise exception 'Clave de plantilla inválida';
    end if;
    if v_pref !~ '^[A-Z]{2,4}$' then
      raise exception 'El prefijo del folio debe ser de 2 a 4 letras';
    end if;
    insert into public.documentos_plantillas (
      clave, nombre, titulo_impreso, prefijo_folio, bloques, procedimiento_id,
      requiere_consulta, activo, orden, version, updated_at, updated_by
    ) values (
      v_clave,
      coalesce(nullif(trim(p_datos->>'nombre'), ''), v_titulo),
      v_titulo,
      v_pref,
      v_bloques,
      nullif(p_datos->>'procedimiento_id', '')::bigint,
      coalesce((p_datos->>'requiere_consulta')::boolean, false),
      coalesce((p_datos->>'activo')::boolean, true),
      coalesce(nullif(p_datos->>'orden', '')::int, 0),
      1, now(), v_actor
    ) returning id, version into v_id, v_ver;
  else
    update public.documentos_plantillas
       set nombre = coalesce(nullif(trim(p_datos->>'nombre'), ''), nombre),
           titulo_impreso = v_titulo,
           bloques = v_bloques,
           procedimiento_id = case when p_datos ? 'procedimiento_id' then nullif(p_datos->>'procedimiento_id', '')::bigint else procedimiento_id end,
           requiere_consulta = case when p_datos ? 'requiere_consulta' then coalesce((p_datos->>'requiere_consulta')::boolean, false) else requiere_consulta end,
           activo = case when p_datos ? 'activo' then coalesce((p_datos->>'activo')::boolean, true) else activo end,
           orden = case when p_datos ? 'orden' then coalesce(nullif(p_datos->>'orden', '')::int, orden) else orden end,
           version = version + 1,
           updated_at = now(),
           updated_by = v_actor
     where id = p_id
     returning id, version into v_id, v_ver;
    if v_id is null then
      raise exception 'Plantilla no encontrada';
    end if;
  end if;

  insert into public.documentos_plantillas_versiones (plantilla_id, version, bloques, titulo_impreso, created_by)
  values (v_id, v_ver, v_bloques, v_titulo, v_actor);

  return jsonb_build_object('success', true, 'id', v_id, 'version', v_ver);
end;
$$;

create or replace function public.admin_restaurar_version_plantilla(
  p_session_token uuid,
  p_id bigint,
  p_version int
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bloques jsonb;
  v_titulo text;
begin
  perform public.fn_require_admin(p_session_token);
  select bloques, titulo_impreso into v_bloques, v_titulo
    from public.documentos_plantillas_versiones
   where plantilla_id = p_id and version = p_version;
  if v_bloques is null then
    raise exception 'Esa versión no existe';
  end if;
  return public.admin_guardar_plantilla_documento(
    p_session_token,
    p_id,
    jsonb_build_object('bloques', v_bloques, 'titulo_impreso', v_titulo, 'nombre', (select nombre from public.documentos_plantillas where id = p_id))
  );
end;
$$;

create or replace function public.doctora_consultas_periodo(
  p_session_token uuid,
  p_cliente_id bigint,
  p_desde date,
  p_hasta date
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_txt text;
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  if p_cliente_id is null or p_desde is null or p_hasta is null then
    raise exception 'Indica paciente y periodo';
  end if;
  select string_agg(
    to_char(c.fecha, 'DD/MM/YYYY') || ' — ' || coalesce(nullif(c.diagnostico, ''), '(sin diagnóstico)')
    || case when coalesce(c.notas_medico, '') <> '' then E'\n' || c.notas_medico else '' end,
    E'\n\n' order by c.fecha, c.id
  ) into v_txt
  from public.citas c
  where c.cliente_id = p_cliente_id
    and c.fecha between p_desde and p_hasta
    and lower(coalesce(c.estado, '')) in ('en_consulta', 'completada');
  return jsonb_build_object('texto', coalesce(v_txt, ''));
end;
$$;
-- Semilla. Si la clave ya existe, no se toca: una plantilla editada conserva su texto.

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'certificado_salud', 'Certificado médico de salud', 'CERTIFICADO MÉDICO', 'CM', $json$[
  {"tipo":"parrafo","texto":"La (el) que suscribe, médica(o) cirujana(o) legalmente autorizada(o) para ejercer la profesión, con cédula profesional número **{{medico.cedula}}**, CERTIFICA que en esta fecha practicó examen médico a:"},
  {"tipo":"campos","titulo":"Persona examinada","columnas":2,"campos":[
    {"clave":"nombre","etiqueta":"Nombre","tipo":"texto","obligatorio":true},
    {"clave":"edad_sexo","etiqueta":"Edad y sexo","tipo":"texto"},
    {"clave":"fecha_nacimiento","etiqueta":"Fecha de nacimiento","tipo":"fecha"},
    {"clave":"identificacion","etiqueta":"Identificación","tipo":"texto"}
  ]},
  {"tipo":"signos_vitales"},
  {"tipo":"campos","titulo":"Exploración","columnas":1,"campos":[
    {"clave":"agudeza","etiqueta":"Agudeza visual (OD, OI, con o sin lentes)","tipo":"texto"},
    {"clave":"grupo_rh","etiqueta":"Grupo y Rh (refiere o comprobado)","tipo":"texto"},
    {"clave":"alergias","etiqueta":"Alergias","tipo":"texto_largo"},
    {"clave":"antecedentes","etiqueta":"Antecedentes","tipo":"texto_largo"},
    {"clave":"exploracion","etiqueta":"Exploración","tipo":"opcion","opciones":[{"valor":"sin_alteraciones","etiqueta":"Sin alteraciones"},{"valor":"con_hallazgos","etiqueta":"Con hallazgos"}]},
    {"clave":"hallazgos","etiqueta":"Hallazgos","tipo":"texto_largo"},
    {"clave":"resultado","etiqueta":"Resultado","tipo":"opcion","obligatorio":true,"opciones":[{"valor":"sano","etiqueta":"Sano"},{"valor":"apto_restricciones","etiqueta":"Apto con restricciones"},{"valor":"no_apto","etiqueta":"No apto"}]},
    {"clave":"fines","etiqueta":"Fines","tipo":"varias","obligatorio":true,"opciones":[{"valor":"escolar","etiqueta":"Escolar"},{"valor":"laboral","etiqueta":"Laboral"},{"valor":"deportivo","etiqueta":"Deportivo"},{"valor":"otro","etiqueta":"Otro"}]},
    {"clave":"observaciones","etiqueta":"Restricciones u observaciones","tipo":"texto_largo"},
    {"clave":"vigencia","etiqueta":"Vigencia","tipo":"opcion","opciones":[{"valor":"30","etiqueta":"30 días"},{"valor":"90","etiqueta":"90 días"},{"valor":"180","etiqueta":"6 meses"},{"valor":"365","etiqueta":"1 año"},{"valor":"sin","etiqueta":"Sin vigencia"}]}
  ]},
  {"tipo":"leyenda","texto":"Se extiende el presente a solicitud de la persona interesada, para los fines que a ella convengan. Refleja el estado de salud observado en la fecha de la exploración y no incluye estudios de laboratorio ni de gabinete, salvo que se indiquen."},
  {"tipo":"firmas","quienes":["medico","paciente"]}
]$json$::jsonb, false, true, 1, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'certificado_salud');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'justificante', 'Justificante', 'CONSTANCIA MÉDICA', 'JM', $json$[
  {"tipo":"parrafo","texto":"La (el) que suscribe, médica(o) con cédula profesional **{{medico.cedula}}**, hace constar que **{{paciente.nombre}}**, de {{paciente.edad}}, acudió a consulta el {{fecha}} a las {{hora}}. Diagnóstico: {{campo.diagnostico}}. Se indica reposo por {{campo.dias}} día(s), del {{campo.desde}} al {{campo.hasta}}."},
  {"tipo":"campos","columnas":2,"campos":[
    {"clave":"diagnostico","etiqueta":"Diagnóstico","tipo":"texto_largo","obligatorio":true},
    {"clave":"dias","etiqueta":"Días de reposo","tipo":"numero","obligatorio":true},
    {"clave":"desde","etiqueta":"Desde","tipo":"fecha","obligatorio":true},
    {"clave":"hasta","etiqueta":"Hasta","tipo":"fecha"},
    {"clave":"para","etiqueta":"Para","tipo":"opcion","opciones":[{"valor":"escuela","etiqueta":"Escuela"},{"valor":"trabajo","etiqueta":"Trabajo"},{"valor":"otro","etiqueta":"Otro"}]},
    {"clave":"indicaciones","etiqueta":"Indicaciones","tipo":"texto_largo"}
  ]},
  {"tipo":"leyenda","texto":"Este documento no sustituye la incapacidad temporal para el trabajo que expiden el IMSS o el ISSSTE."},
  {"tipo":"firmas","quienes":["medico"]}
]$json$::jsonb, true, true, 2, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'justificante');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'constancia_asistencia', 'Constancia de asistencia', 'CONSTANCIA DE ASISTENCIA', 'CA', $json$[
  {"tipo":"parrafo","texto":"Se hace constar que **{{paciente.nombre}}** acudió a consulta médica en este consultorio el {{fecha}}, de las {{campo.hora_llegada}} a las {{campo.hora_salida}} horas."},
  {"tipo":"campos","columnas":2,"campos":[
    {"clave":"hora_llegada","etiqueta":"Hora de llegada","tipo":"texto","obligatorio":true},
    {"clave":"hora_salida","etiqueta":"Hora de salida","tipo":"texto","obligatorio":true},
    {"clave":"acompanante","etiqueta":"Acompañante (opcional)","tipo":"texto"}
  ]},
  {"tipo":"firmas","quienes":["medico"]}
]$json$::jsonb, true, true, 3, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'constancia_asistencia');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'consentimiento_informado', 'Consentimiento informado', 'CARTA DE CONSENTIMIENTO INFORMADO', 'CI', $json$[
  {"tipo":"parrafo","texto":"Declaro que la (el) **{{medico.nombre}}** me explicó en qué consiste el procedimiento, sus beneficios, riesgos y alternativas, y que pude hacer preguntas."},
  {"tipo":"campos","columnas":1,"campos":[
    {"clave":"procedimiento","etiqueta":"Procedimiento","tipo":"texto","obligatorio":true},
    {"clave":"descripcion","etiqueta":"Descripción","tipo":"texto_largo"},
    {"clave":"beneficios","etiqueta":"Beneficios","tipo":"texto_largo"},
    {"clave":"riesgos","etiqueta":"Riesgos","tipo":"texto_largo","valor_inicial":"Sangrado, infección, cicatriz, dolor, reacción al anestésico local, reacción alérgica"},
    {"clave":"alternativas","etiqueta":"Alternativas","tipo":"texto_largo"},
    {"clave":"otorga","etiqueta":"Otorga","tipo":"opcion","opciones":[{"valor":"paciente","etiqueta":"El paciente"},{"valor":"representante","etiqueta":"El representante"}]},
    {"clave":"representante","etiqueta":"Nombre del representante","tipo":"texto"},
    {"clave":"parentesco","etiqueta":"Parentesco","tipo":"texto"}
  ]},
  {"tipo":"firmas","quienes":["paciente","medico","testigo_1","testigo_2"],"etiquetas":{"paciente":"Paciente o representante","testigo_1":"Testigo 1","testigo_2":"Testigo 2"}}
]$json$::jsonb, false, true, 4, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'consentimiento_informado');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'hoja_referencia', 'Hoja de referencia', 'HOJA DE REFERENCIA', 'RF', $json$[
  {"tipo":"campos","columnas":1,"campos":[
    {"clave":"establecimiento","etiqueta":"Establecimiento que envía","tipo":"texto","valor_inicial":"Consultorio Médico"},
    {"clave":"destino","etiqueta":"Se envía a","tipo":"opcion","obligatorio":true,"opciones":[{"valor":"urgencias","etiqueta":"Urgencias"},{"valor":"hospital","etiqueta":"Hospital"},{"valor":"especialista","etiqueta":"Especialista"},{"valor":"laboratorio","etiqueta":"Laboratorio"},{"valor":"gabinete","etiqueta":"Gabinete"}]},
    {"clave":"cual","etiqueta":"Cuál (especialidad o estudio)","tipo":"texto"},
    {"clave":"receptor","etiqueta":"Receptor (opcional)","tipo":"texto"},
    {"clave":"urgencia","etiqueta":"Urgencia","tipo":"opcion","opciones":[{"valor":"inmediata","etiqueta":"Inmediata"},{"valor":"24h","etiqueta":"24 horas"},{"valor":"ordinaria","etiqueta":"Ordinaria"}]},
    {"clave":"motivo","etiqueta":"Motivo","tipo":"texto_largo","obligatorio":true},
    {"clave":"resumen","etiqueta":"Resumen clínico (motivo, signos, exploración)","tipo":"texto_largo"},
    {"clave":"impresion","etiqueta":"Impresión diagnóstica","tipo":"texto_largo"},
    {"clave":"tratamiento","etiqueta":"Tratamiento aplicado","tipo":"texto_largo"},
    {"clave":"alergias","etiqueta":"Alergias","tipo":"texto"}
  ]},
  {"tipo":"leyenda","texto":"Se entrega al paciente para presentarla en el establecimiento receptor."},
  {"tipo":"firmas","quienes":["medico"]}
]$json$::jsonb, true, true, 5, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'hoja_referencia');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'solicitud_estudios', 'Solicitud de estudios', 'SOLICITUD DE ESTUDIOS', 'SE', $json$[
  {"tipo":"campos","titulo":"Laboratorio","columnas":1,"campos":[
    {"clave":"laboratorio","etiqueta":"Estudios de laboratorio","tipo":"varias","opciones":[
      {"valor":"bh","etiqueta":"Biometría hemática"},
      {"valor":"qs3","etiqueta":"Química sanguínea de 3 elementos"},
      {"valor":"qs6","etiqueta":"Química sanguínea de 6 elementos"},
      {"valor":"qs24","etiqueta":"Química sanguínea de 24 elementos"},
      {"valor":"ego","etiqueta":"EGO"},
      {"valor":"lipidos","etiqueta":"Perfil de lípidos"},
      {"valor":"hba1c","etiqueta":"HbA1c"},
      {"valor":"embarazo","etiqueta":"Prueba de embarazo en sangre"},
      {"valor":"pfh","etiqueta":"PFH"},
      {"valor":"tiroideo","etiqueta":"Perfil tiroideo"},
      {"valor":"otro_lab","etiqueta":"Otro"}
    ]},
    {"clave":"otro_lab","etiqueta":"Otro laboratorio","tipo":"texto"}
  ]},
  {"tipo":"campos","titulo":"Gabinete","columnas":1,"campos":[
    {"clave":"gabinete","etiqueta":"Estudios de gabinete","tipo":"varias","opciones":[
      {"valor":"rx","etiqueta":"Radiografía"},
      {"valor":"usg","etiqueta":"Ultrasonido"},
      {"valor":"ecg","etiqueta":"Electrocardiograma"},
      {"valor":"otro_gab","etiqueta":"Otro"}
    ]},
    {"clave":"region_rx","etiqueta":"Región de la radiografía","tipo":"texto"},
    {"clave":"region_usg","etiqueta":"Región del ultrasonido","tipo":"texto"},
    {"clave":"otro_gab","etiqueta":"Otro gabinete","tipo":"texto"},
    {"clave":"diagnostico","etiqueta":"Diagnóstico presuntivo","tipo":"texto_largo"},
    {"clave":"preparacion","etiqueta":"Preparación","tipo":"texto","valor_inicial":"Ayuno de 8 horas, si el estudio lo requiere"}
  ]},
  {"tipo":"firmas","quienes":["medico"]}
]$json$::jsonb, true, true, 6, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'solicitud_estudios');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'resumen_clinico', 'Resumen clínico', 'RESUMEN CLÍNICO', 'RC', $json$[
  {"tipo":"campos","columnas":1,"campos":[
    {"clave":"solicitado_por","etiqueta":"Solicitado por","tipo":"opcion","opciones":[{"valor":"paciente","etiqueta":"Paciente"},{"valor":"representante","etiqueta":"Representante"},{"valor":"institucion","etiqueta":"Institución"}]},
    {"clave":"institucion","etiqueta":"Institución (cuál)","tipo":"texto"},
    {"clave":"motivo","etiqueta":"Motivo","tipo":"texto_largo","obligatorio":true},
    {"clave":"antecedentes","etiqueta":"Antecedentes","tipo":"texto_largo"},
    {"clave":"padecimiento","etiqueta":"Padecimiento y evolución","tipo":"texto_largo"},
    {"clave":"diagnosticos","etiqueta":"Diagnósticos","tipo":"texto_largo"},
    {"clave":"tratamiento","etiqueta":"Tratamiento","tipo":"texto_largo"},
    {"clave":"estado_pronostico","etiqueta":"Estado actual y pronóstico","tipo":"texto_largo"},
    {"clave":"periodo_desde","etiqueta":"Periodo desde","tipo":"fecha"},
    {"clave":"periodo_hasta","etiqueta":"Periodo hasta","tipo":"fecha"}
  ]},
  {"tipo":"leyenda","texto":"Documento confidencial. Se entrega a solicitud escrita de la persona interesada o de su representante legal."},
  {"tipo":"firmas","quienes":["medico"]}
]$json$::jsonb, false, true, 7, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'resumen_clinico');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'negativa', 'Negativa', 'CONSTANCIA DE NEGATIVA', 'NA', $json$[
  {"tipo":"parrafo","texto":"Yo, **{{paciente.nombre}}** (o mi representante), declaro que se me explicó la indicación anterior, los riesgos de no seguirla, y que aun así decido no aceptarla."},
  {"tipo":"campos","columnas":1,"campos":[
    {"clave":"indicacion","etiqueta":"Qué se indicó","tipo":"opcion","obligatorio":true,"opciones":[{"valor":"urgencias","etiqueta":"Traslado a urgencias"},{"valor":"referencia","etiqueta":"Referencia"},{"valor":"procedimiento","etiqueta":"Procedimiento"},{"valor":"tratamiento","etiqueta":"Tratamiento"}]},
    {"clave":"riesgos","etiqueta":"Riesgos explicados","tipo":"texto_largo","obligatorio":true},
    {"clave":"motivo","etiqueta":"Motivo (opcional)","tipo":"texto_largo"}
  ]},
  {"tipo":"firmas","quienes":["paciente","medico","testigo_1","testigo_2"],"etiquetas":{"paciente":"Paciente o representante","testigo_1":"Testigo 1","testigo_2":"Testigo 2"}}
]$json$::jsonb, false, true, 8, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'negativa');

insert into public.documentos_plantillas (clave, nombre, titulo_impreso, prefijo_folio, bloques, requiere_consulta, activo, orden, version)
select 'aviso_privacidad', 'Aviso de privacidad', 'AVISO DE PRIVACIDAD Y CONSENTIMIENTO PARA DATOS DE SALUD', 'AP', $json$[
  {"tipo":"parrafo","texto":"El Consultorio Médico, con domicilio en {{consultorio.domicilio}}, tratará sus datos personales y de salud para brindarle atención médica, integrar su expediente clínico conforme a la NOM-004-SSA3-2012 y emitir recetas y documentos médicos. Sus datos de salud son sensibles y no se compartirán sin su consentimiento, salvo los casos que la ley permite. Puede ejercer sus derechos de acceso, rectificación, cancelación y oposición en el teléfono {{consultorio.telefono}}."},
  {"tipo":"leyenda","texto":"Texto provisional, en tanto el asesor entrega la versión definitiva."},
  {"tipo":"campos","columnas":1,"campos":[
    {"clave":"consentimiento","etiqueta":"Consentimiento expreso para el tratamiento de datos de salud","tipo":"si_no","obligatorio":true}
  ]},
  {"tipo":"firmas","quienes":["paciente"]}
]$json$::jsonb, false, true, 9, 1
where not exists (select 1 from public.documentos_plantillas where clave = 'aviso_privacidad');

update public.documentos_plantillas p
   set procedimiento_id = pr.id
  from public.procedimientos_medicos pr
 where p.clave = 'certificado_salud'
   and p.procedimiento_id is null
   and lower(pr.nombre) = lower('Certificado médico');

update public.documentos_plantillas p
   set procedimiento_id = pr.id
  from public.procedimientos_medicos pr
 where p.clave = 'resumen_clinico'
   and p.procedimiento_id is null
   and lower(pr.nombre) = lower('Resumen clínico');

insert into public.documentos_plantillas_versiones (plantilla_id, version, bloques, titulo_impreso)
select p.id, p.version, p.bloques, p.titulo_impreso
  from public.documentos_plantillas p
 where not exists (
   select 1 from public.documentos_plantillas_versiones v
    where v.plantilla_id = p.id and v.version = p.version
 );

grant execute on function public.fn_fecha_larga_es(date) to anon, authenticated;
grant execute on function public.fn_variable_documento_valida(text) to anon, authenticated;
grant execute on function public.fn_validar_bloques_documento(jsonb) to anon, authenticated;
grant execute on function public.fn_documento_campo_lleno(jsonb, text) to anon, authenticated;
grant execute on function public.medico_obtener_paciente_ficha(uuid, bigint, text) to anon, authenticated;
grant execute on function public.doctora_listar_plantillas_activas(uuid) to anon, authenticated;
grant execute on function public.admin_listar_plantillas_documento(uuid) to anon, authenticated;
grant execute on function public.doctora_contexto_documento(uuid, bigint, bigint) to anon, authenticated;
grant execute on function public.doctora_emitir_documento(uuid, bigint, bigint, bigint, jsonb) to anon, authenticated;
grant execute on function public.doctora_listar_documentos(uuid, date, date, text, text, bigint) to anon, authenticated;
grant execute on function public.doctora_obtener_documento(uuid, bigint) to anon, authenticated;
grant execute on function public.admin_anular_documento(uuid, bigint, text) to anon, authenticated;
grant execute on function public.admin_guardar_plantilla_documento(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.admin_restaurar_version_plantilla(uuid, bigint, int) to anon, authenticated;
grant execute on function public.doctora_consultas_periodo(uuid, bigint, date, date) to anon, authenticated;

commit;
