-- =====================================================================
-- Estado de resultados mensual (formato contador) · 10-dic-2026
--
-- admin_estado_resultados(token, anio, mes) → jsonb con el mes y el
-- comparativo (mes anterior completo; si el mes va en curso, los mismos
-- días del mes anterior). Todo en hora de CDMX.
--
--   Ventas ordinarias − devoluciones = ventas netas
--   − costo de lo vendido                = utilidad bruta
--   + comisiones de pagos de servicio    (otros ingresos de operación)
--   − gastos de operación por categoría  = utilidad de operación
--   ± partidas extraordinarias           = utilidad neta
--     (ventas marcadas como extraordinarias con su costo, y gastos con
--      subcategoria = 'extraordinario')
--
-- Más el bloque de flujo: cuánto dinero salió (compras de Recibir,
-- sueldos, gastos) contra lo que entró.
--
-- ventas_extraordinarias: pedidos que no son del día a día (p. ej. el
-- pedido 1414 de Exkruthera, $141,000, 4-nov-2026). Se marcan/desmarcan
-- con admin_marcar_venta_extraordinaria.
-- =====================================================================

create table if not exists public.ventas_extraordinarias (
  pedido_id   bigint primary key references public.pedidos(id),
  motivo      text,
  marcado_por bigint references public.usuarios(id),
  created_at  timestamptz not null default now()
);
alter table public.ventas_extraordinarias enable row level security;
revoke all on public.ventas_extraordinarias from anon, authenticated;

insert into public.ventas_extraordinarias (pedido_id, motivo, marcado_por)
select 1414, 'Venta a Exkruthera (real, no se repite cada mes)', 2
 where exists (select 1 from public.pedidos where id = 1414)
on conflict (pedido_id) do nothing;

-- ---------- Números de un periodo [desde, hasta) ----------
create or replace function public.fn_er_periodo(p_desde date, p_hasta date)
returns jsonb
language sql
stable
security definer
set search_path to 'public','pg_temp'
as $$
with
v as (
  select v.venta_id, v.total, (x.pedido_id is not null) as extra
    from v_rep_venta v
    left join ventas_extraordinarias x on x.pedido_id = v.venta_id
   where v.fecha_local >= p_desde and v.fecha_local < p_hasta
),
pa0 as (
  select pa.venta_id, pa.cantidad, pa.precio_unitario, pa.importe, pa.costo_es_historico,
         (x.pedido_id is not null) as extra,
         case when coalesce(pa.costo_unitario, 0) <= 0 then nullif(pr.costo, 0)
              else pa.costo_unitario end as cu,
         nullif(pr.costo, 0) as cu_catalogo,
         coalesce(pr.unidades_por_caja, 0) as upc
    from v_rep_partida pa
    left join productos pr on pr.id = pa.producto_id
    left join ventas_extraordinarias x on x.pedido_id = pa.venta_id
   where pa.fecha_local >= p_desde and pa.fecha_local < p_hasta
),
-- Costo confiable: hay piezas sueltas que quedaron costeadas al precio de
-- la caja completa (lote capturado por caja). Si el costo por pieza sale
-- en más del doble del precio, se corrige: caja ÷ piezas, o el costo del
-- catálogo, o como último recurso 65 % del precio. Se reporta cuántas.
pa as (
  select pa0.*,
         case
           when pa0.cu is null then null
           when pa0.precio_unitario > 0 and pa0.cu > pa0.precio_unitario * 2 then
             case
               when pa0.upc > 1 and pa0.cu / pa0.upc <= pa0.precio_unitario * 1.5 then pa0.cu / pa0.upc
               when pa0.cu_catalogo is not null and pa0.cu_catalogo <= pa0.precio_unitario * 1.5 then pa0.cu_catalogo
               else pa0.precio_unitario * 0.65
             end
           else pa0.cu
         end * pa0.cantidad as costo,
         (pa0.precio_unitario > 0 and pa0.cu > pa0.precio_unitario * 2) as corregido,
         pa0.cu * pa0.cantidad as costo_original
    from pa0
),
dev as (
  select coalesce(sum(importe), 0) imp, count(*) n
    from v_rep_devolucion
   where fecha_local >= p_desde and fecha_local < p_hasta
),
serv as (
  select coalesce(sum(coalesce(ps.comision, 0)), 0) comision,
         coalesce(sum(coalesce(ps.compensacion_mp, 0)), 0) compensacion,
         count(*) n,
         coalesce(sum(coalesce(ps.monto_servicio, 0)), 0) monto
    from pagos_servicio ps
   where (ps.created_at at time zone 'America/Mexico_City')::date >= p_desde
     and (ps.created_at at time zone 'America/Mexico_City')::date < p_hasta
     and coalesce(ps.monto_servicio, 0) <= 50000   -- p. ej. un teléfono tecleado como monto
),
serv_mal as (
  select count(*) n
    from pagos_servicio ps
   where (ps.created_at at time zone 'America/Mexico_City')::date >= p_desde
     and (ps.created_at at time zone 'America/Mexico_City')::date < p_hasta
     and coalesce(ps.monto_servicio, 0) > 50000
),
g as (
  select g.*,
         (lower(coalesce(g.subcategoria, '')) = 'extraordinario') as extra
    from gastos g
   where g.eliminado_at is null
     and g.fecha >= p_desde and g.fecha < p_hasta
),
gop as (
  select g.categoria, sum(g.monto) monto, count(*) n
    from g
   where g.afecta_pl and not g.extra
     and g.categoria <> 'compra_inventario'
     and g.origen is distinct from 'pagos_servicio'
   group by g.categoria
)
select jsonb_build_object(
  'desde', p_desde,
  'hasta', p_hasta - 1,
  'tickets', (select count(*) from v where not extra),
  'ventas_brutas', round(coalesce((select sum(total) from v where not extra), 0), 2),
  'devoluciones', round((select imp from dev), 2),
  'devoluciones_n', (select n from dev),
  'ventas_netas', round(coalesce((select sum(total) from v where not extra), 0) - (select imp from dev), 2),
  'costo_vendido', round(coalesce((select sum(costo) from pa where not extra), 0), 2),
  'comisiones_servicio', round((select comision + compensacion from serv), 2),
  'pagos_servicio_n', (select n from serv),
  'pagos_servicio_monto', round((select monto from serv), 2),
  'gastos_operacion', coalesce((
      select jsonb_agg(jsonb_build_object('categoria', categoria, 'monto', round(monto, 2), 'n', n)
                       order by monto desc)
        from gop), '[]'::jsonb),
  'gastos_operacion_total', round(coalesce((select sum(monto) from gop), 0), 2),
  'extra_ventas', round(coalesce((select sum(total) from v where extra), 0), 2),
  'extra_costo', round(coalesce((select sum(costo) from pa where extra), 0), 2),
  'extra_gastos', round(coalesce((
      select sum(monto) from g
       where g.extra and g.afecta_pl and g.categoria <> 'compra_inventario'), 0), 2),
  'flujo', jsonb_build_object(
    'entro_ventas', round(coalesce((select sum(total) from v), 0) - (select imp from dev), 2),
    'entro_comisiones', round((select comision + compensacion from serv), 2),
    'compras', round(coalesce((select sum(monto) from g where categoria = 'compra_inventario'), 0), 2),
    'compras_n', (select count(*) from g where categoria = 'compra_inventario'),
    'nomina', round(coalesce((select sum(monto) from g where categoria = 'nomina'), 0), 2),
    'otros_gastos', round(coalesce((
        select sum(monto) from g
         where categoria not in ('compra_inventario', 'nomina')
           and origen is distinct from 'pagos_servicio'), 0), 2)
  ),
  'costo_corregido_n', (select count(*) from pa where corregido),
  'costo_corregido_dif', round(coalesce((select sum(costo_original - costo) from pa where corregido), 0), 2),
  'sin_costo_n', (select count(*) from pa where costo is null),
  'servicios_descartados_n', (select n from serv_mal),
  'pct_costo_historico', case
      when coalesce((select sum(importe) from pa), 0) = 0 then null
      else round(coalesce((select sum(importe) from pa where costo_es_historico), 0)
                 / (select sum(importe) from pa), 4) end
)
$$;
revoke all on function public.fn_er_periodo(date, date) from public, anon, authenticated;

