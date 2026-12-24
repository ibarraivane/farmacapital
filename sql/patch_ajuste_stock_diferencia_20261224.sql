-- Ajuste de stock: aplicar la diferencia, no pisar el stock actual.
-- FarmaCapital · 2026-12-24
--
-- La vendedora cuenta. Entre el envío y la aprobación puede haber ventas.
-- Al aprobar se suma (contado − sistema al pedir) al stock de ahora,
-- en cajas, piezas y blisters.
-- Si el admin corrige el número, la diferencia sale de ese número.
--
-- Pegar en Supabase SQL Editor y Run. Idempotente.
-- NO ejecutar desde el agente: lo corre el dueño.

begin;

create or replace function public.admin_resolver_ajuste_stock(
  p_session_token uuid,
  p_id bigint,
  p_accion text,
  p_cajas integer default null,
  p_unidades integer default null,
  p_blisters integer default null,
  p_nota text default null
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin bigint;
  v_sol public.solicitudes_ajuste_stock%rowtype;
  v_cajas integer;
  v_unidades integer;
  v_blisters integer;
  v_stock_col integer;
  v_cajas_ahora integer;
  v_unidades_ahora integer;
  v_blisters_ahora integer;
  v_delta_cajas integer;
  v_delta_unidades integer;
  v_delta_blisters integer;
  v_cajas_nuevas integer;
  v_unidades_nuevas integer;
  v_blisters_nuevos integer;
  v_objetivo integer;
  v_motivo text;
  v_venta_unidad boolean;
begin
  v_admin := public.fn_require_admin(p_session_token);
  if p_accion not in ('aprobar', 'rechazar') then
    raise exception 'accion invalida';
  end if;

  select * into v_sol
  from public.solicitudes_ajuste_stock
  where id = p_id
  for update;

  if not found then
    raise exception 'solicitud % no existe', p_id;
  end if;
  if v_sol.estado <> 'pendiente' then
    raise exception 'la solicitud ya fue revisada';
  end if;

  if p_accion = 'rechazar' then
    update public.solicitudes_ajuste_stock
    set estado = 'rechazado',
        revisado_por = v_admin,
        revisado_at = now(),
        nota_revision = nullif(btrim(coalesce(p_nota, '')), '')
    where id = p_id;
    return 'rechazado';
  end if;

  -- El número que se aprueba: el del conteo, o el que corrigió el admin.
  v_cajas := coalesce(p_cajas, v_sol.cajas_contadas);
  v_unidades := coalesce(p_unidades, v_sol.unidades_contadas);
  v_blisters := coalesce(p_blisters, v_sol.blisters_contados);
  if v_cajas < 0 or v_unidades < 0 or v_blisters < 0 then
    raise exception 'conteo invalido';
  end if;

  select coalesce(p.stock, 0),
         greatest(coalesce(p.stock_unidades, 0), 0),
         greatest(coalesce(p.stock_blisters, 0), 0),
         coalesce(p.venta_unidad, false)
    into v_stock_col, v_unidades_ahora, v_blisters_ahora, v_venta_unidad
  from public.productos p
  where p.id = v_sol.producto_id
  for update;

  v_cajas_ahora := public.fc_cajas_cerradas_producto(v_sol.producto_id);

  v_delta_cajas := v_cajas - v_sol.cajas_sistema;
  v_delta_unidades := v_unidades - v_sol.unidades_sistema;
  v_delta_blisters := v_blisters - v_sol.blisters_sistema;

  v_cajas_nuevas := v_cajas_ahora + v_delta_cajas;
  v_unidades_nuevas := v_unidades_ahora + v_delta_unidades;
  v_blisters_nuevos := v_blisters_ahora + v_delta_blisters;

  if v_cajas_nuevas < 0 or v_unidades_nuevas < 0 or v_blisters_nuevos < 0 then
    raise exception 'el ajuste dejaria el stock en negativo';
  end if;

  -- adjust_stock_via_lotes mueve productos.stock. El anaquel visible son los lotes.
  v_objetivo := v_stock_col + v_delta_cajas;
  if v_objetivo < 0 then
    raise exception 'el ajuste dejaria el stock de columna en negativo';
  end if;

  v_motivo := 'Ajuste POS aprobado #' || p_id::text;
  if v_objetivo <> v_stock_col then
    perform public.adjust_stock_via_lotes(v_sol.producto_id, v_objetivo, v_motivo, v_admin);
  end if;

  if v_venta_unidad then
    update public.productos
    set stock_unidades = v_unidades_nuevas,
        stock_blisters = v_blisters_nuevos
    where id = v_sol.producto_id;
  end if;

  update public.solicitudes_ajuste_stock
  set estado = 'aprobado',
      revisado_por = v_admin,
      revisado_at = now(),
      nota_revision = nullif(btrim(coalesce(p_nota, '')), ''),
      cajas_aplicadas = v_cajas_nuevas,
      unidades_aplicadas = v_unidades_nuevas,
      blisters_aplicados = v_blisters_nuevos
  where id = p_id;

  return 'aprobado';
end;
$$;

revoke all on function public.admin_resolver_ajuste_stock(uuid, bigint, text, integer, integer, integer, text) from public;
grant execute on function public.admin_resolver_ajuste_stock(uuid, bigint, text, integer, integer, integer, text) to anon, authenticated;

commit;

-- VERIFICACION
select p.proname,
       pg_get_functiondef(p.oid) like '%v_delta_cajas := v_cajas - v_sol.cajas_sistema%' as aplica_diferencia
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'admin_resolver_ajuste_stock';
