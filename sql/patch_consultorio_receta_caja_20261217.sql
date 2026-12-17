-- Consultorio ↔ caja: origen de receta y cliente de la consulta (2026-12-17)
--
-- Origen: revisión del 17-dic con datos del 14 al 16 de diciembre.
--
-- 1. admin_set_receta_origen_pedido solo aceptaba el nombre viejo 'medico_farmax'. El POS manda
--    'medico_farmacapital', la función lo rechazaba y la venta quedaba en 'no_aplica'. Desde el
--    1-nov ninguna venta quedó marcada como receta del médico. Ahora acepta los dos nombres y
--    guarda 'medico_farmax', que es el valor que ya cuentan los dos tableros.
--
-- 2. La consulta se cobra en caja antes de que la doctora cree la ficha del paciente (crear_cita
--    no crea clientes, a propósito). El cobro quedaba sin cliente y sin sus puntos: 7 de 8
--    consultas del 14 al 16. Nuevo trigger: cuando la cita recibe su cliente y ya estaba cobrada,
--    liga ese cliente al cobro y al cargo de la consulta y le da los puntos que cobrar_consulta
--    da (precio / 10). Solo si el cobro no tenía cliente, así que no da puntos dos veces.
--    cobrar_consulta no cambia.
--
-- No corrige las consultas ya cobradas. Para eso está la sección opcional al final.
--
-- Idempotente. Usa lock_timeout.

set lock_timeout = '5s';

-- ---------------------------------------------------------------------------------------------
-- 1. Origen de receta
-- ---------------------------------------------------------------------------------------------
create or replace function public.admin_set_receta_origen_pedido(p_session_token uuid, p_pedido_id bigint, p_receta_origen text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_actor  bigint;
  v_origen text;
begin
  v_actor := public.fn_require_empleado(p_session_token);

  v_origen := lower(trim(coalesce(p_receta_origen, '')));
  if v_origen = 'medico_farmacapital' then
    v_origen := 'medico_farmax';
  end if;

  if v_origen not in ('medico_farmax','medico_externo','no_aplica') then
    raise exception 'Valor de receta_origen inválido';
  end if;

  update public.pedidos
     set receta_origen = v_origen
   where id = p_pedido_id
     and created_at > now() - interval '24 hours';
  if not found then
    raise exception 'Pedido % no encontrado o fuera de ventana de 24 h', p_pedido_id;
  end if;

  return jsonb_build_object('success', true, 'receta_origen', v_origen);
end;
$function$;

-- ---------------------------------------------------------------------------------------------
-- 2. Cliente de la consulta cobrada antes de tener ficha
-- ---------------------------------------------------------------------------------------------
create or replace function public.fn_trg_cita_cliente_cobro_consulta()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_pedido bigint;
  v_puntos int;
begin
  if new.cliente_id is null or old.cliente_id is not null or new.pedido_consulta_id is null then
    return new;
  end if;

  update public.pedidos
     set cliente_id = new.cliente_id
   where id = new.pedido_consulta_id
     and cliente_id is null
  returning id into v_pedido;

  if v_pedido is null then
    return new;
  end if;

  update public.cita_cargos
     set cliente_id = new.cliente_id
   where cita_id = new.id
     and pedido_id = v_pedido
     and cliente_id is null;

  v_puntos := floor(coalesce(new.precio_consulta_cobrado, 0) / 10);
  if v_puntos > 0 then
    update public.clientes
       set puntos = coalesce(puntos, 0) + v_puntos
     where id = new.cliente_id;
  end if;

  return new;
end;
$function$;

drop trigger if exists trg_citas_cliente_cobro_consulta on public.citas;
create trigger trg_citas_cliente_cobro_consulta
  after update of cliente_id on public.citas
  for each row
  execute function public.fn_trg_cita_cliente_cobro_consulta();

-- ---------------------------------------------------------------------------------------------
-- OPCIONAL, correr aparte solo si se decide: liga las consultas ya cobradas sin cliente a la
-- ficha que la cita tiene hoy y da sus puntos. Primero ver cuáles son:
--
-- select c.id cita, c.cliente_id, c.pedido_consulta_id, c.precio_consulta_cobrado
--   from public.citas c join public.pedidos p on p.id = c.pedido_consulta_id
--  where c.cliente_id is not null and p.cliente_id is null;
--
-- Para aplicarlo:
--
-- begin;
-- with fix as (
--   update public.pedidos p set cliente_id = c.cliente_id
--     from public.citas c
--    where p.id = c.pedido_consulta_id and p.cliente_id is null and c.cliente_id is not null
--   returning c.id cita_id, c.cliente_id, p.id pedido_id, floor(coalesce(c.precio_consulta_cobrado, 0) / 10)::int puntos
-- ), cargos as (
--   update public.cita_cargos g set cliente_id = f.cliente_id
--     from fix f where g.cita_id = f.cita_id and g.pedido_id = f.pedido_id and g.cliente_id is null
--   returning g.id
-- )
-- update public.clientes cl set puntos = coalesce(cl.puntos, 0) + t.puntos
--   from (select cliente_id, sum(puntos) puntos from fix group by cliente_id) t
--  where cl.id = t.cliente_id and t.puntos > 0;
-- commit;
-- ---------------------------------------------------------------------------------------------
