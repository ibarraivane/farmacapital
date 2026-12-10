-- Vendedoras: pueden poner la PRIMERA foto de un producto que no tiene
-- (Recibir → «Tomar foto»). Cambiar una foto existente sigue siendo de admin.
create or replace function public.empleado_poner_foto_producto(p_session_token uuid, p_producto_id bigint, p_url text)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  v_n int;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  if coalesce(p_url, '') !~ '/storage/v1/object/public/productos/[A-Za-z0-9._-]+' then
    return jsonb_build_object('success', false, 'error', 'URL de foto inválida');
  end if;
  update public.productos
     set imagen_url = p_url, imagen_mobile_url = p_url
   where id = p_producto_id and coalesce(trim(imagen_url), '') = '';
  get diagnostics v_n = row_count;
  if v_n = 0 then
    return jsonb_build_object('success', false, 'error', 'Ese producto ya tiene foto; solo un administrador la cambia.');
  end if;
  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'foto_producto', 'productos',
            p_producto_id::text, jsonb_build_object('imagen_url', p_url));
  exception when others then null;
  end;
  return jsonb_build_object('success', true);
end;
$$;

notify pgrst, 'reload schema';
