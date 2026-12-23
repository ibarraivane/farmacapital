-- =====================================================================
-- Finanzas en el Dashboard · 15-dic-2026
--
-- 1. Pedidos especiales por PRODUCTO (no solo por ticket):
--    productos_pedido_especial marca productos que se piden por paciente
--    (p. ej. Exkruthera). Toda venta que los lleve cuenta como especial,
--    sin tener que marcar cada ticket. ventas_extraordinarias sigue igual
--    para marcar un ticket suelto.
--    v_ventas_especiales = tickets marcados ∪ tickets con producto especial.
-- 2. fn_er_periodo y los dos RPC del estado de resultados usan la vista,
--    así el Estado de resultados también aparta las ventas especiales que
--    no se habían marcado (18-sep y 12-dic).
-- 3. admin_dashboard_finanzas(token, desde): por día, ventas y costo con
--    y sin especiales, compras, gastos, retiros de caja y comisiones; más
--    los gastos fijos al mes y el personal activo sin sueldo registrado.
--    Solo lee: no genera gastos fijos ni cambia nada.
--    También: venta con tarjeta por día (comisión de terminal con la
--    clave comision_tpv_pct de configuracion), retiros de caja separados
--    por destino y tickets grandes sin marcar (sugerencias, umbral $5,000).
-- 4. Retiros de caja con destino: fn_caja_registrar_salida guarda la
--    categoría también cuando el tipo es retiro (compra_mercancia,
--    deposito_banco, personal; si no se dice, sin_clasificar), y
--    admin_clasificar_retiro deja clasificar los retiros que ya existen.
--
-- Reverso: sql/rollback_finanzas_dashboard_20261215.sql
-- =====================================================================

begin;

create table if not exists public.productos_pedido_especial (
  producto_id bigint primary key references public.productos(id),
  motivo      text,
  marcado_por bigint references public.usuarios(id),
  created_at  timestamptz not null default now()
);
comment on table public.productos_pedido_especial is
  'Productos que se piden por paciente (p. ej. Exkruthera). Sus ventas no cuentan en las gráficas del día a día.';
alter table public.productos_pedido_especial enable row level security;
revoke all on public.productos_pedido_especial from anon, authenticated;

insert into public.productos_pedido_especial (producto_id, motivo, marcado_por)
select 1751, 'Exkruthera: se pide por paciente', 2
 where exists (select 1 from public.productos where id = 1751)
on conflict (producto_id) do nothing;

create or replace view public.v_ventas_especiales as
select x.pedido_id, x.motivo
  from public.ventas_extraordinarias x
union all
select p.id as pedido_id,
       'Pedido especial: ' || string_agg(distinct coalesce(pe.motivo, pr.nombre), ', ') as motivo
  from public.pedidos p
  join public.pedido_items pi on pi.pedido_id = p.id
  join public.productos_pedido_especial pe on pe.producto_id = pi.producto_id
  left join public.productos pr on pr.id = pi.producto_id
 where p.estado = 'completado'
   and not exists (select 1 from public.ventas_extraordinarias x2 where x2.pedido_id = p.id)
 group by p.id;
revoke all on public.v_ventas_especiales from anon, authenticated;

-- ---------- El estado de resultados usa la vista ----------
create or replace function pg_temp.fc_parche(p_fn regprocedure, p_old text, p_new text, p_veces int default 1)
returns void language plpgsql as $f$
declare v_def text; v_n int;
begin
  v_def := pg_get_functiondef(p_fn);
  v_n := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_n <> p_veces then
    raise exception 'fc_parche %: se esperaban % coincidencias y hay %', p_fn, p_veces, v_n;
  end if;
  execute replace(v_def, p_old, p_new);
end $f$;

select pg_temp.fc_parche('public.fn_er_periodo(date,date)',
  'left join ventas_extraordinarias x on', 'left join v_ventas_especiales x on', 2);
select pg_temp.fc_parche('public.admin_estado_resultados(uuid,integer,integer)',
  'from ventas_extraordinarias x', 'from v_ventas_especiales x', 1);
select pg_temp.fc_parche('public.admin_estado_resultados_periodo(uuid,text,integer,integer)',
  'from ventas_extraordinarias x', 'from v_ventas_especiales x', 1);

