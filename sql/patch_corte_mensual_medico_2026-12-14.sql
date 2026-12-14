-- Corte mensual del médico asalariado.
-- Compara las consultas cobradas del mes contra salario_mensual.
-- No paga el 50% del extra: eso queda para un corte futuro.

alter table public.medicos
  add column if not exists salario_mensual numeric(12,2) not null default 0;

comment on column public.medicos.salario_mensual is
  'Salario mensual fijo. El corte lo compara con las consultas cobradas. No dispara un pago.';

update public.medicos
   set salario_mensual = 12000
 where id = 6
   and salario_mensual = 0;

create or replace function public.admin_upsert_medico(
  p_session_token uuid,
  p_id            bigint,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id bigint;
begin
  perform public.fn_require_admin(p_session_token);

  declare
    v_cols text[];
    v_key  text;
    v_set  text[] := array[]::text[];
    v_sql  text;
  begin
    select array_agg(column_name::text) into v_cols
    from information_schema.columns
    where table_schema='public' and table_name='medicos';

    if p_id is null then
      declare
        v_cols_ins text[] := array[]::text[];
        v_vals_ins text[] := array[]::text[];
      begin
        for v_key in select jsonb_object_keys(p_payload) loop
          if v_key = any(v_cols) then
            v_cols_ins := array_append(v_cols_ins, format('%I', v_key));
            v_vals_ins := array_append(v_vals_ins, format('(($1 ->> %L)::text)::%s', v_key,
              case v_key
                when 'monto_fijo' then 'numeric'
                when 'porcentaje' then 'numeric'
                when 'porcentaje_procedimientos' then 'numeric'
                when 'salario_mensual' then 'numeric'
                when 'activo'     then 'boolean'
                else 'text'
              end));
          end if;
        end loop;
        v_sql := format('insert into public.medicos(%s) values(%s) returning id',
          array_to_string(v_cols_ins, ', '),
          array_to_string(v_vals_ins, ', '));
        execute v_sql using p_payload into v_id;
      end;
    else
      for v_key in select jsonb_object_keys(p_payload) loop
        if v_key = any(v_cols) then
          v_set := array_append(v_set, format('%I = (($1 ->> %L)::text)::%s', v_key, v_key,
            case v_key
              when 'monto_fijo' then 'numeric'
              when 'porcentaje' then 'numeric'
              when 'porcentaje_procedimientos' then 'numeric'
              when 'salario_mensual' then 'numeric'
              when 'activo'     then 'boolean'
              else 'text'
            end));
        end if;
      end loop;
      if array_length(v_set,1) is null then
        raise exception 'No hay campos válidos para actualizar';
      end if;
      v_sql := format('update public.medicos set %s where id = $2', array_to_string(v_set, ', '));
      execute v_sql using p_payload, p_id;
      if not found then raise exception 'Médico % no encontrado', p_id; end if;
      v_id := p_id;
    end if;
  end;

  return jsonb_build_object('success', true, 'id', v_id);
end;
$$;

create or replace function public.admin_corte_mensual_medico(
  p_session_token uuid,
  p_medico_id     bigint,
  p_fecha         date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_hoy    date := (now() at time zone 'America/Mexico_City')::date;
  v_ini    date;
  v_fin    date;
  v_med    public.medicos%rowtype;
  v_precio numeric;
  v_unico  boolean;
begin
  perform public.fn_require_admin(p_session_token);

  select * into v_med from public.medicos where id = p_medico_id;
  if v_med.id is null then
    raise exception 'Médico % no encontrado', p_medico_id;
  end if;

  v_ini := date_trunc('month', coalesce(p_fecha, v_hoy)::timestamp)::date;
  v_fin := (v_ini + interval '1 month')::date;

  begin
    select nullif(trim(valor), '')::numeric into v_precio
      from public.configuracion where clave = 'precio_consulta' limit 1;
  exception when others then
    v_precio := null;
  end;
  if v_precio is null or v_precio <= 0 then
    v_precio := 80;
  end if;

  select not exists (
    select 1 from public.medicos m
    where coalesce(m.activo, true) and m.id <> p_medico_id
  ) into v_unico;

  return jsonb_build_object(
    'medico_id', v_med.id,
    'medico_nombre', v_med.nombre,
    'modelo_pago', v_med.modelo_pago,
    'mes_inicio', v_ini,
    'mes_fin', (v_fin - 1),
    'salario_mensual', coalesce(v_med.salario_mensual, 0),
    'precio_consulta', v_precio,
    'dias', coalesce((
      select jsonb_agg(jsonb_build_object(
        'fecha', t.dia,
        'consultas', t.n,
        'monto', t.monto
      ) order by t.dia)
      from (
        select c.fecha as dia,
               count(*)::int as n,
               round(coalesce(sum(coalesce(c.precio_consulta_cobrado, v_precio)), 0), 2) as monto
        from public.citas c
        where coalesce(c.pago_estado, '') = 'pagada'
          and coalesce(c.estado, '') not in ('no_asistio', 'cancelada', 'cancelado')
          and c.fecha >= v_ini
          and c.fecha < v_fin
          and (
            c.medico_id = p_medico_id
            or (c.medico_id is null and v_unico)
          )
        group by c.fecha
      ) t
    ), '[]'::jsonb),
    'procedimientos', coalesce((
      select count(*)::int
      from public.cita_cargos g
      where g.medico_id = p_medico_id
        and g.tipo is distinct from 'consulta'
        and g.estado = 'cobrado'
        and (g.cobrado_at at time zone 'America/Mexico_City')::date >= v_ini
        and (g.cobrado_at at time zone 'America/Mexico_City')::date < v_fin
    ), 0),
    'monto_procedimientos', coalesce((
      select round(sum(coalesce(g.precio, 0)), 2)
      from public.cita_cargos g
      where g.medico_id = p_medico_id
        and g.tipo is distinct from 'consulta'
        and g.estado = 'cobrado'
        and (g.cobrado_at at time zone 'America/Mexico_City')::date >= v_ini
        and (g.cobrado_at at time zone 'America/Mexico_City')::date < v_fin
    ), 0)
  );
end;
$$;

grant execute on function public.admin_upsert_medico(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.admin_corte_mensual_medico(uuid, bigint, date) to anon, authenticated;
