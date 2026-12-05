-- Anexos clínicos en expediente (análisis / imágenes PDF).
-- Idempotente. Iván: pegar en Supabase SQL Editor → Run.
-- Después: el front lista/sube desde /admin/expediente/:clienteId.

begin;
set local lock_timeout = '5s';

create table if not exists public.paciente_documentos (
  id           bigserial primary key,
  cliente_id   bigint not null references public.clientes(id) on delete cascade,
  titulo       text not null,
  tipo         text not null default 'analisis'
               check (tipo in ('analisis', 'imagen', 'otro')),
  mime         text,
  storage_path text not null,
  url_publica  text,
  bytes        integer,
  notas        text,
  created_at   timestamptz not null default now(),
  created_by   bigint,
  deleted_at   timestamptz
);

create index if not exists paciente_documentos_cliente_idx
  on public.paciente_documentos (cliente_id, created_at desc)
  where deleted_at is null;

alter table public.paciente_documentos enable row level security;

drop policy if exists paciente_documentos_sin_acceso_directo on public.paciente_documentos;
create policy paciente_documentos_sin_acceso_directo on public.paciente_documentos
  for all using (false) with check (false);

revoke all on table public.paciente_documentos from anon, authenticated;

-- Bucket (público con rutas largas; el listado solo por RPC médico).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'expediente-clinico',
  'expediente-clinico',
  true,
  15728640,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'application/pdf'
  ]::text[]
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Lectura expediente-clinico" on storage.objects;
create policy "Lectura expediente-clinico" on storage.objects
  for select using (bucket_id = 'expediente-clinico');

drop policy if exists "Subir expediente-clinico" on storage.objects;
create policy "Subir expediente-clinico" on storage.objects
  for insert with check (bucket_id = 'expediente-clinico');

drop policy if exists "Borrar expediente-clinico" on storage.objects;
create policy "Borrar expediente-clinico" on storage.objects
  for delete using (bucket_id = 'expediente-clinico');

-- ---------------------------------------------------------------------------
create or replace function public.medico_registrar_paciente_documento(
  p_session_token uuid,
  p_cliente_id    bigint,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_id    bigint;
  v_tit   text;
  v_tipo  text;
  v_path  text;
  v_url   text;
  v_mime  text;
  v_bytes int;
  v_notas text;
begin
  v_actor := public.fn_require_medico_o_admin(p_session_token);

  if not exists (select 1 from public.clientes where id = p_cliente_id) then
    return jsonb_build_object('success', false, 'error', 'Paciente no encontrado');
  end if;

  v_tit := nullif(trim(coalesce(p_payload->>'titulo', '')), '');
  v_path := nullif(trim(coalesce(p_payload->>'storage_path', '')), '');
  v_url := nullif(trim(coalesce(p_payload->>'url_publica', '')), '');
  if v_tit is null then
    return jsonb_build_object('success', false, 'error', 'Falta el título del documento');
  end if;
  if v_path is null and v_url is null then
    return jsonb_build_object('success', false, 'error', 'Falta el archivo');
  end if;

  v_tipo := lower(nullif(trim(coalesce(p_payload->>'tipo', 'analisis')), ''));
  if v_tipo is null or v_tipo not in ('analisis', 'imagen', 'otro') then
    v_tipo := 'analisis';
  end if;

  v_mime := nullif(trim(coalesce(p_payload->>'mime', '')), '');
  v_bytes := nullif(p_payload->>'bytes', '')::int;
  v_notas := nullif(trim(coalesce(p_payload->>'notas', '')), '');

  insert into public.paciente_documentos (
    cliente_id, titulo, tipo, mime, storage_path, url_publica, bytes, notas, created_by
  ) values (
    p_cliente_id, v_tit, v_tipo, v_mime, coalesce(v_path, v_url), v_url, v_bytes, v_notas, v_actor
  )
  returning id into v_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (
      v_actor,
      (select nombre from public.usuarios where id = v_actor),
      'anexar_documento_expediente',
      'paciente_documentos',
      v_id::text,
      jsonb_build_object('cliente_id', p_cliente_id, 'tipo', v_tipo, 'titulo', v_tit)
    );
  exception when others then null;
  end;

  return jsonb_build_object(
    'success', true,
    'documento', jsonb_build_object(
      'id', v_id,
      'cliente_id', p_cliente_id,
      'titulo', v_tit,
      'tipo', v_tipo,
      'mime', v_mime,
      'storage_path', coalesce(v_path, v_url),
      'url_publica', v_url,
      'bytes', v_bytes,
      'notas', v_notas,
      'created_at', now()
    )
  );
end;
$$;

grant execute on function public.medico_registrar_paciente_documento(uuid, bigint, jsonb) to anon, authenticated;

create or replace function public.medico_eliminar_paciente_documento(
  p_session_token uuid,
  p_documento_id  bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_row   record;
begin
  v_actor := public.fn_require_medico_o_admin(p_session_token);

  select * into v_row from public.paciente_documentos where id = p_documento_id and deleted_at is null;
  if v_row.id is null then
    return jsonb_build_object('success', false, 'error', 'Documento no encontrado');
  end if;

  update public.paciente_documentos
     set deleted_at = now()
   where id = p_documento_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (
      v_actor,
      (select nombre from public.usuarios where id = v_actor),
      'eliminar_documento_expediente',
      'paciente_documentos',
      p_documento_id::text,
      jsonb_build_object('cliente_id', v_row.cliente_id)
    );
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'id', p_documento_id, 'storage_path', v_row.storage_path);
end;
$$;

grant execute on function public.medico_eliminar_paciente_documento(uuid, bigint) to anon, authenticated;

-- Incluye documentos en el payload del expediente completo.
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
    'cita_hoy', v_cita_hoy,
    'documentos', v_docs
  );
end;
$$;

grant execute on function public.medico_expediente_completo(uuid, bigint, boolean) to anon, authenticated;

select
  'VERIFICACION' as tipo,
  (select to_regclass('public.paciente_documentos') is not null) as tabla_ok,
  (select to_regprocedure('public.medico_registrar_paciente_documento(uuid,bigint,jsonb)') is not null) as registrar_ok,
  (select to_regprocedure('public.medico_eliminar_paciente_documento(uuid,bigint)') is not null) as eliminar_ok,
  (select exists(select 1 from storage.buckets where id = 'expediente-clinico')) as bucket_ok;

commit;
