-- Admin: borrar paciente + expediente clínico (citas, recetas, ficha, documentos).
-- Las compras (pedidos) se conservan: el cliente queda soft-delete si tiene pedidos.
-- Idempotente. Iván: pegar en Supabase → Run.
-- Confirmación obligatoria: p_confirmacion = 'ELIMINAR EXPEDIENTE'

begin;
set local lock_timeout = '5s';

alter table public.clientes
  add column if not exists eliminado_at timestamptz;

create or replace function public.admin_eliminar_paciente_con_expediente(
  p_session_token uuid,
  p_cliente_id    bigint,
  p_confirmacion  text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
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
    return jsonb_build_object(
      'success', false,
      'error', 'Escribe exactamente ELIMINAR EXPEDIENTE para confirmar.'
    );
  end if;

  select c.nombre, c.telefono
    into v_nombre, v_telefono
  from public.clientes c
  where c.id = p_cliente_id
    and c.eliminado_at is null;

  if not found then
    return jsonb_build_object('success', false, 'error', 'Paciente no encontrado o ya eliminado');
  end if;

  v_tel10 := public.fn_digits_mx(v_telefono);

  select coalesce(array_agg(c.id), '{}'::bigint[]) into v_ids
  from public.citas c
  where c.cliente_id = p_cliente_id
     or (length(coalesce(v_tel10, '')) = 10 and public.fn_digits_mx(c.telefono) = v_tel10);

  v_citas_n := coalesce(array_length(v_ids, 1), 0);

  -- Documentos clínicos (paths para borrar del Storage en el cliente).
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

  -- Recetas de esas citas o del mismo teléfono (incluye receta libre).
  if to_regclass('public.recetas_consultorio') is not null then
    delete from public.recetas_consultorio r
    where r.cita_id = any(v_ids)
       or (length(coalesce(v_tel10, '')) = 10 and public.fn_digits_mx(r.paciente_telefono) = v_tel10);
    get diagnostics v_recetas_n = row_count;
  end if;

  -- Insumos / cargos cuelgan de la cita (FK cascade en varios esquemas; por si no).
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

  select count(*)::integer into v_pedidos
  from public.pedidos p
  where p.cliente_id = p_cliente_id;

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
      jsonb_build_object(
        'modo', v_modo,
        'nombre', v_nombre,
        'telefono', v_telefono,
        'citas', v_citas_n,
        'recetas', v_recetas_n,
        'documentos', v_docs_n,
        'pedidos', v_pedidos
      )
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
      else format(
        'Expediente borrado. El cliente se ocultó del listado porque tiene %s compra(s); el teléfono queda libre.',
        v_pedidos
      )
    end
  );
end;
$$;

grant execute on function public.admin_eliminar_paciente_con_expediente(uuid, bigint, text)
  to anon, authenticated;

select
  'VERIFICACION' as tipo,
  (select to_regprocedure('public.admin_eliminar_paciente_con_expediente(uuid,bigint,text)') is not null) as rpc_ok;

commit;
