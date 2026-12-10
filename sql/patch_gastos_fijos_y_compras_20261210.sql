-- =====================================================================
-- Gastos fijos (plantillas que se generan solas) + compras de Recibir
-- como salida de dinero.            FarmaCapital · 10-dic-2026
--
-- 1) gastos_fijos: concepto, monto, cada cuándo (semanal/mensual) y
--    desde cuándo. fn_gastos_fijos_generar() crea los gastos que ya
--    tocaron (hasta hoy) y no repite: índice único (plantilla_id, fecha)
--    que también cuenta los borrados (si borras una semana, no vuelve).
--    No hay pg_cron: se dispara al abrir Flujo / Estado de resultados.
-- 2) Cada ticket de Recibir (confirmada / descuadre / pendiente_alta)
--    se vuelve un gasto compra_inventario (origen 'recepcion',
--    ref_id = recepción). Trigger mantiene monto/fecha/proveedor.
--    Si el admin lo borra en Flujo, se respeta (no se recrea).
--    Backfill de todos los tickets existentes.
-- =====================================================================

-- ---------- 1. Tabla de plantillas ----------
create table if not exists public.gastos_fijos (
  id            bigserial primary key,
  concepto      text not null,
  categoria     text not null,
  monto         numeric(12,2) not null check (monto > 0),
  monto_usd     numeric(12,2) check (monto_usd is null or monto_usd > 0),
  periodicidad  text not null check (periodicidad in ('semanal','mensual')),
  -- semanal: 1=lunes … 7=domingo (ISO). mensual: día 1..31 (si el mes es
  -- más corto se usa el último día).
  dia           smallint not null,
  fecha_inicio  date not null,
  fecha_fin     date,
  proveedor     text,
  metodo_pago   text,
  notas         text,
  activa        boolean not null default true,
  eliminada_at  timestamptz,
  creado_por    bigint references public.usuarios(id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint gastos_fijos_categoria_chk check (categoria in (
    'renta','nomina','servicios','comisiones','mermas','mantenimiento',
    'publicidad','insumos','seguros','licencias','impuestos','financieros','otros')),
  constraint gastos_fijos_dia_chk check (
    (periodicidad = 'semanal' and dia between 1 and 7)
    or (periodicidad = 'mensual' and dia between 1 and 31)),
  constraint gastos_fijos_fin_chk check (fecha_fin is null or fecha_fin >= fecha_inicio)
);
alter table public.gastos_fijos enable row level security;
revoke all on public.gastos_fijos from anon, authenticated;

alter table public.gastos add column if not exists plantilla_id bigint
  references public.gastos_fijos(id);
create unique index if not exists uq_gastos_plantilla_fecha
  on public.gastos (plantilla_id, fecha) where plantilla_id is not null;

alter table public.gastos drop constraint if exists gastos_origen_chk;
alter table public.gastos add constraint gastos_origen_chk check (origen = any (array[
  'manual','nomina','comision_tpv','comision_online','merma','pagos_servicio',
  'recepcion','gasto_fijo']));

-- ---------- 2. Fechas en que toca una plantilla ----------
create or replace function public.fn_gasto_fijo_fechas(
  p_periodicidad text, p_dia int, p_desde date, p_hasta date)
returns setof date
language sql immutable
set search_path to 'public','pg_temp'
as $$
  select d::date
    from generate_series(p_desde, p_hasta, interval '1 day') d
   where p_periodicidad = 'semanal'
     and extract(isodow from d)::int = p_dia
  union all
  select x.f
    from (
      select make_date(extract(year from m)::int, extract(month from m)::int,
               least(p_dia, extract(day from (m + interval '1 month - 1 day'))::int)) f
        from generate_series(date_trunc('month', p_desde), date_trunc('month', p_hasta),
                             interval '1 month') m
    ) x
   where p_periodicidad = 'mensual'
     and x.f between p_desde and p_hasta
$$;

-- ---------- 3. Generador idempotente ----------
create or replace function public.fn_gastos_fijos_generar(p_hasta date default null)
returns int
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_hoy   date := (now() at time zone 'America/Mexico_City')::date;
  v_hasta date := least(coalesce(p_hasta, v_hoy), v_hoy);
  v_n     int := 0;
  v_k     int;
  p       record;
begin
  for p in select * from public.gastos_fijos where activa and eliminada_at is null loop
    insert into public.gastos (
      fecha, categoria, concepto, monto, origen, es_recurrente, periodicidad,
      proveedor, metodo_pago, deducible, registrado_por, notas, afecta_pl, plantilla_id)
    select f, p.categoria, p.concepto, p.monto, 'gasto_fijo', true, p.periodicidad,
           p.proveedor, p.metodo_pago, true, p.creado_por,
           concat_ws(' · ', 'Gasto fijo automático',
             case when p.monto_usd is not null then 'USD ' || p.monto_usd::text end,
             p.notas),
           true, p.id
      from public.fn_gasto_fijo_fechas(p.periodicidad, p.dia, p.fecha_inicio,
             least(v_hasta, coalesce(p.fecha_fin, v_hasta))) f
    on conflict (plantilla_id, fecha) where plantilla_id is not null do nothing;
    get diagnostics v_k = row_count;
    v_n := v_n + v_k;
  end loop;
  return v_n;
end;
$$;
revoke all on function public.fn_gastos_fijos_generar(date) from public, anon, authenticated;
revoke all on function public.fn_gasto_fijo_fechas(text,int,date,date) from public, anon, authenticated;

-- ---------- 4. Compra de Recibir → gasto ----------
create or replace function public.fn_gasto_compra_sync(p_recepcion_id bigint)
returns void
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  r        public.recepciones%rowtype;
  v_monto  numeric;
  v_fecha  date;
  v_creado date;
  v_gid    bigint;
  v_borrado boolean;
  v_concepto text;
begin
  select * into r from public.recepciones where id = p_recepcion_id;

  select g.id, g.eliminado_at is not null
    into v_gid, v_borrado
    from public.gastos g
   where g.origen = 'recepcion' and g.ref_id = p_recepcion_id
   order by g.eliminado_at nulls first, g.id desc
   limit 1;

  -- El admin lo quitó en Flujo (no era compra): se respeta.
  if v_borrado then
    return;
  end if;

  if r.id is null
     or r.estado not in ('confirmada','descuadre','pendiente_alta') then
    if v_gid is not null then
      delete from public.gastos where id = v_gid;
    end if;
    return;
  end if;

  v_monto := round(coalesce(nullif(r.total_ticket, 0), r.subtotal_estimado, 0), 2);
  if v_monto <= 0 then
    if v_gid is not null then
      delete from public.gastos where id = v_gid;
    end if;
    return;
  end if;

  -- Fecha del ticket, salvo que sea absurda (OCR): entonces la de captura.
  v_creado := (r.created_at at time zone 'America/Mexico_City')::date;
  v_fecha := case
    when r.fecha is null or r.fecha > v_creado + 1 or r.fecha < v_creado - 60 then v_creado
    else r.fecha end;

  v_concepto := concat_ws(' · ', 'Compra ' || coalesce(nullif(trim(r.proveedor), ''), 'proveedor'),
                          case when nullif(trim(r.folio), '') is not null then 'folio ' || trim(r.folio) end,
                          'Recibir #' || r.id);

  if v_gid is null then
    insert into public.gastos (fecha, categoria, concepto, monto, origen, ref_id,
      proveedor, deducible, registrado_por, notas, afecta_pl)
    values (v_fecha, 'compra_inventario', v_concepto, v_monto, 'recepcion', r.id,
      nullif(trim(r.proveedor), ''), true, r.capturado_por,
      'Automático desde Recibir', false);
  else
    update public.gastos
       set fecha = v_fecha, concepto = v_concepto, monto = v_monto,
           proveedor = nullif(trim(r.proveedor), ''), afecta_pl = false
     where id = v_gid
       and (fecha, concepto, monto, coalesce(proveedor, ''))
           is distinct from (v_fecha, v_concepto, v_monto, coalesce(nullif(trim(r.proveedor), ''), ''));
  end if;
end;
$$;
revoke all on function public.fn_gasto_compra_sync(bigint) from public, anon, authenticated;

create or replace function public.fc_trg_recepcion_gasto()
returns trigger
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.gastos
     where origen = 'recepcion' and ref_id = old.id and eliminado_at is null;
    return old;
  end if;
  perform public.fn_gasto_compra_sync(new.id);
  return new;
end;
$$;

drop trigger if exists trg_recepcion_gasto on public.recepciones;
create trigger trg_recepcion_gasto
  after insert or delete or update of estado, total_ticket, subtotal_estimado, fecha, proveedor, folio
  on public.recepciones
  for each row execute function public.fc_trg_recepcion_gasto();

-- Backfill
select public.fn_gasto_compra_sync(id) from public.recepciones order by id;

-- ---------- 5. RPCs de admin ----------
create or replace function public.fc_gasto_fijo_json(p public.gastos_fijos)
returns jsonb
language sql stable
set search_path to 'public','pg_temp'
as $$
  select jsonb_build_object(
    'id', p.id, 'concepto', p.concepto, 'categoria', p.categoria,
    'monto', p.monto, 'monto_usd', p.monto_usd,
    'periodicidad', p.periodicidad, 'dia', p.dia,
    'fecha_inicio', p.fecha_inicio, 'fecha_fin', p.fecha_fin,
    'proveedor', p.proveedor, 'metodo_pago', p.metodo_pago, 'notas', p.notas,
    'activa', p.activa,
    'mensual_equivalente', round(case when p.periodicidad = 'semanal'
                                      then p.monto * 52 / 12 else p.monto end, 2),
    'proxima', (select min(f) from public.fn_gasto_fijo_fechas(p.periodicidad, p.dia,
                  greatest(p.fecha_inicio, (now() at time zone 'America/Mexico_City')::date + 1),
                  coalesce(p.fecha_fin, (now() at time zone 'America/Mexico_City')::date + 40)) f),
    'ultimo', (select max(g.fecha) from public.gastos g
                where g.plantilla_id = p.id and g.eliminado_at is null),
    'generados', (select count(*) from public.gastos g
                   where g.plantilla_id = p.id and g.eliminado_at is null)
  )
$$;
revoke all on function public.fc_gasto_fijo_json(public.gastos_fijos) from public, anon, authenticated;

create or replace function public.admin_gastos_fijos_listar(p_session_token uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_gen int;
begin
  perform public.fn_require_admin(p_session_token);
  v_gen := public.fn_gastos_fijos_generar(null);
  return jsonb_build_object(
    'success', true,
    'generados_ahora', v_gen,
    'plantillas', coalesce((
      select jsonb_agg(public.fc_gasto_fijo_json(p) order by p.activa desc, p.categoria, p.concepto)
        from public.gastos_fijos p where p.eliminada_at is null), '[]'::jsonb),
    'total_mensual', coalesce((
      select round(sum(case when p.periodicidad = 'semanal' then p.monto * 52 / 12 else p.monto end), 2)
        from public.gastos_fijos p where p.activa and p.eliminada_at is null), 0)
  );
end;
$$;

create or replace function public.admin_gastos_fijos_guardar(p_session_token uuid, p_plantilla jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  j       jsonb := coalesce(p_plantilla, '{}'::jsonb);
  v_id    bigint := nullif(j->>'id', '')::bigint;
  v_row   public.gastos_fijos;
  v_hoy   date := (now() at time zone 'America/Mexico_City')::date;
begin
  v_actor := public.fn_require_admin(p_session_token);

  if trim(coalesce(j->>'concepto', '')) = '' then
    return jsonb_build_object('success', false, 'error', 'Concepto requerido');
  end if;
  if coalesce(nullif(j->>'monto', '')::numeric, 0) <= 0 then
    return jsonb_build_object('success', false, 'error', 'El monto debe ser mayor a 0');
  end if;

  begin
    if v_id is null then
      insert into public.gastos_fijos (concepto, categoria, monto, monto_usd, periodicidad, dia,
        fecha_inicio, fecha_fin, proveedor, metodo_pago, notas, activa, creado_por)
      values (trim(j->>'concepto'), lower(trim(j->>'categoria')), round((j->>'monto')::numeric, 2),
        nullif(j->>'monto_usd', '')::numeric, j->>'periodicidad', (j->>'dia')::smallint,
        coalesce(nullif(j->>'fecha_inicio', '')::date, v_hoy), nullif(j->>'fecha_fin', '')::date,
        nullif(trim(coalesce(j->>'proveedor', '')), ''), nullif(trim(coalesce(j->>'metodo_pago', '')), ''),
        nullif(trim(coalesce(j->>'notas', '')), ''), coalesce((j->>'activa')::boolean, true), v_actor)
      returning * into v_row;
    else
      update public.gastos_fijos set
        concepto = trim(j->>'concepto'),
        categoria = lower(trim(j->>'categoria')),
        monto = round((j->>'monto')::numeric, 2),
        monto_usd = nullif(j->>'monto_usd', '')::numeric,
        periodicidad = j->>'periodicidad',
        dia = (j->>'dia')::smallint,
        fecha_inicio = coalesce(nullif(j->>'fecha_inicio', '')::date, fecha_inicio),
        fecha_fin = nullif(j->>'fecha_fin', '')::date,
        proveedor = nullif(trim(coalesce(j->>'proveedor', '')), ''),
        metodo_pago = nullif(trim(coalesce(j->>'metodo_pago', '')), ''),
        notas = nullif(trim(coalesce(j->>'notas', '')), ''),
        activa = coalesce((j->>'activa')::boolean, activa),
        updated_at = now()
      where id = v_id and eliminada_at is null
      returning * into v_row;
      if v_row.id is null then
        return jsonb_build_object('success', false, 'error', 'Gasto fijo no encontrado');
      end if;
    end if;
  exception
    when check_violation then
      return jsonb_build_object('success', false, 'error',
        'Revisa categoría, cada cuándo y el día (semanal 1-7, mensual 1-31)');
    when invalid_text_representation or datetime_field_overflow or invalid_datetime_format then
      return jsonb_build_object('success', false, 'error', 'Dato inválido');
  end;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
      case when v_id is null then 'crear_gasto_fijo' else 'editar_gasto_fijo' end,
      'gastos_fijos', v_row.id::text, j::text);
  exception when others then null;
  end;

  -- Cambio de precio/concepto: opcionalmente corrige lo ya registrado
  -- desde una fecha (p. ej. el cargo de este mes).
  if v_id is not null and nullif(j->>'aplicar_desde', '') is not null then
    update public.gastos
       set monto = v_row.monto, concepto = v_row.concepto, categoria = v_row.categoria,
           periodicidad = v_row.periodicidad
     where plantilla_id = v_row.id
       and fecha >= (j->>'aplicar_desde')::date
       and eliminado_at is null;
  end if;

  perform public.fn_gastos_fijos_generar(null);
  return jsonb_build_object('success', true, 'plantilla', public.fc_gasto_fijo_json(v_row));
end;
$$;

-- Borrar una plantilla: deja de generarse. Lo ya registrado se queda;
-- con p_quitar_desde también se quitan los gastos generados desde esa fecha.
create or replace function public.admin_gastos_fijos_eliminar(
  p_session_token uuid, p_id bigint, p_quitar_desde date default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  v_n     int := 0;
begin
  v_actor := public.fn_require_admin(p_session_token);
  update public.gastos_fijos
     set eliminada_at = now(), activa = false, updated_at = now()
   where id = p_id and eliminada_at is null;
  if not found then
    return jsonb_build_object('success', false, 'error', 'Gasto fijo no encontrado');
  end if;
  if p_quitar_desde is not null then
    update public.gastos
       set eliminado_at = now()
     where plantilla_id = p_id and fecha >= p_quitar_desde and eliminado_at is null;
    get diagnostics v_n = row_count;
  end if;
  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
      'eliminar_gasto_fijo', 'gastos_fijos', p_id::text,
      jsonb_build_object('quitar_desde', p_quitar_desde, 'gastos_quitados', v_n)::text);
  exception when others then null;
  end;
  return jsonb_build_object('success', true, 'gastos_quitados', v_n);
end;
$$;

-- ---------- 6. Parches a funciones existentes ----------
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

-- 6a. Los gastos generados por plantilla se pueden corregir (el cargo real
--     cambia con el tipo de cambio). Los de Recibir no: se corrigen en Recibir.
select pg_temp.fc_parche('public.admin_actualizar_gasto(uuid,bigint,jsonb)',
  $o$  if v_origen is distinct from 'manual' then
    return jsonb_build_object(
      'success', false,
      'error', 'Esa salida la armó el sistema. No se corrige a mano.'
    );
  end if;$o$,
  $n$  if v_origen = 'recepcion' then
    return jsonb_build_object(
      'success', false,
      'error', 'Esta compra viene de Recibir: corrige el total del ticket allá.'
    );
  end if;
  if v_origen not in ('manual', 'gasto_fijo') then
    return jsonb_build_object(
      'success', false,
      'error', 'Esa salida la armó el sistema. No se corrige a mano.'
    );
  end if;$n$);
select pg_temp.fc_parche('public.admin_actualizar_gasto(uuid,bigint,jsonb)',
  $o$     and origen = 'manual';$o$,
  $n$     and origen in ('manual', 'gasto_fijo');$n$);

-- 6b. Flujo genera los gastos fijos que ya tocaron y manda ref/plantilla.
select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$  perform public.fn_require_admin(p_session_token);$o$,
  $n$  perform public.fn_require_admin(p_session_token);
  perform public.fn_gastos_fijos_generar(null);$n$);
select pg_temp.fc_parche('public.admin_flujo_caja_bundle(uuid,date,date)',
  $o$      g.es_recurrente,
      g.notas
    from public.gastos g$o$,
  $n$      g.es_recurrente,
      g.notas,
      g.ref_id,
      g.plantilla_id,
      g.metodo_pago
    from public.gastos g$n$);

-- ---------- 7. Semilla acordada con Iván (10-dic-2026) ----------
-- Sueldos de Raquel y Cinthia: ya están cargados hasta el viernes 4-dic,
-- así que la plantilla arranca el viernes 11-dic. Dulce (sáb/dom) falta
-- su sueldo. ChatGPT $399 MXN; Cursor Pro 20 USD ≈ $400 (ajustar con el
-- cargo real). Día de cobro de las suscripciones: 1 (editable).
insert into public.gastos_fijos (concepto, categoria, monto, monto_usd, periodicidad, dia, fecha_inicio, notas, creado_por)
select * from (values
 ('Raquel',      'nomina',    1500::numeric, null::numeric, 'semanal', 5::smallint, date '2026-12-11', 'Sueldo semanal de Rosa Raquel Lucas Galindo (se paga viernes)', 2::bigint),
 ('Cinthia',     'nomina',    1500, null, 'semanal', 5, date '2026-12-11', 'Sueldo semanal de Cinthia Nayeli Mendoza Flores (se paga viernes)', 2),
 ('ChatGPT Pro', 'licencias',  399, null, 'mensual', 1, date '2026-12-01', 'Suscripción mensual $399 MXN', 2),
 ('Cursor Pro',  'licencias',  400,   20, 'mensual', 1, date '2026-12-01', 'Suscripción 20 USD/mes; pesos estimados, corrige con el cargo real', 2)
) v(concepto, categoria, monto, monto_usd, periodicidad, dia, fecha_inicio, notas, creado_por)
where not exists (select 1 from public.gastos_fijos);
select public.fn_gastos_fijos_generar(null);

notify pgrst, 'reload schema';