-- ---------- RPC ----------
create or replace function public.admin_estado_resultados(
  p_session_token uuid, p_anio int default null, p_mes int default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_hoy      date := (now() at time zone 'America/Mexico_City')::date;
  v_desde    date;
  v_fin_mes  date;
  v_hasta    date;
  v_parcial  boolean;
  v_dias     int;
  v_pdesde   date;
  v_phasta   date;
  v_primero  date;
begin
  perform public.fn_require_admin(p_session_token);
  perform public.fn_gastos_fijos_generar(null);

  v_desde := make_date(coalesce(p_anio, extract(year from v_hoy)::int),
                       coalesce(p_mes, extract(month from v_hoy)::int), 1);
  v_fin_mes := (v_desde + interval '1 month')::date;
  v_parcial := v_hoy < v_fin_mes - 1;
  v_hasta := least(v_fin_mes, v_hoy + 1);
  v_dias := v_hasta - v_desde;
  v_pdesde := (v_desde - interval '1 month')::date;
  v_phasta := case when v_parcial then least(v_pdesde + v_dias, v_desde) else v_desde end;

  select least(
      coalesce((select min(fecha) from gastos where eliminado_at is null), v_hoy),
      coalesce((select min((created_at at time zone 'America/Mexico_City')::date)
                  from pedidos where estado = 'completado'), v_hoy))
    into v_primero;

  return jsonb_build_object(
    'success', true,
    'meta', jsonb_build_object(
      'anio', extract(year from v_desde)::int,
      'mes', extract(month from v_desde)::int,
      'desde', v_desde,
      'hasta', v_hasta - 1,
      'parcial', v_parcial,
      'dias', v_dias,
      'prev_desde', v_pdesde,
      'prev_hasta', v_phasta - 1,
      'hoy', v_hoy,
      'primer_mes', to_char(date_trunc('month', v_primero), 'YYYY-MM'),
      'generado_por', (select nombre from usuarios u
                        join sesiones s on s.usuario_id = u.id
                       where s.token = p_session_token)
    ),
    'actual', public.fn_er_periodo(v_desde, v_hasta),
    'anterior', public.fn_er_periodo(v_pdesde, v_phasta),
    'extraordinarias', coalesce((
      select jsonb_agg(jsonb_build_object(
               'pedido_id', x.pedido_id,
               'fecha', (p.created_at at time zone 'America/Mexico_City')::date,
               'total', p.total,
               'costo', (select round(sum(pa.cantidad * coalesce(nullif(pa.costo_unitario, 0), pr.costo)), 2)
                           from v_rep_partida pa
                           left join productos pr on pr.id = pa.producto_id
                          where pa.venta_id = x.pedido_id),
               'cliente', coalesce(c.nombre, ''),
               'motivo', x.motivo)
             order by p.created_at)
        from ventas_extraordinarias x
        join pedidos p on p.id = x.pedido_id
        left join clientes c on c.id = p.cliente_id
       where (p.created_at at time zone 'America/Mexico_City')::date >= v_desde
         and (p.created_at at time zone 'America/Mexico_City')::date < v_hasta), '[]'::jsonb),
    'gastos_extraordinarios', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'fecha', g.fecha, 'concepto', g.concepto,
               'categoria', g.categoria, 'monto', g.monto) order by g.fecha)
        from gastos g
       where g.eliminado_at is null and lower(coalesce(g.subcategoria, '')) = 'extraordinario'
         and g.afecta_pl and g.fecha >= v_desde and g.fecha < v_hasta), '[]'::jsonb),
    'gastos_detalle', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'fecha', g.fecha, 'concepto', g.concepto,
               'categoria', g.categoria, 'monto', g.monto, 'origen', g.origen,
               'proveedor', g.proveedor) order by g.categoria, g.fecha, g.id)
        from gastos g
       where g.eliminado_at is null
         and g.fecha >= v_desde and g.fecha < v_hasta), '[]'::jsonb),
    'gastos_fijos_mes', coalesce((
      select round(sum(case when p.periodicidad = 'semanal' then p.monto * 52 / 12 else p.monto end), 2)
        from gastos_fijos p where p.activa and p.eliminada_at is null), 0)
  );
