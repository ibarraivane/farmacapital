-- Guardar el precio de un procedimiento sin columnas que la tabla no tiene
-- (duracion_min, consumibles_default). Idempotente. lock_timeout 5s.
begin;
set local lock_timeout = '5s';

create or replace function public.admin_upsert_procedimiento_medico(
  p_session_token uuid,
  p_id            bigint,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id     bigint;
  v_nombre text;
  v_precio numeric;
  v_desc   text;
  v_activo boolean;
begin
  perform public.fn_require_admin(p_session_token);

  v_nombre := nullif(btrim(coalesce(p_payload->>'nombre', '')), '');
  if v_nombre is null then
    raise exception 'El nombre es obligatorio';
  end if;
  if p_payload->>'precio' is null or btrim(p_payload->>'precio') = '' then
    raise exception 'El precio es obligatorio';
  end if;
  v_precio := (p_payload->>'precio')::numeric;
  if v_precio < 0 then
    raise exception 'El precio no puede ser negativo';
  end if;
  v_desc := nullif(btrim(coalesce(p_payload->>'descripcion', '')), '');
  v_activo := coalesce((p_payload->>'activo')::boolean, true);

  if p_id is null then
    insert into public.procedimientos_medicos(nombre, precio, descripcion, activo)
    values (v_nombre, v_precio, v_desc, v_activo)
    returning id into v_id;
  else
    update public.procedimientos_medicos set
      nombre      = v_nombre,
      precio      = v_precio,
      descripcion = v_desc,
      activo      = v_activo
    where id = p_id;
    if not found then
      raise exception 'Procedimiento % no encontrado', p_id;
    end if;
    v_id := p_id;
  end if;

  return jsonb_build_object('success', true, 'id', v_id, 'precio', v_precio);
end;
$$;

create or replace function public.admin_seed_procedimientos_medicos(
  p_session_token uuid,
  p_items         jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item  jsonb;
  v_count int := 0;
begin
  perform public.fn_require_admin(p_session_token);
  if jsonb_typeof(p_items) <> 'array' then
    return jsonb_build_object('success', true, 'insertados', 0);
  end if;
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    insert into public.procedimientos_medicos(nombre, precio, descripcion, activo)
    values (
      v_item->>'nombre',
      coalesce((v_item->>'precio')::numeric, 0),
      nullif(btrim(coalesce(v_item->>'descripcion', '')), ''),
      true
    );
    v_count := v_count + 1;
  end loop;
  return jsonb_build_object('success', true, 'insertados', v_count);
end;
$$;

grant execute on function public.admin_upsert_procedimiento_medico(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.admin_seed_procedimientos_medicos(uuid, jsonb) to anon, authenticated;

commit;
