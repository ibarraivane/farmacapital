-- =============================================================================
-- Promociones de mostrador por día (miércoles) — FarmaCapital / Farmacia Ventura
-- 2026-12-08
--
-- Qué hace:
--   * Tabla nueva `promos_pos_paquete`: "al llevar N cajas, el paquete cuesta $X".
--     Cubre los tres casos del cuaderno:
--       precio_fijo  → Gelubrin 2 por $55
--       nxm          → Loperamida 2x1 (lleva 2, paga 1)
--       segunda_pct  → Ketorolaco 2da al 50%
--   * El servidor decide si la promo aplica (día y fecha de México, vigencia,
--     producto, cantidad exacta del paquete, nunca bajo costo). El POS solo la
--     propone; si el precio no cuadra con la promo vigente, la venta se rechaza
--     igual que hoy ("Total mismatch").
--   * Solo modo caja, solo POS (p_tipo = 'pos'). La tienda en línea no se toca.
--   * Tope por ticket (default 1 paquete de cada promo por ticket).
--   * No se combina con descuento_pct del producto ni con precio especial por
--     caducidad: si el producto tiene cualquiera de esos, la promo no aplica.
--   * Cada venta con promo queda registrada en `pedido_promociones` (para medir).
--
-- Funciones tocadas (redefinidas): precio_caja_cobro_pos, fn_venta_pos_con_servicios.
-- create_sale_transaction_v2 NO se modifica.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Tablas
-- -----------------------------------------------------------------------------
create table if not exists public.promos_pos_paquete (
  id                      bigserial primary key,
  producto_id             bigint not null references public.productos(id),
  tipo                    text   not null check (tipo in ('precio_fijo', 'nxm', 'segunda_pct')),
  piezas                  integer not null check (piezas between 2 and 6),
  -- precio_fijo: precio del paquete ($). nxm: piezas que se pagan. segunda_pct: % de descuento a la 2da.
  valor                   numeric not null check (valor > 0),
  dia_semana              smallint not null default 3 check (dia_semana between 1 and 7), -- ISO: 1=lun … 3=mié … 7=dom
  fecha_inicio            date not null default (timezone('America/Mexico_City', now()))::date,
  fecha_fin               date,
  max_paquetes_por_ticket integer not null default 1 check (max_paquetes_por_ticket between 1 and 10),
  activa                  boolean not null default true,
  notas                   text,
  creado_por              bigint,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (fecha_fin is null or fecha_fin >= fecha_inicio),
  check (tipo <> 'nxm' or (valor = trunc(valor) and valor < piezas)),
  check (tipo <> 'segunda_pct' or (piezas = 2 and valor < 100))
);

create index if not exists promos_pos_paquete_prod_idx
  on public.promos_pos_paquete (producto_id) where activa;

create table if not exists public.pedido_promociones (
  id              bigserial primary key,
  pedido_id       bigint not null,
  promo_id        bigint not null references public.promos_pos_paquete(id),
  producto_id     bigint not null,
  piezas          integer not null,
  precio_paquete  numeric not null,
  precio_regular  numeric not null,
  ahorro          numeric generated always as (precio_regular - precio_paquete) stored,
  created_at      timestamptz not null default now()
);

create index if not exists pedido_promociones_pedido_idx on public.pedido_promociones (pedido_id);
create index if not exists pedido_promociones_promo_idx  on public.pedido_promociones (promo_id);

-- Solo se accede por RPC (security definer). Nada expuesto a anon/authenticated.
alter table public.promos_pos_paquete enable row level security;
alter table public.pedido_promociones enable row level security;
revoke all on public.promos_pos_paquete, public.pedido_promociones from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Helpers de cálculo
-- -----------------------------------------------------------------------------

-- Hoy en México (la fecha y el día los decide el servidor, nunca la terminal).
create or replace function public.fn_hoy_mx()
returns date
language sql
stable
as $$ select (timezone('America/Mexico_City', now()))::date $$;