end;
$$;

create or replace function public.admin_marcar_venta_extraordinaria(
  p_session_token uuid, p_pedido_id bigint, p_marcar boolean, p_motivo text default null)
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
  if not exists (select 1 from pedidos where id = p_pedido_id and estado = 'completado') then
    return jsonb_build_object('success', false, 'error', 'Venta no encontrada');
  end if;
  if p_marcar then
    insert into ventas_extraordinarias (pedido_id, motivo, marcado_por)
    values (p_pedido_id, nullif(trim(coalesce(p_motivo, '')), ''), v_actor)
    on conflict (pedido_id) do update set motivo = excluded.motivo;
  else
    delete from ventas_extraordinarias where pedido_id = p_pedido_id;
  end if;
  begin
    insert into audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from usuarios where id = v_actor),
      case when p_marcar then 'marcar_venta_extraordinaria' else 'desmarcar_venta_extraordinaria' end,
      'ventas_extraordinarias', p_pedido_id::text, coalesce(p_motivo, ''));
  exception when others then null;
  end;
  return jsonb_build_object('success', true);
end;
$$;

-- Que "extraordinario" (subcategoria) también se pueda cambiar al editar un gasto.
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

select pg_temp.fc_parche('public.admin_actualizar_gasto(uuid,bigint,jsonb)',
  $o$         concepto      = v_concepto,$o$,
  $n$         concepto      = v_concepto,
         subcategoria  = case when v_g ? 'subcategoria'
                              then nullif(trim(coalesce(v_g->>'subcategoria', '')), '')
                              else subcategoria end,$n$);
select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$      g.plantilla_id,$o$,
  $n$      g.plantilla_id,
      g.subcategoria,$n$);

-- No se paga renta (ni luz ni agua): Flujo ya no la pide para dar la
-- captura por completa. Nómina y compras ahora entran solas.
select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$  if not v_tiene_renta then
    v_falt_captura := array_append(v_falt_captura, 'renta');
  end if;
$o$, '');
select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$          || ') — no es que hayas gastado $0. Cortes y ventas ya entran solos; '
          || 'nómina, renta y pago a proveedor se teclean (RRHH no tiene filas).'$o$,
  $n$          || ') — no es que hayas gastado $0. Ventas, cortes, compras de Recibir '
          || 'y gastos fijos (sueldos, suscripciones) entran solos.'$n$);
select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$'Captura del período completa: hay nómina, renta y pago a proveedor (o marcaste “sin compra”).'$o$,
  $n$'Captura del período completa: hay nómina y compras a proveedor (o marcaste “sin compra”).'$n$);

notify pgrst, 'reload schema';
