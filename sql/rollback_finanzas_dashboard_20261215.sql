-- Reverso de sql/patch_finanzas_dashboard_20261215.sql
-- Regresa el estado de resultados a usar solo ventas_extraordinarias y
-- quita la vista, la tabla de productos especiales y los RPC nuevos.
begin;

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
  'left join v_ventas_especiales x on', 'left join ventas_extraordinarias x on', 2);
select pg_temp.fc_parche('public.admin_estado_resultados(uuid,integer,integer)',
  'from v_ventas_especiales x', 'from ventas_extraordinarias x', 1);
select pg_temp.fc_parche('public.admin_estado_resultados_periodo(uuid,text,integer,integer)',
  'from v_ventas_especiales x', 'from ventas_extraordinarias x', 1);

select pg_temp.fc_parche('public.fn_caja_registrar_salida(bigint,text,numeric,text,text,text,bigint)',
  'case when p_tipo = ''gasto'' then v_cat when p_tipo = ''retiro'' then (case when v_cat in (''compra_mercancia'',''deposito_banco'',''personal'') then v_cat else ''sin_clasificar'' end) end',
  'case when p_tipo = ''gasto'' then v_cat end', 1);

drop function if exists public.admin_dashboard_finanzas(uuid, date, numeric);
drop function if exists public.admin_clasificar_retiro(uuid, bigint, text);
drop function if exists public.admin_marcar_producto_especial(uuid, bigint, boolean, text);
drop view if exists public.v_ventas_especiales;
drop table if exists public.productos_pedido_especial;

commit;
notify pgrst, 'reload schema';