-- Etiqueta para ticket / pantalla.
create or replace function public.fn_promo_pos_etiqueta(p_tipo text, p_piezas integer, p_valor numeric)
returns text
language sql
immutable
as $$
  select case p_tipo
    when 'precio_fijo' then format('%s por $%s', p_piezas, trim(to_char(p_valor, 'FM999990.##')))
    when 'nxm'         then format('%sx%s', p_piezas, p_valor::integer)
    when 'segunda_pct' then format('2da al %s%%', trim(to_char(p_valor, 'FM990.##')))
  end
$$;

-- Precio del paquete con el precio de lista actual (o null si no se puede expresar
-- exacto en centavos por pieza: el cobro valida unitario × cantidad al centavo).
create or replace function public.fn_promo_pos_precio_paquete(
  p_tipo text, p_piezas integer, p_valor numeric, p_precio_lista numeric
)
returns numeric
language plpgsql
immutable
as $$
declare
  v_paquete numeric;
begin
  if coalesce(p_precio_lista, 0) <= 0 or coalesce(p_piezas, 0) < 2 then
    return null;
  end if;
  v_paquete := case p_tipo
    when 'precio_fijo' then p_valor
    when 'nxm'         then p_precio_lista * p_valor
    when 'segunda_pct' then p_precio_lista + public.peso_publico(p_precio_lista * (100 - p_valor) / 100.0)
  end;
  if v_paquete is null or v_paquete <= 0 then
    return null;
  end if;
  v_paquete := round(v_paquete, 2);
  if round(v_paquete / p_piezas, 2) * p_piezas <> v_paquete then
    return null; -- p. ej. 3 por $50 (16.666…): no cuadra al centavo
  end if;
  return v_paquete;
end;
$$;

