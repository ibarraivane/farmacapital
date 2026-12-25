-- Ajustes de stock pedidos desde el POS. FarmaCapital · 2026-12-22
--
-- La vendedora cuenta y envía. El stock NO cambia hasta que admin o gerente
-- aprueba en Inventario → Ajustes de stock.
-- Pegar en Supabase SQL Editor y Run. Idempotente.

begin;

create table if not exists public.solicitudes_ajuste_stock (
  id bigint generated always as identity primary key,
  producto_id bigint not null references public.productos(id),
  solicitado_por bigint not null references public.usuarios(id),
  cajas_sistema integer not null,
  unidades_sistema integer not null default 0,
  blisters_sistema integer not null default 0,
  cajas_contadas integer not null,
  unidades_contadas integer not null default 0,
  blisters_contados integer not null default 0,
  motivo text,
  estado text not null default 'pendiente',
  revisado_por bigint references public.usuarios(id),
  revisado_at timestamptz,
  nota_revision text,
  cajas_aplicadas integer,
  unidades_aplicadas integer,
  blisters_aplicados integer,
  created_at timestamptz not null default now(),
  constraint solicitudes_ajuste_stock_estado_chk
    check (estado in ('pendiente', 'aprobado', 'rechazado')),
  constraint solicitudes_ajuste_stock_cajas_chk
    check (cajas_sistema >= 0 and cajas_contadas >= 0),
  constraint solicitudes_ajuste_stock_piezas_chk
    check (unidades_sistema >= 0 and unidades_contadas >= 0
       and blisters_sistema >= 0 and blisters_contados >= 0)
);

create unique index if not exists solicitudes_ajuste_stock_pendiente_uidx
  on public.solicitudes_ajuste_stock (producto_id)
  where estado = 'pendiente';

create index if not exists solicitudes_ajuste_stock_estado_idx
  on public.solicitudes_ajuste_stock (estado, created_at desc);

alter table public.solicitudes_ajuste_stock enable row level security;

revoke all on table public.solicitudes_ajuste_stock from public, anon, authenticated;

create or replace function public.fc_cajas_cerradas_producto(p_producto_id bigint)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when exists (
      select 1 from public.lotes l
      where l.producto_id = p_producto_id
    ) then coalesce((
      select sum(greatest(coalesce(l.cantidad_actual, 0), 0))::int
      from public.lotes l
      where l.producto_id = p_producto_id
        and coalesce(l.activo, true) = true
    ), 0)
    else coalesce((select greatest(coalesce(p.stock, 0), 0) from public.productos p where p.id = p_producto_id), 0)
  end;
$$;

revoke all on function public.fc_cajas_cerradas_producto(bigint) from public, anon, authenticated;

