-- FarmaCapital · Inventario de insumos del consultorio · RPCs y pantallas
-- 2026-12-14. Idempotente. lock_timeout 5s.
--
-- Las tablas, la vista, el catálogo y la existencia inicial YA ESTÁN
-- (inventario_consultorio_20261213). Este parche no las vuelve a crear.
--
-- Verificado en el código antes de escribir esto:
--   * fn_cargo_descontar_insumos NO llama a fn_descontar_fefo_cantidad.
--     Hace su propio FEFO y, si no alcanza, costea el faltante al costo
--     del producto sin bloquear el cargo. Eso se conserva para el anaquel.
--   * fn_descontar_fefo_cantidad sí se usa al surtir un pedido (traspaso).
--     Si no hay existencia, el renglón queda sin surtir y no se llama.
--   * El estado de resultados (fn_er_periodo) NO suma cita_cargos.costo_insumos.
--     El costo de lo vendido sale de las partidas del ticket y los gastos
--     de operación salen de gastos. El gasto del consultorio (categoria
--     insumos, al surtir) entra una sola vez. costo_insumos sigue siendo
--     el costo completo para el reparto del médico. costo_insumos_anaquel
--     guarda solo lo que salió del anaquel en ese cargo.

set lock_timeout = '5s';
begin;

do $guard$
begin
  if to_regclass('public.consultorio_insumos') is null
     or to_regclass('public.consultorio_insumo_lotes') is null
     or to_regclass('public.consultorio_insumo_movimientos') is null
     or to_regclass('public.consultorio_pedidos') is null then
    raise exception 'Faltan las tablas del inventario del consultorio (migración inventario_consultorio_20261213). Este parche no las crea.';
  end if;
end
$guard$;

alter table public.cita_cargos
  add column if not exists costo_insumos_anaquel numeric not null default 0;

comment on column public.cita_cargos.costo_insumos_anaquel is
  'Costo que salió del anaquel en este cargo. El estado de resultados no suma costo_insumos: lo que salió del consultorio ya es gasto al surtir.';

alter table public.consumibles_consulta
  add column if not exists insumo_id bigint;

do $guard$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consumibles_consulta_insumo_fk'
      and conrelid = 'public.consumibles_consulta'::regclass
  ) then
    alter table public.consumibles_consulta
      add constraint consumibles_consulta_insumo_fk
      foreign key (insumo_id) references public.consultorio_insumos(id);
  end if;
exception when undefined_table then
  null;
end
$guard$;

do $guard$
begin
  alter table public.consumibles_consulta alter column producto_id drop not null;
exception when undefined_column then
  null;
end
$guard$;

alter table public.consultorio_insumo_lotes drop constraint if exists consultorio_insumo_lotes_origen_check;
alter table public.consultorio_insumo_lotes
  add constraint consultorio_insumo_lotes_origen_check
  check (origen in ('farmacia', 'compra', 'inicial', 'ajuste'));

alter table public.gastos drop constraint if exists gastos_origen_chk;
alter table public.gastos add constraint gastos_origen_chk check (origen = any (array[
  'manual','nomina','comision_tpv','comision_online','merma','pagos_servicio',
  'recepcion','gasto_fijo','caja','ajuste_corte','consultorio_insumos']));

-- Guantes estériles medianos (producto 1120) pasan al insumo del consultorio.
update public.procedimientos_medicos pm
   set plantilla_consumibles = (
     select jsonb_agg(
       case when (e->>'producto_id')::int = 1120
         then jsonb_build_object(
           'insumo_id', (select id from public.consultorio_insumos where clave = 'guante_esteril_g'),
           'cantidad', e->'cantidad')
         else e end)
     from jsonb_array_elements(pm.plantilla_consumibles) e)
 where pm.plantilla_consumibles @> '[{"producto_id":1120}]'
   and exists (select 1 from public.consultorio_insumos where clave = 'guante_esteril_g');

-- ---------------------------------------------------------------------------
-- Helpers (no se exponen por la API)
-- ---------------------------------------------------------------------------

create or replace function public.fn_ci_exigir(p_token uuid, p_roles text[])
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_actor bigint;
  v_rol text;
begin
  v_actor := public.fn_require_empleado(p_token);
  select u.rol into v_rol from public.usuarios u where u.id = v_actor;
  if v_rol is null or not (v_rol = any (p_roles)) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return jsonb_build_object('actor', v_actor, 'rol', v_rol);
end;
$fn$;

revoke all on function public.fn_ci_exigir(uuid, text[]) from public, anon, authenticated;

create or replace function public.fn_ci_tomar(
  p_insumo_id bigint,
  p_cantidad numeric,
  p_tipo text,
  p_actor bigint,
  p_motivo text,
  p_pedido_id bigint,
  p_conteo_id bigint,
  p_cargo_id bigint,
  p_gasto_id bigint
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  r record;
  v_resta numeric := coalesce(p_cantidad, 0);
  v_q numeric;
  v_tomado numeric := 0;
  v_costo numeric := 0;
begin
  if v_resta <= 0 or p_insumo_id is null then
    return jsonb_build_object('tomado', 0, 'costo', 0, 'faltante', greatest(v_resta, 0));
  end if;
  for r in
    select l.id, l.cantidad_actual, coalesce(l.costo_unitario, 0) as cu
      from public.consultorio_insumo_lotes l
     where l.insumo_id = p_insumo_id
       and l.cantidad_actual > 0
     order by l.caducidad asc nulls last, l.created_at asc, l.id asc
     for update
  loop
    exit when v_resta <= 0;
    v_q := least(v_resta, r.cantidad_actual);
    update public.consultorio_insumo_lotes
       set cantidad_actual = round(cantidad_actual - v_q, 2)
     where id = r.id;
    insert into public.consultorio_insumo_movimientos (
      insumo_id, lote_id, tipo, cantidad, costo_unitario,
      pedido_id, conteo_id, cargo_id, gasto_id, motivo, actor
    ) values (
      p_insumo_id, r.id, p_tipo, round(-v_q, 2), r.cu,
      p_pedido_id, p_conteo_id, p_cargo_id, p_gasto_id, p_motivo, p_actor
    );
    v_tomado := v_tomado + v_q;
    v_costo := v_costo + v_q * r.cu;
    v_resta := v_resta - v_q;
  end loop;
  return jsonb_build_object(
    'tomado', round(v_tomado, 2),
    'costo', round(v_costo, 4),
    'faltante', round(greatest(v_resta, 0), 2)
  );
end;
$fn$;

revoke all on function public.fn_ci_tomar(bigint, numeric, text, bigint, text, bigint, bigint, bigint, bigint)
  from public, anon, authenticated;

create or replace function public.fn_ci_anaquel_disponible(p_producto_id bigint)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_n integer;
begin
  if p_producto_id is null then
    return 0;
  end if;
  select coalesce(sum(floor(coalesce(l.cantidad_actual, 0)))::int, 0)
    into v_n
    from public.lotes l
   where l.producto_id = p_producto_id
     and coalesce(l.activo, true)
     and coalesce(l.cantidad_actual, 0) > 0
     and (l.fecha_caducidad is null or l.fecha_caducidad >= current_date);
  if coalesce(v_n, 0) > 0 then
    return v_n;
  end if;
  select coalesce(stock, 0)::int into v_n from public.productos where id = p_producto_id;
  return greatest(coalesce(v_n, 0), 0);
end;
$fn$;

revoke all on function public.fn_ci_anaquel_disponible(bigint) from public, anon, authenticated;

create or replace function public.fn_ci_gasto_pedido(
  p_pedido_id bigint,
  p_monto_extra numeric,
  p_actor bigint
) returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_id bigint;
  v_monto numeric;
begin
  if coalesce(p_monto_extra, 0) <= 0 then
    select id into v_id
      from public.gastos
     where origen = 'consultorio_insumos'
       and ref_id = p_pedido_id
       and eliminado_at is null
     limit 1;
    return v_id;
  end if;
  select id, monto into v_id, v_monto
    from public.gastos
   where origen = 'consultorio_insumos'
     and ref_id = p_pedido_id
     and eliminado_at is null
   for update;
  if v_id is null then
    insert into public.gastos (
      fecha, categoria, subcategoria, concepto, monto, origen, ref_id,
      afecta_pl, registrado_por, deducible
    ) values (
      (now() at time zone 'America/Mexico_City')::date,
      'insumos', 'consultorio',
      'Traspaso a consultorio, pedido #' || p_pedido_id,
      round(p_monto_extra, 2),
      'consultorio_insumos', p_pedido_id,
      true, p_actor, true
    ) returning id into v_id;
  else
    update public.gastos
       set monto = round(coalesce(v_monto, 0) + p_monto_extra, 2)
     where id = v_id;
  end if;
  return v_id;
end;
$fn$;

revoke all on function public.fn_ci_gasto_pedido(bigint, numeric, bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Lectura
-- ---------------------------------------------------------------------------

create or replace function public.consultorio_listar_insumos(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_quien jsonb;
  v_admin boolean;
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
  v_dia int := 6;
  v_hora text := '15:00';
  v_dias int := 60;
  v_conteo boolean;
  v_borrador jsonb;
begin
  v_quien := public.fn_ci_exigir(p_session_token, array['admin','gerente','doctora']);
  v_admin := (v_quien->>'rol') in ('admin', 'gerente');

  begin
    v_dia := coalesce(nullif((select valor from public.configuracion where clave = 'consultorio_dia_conteo'), '')::int, 6);
  exception when others then
    v_dia := 6;
  end;
  v_hora := coalesce(nullif((select valor from public.configuracion where clave = 'consultorio_hora_conteo'), ''), '15:00');
  begin
    v_dias := coalesce(nullif((select valor from public.configuracion where clave = 'consultorio_aviso_caducidad_dias'), '')::int, 60);
  exception when others then
    v_dias := 60;
  end;

  v_conteo := extract(dow from v_hoy)::int = v_dia
    and not exists (
      select 1 from public.consultorio_conteos c
       where c.estado = 'cerrado' and c.fecha = v_hoy and not c.es_inicial
    );

  select jsonb_build_object(
    'id', c.id,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('insumo_id', i.insumo_id, 'contado', i.contado))
        from public.consultorio_conteo_items i where i.conteo_id = c.id
    ), '[]'::jsonb)
  ) into v_borrador
    from public.consultorio_conteos c
   where c.estado = 'borrador'
   order by c.id desc
   limit 1;

  return jsonb_build_object(
    'success', true,
    'es_admin', v_admin,
    'dia_conteo', v_dia,
    'hora_conteo', v_hora,
    'aviso_caducidad_dias', v_dias,
    'conteo_pendiente', v_conteo,
    'borrador', v_borrador,
    'insumos', coalesce((
      select jsonb_agg(x.obj order by x.orden_cat, x.orden, x.nombre)
        from (
          select
            case i.categoria
              when 'proteccion' then 1 when 'exploracion' then 2 when 'curacion' then 3
              when 'inyeccion' then 4 when 'glucosa' then 5 when 'limpieza' then 6
              when 'rpbi' then 7 when 'papeleria' then 8 when 'botiquin' then 9
              else 99 end as orden_cat,
            i.orden, i.nombre,
            jsonb_build_object(
              'id', i.id, 'clave', i.clave, 'nombre', i.nombre, 'categoria', i.categoria,
              'unidad', i.unidad, 'es_contenedor', i.es_contenedor, 'producto_id', i.producto_id,
              'factor', i.factor, 'minimo', i.minimo, 'maximo', i.maximo,
              'requiere_caducidad', i.requiere_caducidad, 'existencia_fija', i.existencia_fija,
              'activo', i.activo, 'orden', i.orden, 'notas', i.notas,
              'existencia', coalesce(e.existencia, 0),
              'caducidad_proxima', e.caducidad_proxima,
              'valor', coalesce(e.valor, 0),
              'semaforo', case
                when coalesce(e.existencia, 0) <= 0 then 'rojo'
                when coalesce(e.existencia, 0) <= i.minimo then 'amarillo'
                else 'verde' end,
              'sugerido', case
                when i.existencia_fija then greatest(0, round(i.minimo - coalesce(e.existencia, 0), 2))
                when i.maximo is not null then greatest(0, round(i.maximo - coalesce(e.existencia, 0), 2))
                else greatest(0, round(2 * i.minimo - coalesce(e.existencia, 0), 2)) end
            ) as obj
          from public.consultorio_insumos i
          left join public.v_consultorio_existencias e on e.insumo_id = i.id
          where i.activo
        ) x
    ), '[]'::jsonb),
    'catalogo', case when v_admin then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'clave', i.clave, 'nombre', i.nombre, 'categoria', i.categoria,
        'unidad', i.unidad, 'es_contenedor', i.es_contenedor, 'producto_id', i.producto_id,
        'factor', i.factor, 'minimo', i.minimo, 'maximo', i.maximo,
        'requiere_caducidad', i.requiere_caducidad, 'existencia_fija', i.existencia_fija,
        'activo', i.activo, 'orden', i.orden, 'notas', i.notas,
        'existencia', coalesce((
          select sum(l.cantidad_actual) from public.consultorio_insumo_lotes l
           where l.insumo_id = i.id and l.cantidad_actual > 0), 0)
      ) order by i.categoria, i.orden, i.nombre)
      from public.consultorio_insumos i
    ), '[]'::jsonb) else '[]'::jsonb end,
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'estado', p.estado, 'solicitado_at', p.solicitado_at, 'surtido_at', p.surtido_at,
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'insumo_id', it.insumo_id, 'nombre', ci.nombre, 'unidad', ci.unidad, 'clave', ci.clave,
            'cantidad_pedida', it.cantidad_pedida, 'cantidad_surtida', it.cantidad_surtida,
            'cantidad_recibida', it.cantidad_recibida
          ) order by ci.nombre)
          from public.consultorio_pedido_items it
          join public.consultorio_insumos ci on ci.id = it.insumo_id
          where it.pedido_id = p.id
        ), '[]'::jsonb)
      ) order by p.id desc)
      from public.consultorio_pedidos p
      where p.estado in ('pendiente', 'surtido')
    ), '[]'::jsonb)
  );
