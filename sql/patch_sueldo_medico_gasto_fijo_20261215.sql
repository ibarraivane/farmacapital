-- Sueldo del médico como gasto fijo mensual, con la misma regla del corte mensual. 15-dic-2026.
-- Idempotente. Rollback: sql/rollback_sueldo_medico_gasto_fijo_20261215.sql
--
-- Antes: el sueldo de Andrik (médico, $12,000 por mes completo) no estaba en ningún gasto.
-- El Estado de resultados, el Flujo y el panel de finanzas del Dashboard no lo contaban.
-- RH lo mostraba con $3,000 a la semana (martes–viernes), cifra que no es la suya.
--
-- Regla (igual que src/utils/corteMedico.js › salarioMedicoDelMes):
--   valor del día = salario ÷ días de lunes a sábado del mes completo;
--   se pagan los días de lunes a sábado desde su fecha de ingreso, menos los festivos.
--   Dic-2026: entró el 14 → 15 de 27 días = $6,666.67. Ene-2027: 25 de 26 = $11,538.46.
--
-- Cambios:
--   1. fn_festivo_medico(date) y fn_salario_medico_mes(medico, mes): la regla en SQL.
--   2. gastos_fijos.medico_id: si está, el gasto de cada mes se calcula con esa regla.
--   3. fn_gastos_fijos_generar usa ese cálculo (los demás gastos fijos no cambian).
--   4. Plantilla «Andrik», nómina, mensual, el último día de cada mes, desde 14-dic-2026.
--   5. Trigger: si cambia el salario en Consultorio › Médicos, la plantilla se actualiza.
--   6. RH: no deja registrar pago semanal a un médico (se contaría dos veces) y su
--      salario semanal queda en 0.

begin;

create or replace function public.fn_festivo_medico(p_fecha date)
returns boolean
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  with y as (select extract(year from p_fecha)::int a),
  n as (
    select make_date(a, m, 1) + ((1 - extract(dow from make_date(a, m, 1))::int + 7) % 7) + (k - 1) * 7 d
      from y, (values (2, 1), (3, 3), (11, 3)) v(m, k)
  )
  select p_fecha in (
           make_date((select a from y), 1, 1),
           make_date((select a from y), 5, 1),
           make_date((select a from y), 9, 16),
           make_date((select a from y), 12, 25))
      or p_fecha in (select d from n)
      or ((select a from y) % 6 = 2024 % 6 and p_fecha = make_date((select a from y), 12, 1));
$$;

create or replace function public.fn_salario_medico_mes(p_medico_id bigint, p_mes date)
returns numeric
language plpgsql
stable
set search_path to 'public', 'pg_temp'
as $$
declare
  v_sal     numeric;
  v_ingreso date;
  v_ini     date := date_trunc('month', p_mes)::date;
  v_fin     date := (date_trunc('month', p_mes) + interval '1 month - 1 day')::date;
  v_horario int;
  v_trabaja int;
begin
  select coalesce(salario_mensual, 0), fecha_ingreso into v_sal, v_ingreso
    from public.medicos where id = p_medico_id;
  if not found or v_sal <= 0 then
    return 0;
  end if;
  select count(*) filter (where extract(dow from d) <> 0),
         count(*) filter (where extract(dow from d) <> 0
                            and (v_ingreso is null or d::date >= v_ingreso)
                            and not public.fn_festivo_medico(d::date))
    into v_horario, v_trabaja
    from generate_series(v_ini, v_fin, interval '1 day') d;
  if v_horario = 0 then
    return 0;
  end if;
  return round(v_sal * v_trabaja / v_horario, 2);
end;
$$;

alter table public.gastos_fijos add column if not exists medico_id bigint references public.medicos(id);
comment on column public.gastos_fijos.medico_id is
  'Sueldo de un médico: el monto de cada mes sale de fn_salario_medico_mes (ingreso y festivos). monto = mes completo.';

CREATE OR REPLACE FUNCTION public.fn_gastos_fijos_generar(p_hasta date DEFAULT NULL::date)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
    select f, p.categoria, p.concepto, x.monto, 'gasto_fijo', true, p.periodicidad,
           p.proveedor, p.metodo_pago, true, p.creado_por,
           concat_ws(' · ', 'Gasto fijo automático',
             case when p.monto_usd is not null then 'USD ' || p.monto_usd::text end,
             p.notas),
           true, p.id
      from public.fn_gasto_fijo_fechas(p.periodicidad, p.dia, p.fecha_inicio,
             least(v_hasta, coalesce(p.fecha_fin, v_hasta))) f
      cross join lateral (
        select case when p.medico_id is not null
                    then public.fn_salario_medico_mes(p.medico_id, f)
                    else p.monto end as monto
      ) x
     where x.monto > 0
    on conflict (plantilla_id, fecha) where plantilla_id is not null do nothing;
    get diagnostics v_k = row_count;
    v_n := v_n + v_k;
  end loop;
  return v_n;
end;
$function$;

insert into public.gastos_fijos (concepto, categoria, monto, periodicidad, dia, fecha_inicio,
                                 notas, activa, creado_por, medico_id)
select 'Andrik', 'nomina', m.salario_mensual, 'mensual', 31, coalesce(m.fecha_ingreso, date '2026-12-14'),
       'Sueldo del médico Andrik Rodrigo Pérez Chávez: $12,000 por mes completo de lunes a sábado. '
       || 'Cada mes se registra el último día, con la regla del corte mensual: desde su ingreso '
       || '(14-dic-2026) y sin festivos. Diciembre 2026: $6,666.67.',
       true, 2, m.id
  from public.medicos m
 where m.id = 6
   and not exists (select 1 from public.gastos_fijos f where f.medico_id = m.id and f.eliminada_at is null);

create or replace function public.fn_medico_salario_gasto_fijo()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  update public.gastos_fijos
     set monto = new.salario_mensual, updated_at = now()
   where medico_id = new.id
     and eliminada_at is null
     and coalesce(new.salario_mensual, 0) > 0
     and monto is distinct from new.salario_mensual;
  return new;
end;
$$;

drop trigger if exists trg_medico_salario_gasto_fijo on public.medicos;
create trigger trg_medico_salario_gasto_fijo
  after update of salario_mensual on public.medicos
  for each row execute function public.fn_medico_salario_gasto_fijo();

-- RH: el médico no se paga por semana.
create or replace function pg_temp.fc_parche(p_fn regprocedure, p_old text, p_new text)
returns void language plpgsql as $f$
declare v_def text; v_n int;
begin
  v_def := pg_get_functiondef(p_fn);
  if position('El sueldo del médico no se paga por semana' in v_def) > 0 then
    return;  -- ya aplicado
  end if;
  v_n := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_n <> 1 then raise exception 'fc_parche %: se esperaba 1 coincidencia y hay %', p_fn, v_n; end if;
  execute replace(v_def, p_old, p_new);
end $f$;

select pg_temp.fc_parche('public.rh_registrar_pago(uuid,bigint,date,date,boolean,text,text,text)',
$o$
    raise exception 'Empleado requerido';
  end if;
$o$,
$n$
    raise exception 'Empleado requerido';
  end if;

  if exists (select 1 from public.empleados where id = p_empleado_id and lower(coalesce(rol, '')) in ('doctora', 'doctor', 'medico', 'médico')) then
    raise exception 'El sueldo del médico no se paga por semana: se registra solo como gasto fijo mensual (Consultorio › Liquidación)';
  end if;
$n$);

update public.empleados set salario_semanal = 0 where id = 11 and salario_semanal = 3000;

notify pgrst, 'reload schema';
commit;