-- ---------- Marcar / desmarcar un producto como pedido especial ----------
create or replace function public.admin_marcar_producto_especial(
  p_session_token uuid, p_producto_id bigint, p_marcar boolean, p_motivo text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if not exists (select 1 from productos where id = p_producto_id) then
    return jsonb_build_object('success', false, 'error', 'Producto no encontrado');
  end if;
  if p_marcar then
    insert into productos_pedido_especial (producto_id, motivo, marcado_por)
    values (p_producto_id, nullif(trim(coalesce(p_motivo, '')), ''), v_actor)
    on conflict (producto_id) do update set motivo = excluded.motivo;
  else
    delete from productos_pedido_especial where producto_id = p_producto_id;
  end if;
  begin
    insert into audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from usuarios where id = v_actor),
      case when p_marcar then 'marcar_producto_especial' else 'desmarcar_producto_especial' end,
      'productos_pedido_especial', p_producto_id::text, coalesce(p_motivo, ''));
  exception when others then null;
  end;
  return jsonb_build_object('success', true);
end;
$$;
revoke all on function public.admin_marcar_producto_especial(uuid,bigint,boolean,text) from public, anon;
grant execute on function public.admin_marcar_producto_especial(uuid,bigint,boolean,text) to anon, authenticated;

-- ---------- Números por día para el Dashboard ----------
-- ---------- Retiros de caja con destino ----------
select pg_temp.fc_parche('public.fn_caja_registrar_salida(bigint,text,numeric,text,text,text,bigint)',
  'case when p_tipo = ''gasto'' then v_cat end',
  'case when p_tipo = ''gasto'' then v_cat when p_tipo = ''retiro'' then (case when v_cat in (''compra_mercancia'',''deposito_banco'',''personal'') then v_cat else ''sin_clasificar'' end) end', 1);

create or replace function public.admin_clasificar_retiro(
  p_session_token uuid, p_salida_id bigint, p_categoria text)
returns jsonb
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  v_cat   text := lower(coalesce(nullif(trim(p_categoria), ''), 'sin_clasificar'));
begin
  v_actor := public.fn_require_admin(p_session_token);
  if v_cat not in ('compra_mercancia','deposito_banco','personal','sin_clasificar') then
    return jsonb_build_object('success', false, 'error', 'Destino inválido');
  end if;
  update caja_salidas set categoria = v_cat
   where id = p_salida_id and tipo = 'retiro' and anulada_at is null;
  if not found then
    return jsonb_build_object('success', false, 'error', 'No encontré ese retiro');
  end if;
  begin
    insert into audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from usuarios where id = v_actor), 'clasificar_retiro',
            'caja_salidas', p_salida_id::text, v_cat);
  exception when others then null;
  end;
  return jsonb_build_object('success', true, 'id', p_salida_id, 'categoria', v_cat);
end;
$$;
revoke all on function public.admin_clasificar_retiro(uuid,bigint,text) from public, anon;
grant execute on function public.admin_clasificar_retiro(uuid,bigint,text) to anon, authenticated;

create or replace function public.admin_dashboard_finanzas(p_session_token uuid, p_desde date, p_umbral numeric default 5000)
returns jsonb
language plpgsql
-- volatile, no stable: fn_require_admin actualiza sesiones.last_used_at y PostgREST
-- corre las funciones stable en solo lectura (HTTP 405). Aplicado 15-dic en
-- fix_dashboard_finanzas_volatile_20261215.
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_hoy   date := (now() at time zone 'America/Mexico_City')::date;
  v_desde date := coalesce(p_desde, (date_trunc('month', now() at time zone 'America/Mexico_City') - interval '2 months')::date);