end;
$fn$;

create or replace function public.consultorio_historial_insumo(p_session_token uuid, p_insumo_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  perform public.fn_ci_exigir(p_session_token, array['admin','gerente','doctora']);
  return jsonb_build_object(
    'success', true,
    'movimientos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'tipo', m.tipo, 'cantidad', m.cantidad, 'motivo', m.motivo,
        'costo_unitario', m.costo_unitario, 'created_at', m.created_at,
        'actor', coalesce(u.nombre, '')
      ) order by m.created_at desc, m.id desc)
      from (
        select * from public.consultorio_insumo_movimientos
         where insumo_id = p_insumo_id
         order by created_at desc, id desc
         limit 80
      ) m
      left join public.usuarios u on u.id = m.actor
    ), '[]'::jsonb)
  );
end;
$fn$;

-- ---------------------------------------------------------------------------
-- Pedido, surtido, recibido, abrí uno, conteo
-- ---------------------------------------------------------------------------

create or replace function public.consultorio_crear_pedido(p_session_token uuid, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_quien jsonb;
  v_actor bigint;
  v_pedido bigint;
  v_item jsonb;
  v_id bigint;
  v_cant numeric;
  v_n int := 0;
begin
  v_quien := public.fn_ci_exigir(p_session_token, array['admin','gerente','doctora']);
  v_actor := (v_quien->>'actor')::bigint;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    return jsonb_build_object('success', false, 'error', 'El pedido tiene que ser una lista');
  end if;

  select id into v_pedido
    from public.consultorio_pedidos
   where estado = 'pendiente'
   order by id desc
   limit 1
   for update;

  if v_pedido is null then
    insert into public.consultorio_pedidos (estado, solicitado_por)
    values ('pendiente', v_actor)
    returning id into v_pedido;
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_id := nullif(v_item->>'insumo_id', '')::bigint;
    if v_id is null and coalesce(v_item->>'clave', '') <> '' then
      select id into v_id from public.consultorio_insumos where clave = v_item->>'clave';
    end if;
    begin
      v_cant := round(coalesce(nullif(v_item->>'cantidad', '')::numeric, 0), 2);
    exception when others then
      v_cant := 0;
    end;
    if v_id is null or v_cant <= 0 then
      continue;
    end if;
    if not exists (select 1 from public.consultorio_insumos where id = v_id and activo) then
      continue;
    end if;
    if exists (
      select 1 from public.consultorio_pedido_items
       where pedido_id = v_pedido and insumo_id = v_id and cantidad_surtida is null
    ) then
      update public.consultorio_pedido_items
         set cantidad_pedida = round(cantidad_pedida + v_cant, 2)
       where pedido_id = v_pedido and insumo_id = v_id and cantidad_surtida is null;
    else
      insert into public.consultorio_pedido_items (pedido_id, insumo_id, producto_id, cantidad_pedida)
      select v_pedido, i.id, i.producto_id, v_cant
        from public.consultorio_insumos i where i.id = v_id;
    end if;
    v_n := v_n + 1;
  end loop;

  if v_n = 0 then
    return jsonb_build_object('success', false, 'error', 'Agrega al menos un insumo con cantidad');
  end if;
  return jsonb_build_object('success', true, 'pedido_id', v_pedido);
end;
$fn$;

create or replace function public.empleado_listar_pedidos_consultorio(
  p_session_token uuid,
  p_estado text default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_estado text := nullif(lower(trim(coalesce(p_estado, ''))), '');
begin
  perform public.fn_ci_exigir(p_session_token, array['admin','gerente','vendedor','doctora']);
  if v_estado is not null and v_estado not in ('pendiente','surtido','recibido','cancelado') then
    return jsonb_build_object('success', false, 'error', 'Estado inválido');
  end if;
  return jsonb_build_object(
    'success', true,
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id,
        'estado', p.estado,
        'solicitado_at', p.solicitado_at,
        'surtido_at', p.surtido_at,
        'recibido_at', p.recibido_at,
        'notas', p.notas,
        'solicitado_por', coalesce(u.nombre, ''),
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', it.id,
            'insumo_id', it.insumo_id,
            'clave', ci.clave,
            'nombre', ci.nombre,
            'unidad', ci.unidad,
            'producto_id', it.producto_id,
            'producto_nombre', pr.nombre,
            'factor', ci.factor,
            'cantidad_pedida', it.cantidad_pedida,
            'cantidad_surtida', it.cantidad_surtida,
            'cantidad_recibida', it.cantidad_recibida,
            'compra_directa', it.producto_id is null,
            'existencia_anaquel', case when it.producto_id is null then null
              else public.fn_ci_anaquel_disponible(it.producto_id) end,
            'sin_existencia', it.producto_id is not null
              and it.cantidad_surtida is null
              and public.fn_ci_anaquel_disponible(it.producto_id) <= 0
          ) order by ci.nombre)
          from public.consultorio_pedido_items it
          join public.consultorio_insumos ci on ci.id = it.insumo_id
          left join public.productos pr on pr.id = it.producto_id
          where it.pedido_id = p.id
        ), '[]'::jsonb)
      ) order by p.id desc)
      from public.consultorio_pedidos p
      left join public.usuarios u on u.id = p.solicitado_por
      where v_estado is null or p.estado = v_estado
    ), '[]'::jsonb)
  );
