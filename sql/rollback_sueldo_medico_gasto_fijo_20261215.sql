-- Regresa lo que hizo patch_sueldo_medico_gasto_fijo_20261215.sql. 15-dic-2026.
-- Borra la plantilla del médico y los gastos que generó, y deja las dos funciones como estaban.
begin;

delete from public.gastos
 where plantilla_id in (select id from public.gastos_fijos where medico_id is not null);
delete from public.gastos_fijos where medico_id is not null;

drop trigger if exists trg_medico_salario_gasto_fijo on public.medicos;
drop function if exists public.fn_medico_salario_gasto_fijo();
drop function if exists public.fn_salario_medico_mes(bigint, date);
drop function if exists public.fn_festivo_medico(date);
alter table public.gastos_fijos drop column if exists medico_id;

update public.empleados set salario_semanal = 3000 where id = 11;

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
$function$;

-- rh_registrar_pago: quitar el aviso para médicos.
CREATE OR REPLACE FUNCTION pg_temp.fc_parche(p_fn regprocedure, p_old text, p_new text)
RETURNS void LANGUAGE plpgsql AS $f$
declare v_def text; v_n int;
begin
  v_def := pg_get_functiondef(p_fn);
  v_n := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_n <> 1 then raise exception 'fc_parche %: hay % coincidencias', p_fn, v_n; end if;
  execute replace(v_def, p_old, p_new);
end $f$;

select pg_temp.fc_parche('public.rh_registrar_pago(uuid,bigint,date,date,boolean,text,text,text)',
$o$
  if exists (select 1 from public.empleados where id = p_empleado_id and lower(coalesce(rol, '')) in ('doctora', 'doctor', 'medico', 'médico')) then
    raise exception 'El sueldo del médico no se paga por semana: se registra solo como gasto fijo mensual (Consultorio › Liquidación)';
  end if;
$o$, '');

notify pgrst, 'reload schema';
commit;