create or replace function public.empleado_solicitar_ajuste_stock(
  p_session_token uuid,
  p_producto_id bigint,
  p_cajas integer,
  p_unidades integer default 0,
  p_blisters integer default 0,
  p_motivo text default null
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user bigint;
  v_cajas integer;
  v_unidades integer;
  v_blisters integer;
  v_id bigint;
begin
  v_user := public.fn_require_empleado(p_session_token);
  if p_producto_id is null then
    raise exception 'producto_id requerido';
  end if;
  if p_cajas is null or p_cajas < 0 or coalesce(p_unidades, 0) < 0 or coalesce(p_blisters, 0) < 0 then
    raise exception 'conteo invalido';
  end if;

  select public.fc_cajas_cerradas_producto(p.id),
         greatest(coalesce(p.stock_unidades, 0), 0),
         greatest(coalesce(p.stock_blisters, 0), 0)
    into v_cajas, v_unidades, v_blisters
  from public.productos p
  where p.id = p_producto_id
  for update;

  if not found then
    raise exception 'producto % no existe', p_producto_id;
  end if;

  if v_cajas = p_cajas
     and v_unidades = coalesce(p_unidades, 0)
     and v_blisters = coalesce(p_blisters, 0) then
    raise exception 'el conteo es igual al stock del sistema';
  end if;

  if exists (
    select 1 from public.solicitudes_ajuste_stock s
    where s.producto_id = p_producto_id and s.estado = 'pendiente'
  ) then
    raise exception 'ya hay una solicitud pendiente para este producto';
  end if;

  insert into public.solicitudes_ajuste_stock (
    producto_id, solicitado_por,
    cajas_sistema, unidades_sistema, blisters_sistema,
    cajas_contadas, unidades_contadas, blisters_contados,
    motivo
  ) values (
    p_producto_id, v_user,
    v_cajas, v_unidades, v_blisters,
    p_cajas, coalesce(p_unidades, 0), coalesce(p_blisters, 0),
    nullif(btrim(coalesce(p_motivo, '')), '')
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.empleado_ajuste_stock_pendiente(
  p_session_token uuid,
  p_producto_id bigint
)
returns table (
  id bigint,
  cajas_contadas integer,
  unidades_contadas integer,
  blisters_contados integer,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_empleado(p_session_token);
  return query
  select s.id, s.cajas_contadas, s.unidades_contadas, s.blisters_contados, s.created_at
  from public.solicitudes_ajuste_stock s
  where s.producto_id = p_producto_id
    and s.estado = 'pendiente'
  limit 1;
end;
$$;

create or replace function public.admin_contar_ajustes_stock(p_session_token uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_n integer;
begin
  perform public.fn_require_admin(p_session_token);
  select count(*)::int into v_n
  from public.solicitudes_ajuste_stock
  where estado = 'pendiente';
  return coalesce(v_n, 0);
end;
$$;

create or replace function public.admin_listar_ajustes_stock(p_session_token uuid)
returns table (
  id bigint,
  producto_id bigint,
  nombre text,
  sku text,
  codigo_barras text,
  venta_unidad boolean,
  solicitado_por_nombre text,
  cajas_sistema integer,
  unidades_sistema integer,
  blisters_sistema integer,
  cajas_contadas integer,
  unidades_contadas integer,
  blisters_contados integer,
  motivo text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_admin(p_session_token);
  return query
  select
    s.id,
    s.producto_id,
    p.nombre,
    p.sku,
    p.codigo_barras,
    coalesce(p.venta_unidad, false),
    coalesce(u.nombre, 'Mostrador'),
    s.cajas_sistema,
    s.unidades_sistema,
    s.blisters_sistema,
    s.cajas_contadas,
    s.unidades_contadas,
    s.blisters_contados,
    s.motivo,
    s.created_at
  from public.solicitudes_ajuste_stock s
  join public.productos p on p.id = s.producto_id
  left join public.usuarios u on u.id = s.solicitado_por
  where s.estado = 'pendiente'
  order by s.created_at asc;
end;
$$;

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
  v_objetivo integer;
  v_motivo text;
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

  v_cajas := coalesce(p_cajas, v_sol.cajas_contadas);
  v_unidades := coalesce(p_unidades, v_sol.unidades_contadas);
  v_blisters := coalesce(p_blisters, v_sol.blisters_contados);
  if v_cajas < 0 or v_unidades < 0 or v_blisters < 0 then
    raise exception 'conteo invalido';
  end if;

  select coalesce(p.stock, 0) into v_stock_col
  from public.productos p
  where p.id = v_sol.producto_id
  for update;

  v_cajas_ahora := public.fc_cajas_cerradas_producto(v_sol.producto_id);
  -- adjust_stock_via_lotes mueve productos.stock. El anaquel visible son los lotes.
  v_objetivo := v_stock_col + (v_cajas - v_cajas_ahora);
  if v_objetivo < 0 then
    raise exception 'el ajuste dejaria el stock de columna en negativo';
  end if;

  v_motivo := 'Ajuste POS aprobado #' || p_id::text;
  if v_objetivo <> v_stock_col then
    perform public.adjust_stock_via_lotes(v_sol.producto_id, v_objetivo, v_motivo, v_admin);
  end if;

  update public.productos
  set stock_unidades = case when coalesce(venta_unidad, false) then v_unidades else stock_unidades end,
      stock_blisters = case when coalesce(venta_unidad, false) then v_blisters else stock_blisters end
  where id = v_sol.producto_id;

  update public.solicitudes_ajuste_stock
  set estado = 'aprobado',
      revisado_por = v_admin,
      revisado_at = now(),
      nota_revision = nullif(btrim(coalesce(p_nota, '')), ''),
      cajas_aplicadas = v_cajas,
      unidades_aplicadas = v_unidades,
      blisters_aplicados = v_blisters
  where id = p_id;

  return 'aprobado';
end;
$$;

revoke all on function public.empleado_solicitar_ajuste_stock(uuid, bigint, integer, integer, integer, text) from public;
revoke all on function public.empleado_ajuste_stock_pendiente(uuid, bigint) from public;
revoke all on function public.admin_contar_ajustes_stock(uuid) from public;
revoke all on function public.admin_listar_ajustes_stock(uuid) from public;
revoke all on function public.admin_resolver_ajuste_stock(uuid, bigint, text, integer, integer, integer, text) from public;

grant execute on function public.empleado_solicitar_ajuste_stock(uuid, bigint, integer, integer, integer, text) to anon, authenticated;
grant execute on function public.empleado_ajuste_stock_pendiente(uuid, bigint) to anon, authenticated;
grant execute on function public.admin_contar_ajustes_stock(uuid) to anon, authenticated;
grant execute on function public.admin_listar_ajustes_stock(uuid) to anon, authenticated;
grant execute on function public.admin_resolver_ajuste_stock(uuid, bigint, text, integer, integer, integer, text) to anon, authenticated;

commit;