end;
$fn$;

create or replace function public.empleado_surtir_pedido_consultorio(
  p_session_token uuid,
  p_pedido_id bigint,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_quien jsonb;
  v_actor bigint;
  v_ped public.consultorio_pedidos%rowtype;
  v_item jsonb;
  v_it public.consultorio_pedido_items%rowtype;
  v_ins public.consultorio_insumos%rowtype;
  v_cant numeric;
  v_factor numeric;
  v_piezas int;
  v_disp int;
  v_need int;
  v_costo_batch numeric := 0;
  v_gasto bigint;
  r record;
  v_q int;
  v_cu numeric;
  v_resultado jsonb := '[]'::jsonb;
  v_surtido boolean;
begin
  v_quien := public.fn_ci_exigir(p_session_token, array['admin','gerente','vendedor']);
  v_actor := (v_quien->>'actor')::bigint;
  select * into v_ped from public.consultorio_pedidos where id = p_pedido_id for update;
  if v_ped.id is null then
    return jsonb_build_object('success', false, 'error', 'Pedido no encontrado');
  end if;
  if v_ped.estado not in ('pendiente', 'surtido') then
    return jsonb_build_object('success', false, 'error', 'Ese pedido ya no se puede surtir');
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    return jsonb_build_object('success', false, 'error', 'Faltan los renglones');
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select * into v_it
      from public.consultorio_pedido_items
     where pedido_id = p_pedido_id
       and insumo_id = nullif(v_item->>'insumo_id', '')::bigint
     for update;
    if v_it.id is null then
      continue;
    end if;
    select * into v_ins from public.consultorio_insumos where id = v_it.insumo_id;
    begin
      v_cant := round(coalesce(nullif(v_item->>'cantidad', '')::numeric, 0), 2);
    exception when others then
      v_cant := 0;
    end;

    if v_it.producto_id is null then
      v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
        'insumo_id', v_it.insumo_id, 'resultado', 'comprar', 'cantidad', 0));
      continue;
    end if;

    if v_cant <= 0 then
      update public.consultorio_pedido_items
         set cantidad_surtida = 0
       where id = v_it.id and cantidad_surtida is null;
      v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
        'insumo_id', v_it.insumo_id, 'resultado', 'omitido', 'cantidad', 0));
      continue;
    end if;

    v_factor := coalesce(nullif(v_ins.factor, 0), 1);
    if (v_cant / v_factor) <> trunc(v_cant / v_factor) then
      return jsonb_build_object('success', false, 'error',
        v_ins.nombre || ' no corresponde a piezas enteras del anaquel');
    end if;
    v_piezas := (v_cant / v_factor)::int;
    if v_piezas < 1 then
      continue;
    end if;

    perform 1 from public.productos where id = v_it.producto_id for update;
    perform public.fn_ensure_lote_stock_vendible(v_it.producto_id);
    v_disp := public.fn_ci_anaquel_disponible(v_it.producto_id);
    if v_disp < v_piezas then
      v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
        'insumo_id', v_it.insumo_id, 'resultado', 'sin_existencia',
        'cantidad', 0, 'existencia_anaquel', v_disp));
      continue;
    end if;

    v_need := v_piezas;
    for r in
      select l.id,
             floor(coalesce(l.cantidad_actual, 0))::int as disp,
             coalesce(l.costo_unitario, (select costo from public.productos where id = v_it.producto_id), 0) as cu,
             l.fecha_caducidad
        from public.lotes l
       where l.producto_id = v_it.producto_id
         and coalesce(l.activo, true)
         and coalesce(l.cantidad_actual, 0) > 0
         and (l.fecha_caducidad is null or l.fecha_caducidad >= current_date)
       order by l.fecha_caducidad asc nulls first, l.id asc
       for update
    loop
      exit when v_need <= 0;
      v_q := least(v_need, r.disp);
      if v_q <= 0 then
        continue;
      end if;
      v_cu := coalesce(r.cu, 0);
      insert into public.consultorio_insumo_lotes (
        insumo_id, cantidad_actual, caducidad, costo_unitario, origen, lote_farmacia_id
      ) values (
        v_it.insumo_id, round(v_q * v_factor, 2), r.fecha_caducidad,
        round(v_cu / v_factor, 4), 'farmacia', r.id
      );
      insert into public.consultorio_insumo_movimientos (
        insumo_id, lote_id, tipo, cantidad, costo_unitario, pedido_id, motivo, actor
      )
      select v_it.insumo_id, l.id, 'entrada_farmacia', round(v_q * v_factor, 2),
             round(v_cu / v_factor, 4), p_pedido_id,
             'Traspaso a consultorio, pedido #' || p_pedido_id, v_actor
        from public.consultorio_insumo_lotes l
       where l.insumo_id = v_it.insumo_id
         and l.lote_farmacia_id = r.id
       order by l.id desc
       limit 1;
      v_costo_batch := v_costo_batch + v_q * v_cu;
      v_need := v_need - v_q;
    end loop;

    if v_need > 0 then
      raise exception 'Sin stock para el producto %', v_it.producto_id;
    end if;

    perform public.fn_descontar_fefo_cantidad(
      v_it.producto_id, v_piezas, v_actor,
      'Traspaso a consultorio, pedido #' || p_pedido_id
    );

    update public.consultorio_pedido_items
       set cantidad_surtida = round(coalesce(cantidad_surtida, 0) + v_cant, 2)
     where id = v_it.id;

    update public.consultorio_pedido_items it
       set costo_unitario = (
         select round(sum(m.cantidad * coalesce(m.costo_unitario, 0)) / nullif(sum(m.cantidad), 0), 4)
           from public.consultorio_insumo_movimientos m
          where m.pedido_id = p_pedido_id and m.insumo_id = it.insumo_id and m.tipo = 'entrada_farmacia'
       )
     where it.id = v_it.id;

    v_resultado := v_resultado || jsonb_build_array(jsonb_build_object(
      'insumo_id', v_it.insumo_id, 'resultado', 'surtido', 'cantidad', v_cant));
  end loop;

  if v_costo_batch > 0 then
    v_gasto := public.fn_ci_gasto_pedido(p_pedido_id, v_costo_batch, v_actor);
    update public.consultorio_insumo_movimientos
       set gasto_id = v_gasto
     where pedido_id = p_pedido_id and gasto_id is null and tipo = 'entrada_farmacia';
  end if;

  select not exists (
    select 1 from public.consultorio_pedido_items it
     where it.pedido_id = p_pedido_id
       and it.producto_id is not null
       and it.cantidad_surtida is null
  ) into v_surtido;

  if v_surtido then
    update public.consultorio_pedidos
       set estado = 'surtido', surtido_at = coalesce(surtido_at, now()), surtido_por = v_actor
     where id = p_pedido_id and estado = 'pendiente';
  end if;

  return jsonb_build_object(
    'success', true,
    'pedido_id', p_pedido_id,
    'estado', (select estado from public.consultorio_pedidos where id = p_pedido_id),
    'gasto_id', v_gasto,
    'items', v_resultado
  );
end;
$fn$;