begin
  perform public.fn_require_admin(p_session_token);

  return jsonb_build_object(
    'success', true,
    'desde', v_desde,
    'hoy', v_hoy,
    'dias', coalesce((
      with
      v as (
        select v.venta_id, v.fecha_local::date dia, v.total, (x.pedido_id is not null) esp
          from v_rep_venta v
          left join v_ventas_especiales x on x.pedido_id = v.venta_id
         where v.fecha_local::date >= v_desde
      ),
      pa0 as (
        select pa.venta_id, pa.fecha_local::date dia, pa.cantidad, pa.precio_unitario,
               (x.pedido_id is not null) esp,
               case when coalesce(pa.costo_unitario, 0) <= 0 then nullif(pr.costo, 0)
                    else pa.costo_unitario end cu,
               nullif(pr.costo, 0) cu_catalogo,
               coalesce(pr.unidades_por_caja, 0) upc
          from v_rep_partida pa
          left join productos pr on pr.id = pa.producto_id
          left join v_ventas_especiales x on x.pedido_id = pa.venta_id
         where pa.fecha_local::date >= v_desde
      ),
      -- Misma corrección que fn_er_periodo: pieza suelta costeada a precio de caja.
      pa as (
        select pa0.dia, pa0.esp,
               case
                 when pa0.cu is null then null
                 when pa0.precio_unitario > 0 and pa0.cu > pa0.precio_unitario * 2 then
                   case
                     when pa0.upc > 1 and pa0.cu / pa0.upc <= pa0.precio_unitario * 1.5 then pa0.cu / pa0.upc
                     when pa0.cu_catalogo is not null and pa0.cu_catalogo <= pa0.precio_unitario * 1.5 then pa0.cu_catalogo
                     else pa0.precio_unitario * 0.65
                   end
                 else pa0.cu
               end * pa0.cantidad costo
          from pa0
      ),
      dv as (
        select fecha_local::date dia, sum(importe) devol
          from v_rep_devolucion where fecha_local::date >= v_desde group by 1
      ),
      g as (
        select fecha dia,
               sum(monto) filter (where categoria = 'compra_inventario') compras,
               sum(monto) filter (where afecta_pl and categoria <> 'compra_inventario'
                                    and lower(coalesce(subcategoria, '')) <> 'extraordinario'
                                    and origen is distinct from 'pagos_servicio') gastos,
               sum(monto) filter (where afecta_pl and categoria = 'nomina') nomina
          from gastos
         where eliminado_at is null and fecha >= v_desde
         group by 1
      ),
      ret as (
        select (created_at at time zone 'America/Mexico_City')::date dia, sum(monto) retiros,
               sum(monto) filter (where categoria = 'personal') ret_personal,
               sum(monto) filter (where categoria = 'compra_mercancia') ret_compra,
               sum(monto) filter (where categoria = 'deposito_banco') ret_banco
          from caja_salidas
         where tipo = 'retiro' and anulada_at is null
           and (created_at at time zone 'America/Mexico_City')::date >= v_desde
         group by 1
      ),
      srv as (
        select (created_at at time zone 'America/Mexico_City')::date dia,
               sum(coalesce(comision, 0) + coalesce(compensacion_mp, 0)) comisiones
          from pagos_servicio
         where (created_at at time zone 'America/Mexico_City')::date >= v_desde
           and coalesce(monto_servicio, 0) <= 50000
         group by 1
      ),
      tj as (
        select v.dia, sum(v.total) tarjeta, sum(v.total) filter (where v.esp) tarjeta_esp
          from v join pedidos p on p.id = v.venta_id
         where p.metodo_pago = 'tarjeta'
         group by 1
      ),
      dias as (
        select d::date dia from generate_series(v_desde, v_hoy, interval '1 day') d
      )
      select jsonb_agg(jsonb_build_object(
               'dia', dias.dia,
               'ventas', round(coalesce((select sum(total) from v where v.dia = dias.dia), 0), 2),
               'ventas_esp', round(coalesce((select sum(total) from v where v.dia = dias.dia and v.esp), 0), 2),
               'tickets', (select count(*) from v where v.dia = dias.dia and not v.esp),
               'tickets_esp', (select count(*) from v where v.dia = dias.dia and v.esp),
               'costo', round(coalesce((select sum(costo) from pa where pa.dia = dias.dia), 0), 2),
               'costo_esp', round(coalesce((select sum(costo) from pa where pa.dia = dias.dia and pa.esp), 0), 2),
               'devol', round(coalesce(dv.devol, 0), 2),
               'compras', round(coalesce(g.compras, 0), 2),
               'gastos', round(coalesce(g.gastos, 0), 2),
               'nomina', round(coalesce(g.nomina, 0), 2),
               'retiros', round(coalesce(ret.retiros, 0), 2),
               'retiros_personal', round(coalesce(ret.ret_personal, 0), 2),
               'retiros_compra', round(coalesce(ret.ret_compra, 0), 2),
               'retiros_banco', round(coalesce(ret.ret_banco, 0), 2),
               'tarjeta', round(coalesce(tj.tarjeta, 0), 2),
               'tarjeta_esp', round(coalesce(tj.tarjeta_esp, 0), 2),
               'comisiones', round(coalesce(srv.comisiones, 0), 2)
             ) order by dias.dia)
        from dias
        left join tj on tj.dia = dias.dia
        left join dv on dv.dia = dias.dia
        left join g on g.dia = dias.dia
        left join ret on ret.dia = dias.dia
        left join srv on srv.dia = dias.dia
    ), '[]'::jsonb),
    'fijos', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', f.id, 'concepto', f.concepto, 'categoria', f.categoria,
               'monto', f.monto, 'periodicidad', f.periodicidad,
               'monto_mes', round(case f.periodicidad
                                    when 'semanal' then f.monto * 52 / 12
                                    when 'quincenal' then f.monto * 2
                                    when 'anual' then f.monto / 12
                                    else f.monto end, 2))
             order by f.categoria, f.concepto)
        from gastos_fijos f
       where f.activa and f.eliminada_at is null
         and (f.fecha_fin is null or f.fecha_fin >= v_hoy)), '[]'::jsonb),
    -- Personal activo con sueldo que no aparece en ningún gasto fijo de nómina.
    'personal_sin_sueldo', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', e.nombre, 'rol', e.rol,
               'salario_mes', round(coalesce(nullif(m.salario_mensual, 0),
                                             nullif(e.salario_semanal, 0) * 52 / 12,
                                             nullif(e.salario_quincenal, 0) * 2, 0), 2)))
        from empleados e
        left join medicos m on m.activo
              and lower(split_part(m.nombre, ' ', 1)) = lower(split_part(e.nombre, ' ', 1))
       where e.estado
         and coalesce(nullif(m.salario_mensual, 0), nullif(e.salario_semanal, 0), nullif(e.salario_quincenal, 0)) is not null
         and not exists (
           select 1 from gastos_fijos f
            where f.activa and f.eliminada_at is null and f.categoria = 'nomina'
              and (coalesce(f.notas, '') ilike '%' || e.nombre || '%'
                   or position(lower(f.concepto) in lower(e.nombre)) > 0))), '[]'::jsonb),
    -- Ritmo normal (últimas 12 semanas, sin ventas especiales): qué parte de
    -- la venta del día suele llevar a cada hora, y cuánto se vende en promedio
    -- cada día de la semana (1 = lunes … 7 = domingo).
    'ritmo', (
      with h as (
        select v.fecha_local, v.total
          from v_rep_venta v
         where v.fecha_local::date >= v_hoy - 84 and v.fecha_local::date < v_hoy
           and not exists (select 1 from v_ventas_especiales x where x.pedido_id = v.venta_id)
      ),
      hr as (select extract(hour from fecha_local)::int hora, sum(total) t from h group by 1),
      dw as (select extract(isodow from fecha_local)::int dow, sum(total) t,
                    count(distinct fecha_local::date) dias from h group by 1)
      select jsonb_build_object(
        'dias_historia', (select count(distinct fecha_local::date) from h),
        'por_hora', coalesce((select jsonb_object_agg(hora, round(t / nullif((select sum(t) from hr), 0), 4)) from hr), '{}'::jsonb),
        'prom_dow', coalesce((select jsonb_object_agg(dow, round(t / nullif(dias, 0), 2)) from dw), '{}'::jsonb))
    ),
    'comision_tpv_pct', (select nullif(trim(valor), '')::numeric from configuracion where clave = 'comision_tpv_pct' limit 1),
    -- Retiros de caja del periodo, para clasificarlos.
    'retiros', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'monto', s.monto, 'concepto', s.concepto,
               'categoria', coalesce(s.categoria, 'sin_clasificar'),
               'fecha', (s.created_at at time zone 'America/Mexico_City')::date) order by s.created_at desc)
        from caja_salidas s
       where s.tipo = 'retiro' and s.anulada_at is null
         and (s.created_at at time zone 'America/Mexico_City')::date >= v_desde), '[]'::jsonb),
    -- Tickets grandes que no están marcados como especiales (sugerencias).
    'sugeridas', coalesce((
      select jsonb_agg(jsonb_build_object('pedido_id', p.id, 'total', p.total,
               'fecha', (p.created_at at time zone 'America/Mexico_City')::date,
               'producto_id', top.producto_id, 'producto', top.nombre) order by p.created_at desc)
        from pedidos p
        left join lateral (
          select pi.producto_id, pr.nombre
            from pedido_items pi left join productos pr on pr.id = pi.producto_id
           where pi.pedido_id = p.id
           order by coalesce(pi.precio_unitario, 0) * coalesce(pi.cantidad, 0) desc limit 1) top on true
       where p.estado = 'completado'
         and (p.created_at at time zone 'America/Mexico_City')::date >= v_desde
         and p.total >= coalesce(p_umbral, 5000)
         and not exists (select 1 from v_ventas_especiales x where x.pedido_id = p.id)), '[]'::jsonb),
    'umbral_especial', coalesce(p_umbral, 5000),
    'productos_especiales', coalesce((
      select jsonb_agg(jsonb_build_object('producto_id', pe.producto_id, 'nombre', pr.nombre, 'motivo', pe.motivo))
        from productos_pedido_especial pe left join productos pr on pr.id = pe.producto_id), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.admin_dashboard_finanzas(uuid,date,numeric) from public, anon;
grant execute on function public.admin_dashboard_finanzas(uuid,date,numeric) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