-- Promo vigente HOY para un producto, ya evaluada contra precio y costo actuales.
-- Devuelve null si no hay o si no aplica (bajo costo, no es descuento, producto con
-- descuento_pct o con precio especial por caducidad vigente).
create or replace function public.fn_promo_pos_vigente(
  p_producto_id bigint, p_hoy date default public.fn_hoy_mx()
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_pr     public.promos_pos_paquete%rowtype;
  v_lista  numeric;
  v_costo  numeric;
  v_desc   numeric;
  v_activo boolean;
  v_paq    numeric;
begin
  select * into v_pr
    from public.promos_pos_paquete pr
   where pr.producto_id = p_producto_id
     and pr.activa
     and pr.dia_semana = extract(isodow from p_hoy)::int
     and pr.fecha_inicio <= p_hoy
     and (pr.fecha_fin is null or pr.fecha_fin >= p_hoy)
   order by pr.id desc
   limit 1;
  if not found then
    return null;
  end if;

  select public.peso_publico(coalesce(p.precio, 0)), coalesce(p.costo, 0),
         coalesce(p.descuento_pct, 0), coalesce(p.activo, true)
    into v_lista, v_costo, v_desc, v_activo
    from public.productos p
   where p.id = p_producto_id;

  if not found or not v_activo or v_lista <= 0 or v_desc > 0 then
    return null;
  end if;

  -- No se combina con precio especial por caducidad.
  if exists (
    select 1 from public.lotes l
     where l.producto_id = p_producto_id
       and coalesce(l.activo, true)
       and coalesce(l.cantidad_actual, 0) > 0
       and (l.fecha_caducidad is null or l.fecha_caducidad >= p_hoy)
       and public.precio_especial_lote_vigente(l.id, p_hoy) is not null
  ) then
    return null;
  end if;

  v_paq := public.fn_promo_pos_precio_paquete(v_pr.tipo, v_pr.piezas, v_pr.valor, v_lista);
  if v_paq is null
     or v_paq >= v_lista * v_pr.piezas          -- tiene que ser descuento
     or v_costo <= 0                            -- sin costo confiable no hay promo
     or v_paq < v_costo * v_pr.piezas then      -- nunca bajo costo
    return null;
  end if;

  return jsonb_build_object(
    'promo_id', v_pr.id,
    'producto_id', p_producto_id,
    'tipo', v_pr.tipo,
    'etiqueta', public.fn_promo_pos_etiqueta(v_pr.tipo, v_pr.piezas, v_pr.valor),
    'piezas', v_pr.piezas,
    'precio_paquete', v_paq,
    'precio_unitario_promo', round(v_paq / v_pr.piezas, 2),
    'precio_regular', v_lista * v_pr.piezas,
    'max_paquetes_por_ticket', v_pr.max_paquetes_por_ticket
  );
end;
$$;

-- ¿Esta línea del carrito (caja) es un paquete de promo válido hoy? Devuelve la
-- promo (jsonb) o null. Regla: cantidad = piezas del paquete y
-- precio_unitario × cantidad = precio del paquete, al centavo.
create or replace function public.fn_promo_pos_linea(
  p_producto_id bigint, p_cantidad integer, p_precio_cliente numeric
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_pr jsonb;
begin
  if p_producto_id is null or p_cantidad is null or p_precio_cliente is null then
    return null;
  end if;
  v_pr := public.fn_promo_pos_vigente(p_producto_id);
  if v_pr is null
     or p_cantidad <> (v_pr->>'piezas')::int
     or round(p_precio_cliente * p_cantidad, 2) <> round((v_pr->>'precio_paquete')::numeric, 2) then
    return null;
  end if;
  return v_pr;
end;
$$;

revoke all on function public.fn_promo_pos_vigente(bigint, date) from public, anon, authenticated;
revoke all on function public.fn_promo_pos_linea(bigint, integer, numeric) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Precio de caja en POS: acepta el precio de paquete si la promo es vigente hoy.
--    (Idéntica a la actual + el bloque "Promo de paquete del día".)
-- -----------------------------------------------------------------------------
create or replace function public.precio_caja_cobro_pos(p_producto_id bigint, p_cantidad integer, p_precio_cliente numeric)
 returns numeric
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
declare
  v_pvp numeric := 0;
  v_catalog numeric;
  v_importe numeric;
  v_promo jsonb;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    return 0;
  end if;

  select coalesce(p.precio, 0) into v_pvp
  from public.productos p
  where p.id = p_producto_id;

  v_catalog := public.peso_publico(v_pvp);
  v_importe := public.importe_cajas_fefo(p_producto_id, p_cantidad);

  if p_precio_cliente is not null
     and round(p_precio_cliente * p_cantidad, 2) = round(v_importe, 2) then
    return v_importe / p_cantidad;
  end if;

  -- Promo de paquete del día (miércoles, etc.). Solo si cuadra exacto.
  v_promo := public.fn_promo_pos_linea(p_producto_id, p_cantidad, p_precio_cliente);
  if v_promo is not null then
    return (v_promo->>'precio_unitario_promo')::numeric;
  end if;

  return v_catalog;
end;
$function$;

-- -----------------------------------------------------------------------------
-- 4. Validación del ticket completo (tope por ticket) y registro
-- -----------------------------------------------------------------------------
create or replace function public.fn_promo_pos_validar_carrito(p_cart_items jsonb, p_tipo text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_item   jsonb;
  v_pid    bigint;
  v_qty    integer;
  v_precio numeric;
  v_modo   text;
  v_pr     jsonb;
  v_n      integer;
  v_cuenta jsonb := '{}'::jsonb;
  v_out    jsonb := '[]'::jsonb;
  v_nombre text;
begin
  if coalesce(p_tipo, '') <> 'pos' or p_cart_items is null or jsonb_typeof(p_cart_items) <> 'array' then
    return v_out;
  end if;

  for v_item in select value from jsonb_array_elements(p_cart_items)
  loop
    continue when nullif(v_item->>'cargo_id', '') is not null;
    v_modo := lower(coalesce(v_item->>'modo_venta', 'caja'));
    continue when v_modo <> 'caja';
    v_pid := nullif(coalesce(v_item->>'producto_id', v_item->>'product_id', v_item->>'id'), '')::bigint;
    v_qty := nullif(coalesce(v_item->>'cantidad', v_item->>'qty'), '')::integer;
    v_precio := nullif(coalesce(v_item->>'precio_unitario', v_item->>'unit_price', v_item->>'precio'), '')::numeric;

    v_pr := public.fn_promo_pos_linea(v_pid, v_qty, v_precio);
    continue when v_pr is null;

    v_n := coalesce((v_cuenta->>(v_pr->>'promo_id'))::int, 0) + 1;
    if v_n > (v_pr->>'max_paquetes_por_ticket')::int then
      select nombre into v_nombre from public.productos where id = v_pid;
      raise exception 'Promoción "%" de %: máximo % por ticket',
        v_pr->>'etiqueta', coalesce(v_nombre, v_pid::text), v_pr->>'max_paquetes_por_ticket';
    end if;
    v_cuenta := v_cuenta || jsonb_build_object(v_pr->>'promo_id', v_n);
    v_out := v_out || jsonb_build_array(v_pr);
  end loop;

  return v_out;
end;
$$;

create or replace function public.fn_promo_pos_registrar(p_pedido_id bigint, p_promos jsonb)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if p_pedido_id is null or p_promos is null or jsonb_array_length(p_promos) = 0 then
    return;
  end if;
  insert into public.pedido_promociones (pedido_id, promo_id, producto_id, piezas, precio_paquete, precio_regular)
  select p_pedido_id,
         (x->>'promo_id')::bigint,
         (x->>'producto_id')::bigint,
         (x->>'piezas')::int,
         (x->>'precio_paquete')::numeric,
         (x->>'precio_regular')::numeric
    from jsonb_array_elements(p_promos) x;
end;
$$;

revoke all on function public.fn_promo_pos_validar_carrito(jsonb, text) from public, anon, authenticated;
revoke all on function public.fn_promo_pos_registrar(bigint, jsonb) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 5. fn_venta_pos_con_servicios: idéntica a la actual + 3 cambios marcados [PROMO]
--    (validar tope por ticket al inicio; registrar promos en ambos caminos).
-- -----------------------------------------------------------------------------
create or replace function public.fn_venta_pos_con_servicios(p_user_id bigint, p_metodo_pago text, p_total numeric, p_cart_items jsonb, p_cliente_id bigint default null::bigint, p_tipo text default 'pos'::text, p_tipo_entrega text default null::text, p_direccion text default null::text)
 returns table(pedido_id bigint, success boolean)
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
declare
  v_item jsonb;
  v_pid bigint;
  v_qty integer;
  v_modo text;
  v_tipo text;
  v_prod jsonb := '[]'::jsonb;
  v_serv jsonb := '[]'::jsonb;
  v_carg jsonb := '[]'::jsonb;
  v_serv_total numeric := 0;
  v_cargo_total numeric := 0;
  v_precio numeric;
  v_costo numeric;
  v_activo boolean;
  v_nombre text;
  v_pedido_id bigint;
  v_ok boolean;
  v_item_id bigint;
  v_flag_prev text;
  v_cid bigint;
  v_cargo record;
  v_sp bigint;
  v_vistos bigint[] := array[]::bigint[];
  v_nombres text[] := array[]::text[];
  v_promos jsonb := '[]'::jsonb;  -- [PROMO]
begin
  if p_cart_items is null or jsonb_typeof(p_cart_items) <> 'array'
     or jsonb_array_length(p_cart_items) = 0 then
    raise exception 'cart_items debe ser un arreglo no vacio';
  end if;

  -- [PROMO] Tope por ticket y lista de paquetes a registrar.
  v_promos := public.fn_promo_pos_validar_carrito(p_cart_items, p_tipo);

  for v_item in select value from jsonb_array_elements(p_cart_items)
  loop
    if nullif(v_item->>'cargo_id', '') is not null then
      v_carg := v_carg || jsonb_build_array(v_item);
      continue;
    end if;
    v_pid := nullif(coalesce(
      v_item->>'producto_id', v_item->>'product_id', v_item->>'id'
    ), '')::bigint;
    v_tipo := null;
    if v_pid is not null then
      select p.tipo into v_tipo from public.productos p where p.id = v_pid;
    end if;
    if coalesce(v_tipo, '') = 'servicio' then
      v_serv := v_serv || jsonb_build_array(v_item);
    else
      v_prod := v_prod || jsonb_build_array(v_item);
    end if;
  end loop;

  if jsonb_array_length(v_serv) = 0 and jsonb_array_length(v_carg) = 0 then
    -- [PROMO] antes: return query select * from create_sale_transaction_v2(...)
    select t.pedido_id, t.success
      into v_pedido_id, v_ok
      from public.create_sale_transaction_v2(
        p_user_id, p_metodo_pago, p_total, p_cart_items,
        p_cliente_id, p_tipo, p_tipo_entrega, p_direccion
      ) t;
    perform public.fn_promo_pos_registrar(v_pedido_id, v_promos);
    return query select v_pedido_id, v_ok;
    return;
  end if;

  if coalesce(p_tipo, '') <> 'pos' then
    raise exception 'Los servicios de salud solo se cobran en mostrador (POS)';
  end if;
  if p_user_id is null then raise exception 'user_id es requerido'; end if;
  if p_metodo_pago is null or btrim(p_metodo_pago) = '' then
    raise exception 'metodo_pago es requerido';
  end if;
  if p_total is null or p_total < 0 then raise exception 'total invalido'; end if;

  for v_item in select value from jsonb_array_elements(v_serv)
  loop
    v_pid := nullif(coalesce(
      v_item->>'producto_id', v_item->>'product_id', v_item->>'id'
    ), '')::bigint;
    v_qty := nullif(coalesce(v_item->>'cantidad', v_item->>'qty'), '')::integer;
    v_modo := lower(coalesce(v_item->>'modo_venta', 'caja'));

    select public.peso_publico(coalesce(p.precio, 0)), coalesce(p.activo, true), p.nombre
      into v_precio, v_activo, v_nombre
      from public.productos p
     where p.id = v_pid;

    if v_qty is null or v_qty <= 0 then
      raise exception 'cantidad invalida para servicio %', v_nombre;
    end if;
    if v_modo <> 'caja' then
      raise exception 'El servicio % no se vende por unidad ni por blister', v_nombre;
    end if;
    if not v_activo then
      raise exception 'El servicio % está desactivado', v_nombre;
    end if;
    if coalesce(v_precio, 0) <= 0 then
      raise exception 'El servicio % no tiene precio', v_nombre;
    end if;

    v_serv_total := v_serv_total + v_precio * v_qty;
  end loop;

  -- Cargos del consultorio: precio y dueño validados en servidor.
  for v_item in select value from jsonb_array_elements(v_carg)
  loop
    v_cid := (v_item->>'cargo_id')::bigint;
    if v_cid = any(v_vistos) then
      raise exception 'El cargo % viene repetido en el ticket', v_cid;
    end if;
    v_vistos := array_append(v_vistos, v_cid);

    select * into v_cargo from public.cita_cargos where id = v_cid for update;
    if v_cargo.id is null or v_cargo.tipo <> 'procedimiento' then
      raise exception 'Cargo % no encontrado', v_cid;
    end if;
    if v_cargo.estado <> 'pendiente' then
      raise exception 'El cargo "%" ya no está pendiente', v_cargo.nombre;
    end if;
    if p_cliente_id is null or v_cargo.cliente_id is distinct from p_cliente_id then
      raise exception 'El cargo "%" es de otro paciente: identifica al paciente en el POS', v_cargo.nombre;
    end if;
    if coalesce(v_cargo.precio, 0) <= 0 then
      raise exception 'El cargo "%" no tiene precio', v_cargo.nombre;
    end if;

    v_cargo_total := v_cargo_total + v_cargo.precio;
    v_nombres := array_append(v_nombres, v_cargo.nombre);
  end loop;

  if jsonb_array_length(v_prod) > 0 then
    select t.pedido_id, t.success
      into v_pedido_id, v_ok
      from public.create_sale_transaction_v2(
        p_user_id, p_metodo_pago, round(p_total - v_serv_total - v_cargo_total, 2), v_prod,
        p_cliente_id, p_tipo, p_tipo_entrega, p_direccion
      ) t;
    if not coalesce(v_ok, false) or v_pedido_id is null then
      raise exception 'No se pudo crear la venta';
    end if;
  else
    if round(p_total, 2) <> round(v_serv_total + v_cargo_total, 2) then
      raise exception 'Total mismatch detected (esperado %, recibido %)',
        round(v_serv_total + v_cargo_total, 2), round(p_total, 2);
    end if;
    insert into public.pedidos (
      cliente_id, total, estado, tipo, tipo_entrega, metodo_pago, atendido_por, notas
    ) values (
      p_cliente_id, round(p_total, 2), 'completado', 'tienda_fisica',
      p_tipo_entrega, p_metodo_pago, p_user_id, null
    ) returning id into v_pedido_id;
  end if;

  v_flag_prev := coalesce(current_setting('app.fc_consumo_manual', true), '');
  perform set_config('app.fc_consumo_manual', '1', true);

  for v_item in select value from jsonb_array_elements(v_serv)
  loop
    v_pid := nullif(coalesce(
      v_item->>'producto_id', v_item->>'product_id', v_item->>'id'
    ), '')::bigint;
    v_qty := nullif(coalesce(v_item->>'cantidad', v_item->>'qty'), '')::integer;

    select public.peso_publico(coalesce(p.precio, 0)), greatest(coalesce(p.costo, 0), 0)
      into v_precio, v_costo
      from public.productos p
     where p.id = v_pid;

    insert into public.pedido_items (
      pedido_id, producto_id, cantidad, precio_unitario, lote_id
    ) values (
      v_pedido_id, v_pid, v_qty, v_precio, null
    ) returning id into v_item_id;

    insert into public.pedido_item_consumos (
      pedido_item_id, lote_id, modo, cantidad, costo_unitario, costo_origen
    ) values (
      v_item_id, null, 'caja', v_qty, v_costo, 'servicio'
    );
  end loop;

  -- Renglón del procedimiento: sin lote ni stock; el costo es el de los insumos
  -- (se descuentan del inventario aquí si la consulta aún no se había cerrado).
  for v_item in select value from jsonb_array_elements(v_carg)
  loop
    v_cid := (v_item->>'cargo_id')::bigint;
    select * into v_cargo from public.cita_cargos where id = v_cid;

    v_sp := public.fn_producto_servicio_procedimiento(v_cargo.procedimiento_id, v_cargo.nombre);
    v_costo := public.fn_cargo_cobrar(v_cid, v_pedido_id, p_user_id);

    insert into public.pedido_items (
      pedido_id, producto_id, cantidad, precio_unitario, lote_id
    ) values (
      v_pedido_id, v_sp, 1, v_cargo.precio, null
    ) returning id into v_item_id;

    insert into public.pedido_item_consumos (
      pedido_item_id, lote_id, modo, cantidad, costo_unitario, costo_origen
    ) values (
      v_item_id, null, 'caja', 1, v_costo, 'servicio'
    );
  end loop;

  perform set_config('app.fc_consumo_manual', v_flag_prev, true);

  update public.pedidos set total = round(p_total, 2) where id = v_pedido_id;

  if array_length(v_nombres, 1) > 0 then
    update public.pedidos
       set notas = btrim(coalesce(notas, '') || ' Consultorio: ' || array_to_string(v_nombres, ', '))
     where id = v_pedido_id;
  end if;

  perform public.fn_promo_pos_registrar(v_pedido_id, v_promos);  -- [PROMO]

  return query select v_pedido_id, true;
end;
$function$;

revoke all on function public.fn_venta_pos_con_servicios(bigint, text, numeric, jsonb, bigint, text, text, text) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. RPC para el POS (vendedor): promos que aplican HOY. Sin costo ni margen.
-- -----------------------------------------------------------------------------
create or replace function public.empleado_promos_pos_hoy(p_session_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_hoy date := public.fn_hoy_mx();
  v_out jsonb := '[]'::jsonb;
  v_pid bigint;
  v_pr  jsonb;
begin
  perform public.fn_require_empleado(p_session_token);
  for v_pid in
    select distinct pr.producto_id
      from public.promos_pos_paquete pr
     where pr.activa
       and pr.dia_semana = extract(isodow from v_hoy)::int
       and pr.fecha_inicio <= v_hoy
       and (pr.fecha_fin is null or pr.fecha_fin >= v_hoy)
  loop
    v_pr := public.fn_promo_pos_vigente(v_pid, v_hoy);
    if v_pr is not null then
      v_out := v_out || jsonb_build_array(v_pr);
    end if;
  end loop;
  return jsonb_build_object('fecha', v_hoy, 'promos', v_out);
end;
$$;

revoke all on function public.empleado_promos_pos_hoy(uuid) from public;
grant execute on function public.empleado_promos_pos_hoy(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. RPCs de admin
-- -----------------------------------------------------------------------------
create or replace function public.admin_listar_promos_pos(p_session_token uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_hoy date := public.fn_hoy_mx();
begin
  perform public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.activa desc, t.id desc)
    from (
      select pr.id, pr.producto_id, p.nombre as producto, pr.tipo, pr.piezas, pr.valor,
             pr.dia_semana, pr.fecha_inicio, pr.fecha_fin, pr.max_paquetes_por_ticket,
             pr.activa, pr.notas,
             public.fn_promo_pos_etiqueta(pr.tipo, pr.piezas, pr.valor) as etiqueta,
             public.peso_publico(coalesce(p.precio, 0)) * pr.piezas as precio_regular,
             public.fn_promo_pos_precio_paquete(pr.tipo, pr.piezas, pr.valor, public.peso_publico(coalesce(p.precio, 0))) as precio_paquete,
             coalesce(p.costo, 0) * pr.piezas as costo_paquete,
             p.stock,
             (public.fn_promo_pos_vigente(pr.producto_id, v_hoy)->>'promo_id')::bigint = pr.id as aplica_hoy,
             (select count(*) from public.pedido_promociones pp where pp.promo_id = pr.id) as usos,
             (select coalesce(sum(pp.ahorro), 0) from public.pedido_promociones pp where pp.promo_id = pr.id) as ahorro_total
        from public.promos_pos_paquete pr
        join public.productos p on p.id = pr.producto_id
    ) t
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_upsert_promo_pos(p_session_token uuid, p_id bigint, p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor  bigint;
  v_id     bigint;
  v_pid    bigint := nullif(p_payload->>'producto_id', '')::bigint;
  v_tipo   text   := p_payload->>'tipo';
  v_piezas integer := coalesce(nullif(p_payload->>'piezas', '')::int, 2);
  v_valor  numeric := nullif(p_payload->>'valor', '')::numeric;
  v_dia    smallint := coalesce(nullif(p_payload->>'dia_semana', '')::smallint, 3);
  v_ini    date := coalesce(nullif(p_payload->>'fecha_inicio', '')::date, public.fn_hoy_mx());
  v_fin    date := nullif(p_payload->>'fecha_fin', '')::date;
  v_max    integer := coalesce(nullif(p_payload->>'max_paquetes_por_ticket', '')::int, 1);
  v_activa boolean := coalesce((p_payload->>'activa')::boolean, true);
  v_lista  numeric;
  v_costo  numeric;
  v_nombre text;
  v_paq    numeric;
begin
  v_actor := public.fn_require_admin(p_session_token);

  if v_tipo = 'segunda_pct' then v_piezas := 2; end if;
  if v_pid is null or v_tipo is null or v_valor is null then
    raise exception 'Faltan producto, tipo o valor';
  end if;

  select public.peso_publico(coalesce(p.precio, 0)), coalesce(p.costo, 0), p.nombre
    into v_lista, v_costo, v_nombre
    from public.productos p where p.id = v_pid;
  if not found then raise exception 'Producto % no existe', v_pid; end if;
  if v_lista <= 0 then raise exception '% no tiene precio de venta', v_nombre; end if;
  if v_costo <= 0 then raise exception '% no tiene costo registrado: captura el costo antes de promocionarlo', v_nombre; end if;

  v_paq := public.fn_promo_pos_precio_paquete(v_tipo, v_piezas, v_valor, v_lista);
  if v_paq is null then
    raise exception 'El precio del paquete no se puede repartir exacto entre % piezas; ajusta el precio', v_piezas;
  end if;
  if v_paq >= v_lista * v_piezas then
    raise exception 'El paquete ($%) no es más barato que el precio normal ($%)', v_paq, v_lista * v_piezas;
  end if;
  if v_paq < v_costo * v_piezas then
    raise exception 'El paquete ($%) queda por debajo del costo ($%). No se permite vender bajo costo', v_paq, round(v_costo * v_piezas, 2);
  end if;

  if v_activa and exists (
    select 1 from public.promos_pos_paquete o
     where o.producto_id = v_pid and o.activa and o.dia_semana = v_dia
       and o.id is distinct from p_id
       and o.fecha_inicio <= coalesce(v_fin, 'infinity'::date)
       and coalesce(o.fecha_fin, 'infinity'::date) >= v_ini
  ) then
    raise exception '% ya tiene otra promoción activa ese día en esas fechas', v_nombre;
  end if;

  if p_id is null then
    insert into public.promos_pos_paquete
      (producto_id, tipo, piezas, valor, dia_semana, fecha_inicio, fecha_fin, max_paquetes_por_ticket, activa, notas, creado_por)
    values
      (v_pid, v_tipo, v_piezas, v_valor, v_dia, v_ini, v_fin, v_max, v_activa, nullif(p_payload->>'notas', ''), v_actor)
    returning id into v_id;
  else
    update public.promos_pos_paquete set
      producto_id = v_pid, tipo = v_tipo, piezas = v_piezas, valor = v_valor, dia_semana = v_dia,
      fecha_inicio = v_ini, fecha_fin = v_fin, max_paquetes_por_ticket = v_max, activa = v_activa,
      notas = nullif(p_payload->>'notas', ''), updated_at = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then raise exception 'Promoción % no encontrada', p_id; end if;
  end if;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
            'upsert_promo_pos', 'promos_pos_paquete', v_id::text,
            jsonb_build_object('producto_id', v_pid, 'tipo', v_tipo, 'piezas', v_piezas,
                               'valor', v_valor, 'precio_paquete', v_paq, 'dia_semana', v_dia));
  exception when others then null; end;

  return jsonb_build_object(
    'success', true, 'id', v_id,
    'etiqueta', public.fn_promo_pos_etiqueta(v_tipo, v_piezas, v_valor),
    'precio_paquete', v_paq,
    'precio_regular', v_lista * v_piezas,
    'margen_pct', round((v_paq - v_costo * v_piezas) / v_paq * 100, 1)
  );
end;
$$;

create or replace function public.admin_toggle_promo_pos(p_session_token uuid, p_id bigint, p_activa boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_pr public.promos_pos_paquete%rowtype;
begin
  perform public.fn_require_admin(p_session_token);
  select * into v_pr from public.promos_pos_paquete where id = p_id;
  if not found then raise exception 'Promoción % no encontrada', p_id; end if;
  if p_activa then
    -- Reusa las validaciones (costo, traslape) del upsert.
    return public.admin_upsert_promo_pos(p_session_token, p_id, jsonb_build_object(
      'producto_id', v_pr.producto_id, 'tipo', v_pr.tipo, 'piezas', v_pr.piezas, 'valor', v_pr.valor,
      'dia_semana', v_pr.dia_semana, 'fecha_inicio', v_pr.fecha_inicio, 'fecha_fin', v_pr.fecha_fin,
      'max_paquetes_por_ticket', v_pr.max_paquetes_por_ticket, 'activa', true, 'notas', v_pr.notas));
  end if;
  update public.promos_pos_paquete set activa = false, updated_at = now() where id = p_id;
  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.admin_listar_promos_pos(uuid) from public;
revoke all on function public.admin_upsert_promo_pos(uuid, bigint, jsonb) from public;
revoke all on function public.admin_toggle_promo_pos(uuid, bigint, boolean) from public;
grant execute on function public.admin_listar_promos_pos(uuid) to anon, authenticated;
grant execute on function public.admin_upsert_promo_pos(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.admin_toggle_promo_pos(uuid, bigint, boolean) to anon, authenticated;

commit;

-- =============================================================================
-- 8. (Recomendado, aparte) Cerrar llamadas directas a funciones internas de venta.
--    Hoy `create_sale_transaction_v2` y `create_sale_transaction(bigint,…)` se
--    pueden ejecutar con la llave pública (anon) pasando cualquier p_user_id, sin
--    sesión ni caja abierta. El frontend NO las llama (solo usa
--    create_sale_transaction_secure y empleado_cobrar_venta_pos), así que se
--    pueden cerrar. Esto también impide saltarse el tope de promos por ticket.
--    Correr por separado después de confirmar que nada más las usa.
-- =============================================================================
-- revoke execute on function public.create_sale_transaction_v2(bigint, text, numeric, jsonb, bigint, text, text, text) from public, anon, authenticated;
-- revoke execute on function public.create_sale_transaction(bigint, text, numeric, jsonb) from public, anon, authenticated;