create or replace function public.consultorio_confirmar_recibido(
  p_session_token uuid,
  p_pedido_id bigint,
  p_items jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_quien jsonb;
  v_actor bigint;
  v_ped public.consultorio_pedidos%rowtype;
  v_item jsonb;
  v_it public.consultorio_pedido_items%rowtype;
  v_recibida numeric;
  v_delta numeric;
  v_falta numeric;
  r record;
  v_q numeric;
  v_cu numeric;
  v_reverso numeric := 0;
  v_gasto bigint;
begin
  v_quien := public.fn_ci_exigir(p_session_token, array['admin','gerente','doctora']);
  v_actor := (v_quien->>'actor')::bigint;
  select * into v_ped from public.consultorio_pedidos where id = p_pedido_id for update;
  if v_ped.id is null then
    return jsonb_build_object('success', false, 'error', 'Pedido no encontrado');
  end if;
  if v_ped.estado not in ('pendiente', 'surtido') then
    return jsonb_build_object('success', false, 'error', 'Ese pedido ya se recibió o se canceló');
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb))
  loop
    select * into v_it
      from public.consultorio_pedido_items
     where pedido_id = p_pedido_id
       and insumo_id = nullif(v_item->>'insumo_id', '')::bigint
     for update;
    if v_it.id is null or v_it.cantidad_surtida is null or v_it.cantidad_recibida is not null then
      continue;
    end if;
    begin
      v_recibida := round(coalesce(nullif(v_item->>'cantidad_recibida', '')::numeric, v_it.cantidad_surtida), 2);
    exception when others then
      v_recibida := v_it.cantidad_surtida;
    end;
    if v_recibida < 0 then
      v_recibida := 0;
    end if;
    if v_recibida > v_it.cantidad_surtida then
      v_recibida := v_it.cantidad_surtida;
    end if;
    v_delta := round(v_it.cantidad_surtida - v_recibida, 2);
    v_falta := v_delta;
    if v_falta > 0 then
      for r in
        select l.id, l.cantidad_actual, coalesce(l.costo_unitario, 0) as cu
          from public.consultorio_insumo_lotes l
          join public.consultorio_insumo_movimientos m
            on m.lote_id = l.id and m.pedido_id = p_pedido_id and m.tipo = 'entrada_farmacia'
         where l.insumo_id = v_it.insumo_id and l.cantidad_actual > 0
         order by l.id desc
         for update of l
      loop
        exit when v_falta <= 0;
        v_q := least(v_falta, r.cantidad_actual);
        v_cu := r.cu;
        update public.consultorio_insumo_lotes
           set cantidad_actual = round(cantidad_actual - v_q, 2)
         where id = r.id;
        insert into public.consultorio_insumo_movimientos (
          insumo_id, lote_id, tipo, cantidad, costo_unitario, pedido_id, motivo, actor
        ) values (
          v_it.insumo_id, r.id, 'ajuste', round(-v_q, 2), v_cu, p_pedido_id,
          'Corrección al recibir el pedido #' || p_pedido_id, v_actor
        );
        v_reverso := v_reverso + v_q * v_cu;
        v_falta := v_falta - v_q;
      end loop;
    end if;
    update public.consultorio_pedido_items
       set cantidad_recibida = v_recibida
     where id = v_it.id;
  end loop;

  if v_reverso > 0 then
    select id into v_gasto
      from public.gastos
     where origen = 'consultorio_insumos' and ref_id = p_pedido_id and eliminado_at is null
     for update;
    if v_gasto is not null then
      update public.gastos
         set monto = round(greatest(0, monto - v_reverso), 2)
       where id = v_gasto;
      update public.gastos
         set eliminado_at = now()
       where id = v_gasto and monto <= 0 and eliminado_at is null;
    end if;
  end if;

  if not exists (
    select 1 from public.consultorio_pedido_items it
     where it.pedido_id = p_pedido_id
       and it.producto_id is not null
       and it.cantidad_recibida is null
  ) then
    update public.consultorio_pedidos
       set estado = 'recibido', recibido_at = now(), recibido_por = v_actor
     where id = p_pedido_id;
  end if;

  return jsonb_build_object(
    'success', true,
    'pedido_id', p_pedido_id,
    'estado', (select estado from public.consultorio_pedidos where id = p_pedido_id)
  );
end;
$fn$;

