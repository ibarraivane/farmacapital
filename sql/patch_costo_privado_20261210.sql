-- =====================================================================
-- Costo privado (paso 1 de 2, aditivo): consulta de costos con sesión de empleado
-- Fecha: 2026-12-10
--
-- Solo agrega una función nueva. No cambia ni borra nada existente.
-- Las pantallas del personal (Recibir, Reabasto, Inventario, Promociones,
-- Precios de referencia, Precios Rappi) piden el costo aquí en lugar de
-- leer productos.costo con la llave pública.
--
-- Igual que empleado_listar_productos_staff: cualquier empleado con sesión
-- válida (fn_require_empleado) recibe el costo. Sin sesión válida, error 28000.
--
-- El retiro del permiso público es aparte: cutover_costo_privado_20261210.sql
-- (y su reverso: rollback_costo_privado_20261210.sql).
-- =====================================================================

create function public.empleado_costos_productos(
  p_session_token uuid,
  p_ids integer[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_empleado(p_session_token);

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'costo', p.costo,
        'costo_incluye_iva', p.costo_incluye_iva
      )
      order by p.id
    )
    from public.productos p
    where p_ids is null or p.id = any(p_ids)
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.empleado_costos_productos(uuid, integer[]) from public;
grant execute on function public.empleado_costos_productos(uuid, integer[]) to anon, authenticated, service_role;

comment on function public.empleado_costos_productos(uuid, integer[]) is
  'Costo y costo_incluye_iva por producto, solo con sesión de empleado válida. Reemplaza la lectura pública de productos.costo.';
