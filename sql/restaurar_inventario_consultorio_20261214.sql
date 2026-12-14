-- Aplicado en Supabase el 2026-12-14 (migración restaurar_inventario_consultorio_20261214).
-- Restaura lo que regresó el respaldo (2026-12-14): reglas, plantillas 6-10 y 3 funciones del patch.

set lock_timeout = '5s';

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