create or replace function public.consultorio_abri_uno(
  p_session_token uuid,
  p_insumo_id bigint,
  p_termino_anterior boolean default true
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_quien jsonb;
  v_actor bigint;
  v_ins public.consultorio_insumos%rowtype;
  v_res jsonb;
  v_motivo text;
begin
  v_quien := public.fn_ci_exigir(p_session_token, array['admin','gerente','doctora']);
  v_actor := (v_quien->>'actor')::bigint;
  select * into v_ins from public.consultorio_insumos where id = p_insumo_id and activo;
  if v_ins.id is null then
    return jsonb_build_object('success', false, 'error', 'Insumo no encontrado');
  end if;
  if not v_ins.es_contenedor then
    return jsonb_build_object('success', false, 'error', 'Este insumo no se abre por unidad');
  end if;
  v_motivo := case when coalesce(p_termino_anterior, true)
    then 'Abrí uno; el anterior ya se había terminado'
    else 'Abrí uno; el anterior todavía tenía' end;
  v_res := public.fn_ci_tomar(p_insumo_id, 1, 'abri_uno', v_actor, v_motivo, null, null, null, null);
  if coalesce((v_res->>'tomado')::numeric, 0) < 1 then
    return jsonb_build_object('success', false, 'error', 'No hay existencia para abrir');
  end if;
  return jsonb_build_object('success', true, 'existencia', (
    select coalesce(sum(cantidad_actual), 0)
      from public.consultorio_insumo_lotes
     where insumo_id = p_insumo_id and cantidad_actual > 0
  ));
end;
$fn$;

create or replace function public.consultorio_guardar_conteo(
  p_session_token uuid,
  p_conteo_id bigint,
  p_items jsonb,
  p_cerrar boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_quien jsonb;
  v_actor bigint;
  v_id bigint;
  v_item jsonb;
  v_ins record;
  v_contado numeric;
  v_esperado numeric;
  v_uso numeric;
  v_proc numeric;
  v_prom numeric;
  v_abri numeric;
  v_desde timestamptz;
  v_en boolean;
  v_revisar boolean;
  v_completo boolean;
  v_res jsonb;
  v_faltan int;
begin
  v_quien := public.fn_ci_exigir(p_session_token, array['admin','gerente','doctora']);
  v_actor := (v_quien->>'actor')::bigint;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    return jsonb_build_object('success', false, 'error', 'El conteo tiene que ser una lista');
  end if;

  if p_conteo_id is null then
    select id into v_id
      from public.consultorio_conteos
     where estado = 'borrador'
     order by id desc
     limit 1
     for update;
    if v_id is null then
      insert into public.consultorio_conteos (fecha, actor, estado)
      values ((now() at time zone 'America/Mexico_City')::date, v_actor, 'borrador')
      returning id into v_id;
    end if;
  else
    select id into v_id from public.consultorio_conteos where id = p_conteo_id for update;
    if v_id is null then
      return jsonb_build_object('success', false, 'error', 'Conteo no encontrado');
    end if;
    if (select estado from public.consultorio_conteos where id = v_id) = 'cerrado' then
      return jsonb_build_object('success', false, 'error', 'Ese conteo ya está cerrado');
    end if;
  end if;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select i.id, i.producto_id, i.existencia_fija, i.minimo
      into v_ins
      from public.consultorio_insumos i
     where i.id = nullif(v_item->>'insumo_id', '')::bigint
        or (coalesce(v_item->>'clave', '') <> '' and i.clave = v_item->>'clave');
    if v_ins.id is null then
      continue;
    end if;
    if v_item->>'contado' is null or btrim(v_item->>'contado') = '' then
      continue;
    end if;
    begin
      v_contado := round((v_item->>'contado')::numeric, 2);
    exception when others then
      return jsonb_build_object('success', false, 'error', 'Hay una cantidad que no es un número');
    end;
    if v_contado < 0 then
      return jsonb_build_object('success', false, 'error', 'El conteo no puede ser negativo');
    end if;
    select coalesce(sum(cantidad_actual), 0) into v_esperado
      from public.consultorio_insumo_lotes
     where insumo_id = v_ins.id and cantidad_actual > 0;
    insert into public.consultorio_conteo_items (conteo_id, insumo_id, esperado, contado, diferencia)
    values (v_id, v_ins.id, round(v_esperado, 2), v_contado, round(v_contado - v_esperado, 2))
    on conflict (conteo_id, insumo_id) do update
      set esperado = excluded.esperado,
          contado = excluded.contado,
          diferencia = excluded.diferencia;
  end loop;

  if not coalesce(p_cerrar, false) then
    return jsonb_build_object('success', true, 'conteo_id', v_id, 'estado', 'borrador');
  end if;

  select count(*) into v_faltan
    from public.consultorio_insumos i
   where i.activo
     and not exists (
       select 1 from public.consultorio_conteo_items ci
        where ci.conteo_id = v_id and ci.insumo_id = i.id and ci.contado is not null
     );
  if v_faltan > 0 then
    return jsonb_build_object('success', false, 'error',
      'Faltan ' || v_faltan || ' insumos por contar', 'conteo_id', v_id);
  end if;

  select coalesce(c.cerrado_at, c.created_at, now() - interval '7 days')
    into v_desde
    from public.consultorio_conteos c
   where c.estado = 'cerrado' and c.id <> v_id
   order by c.fecha desc, c.id desc
   limit 1;
  if v_desde is null then
    v_desde := now() - interval '7 days';
  end if;

  for v_ins in
    select i.id, i.producto_id, i.existencia_fija, i.clave, ci.contado, ci.id as item_id
      from public.consultorio_conteo_items ci
      join public.consultorio_insumos i on i.id = ci.insumo_id
     where ci.conteo_id = v_id
  loop
    select coalesce(sum(l.cantidad_actual), 0) into v_esperado
      from public.consultorio_insumo_lotes l
     where l.insumo_id = v_ins.id and l.cantidad_actual > 0;
    v_uso := round(v_esperado - v_ins.contado, 2);

    select coalesce(-sum(m.cantidad), 0) into v_proc
      from public.consultorio_insumo_movimientos m
     where m.insumo_id = v_ins.id
       and m.tipo = 'uso_procedimiento'
       and m.created_at >= v_desde
       and m.cantidad < 0;
    select coalesce(-sum(m.cantidad), 0) into v_abri
      from public.consultorio_insumo_movimientos m
     where m.insumo_id = v_ins.id
       and m.tipo = 'abri_uno'
       and m.created_at >= v_desde
       and m.cantidad < 0;
    select avg(s.uso) into v_prom
      from (
        select greatest(coalesce(ii.esperado, 0) - coalesce(ii.contado, 0), 0) as uso
          from public.consultorio_conteo_items ii
          join public.consultorio_conteos cc on cc.id = ii.conteo_id
         where ii.insumo_id = v_ins.id
           and cc.estado = 'cerrado'
           and not cc.es_inicial
           and cc.id <> v_id
         order by cc.fecha desc, cc.id desc
         limit 4
      ) s;

    v_en := exists (
      select 1 from public.procedimientos_medicos pm
       where (v_ins.id is not null and pm.plantilla_consumibles @> jsonb_build_array(jsonb_build_object('insumo_id', v_ins.id)))
          or (v_ins.producto_id is not null and pm.plantilla_consumibles @> jsonb_build_array(jsonb_build_object('producto_id', v_ins.producto_id)))
    );
    v_revisar := v_en and (v_uso + v_abri) > coalesce(v_prom, 0) + 0.001;
    v_completo := null;
    select (e->>'completo')::boolean into v_completo
      from jsonb_array_elements(p_items) e
     where nullif(e->>'insumo_id', '')::bigint = v_ins.id
        or e->>'clave' = v_ins.clave
     limit 1;
    if v_ins.existencia_fija and v_completo is false then
      v_revisar := true;
    end if;

    if v_uso > 0 then
      v_res := public.fn_ci_tomar(
        v_ins.id, v_uso, 'uso', v_actor,
        'Conteo semanal', null, v_id, null, null
      );
    elsif v_uso < 0 then
      insert into public.consultorio_insumo_lotes (insumo_id, cantidad_actual, origen, costo_unitario)
      values (v_ins.id, round(-v_uso, 2), 'ajuste', (
        select m.costo_unitario from public.consultorio_insumo_movimientos m
         where m.insumo_id = v_ins.id and m.costo_unitario is not null
         order by m.id desc limit 1
      ));
      insert into public.consultorio_insumo_movimientos (
        insumo_id, lote_id, tipo, cantidad, conteo_id, motivo, actor, costo_unitario
      )
      select v_ins.id, l.id, 'ajuste', round(-v_uso, 2), v_id,
             'Conteo por encima de lo esperado', v_actor, l.costo_unitario
        from public.consultorio_insumo_lotes l
       where l.insumo_id = v_ins.id
       order by l.id desc
       limit 1;
    end if;

    update public.consultorio_conteo_items
       set esperado = round(v_esperado, 2),
           diferencia = round(v_ins.contado - v_esperado, 2),
           uso_procedimientos_semana = round(v_proc, 2),
           revisar = v_revisar
     where id = v_ins.item_id;
  end loop;

  update public.consultorio_conteos
     set estado = 'cerrado', cerrado_at = now(), actor = v_actor,
         fecha = (now() at time zone 'America/Mexico_City')::date
   where id = v_id;

  return jsonb_build_object('success', true, 'conteo_id', v_id, 'estado', 'cerrado');
end;
$fn$;

-- ---------------------------------------------------------------------------
-- Admin: catálogo, compra, baja, reporte, plantilla
-- ---------------------------------------------------------------------------

create or replace function public.admin_guardar_insumo_consultorio(
  p_session_token uuid,
  p_id bigint,
  p_datos jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_actor bigint;
  v_d jsonb := coalesce(p_datos, '{}'::jsonb);
  v_id bigint;
  v_cat text;
  v_clave text;
begin
  v_actor := public.fn_require_admin(p_session_token);
  v_cat := nullif(lower(trim(coalesce(v_d->>'categoria', ''))), '');
  if p_id is null then
    if coalesce(trim(v_d->>'nombre'), '') = '' or v_cat is null or coalesce(trim(v_d->>'unidad'), '') = '' then
      return jsonb_build_object('success', false, 'error', 'Nombre, categoría y unidad son obligatorios');
    end if;
    if v_cat not in ('proteccion','exploracion','curacion','inyeccion','glucosa','limpieza','rpbi','papeleria','botiquin') then
      return jsonb_build_object('success', false, 'error', 'Categoría inválida');
    end if;
    v_clave := nullif(trim(coalesce(v_d->>'clave', '')), '');
    if v_clave is null then
      v_clave := 'insumo_' || substr(md5(clock_timestamp()::text || random()::text), 1, 10);
    end if;
    insert into public.consultorio_insumos (
      clave, nombre, categoria, unidad, es_contenedor, producto_id, factor,
      minimo, maximo, requiere_caducidad, existencia_fija, activo, orden, notas
    ) values (
      v_clave,
      trim(v_d->>'nombre'),
      v_cat,
      trim(v_d->>'unidad'),
      coalesce((v_d->>'es_contenedor')::boolean, false),
      nullif(v_d->>'producto_id', '')::int,
      coalesce(nullif(v_d->>'factor', '')::numeric, 1),
      coalesce(nullif(v_d->>'minimo', '')::numeric, 0),
      nullif(v_d->>'maximo', '')::numeric,
      coalesce((v_d->>'requiere_caducidad')::boolean, false),
      coalesce((v_d->>'existencia_fija')::boolean, v_cat = 'botiquin'),
      coalesce((v_d->>'activo')::boolean, true),
      coalesce(nullif(v_d->>'orden', '')::int, 0),
      nullif(trim(coalesce(v_d->>'notas', '')), '')
    ) returning id into v_id;
  else
    if not exists (select 1 from public.consultorio_insumos where id = p_id) then
      return jsonb_build_object('success', false, 'error', 'Insumo no encontrado');
    end if;
    if v_cat is not null and v_cat not in ('proteccion','exploracion','curacion','inyeccion','glucosa','limpieza','rpbi','papeleria','botiquin') then
      return jsonb_build_object('success', false, 'error', 'Categoría inválida');
    end if;
    update public.consultorio_insumos set
      nombre = case when v_d ? 'nombre' then trim(v_d->>'nombre') else nombre end,
      categoria = coalesce(v_cat, categoria),
      unidad = case when v_d ? 'unidad' then trim(v_d->>'unidad') else unidad end,
      es_contenedor = case when v_d ? 'es_contenedor' then (v_d->>'es_contenedor')::boolean else es_contenedor end,
      producto_id = case when v_d ? 'producto_id' then nullif(v_d->>'producto_id', '')::int else producto_id end,
      factor = case when v_d ? 'factor' then coalesce(nullif(v_d->>'factor', '')::numeric, 1) else factor end,
      minimo = case when v_d ? 'minimo' then coalesce(nullif(v_d->>'minimo', '')::numeric, 0) else minimo end,
      maximo = case when v_d ? 'maximo' then nullif(v_d->>'maximo', '')::numeric else maximo end,
      requiere_caducidad = case when v_d ? 'requiere_caducidad' then (v_d->>'requiere_caducidad')::boolean else requiere_caducidad end,
      existencia_fija = case when v_d ? 'existencia_fija' then (v_d->>'existencia_fija')::boolean else existencia_fija end,
      activo = case when v_d ? 'activo' then (v_d->>'activo')::boolean else activo end,
      orden = case when v_d ? 'orden' then coalesce(nullif(v_d->>'orden', '')::int, 0) else orden end,
      notas = case when v_d ? 'notas' then nullif(trim(v_d->>'notas'), '') else notas end,
      updated_at = now()
    where id = p_id
    returning id into v_id;
  end if;
  return jsonb_build_object('success', true, 'id', v_id, 'actor', v_actor);
exception when unique_violation then
  return jsonb_build_object('success', false, 'error', 'Ya existe un insumo con esa clave');
end;
$fn$;

create or replace function public.admin_compra_directa_consultorio(p_session_token uuid, p_datos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_actor bigint;
  v_d jsonb := coalesce(p_datos, '{}'::jsonb);
  v_ins public.consultorio_insumos%rowtype;
  v_cant numeric;
  v_costo numeric;
  v_unit numeric;
  v_cad date;
  v_lote bigint;
  v_mov bigint;
  v_gasto bigint;
begin
  v_actor := public.fn_require_admin(p_session_token);
  select * into v_ins
    from public.consultorio_insumos
   where id = nullif(v_d->>'insumo_id', '')::bigint
      or (coalesce(v_d->>'clave', '') <> '' and clave = v_d->>'clave');
  if v_ins.id is null then
    return jsonb_build_object('success', false, 'error', 'Insumo no encontrado');
  end if;
  begin
    v_cant := round(coalesce(nullif(v_d->>'cantidad', '')::numeric, 0), 2);
    v_costo := round(coalesce(nullif(v_d->>'costo_total', '')::numeric, 0), 2);
  exception when others then
    return jsonb_build_object('success', false, 'error', 'Cantidad o costo inválido');
  end;
  if v_cant <= 0 or v_costo < 0 then
    return jsonb_build_object('success', false, 'error', 'La cantidad y el costo tienen que ser válidos');
  end if;
  if v_costo = 0 then
    return jsonb_build_object('success', false, 'error', 'El costo total tiene que ser mayor a 0');
  end if;
  begin
    v_cad := nullif(v_d->>'caducidad', '')::date;
  exception when others then
    return jsonb_build_object('success', false, 'error', 'Caducidad inválida');
  end;
  if v_ins.requiere_caducidad and v_cad is null then
    return jsonb_build_object('success', false, 'error', 'Este insumo pide caducidad');
  end if;
  v_unit := round(v_costo / v_cant, 4);
  insert into public.consultorio_insumo_lotes (
    insumo_id, cantidad_actual, caducidad, costo_unitario, origen
  ) values (
    v_ins.id, v_cant, v_cad, v_unit, 'compra'
  ) returning id into v_lote;
  insert into public.consultorio_insumo_movimientos (
    insumo_id, lote_id, tipo, cantidad, costo_unitario, motivo, actor
  ) values (
    v_ins.id, v_lote, 'compra', v_cant, v_unit,
    nullif(trim(coalesce(v_d->>'proveedor', '')), ''),
    v_actor
  ) returning id into v_mov;
  insert into public.gastos (
    fecha, categoria, subcategoria, concepto, monto, origen, ref_id,
    afecta_pl, registrado_por, deducible, proveedor, comprobante_url, notas
  ) values (
    (now() at time zone 'America/Mexico_City')::date,
    'insumos', 'consultorio',
    'Compra directa consultorio: ' || v_ins.nombre,
    v_costo, 'consultorio_insumos', null,
    true, v_actor, true,
    nullif(trim(coalesce(v_d->>'proveedor', '')), ''),
    nullif(trim(coalesce(v_d->>'comprobante_url', '')), ''),
    'entrada_movimiento_id=' || v_mov
  ) returning id into v_gasto;
  update public.consultorio_insumo_movimientos set gasto_id = v_gasto where id = v_mov;
  return jsonb_build_object('success', true, 'gasto_id', v_gasto, 'lote_id', v_lote, 'movimiento_id', v_mov);
end;
$fn$;

create or replace function public.admin_baja_insumo_consultorio(
  p_session_token uuid,
  p_insumo_id bigint,
  p_cantidad numeric,
  p_tipo text,
  p_motivo text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_actor bigint;
  v_ins public.consultorio_insumos%rowtype;
  v_tipo text := lower(trim(coalesce(p_tipo, '')));
  v_mov text;
  v_cant numeric;
  v_factor numeric;
  v_disp numeric;
  v_falta numeric;
  r record;
  v_q numeric;
  v_piezas int;
  v_reverso numeric := 0;
  v_gasto bigint;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if coalesce(trim(p_motivo), '') = '' then
    return jsonb_build_object('success', false, 'error', 'El motivo es obligatorio');
  end if;
  if v_tipo not in ('merma', 'caducado', 'roto', 'devolucion_farmacia') then
    return jsonb_build_object('success', false, 'error', 'Tipo de baja inválido');
  end if;
  begin
    v_cant := round(coalesce(p_cantidad, 0), 2);
  exception when others then
    return jsonb_build_object('success', false, 'error', 'Cantidad inválida');
  end;
  if v_cant <= 0 then
    return jsonb_build_object('success', false, 'error', 'La cantidad debe ser mayor a 0');
  end if;
  select * into v_ins from public.consultorio_insumos where id = p_insumo_id;
  if v_ins.id is null then
    return jsonb_build_object('success', false, 'error', 'Insumo no encontrado');
  end if;
  v_mov := case when v_tipo = 'caducado' then 'caducado'
                when v_tipo = 'devolucion_farmacia' then 'devolucion_farmacia'
                else 'merma' end;
  v_factor := coalesce(nullif(v_ins.factor, 0), 1);

  if v_tipo = 'devolucion_farmacia' then
    if v_ins.producto_id is null then
      return jsonb_build_object('success', false, 'error', 'Este insumo no tiene producto en la farmacia');
    end if;
    if (v_cant / v_factor) <> trunc(v_cant / v_factor) then
      return jsonb_build_object('success', false, 'error', 'La devolución tiene que ser en piezas enteras del anaquel');
    end if;
    select coalesce(sum(l.cantidad_actual), 0) into v_disp
      from public.consultorio_insumo_lotes l
     where l.insumo_id = p_insumo_id and l.cantidad_actual > 0
       and l.origen = 'farmacia' and l.lote_farmacia_id is not null;
    if v_disp + 0.001 < v_cant then
      return jsonb_build_object('success', false, 'error', 'No hay suficiente existencia con lote de farmacia para devolver');
    end if;
    v_falta := v_cant;
    for r in
      select l.id, l.cantidad_actual, l.lote_farmacia_id, coalesce(l.costo_unitario, 0) as cu
        from public.consultorio_insumo_lotes l
       where l.insumo_id = p_insumo_id and l.cantidad_actual > 0
         and l.origen = 'farmacia' and l.lote_farmacia_id is not null
       order by l.caducidad asc nulls last, l.created_at asc, l.id asc
       for update
    loop
      exit when v_falta <= 0;
      v_q := least(v_falta, r.cantidad_actual);
      v_piezas := (v_q / v_factor)::int;
      if v_piezas < 1 then
        continue;
      end if;
      v_q := round(v_piezas * v_factor, 2);
      update public.consultorio_insumo_lotes
         set cantidad_actual = round(cantidad_actual - v_q, 2)
       where id = r.id;
      insert into public.consultorio_insumo_movimientos (
        insumo_id, lote_id, tipo, cantidad, costo_unitario, motivo, actor
      ) values (
        p_insumo_id, r.id, 'devolucion_farmacia', round(-v_q, 2), r.cu, trim(p_motivo), v_actor
      );
      perform public.restock_via_lote(
        v_ins.producto_id, v_piezas,
        'Devolución del consultorio: ' || trim(p_motivo),
        v_actor, r.lote_farmacia_id
      );
      select m.gasto_id into v_gasto
        from public.consultorio_insumo_movimientos m
       where m.lote_id = r.id and m.gasto_id is not null
       order by m.id desc
       limit 1;
      if v_gasto is not null then
        v_reverso := v_reverso + v_q * r.cu;
        update public.gastos
           set monto = round(greatest(0, monto - (v_q * r.cu)), 2)
         where id = v_gasto and eliminado_at is null;
        update public.gastos
           set eliminado_at = now()
         where id = v_gasto and monto <= 0 and eliminado_at is null;
      end if;
      v_falta := v_falta - v_q;
    end loop;
    if v_falta > 0.001 then
      raise exception 'No se pudo devolver la cantidad completa al anaquel';
    end if;
  else
    select coalesce(sum(cantidad_actual), 0) into v_disp
      from public.consultorio_insumo_lotes
     where insumo_id = p_insumo_id and cantidad_actual > 0;
    if v_disp + 0.001 < v_cant then
      return jsonb_build_object('success', false, 'error', 'No hay suficiente existencia');
    end if;
    perform public.fn_ci_tomar(
      p_insumo_id, v_cant, v_mov, v_actor,
      case when v_tipo = 'roto' then 'Roto. ' || trim(p_motivo) else trim(p_motivo) end,
      null, null, null, null
    );
  end if;

  return jsonb_build_object('success', true, 'tipo', v_mov);
end;
$fn$;

create or replace function public.admin_reporte_insumos_consultorio(
  p_session_token uuid,
  p_desde date,
  p_hasta date
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_desde date;
  v_hasta date;
  v_consultas int;
  v_consumo numeric;
  v_n_conteos int;
begin
  perform public.fn_require_admin(p_session_token);
  v_hasta := coalesce(p_hasta, (now() at time zone 'America/Mexico_City')::date);
  v_desde := coalesce(p_desde, v_hasta - 27);
  if v_desde > v_hasta then
    return jsonb_build_object('success', false, 'error', 'La fecha inicial es posterior a la final');
  end if;

  select count(*) into v_consultas
    from public.citas c
   where c.estado = 'completada'
     and c.fecha >= v_desde and c.fecha <= v_hasta;

  select coalesce(sum(-m.cantidad * coalesce(m.costo_unitario, 0)), 0) into v_consumo
    from public.consultorio_insumo_movimientos m
   where m.tipo in ('uso', 'uso_procedimiento', 'abri_uno')
     and m.cantidad < 0
     and (m.created_at at time zone 'America/Mexico_City')::date between v_desde and v_hasta;

  select count(*) into v_n_conteos
    from public.consultorio_conteos
   where estado = 'cerrado' and not es_inicial;

  return jsonb_build_object(
    'success', true,
    'desde', v_desde,
    'hasta', v_hasta,
    'consultas_atendidas', v_consultas,
    'consumo_valuado', round(v_consumo, 2),
    'costo_por_consulta', case when v_consultas > 0 then round(v_consumo / v_consultas, 2) else null end,
    'puede_sugerir_minimos', v_n_conteos >= 4,
    'gasto_mes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'mes', to_char(s.mes, 'YYYY-MM'),
        'farmacia', round(s.farmacia, 2),
        'compra', round(s.compra, 2),
        'total', round(s.farmacia + s.compra, 2)
      ) order by s.mes)
      from (
        select date_trunc('month', g.fecha)::date as mes,
               sum(g.monto) filter (where g.concepto not like 'Compra directa%') as farmacia,
               sum(g.monto) filter (where g.concepto like 'Compra directa%') as compra
          from public.gastos g
         where g.eliminado_at is null
           and g.origen = 'consultorio_insumos'
           and g.fecha between v_desde and v_hasta
         group by 1
      ) s
    ), '[]'::jsonb),
    'gasto_semana', coalesce((
      select jsonb_agg(jsonb_build_object(
        'semana', s.semana,
        'farmacia', round(coalesce(s.farmacia, 0), 2),
        'compra', round(coalesce(s.compra, 0), 2),
        'total', round(coalesce(s.farmacia, 0) + coalesce(s.compra, 0), 2)
      ) order by s.semana)
      from (
        select date_trunc('week', g.fecha)::date as semana,
               sum(g.monto) filter (where g.concepto not like 'Compra directa%') as farmacia,
               sum(g.monto) filter (where g.concepto like 'Compra directa%') as compra
          from public.gastos g
         where g.eliminado_at is null
           and g.origen = 'consultorio_insumos'
           and g.fecha between v_desde and v_hasta
         group by 1
      ) s
    ), '[]'::jsonb),
    'consumo', coalesce((
      select jsonb_agg(jsonb_build_object(
        'insumo_id', i.id, 'clave', i.clave, 'nombre', i.nombre, 'unidad', i.unidad,
        'minimo', i.minimo,
        'promedio', round(coalesce(p.prom, 0), 2),
        'sugerido_minimo', case when v_n_conteos >= 4 then round(greatest(0, 2 * coalesce(p.prom, 0)), 2) else null end,
        'semanas', coalesce(p.semanas, '[]'::jsonb)
      ) order by i.categoria, i.orden, i.nombre)
      from public.consultorio_insumos i
      left join lateral (
        select avg(w.consumo) as prom,
               jsonb_agg(jsonb_build_object('semana', w.semana, 'consumo', round(w.consumo, 2)) order by w.semana) as semanas
          from (
            select date_trunc('week', c.fecha)::date as semana,
                   sum(greatest(coalesce(ci.esperado, 0) - coalesce(ci.contado, 0), 0)) as consumo
              from public.consultorio_conteo_items ci
              join public.consultorio_conteos c on c.id = ci.conteo_id
             where ci.insumo_id = i.id
               and c.estado = 'cerrado'
               and not c.es_inicial
               and c.fecha between v_desde and v_hasta
             group by 1
          ) w
      ) p on true
      where i.activo
    ), '[]'::jsonb),
    'alertas', jsonb_build_object(
      'revisar', coalesce((
        select jsonb_agg(jsonb_build_object(
          'conteo_id', c.id, 'fecha', c.fecha, 'insumo', i.nombre, 'clave', i.clave,
          'esperado', ci.esperado, 'contado', ci.contado,
          'uso_procedimientos', ci.uso_procedimientos_semana
        ) order by c.fecha desc, i.nombre)
        from public.consultorio_conteo_items ci
        join public.consultorio_conteos c on c.id = ci.conteo_id
        join public.consultorio_insumos i on i.id = ci.insumo_id
        where ci.revisar and c.estado = 'cerrado' and c.fecha between v_desde and v_hasta
      ), '[]'::jsonb),
      'semanas_altas', coalesce((
        select jsonb_agg(jsonb_build_object(
          'insumo', q.nombre, 'clave', q.clave, 'semana', q.semana,
          'consumo', round(q.consumo, 2), 'promedio', round(q.prom, 2)
        ) order by q.semana desc)
        from (
          select i.nombre, i.clave, w.semana, w.consumo, a.prom
            from public.consultorio_insumos i
            join lateral (
              select date_trunc('week', c.fecha)::date as semana,
                     sum(greatest(coalesce(ci.esperado, 0) - coalesce(ci.contado, 0), 0)) as consumo
                from public.consultorio_conteo_items ci
                join public.consultorio_conteos c on c.id = ci.conteo_id
               where ci.insumo_id = i.id and c.estado = 'cerrado' and not c.es_inicial
                 and c.fecha between v_desde and v_hasta
               group by 1
            ) w on true
            join lateral (
              select avg(w2.consumo) as prom
                from (
                  select sum(greatest(coalesce(ci.esperado, 0) - coalesce(ci.contado, 0), 0)) as consumo
                    from public.consultorio_conteo_items ci
                    join public.consultorio_conteos c on c.id = ci.conteo_id
                   where ci.insumo_id = i.id and c.estado = 'cerrado' and not c.es_inicial
                     and c.fecha between v_desde and v_hasta
                   group by date_trunc('week', c.fecha)
                ) w2
            ) a on true
           where a.prom > 0 and w.consumo > a.prom * 1.5
        ) q
      ), '[]'::jsonb),
      'mermas', coalesce((
        select jsonb_agg(jsonb_build_object(
          'fecha', (m.created_at at time zone 'America/Mexico_City')::date,
          'insumo', i.nombre, 'cantidad', round(-m.cantidad, 2),
          'costo', round(-m.cantidad * coalesce(m.costo_unitario, 0), 2),
          'motivo', m.motivo, 'tipo', m.tipo
        ) order by m.created_at desc)
        from public.consultorio_insumo_movimientos m
        join public.consultorio_insumos i on i.id = m.insumo_id
        where m.tipo = 'merma' and m.cantidad < 0
          and (m.created_at at time zone 'America/Mexico_City')::date between v_desde and v_hasta
      ), '[]'::jsonb),
      'caducados', coalesce((
        select jsonb_agg(jsonb_build_object(
          'fecha', (m.created_at at time zone 'America/Mexico_City')::date,
          'insumo', i.nombre, 'cantidad', round(-m.cantidad, 2),
          'costo', round(-m.cantidad * coalesce(m.costo_unitario, 0), 2),
          'motivo', m.motivo
        ) order by m.created_at desc)
        from public.consultorio_insumo_movimientos m
        join public.consultorio_insumos i on i.id = m.insumo_id
        where m.tipo = 'caducado' and m.cantidad < 0
          and (m.created_at at time zone 'America/Mexico_City')::date between v_desde and v_hasta
      ), '[]'::jsonb)
    )
  );
end;
$fn$;

-- Plantilla: acepta producto_id o insumo_id. No borra el insumo al guardar.
create or replace function public.admin_guardar_plantilla_procedimiento(
  p_session_token uuid,
  p_id bigint,
  p_plantilla jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_item jsonb;
  v_out jsonb := '[]'::jsonb;
  v_pid bigint;
  v_insumo bigint;
  v_cant int;
begin
  perform public.fn_require_admin(p_session_token);
  if jsonb_typeof(coalesce(p_plantilla, '[]'::jsonb)) <> 'array' then
    raise exception 'La plantilla debe ser una lista';
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_plantilla, '[]'::jsonb))
  loop
    v_cant := coalesce(nullif(v_item->>'cantidad', '')::int, 1);
    if v_cant <= 0 then
      continue;
    end if;
    v_insumo := nullif(v_item->>'insumo_id', '')::bigint;
    v_pid := nullif(v_item->>'producto_id', '')::bigint;
    if v_insumo is not null then
      if not exists (select 1 from public.consultorio_insumos where id = v_insumo) then
        raise exception 'Insumo % no existe', v_insumo;
      end if;
      v_out := v_out || jsonb_build_array(jsonb_build_object('insumo_id', v_insumo, 'cantidad', v_cant));
    elsif v_pid is not null then
      if not exists (select 1 from public.productos where id = v_pid) then
        raise exception 'Producto % no existe', v_pid;
      end if;
      v_out := v_out || jsonb_build_array(jsonb_build_object('producto_id', v_pid, 'cantidad', v_cant));
    end if;
  end loop;

  update public.procedimientos_medicos set plantilla_consumibles = v_out where id = p_id;
  if not found then
    raise exception 'Procedimiento % no encontrado', p_id;
  end if;
  return jsonb_build_object('success', true, 'plantilla', v_out);
end;
$fn$;

-- ---------------------------------------------------------------------------
-- Procedimientos: primero el consultorio, el resto el anaquel (sin bloquear)
-- ---------------------------------------------------------------------------

create or replace function public.fn_crear_cargo_procedimiento(
  p_cita_id bigint,
  p_proc_id bigint,
  p_medico_id bigint,
  p_actor bigint
) returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_cita record;
  v_proc record;
  v_cli bigint;
  v_medico bigint;
  v_precio numeric;
  v_cargo bigint;
  v_item jsonb;
  v_pid bigint;
  v_insumo bigint;
  v_cant int;
  v_nom text;
begin
  select id, estado, medico_id into v_cita from public.citas where id = p_cita_id for update;
  if v_cita.id is null then
    raise exception 'Cita % no encontrada', p_cita_id;
  end if;
  if lower(coalesce(v_cita.estado::text, '')) in ('cancelada', 'no_asistio') then
    raise exception 'La cita está cancelada o no se presentó';
  end if;

  select id, nombre, precio, plantilla_consumibles, coalesce(activo, true) as activo
    into v_proc from public.procedimientos_medicos where id = p_proc_id;
  if v_proc.id is null then
    raise exception 'Procedimiento % no encontrado', p_proc_id;
  end if;
  if not v_proc.activo then
    raise exception 'El procedimiento % está desactivado', v_proc.nombre;
  end if;

  v_precio := public.peso_publico(coalesce(v_proc.precio, 0));
  if v_precio <= 0 then
    raise exception 'El procedimiento % no tiene precio', v_proc.nombre;
  end if;

  v_cli := public.fn_cliente_de_cita(p_cita_id);
  v_medico := coalesce(p_medico_id, v_cita.medico_id, public.fn_medico_unico_activo());

  insert into public.cita_cargos (
    cita_id, cliente_id, medico_id, tipo, procedimiento_id, nombre, precio, estado, created_by
  ) values (
    p_cita_id, v_cli, v_medico, 'procedimiento', p_proc_id, v_proc.nombre, v_precio, 'pendiente', p_actor
  ) returning id into v_cargo;

  if jsonb_typeof(coalesce(v_proc.plantilla_consumibles, '[]'::jsonb)) = 'array' then
    for v_item in select value from jsonb_array_elements(coalesce(v_proc.plantilla_consumibles, '[]'::jsonb))
    loop
      v_cant := greatest(coalesce(nullif(v_item->>'cantidad', '')::int, 1), 1);
      v_insumo := nullif(v_item->>'insumo_id', '')::bigint;
      v_pid := nullif(v_item->>'producto_id', '')::bigint;
      if v_insumo is not null then
        select nombre into v_nom from public.consultorio_insumos where id = v_insumo and activo;
        if v_nom is null then
          continue;
        end if;
        insert into public.consumibles_consulta (cita_id, producto_id, insumo_id, nombre, cantidad, precio, cobrado, cargo_id)
        values (p_cita_id, null, v_insumo, v_nom, v_cant, 0, true, v_cargo);
      elsif v_pid is not null then
        select nombre into v_nom from public.productos where id = v_pid;
        if v_nom is null then
          continue;
        end if;
        insert into public.consumibles_consulta (cita_id, producto_id, nombre, cantidad, precio, cobrado, cargo_id)
        values (p_cita_id, v_pid, v_nom, v_cant, 0, true, v_cargo);
      end if;
    end loop;
  end if;

  return v_cargo;
end;
$fn$;

create or replace function public.fn_cargo_descontar_insumos(p_cargo_id bigint, p_actor bigint)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_ins record;
  v_restante int;
  v_lote_id bigint;
  v_disp numeric;
  v_tomar int;
  v_costo_lote numeric;
  v_costo_prod numeric;
  v_acum numeric;
  v_acum_real numeric;
  v_primer bigint;
  v_total numeric := 0;
  v_anaquel numeric := 0;
  v_cita bigint;
  v_desde boolean;
  v_insumo_id bigint;
  v_factor numeric;
  v_unidades numeric;
  v_tomado numeric;
  v_costo_cons numeric;
  v_ultimo numeric;
  v_piezas int;
  v_row numeric;
  v_proceso boolean := false;
  v_res jsonb;
begin
  select cita_id into v_cita from public.cita_cargos where id = p_cargo_id;
  if v_cita is null then
    return 0;
  end if;

  if not exists (
    select 1 from public.consumibles_consulta
     where cargo_id = p_cargo_id and descontado_at is null
       and (producto_id is not null or insumo_id is not null)
  ) then
    select coalesce(costo_insumos, 0) into v_total from public.cita_cargos where id = p_cargo_id;
    return round(coalesce(v_total, 0), 2);
  end if;

  v_desde := lower(coalesce(
    (select valor from public.configuracion where clave = 'consultorio_procedimientos_desde_consultorio'),
    'true'
  )) in ('true', 't', '1', 'si', 'sí');

  for v_ins in
    select * from public.consumibles_consulta
     where cargo_id = p_cargo_id and descontado_at is null
       and (producto_id is not null or insumo_id is not null)
     order by id
     for update
  loop
    v_proceso := true;
    v_insumo_id := v_ins.insumo_id;
    v_factor := 1;
    v_costo_cons := 0;
    v_tomado := 0;
    v_acum := 0;
    v_acum_real := 0;
    v_primer := null;

    if v_insumo_id is not null then
      select coalesce(nullif(factor, 0), 1) into v_factor
        from public.consultorio_insumos where id = v_insumo_id and activo;
      if v_factor is null then
        v_insumo_id := null;
        v_factor := 1;
      end if;
      v_unidades := greatest(coalesce(v_ins.cantidad, 0), 0);
    elsif v_desde and v_ins.producto_id is not null then
      select id, coalesce(nullif(factor, 0), 1)
        into v_insumo_id, v_factor
        from public.consultorio_insumos
       where producto_id = v_ins.producto_id and activo
       order by id
       limit 1;
      v_factor := coalesce(v_factor, 1);
      v_unidades := greatest(coalesce(v_ins.cantidad, 0), 0) * v_factor;
    else
      v_unidades := 0;
    end if;

    if v_insumo_id is not null and v_unidades > 0 then
      v_res := public.fn_ci_tomar(
        v_insumo_id, v_unidades, 'uso_procedimiento', p_actor,
        format('Procedimiento · cargo #%s · cita #%s', p_cargo_id, v_cita),
        null, null, p_cargo_id, null
      );
      v_tomado := coalesce((v_res->>'tomado')::numeric, 0);
      v_costo_cons := coalesce((v_res->>'costo')::numeric, 0);
      if v_ins.insumo_id is not null and v_tomado + 0.001 < v_unidades then
        select m.costo_unitario into v_ultimo
          from public.consultorio_insumo_movimientos m
         where m.insumo_id = v_insumo_id and m.costo_unitario is not null
         order by m.id desc
         limit 1;
        v_costo_cons := v_costo_cons + (v_unidades - v_tomado) * coalesce(v_ultimo, 0);
        insert into public.consultorio_insumo_movimientos (
          insumo_id, tipo, cantidad, cargo_id, motivo, actor, costo_unitario
        ) values (
          v_insumo_id, 'ajuste', 0, p_cargo_id,
          format('Revisar: faltó existencia en el procedimiento, cargo #%s', p_cargo_id),
          p_actor, v_ultimo
        );
      end if;
    end if;

    v_piezas := 0;
    if v_ins.producto_id is not null and v_ins.insumo_id is null then
      if v_insumo_id is not null then
        v_piezas := ceil(greatest(v_unidades - v_tomado, 0) / nullif(v_factor, 0))::int;
      else
        v_piezas := greatest(coalesce(v_ins.cantidad, 0), 0);
      end if;
    end if;

    if v_piezas > 0 then
      select coalesce(costo, 0) into v_costo_prod from public.productos where id = v_ins.producto_id;
      v_costo_prod := coalesce(v_costo_prod, 0);
      perform public.fn_ensure_lote_stock_vendible(v_ins.producto_id);
      v_restante := v_piezas;
      while v_restante > 0 loop
        v_lote_id := null;
        v_disp := 0;
        select f.lote_id, f.cantidad_disponible into v_lote_id, v_disp
          from public.get_lote_fefo(v_ins.producto_id) f;
        exit when v_lote_id is null or coalesce(v_disp, 0) <= 0;
        v_tomar := least(v_restante, floor(v_disp)::int);
        exit when v_tomar <= 0;
        select coalesce(costo_unitario, v_costo_prod) into v_costo_lote
          from public.lotes where id = v_lote_id;
        update public.lotes
           set cantidad_actual = greatest(0, coalesce(cantidad_actual, 0) - v_tomar),
               activo = case
                 when greatest(0, coalesce(cantidad_actual, 0) - v_tomar) <= 0 then false
                 else activo
               end
         where id = v_lote_id;
        v_acum := v_acum + v_tomar * coalesce(v_costo_lote, 0);
        v_acum_real := v_acum_real + v_tomar * coalesce(v_costo_lote, 0);
        v_primer := coalesce(v_primer, v_lote_id);
        v_restante := v_restante - v_tomar;
      end loop;
      v_acum := v_acum + v_restante * v_costo_prod;
      if v_piezas - v_restante > 0 then
        begin
          insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id, referencia)
          values (v_ins.producto_id, 'consumo_consultorio', v_piezas - v_restante,
                  format('Insumo de consultorio · cargo #%s · cita #%s', p_cargo_id, v_cita),
                  p_actor, p_cargo_id::text);
        exception when check_violation then
          insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id, referencia)
          values (v_ins.producto_id, 'salida', v_piezas - v_restante,
                  format('consumo_consultorio · cargo #%s · cita #%s', p_cargo_id, v_cita),
                  p_actor, p_cargo_id::text);
        end;
      end if;
    end if;

    v_row := coalesce(v_costo_cons, 0) + coalesce(v_acum, 0);
    v_total := v_total + v_row;
    v_anaquel := v_anaquel + coalesce(v_acum_real, 0);

    update public.consumibles_consulta
       set costo_unitario = case when coalesce(cantidad, 0) > 0 then round(v_row / cantidad, 4) else 0 end,
           lote_id = v_primer,
           descontado_at = now()
     where id = v_ins.id;
  end loop;

  if v_proceso then
    select coalesce(sum(coalesce(cantidad, 0) * coalesce(costo_unitario, 0)), 0)
      into v_total
      from public.consumibles_consulta
     where cargo_id = p_cargo_id and descontado_at is not null;
    update public.cita_cargos
       set costo_insumos = round(v_total, 2),
           costo_insumos_anaquel = round(coalesce(costo_insumos_anaquel, 0) + v_anaquel, 2)
     where id = p_cargo_id and estado = 'pendiente';
  end if;

  return round(coalesce(v_total, 0), 2);
end;
$fn$;

grant execute on function public.consultorio_listar_insumos(uuid) to anon, authenticated;
grant execute on function public.consultorio_historial_insumo(uuid, bigint) to anon, authenticated;
grant execute on function public.consultorio_crear_pedido(uuid, jsonb) to anon, authenticated;
grant execute on function public.consultorio_confirmar_recibido(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.empleado_listar_pedidos_consultorio(uuid, text) to anon, authenticated;
grant execute on function public.empleado_surtir_pedido_consultorio(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.consultorio_abri_uno(uuid, bigint, boolean) to anon, authenticated;
grant execute on function public.consultorio_guardar_conteo(uuid, bigint, jsonb, boolean) to anon, authenticated;
grant execute on function public.admin_guardar_insumo_consultorio(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.admin_compra_directa_consultorio(uuid, jsonb) to anon, authenticated;
grant execute on function public.admin_baja_insumo_consultorio(uuid, bigint, numeric, text, text) to anon, authenticated;
grant execute on function public.admin_reporte_insumos_consultorio(uuid, date, date) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
