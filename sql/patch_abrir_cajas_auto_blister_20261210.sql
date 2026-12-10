-- =====================================================================
-- Cajas abiertas: se abren solas al vender blister o pieza · 10-dic-2026
--
-- Antes:
--   · Blister: si no había blisters sueltos, la venta fallaba
--     («stock_blisters insuficiente») y había que tocar «Abrir caja».
--     36 productos tenían 0 blisters sueltos con cajas cerradas.
--   · Pieza de un producto con blister: abría la caja completa directo a
--     piezas (p. ej. +100 piezas, 0 blisters) → ya no se podía vender un
--     blister entero aunque físicamente hubiera 9.
-- Ahora (jerarquía caja → blisters → piezas):
--   · Venta por blister sin blisters sueltos → abre la siguiente caja
--     (FEFO) y suma sus blisters.
--   · Venta por pieza de producto con blister → abre un blister (+piezas
--     por blister); si no hay blisters sueltos, abre caja → blisters.
--   · Productos sin blister: igual que antes (caja → piezas).
--   · Normalización: en productos con blister, las piezas sueltas que
--     completan blisters enteros vuelven a contarse como blisters
--     (97 piezas, 10 por blister → 9 blisters + 7 piezas). El total de
--     piezas no cambia.
-- =====================================================================

-- Blisters que da una caja (0 si el producto no se vende por blister).
create or replace function public.fn_blisters_de_caja(p_producto_id bigint)
returns integer
language sql
stable
security definer
set search_path to 'public','pg_temp'
as $$
  select case
    when not coalesce(p.venta_unidad, false) then 0
    when public.es_empaque_toallas_sin_blister(p.nombre, p.marca, p.presentacion, p.forma_farmaceutica, p.categoria) then 0
    when public.es_caja_dos_tamanos(coalesce(p.nombre, ''), coalesce(p.presentacion, ''))
         and coalesce(p.piezas_por_blister, 0) >= 1 and coalesce(p.precio_blister, 0) > 0
      then coalesce(p.piezas_por_blister, 0)
    else public.blisters_por_caja(greatest(coalesce(p.unidades_por_caja, 1), 1), coalesce(p.piezas_por_blister, 0))
  end
  from public.productos p where p.id = p_producto_id
$$;

create or replace function public.fn_cajas_cerradas_vendibles(p_producto_id bigint)
returns integer
language sql
stable
security definer
set search_path to 'public','pg_temp'
as $$
  select coalesce(sum(l.cantidad_actual), 0)::integer
    from public.lotes l
   where l.producto_id = p_producto_id
     and coalesce(l.activo, true) = true
     and coalesce(l.cantidad_actual, 0) > 0
     and (l.fecha_caducidad is null or l.fecha_caducidad >= current_date)
$$;

create or replace function public.fn_blisters_disponibles(p_producto_id bigint)
returns integer
language plpgsql
stable
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_bpc int := coalesce(public.fn_blisters_de_caja(p_producto_id), 0);
  v_blist int;
begin
  select coalesce(stock_blisters, 0) into v_blist from public.productos where id = p_producto_id;
  if v_bpc < 1 then
    return coalesce(v_blist, 0);
  end if;
  return coalesce(v_blist, 0) + public.fn_cajas_cerradas_vendibles(p_producto_id) * v_bpc;
end;
$$;

-- Abre una caja (FEFO) y la convierte en blisters. Devuelve el lote abierto.
create or replace function public.fn_abrir_una_caja_a_blisters(p_producto_id bigint, p_user_id bigint, p_motivo text)
returns bigint
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_lote bigint;
  v_disp int;
  v_bpc  int := coalesce(public.fn_blisters_de_caja(p_producto_id), 0);
  v_dos  boolean;
  v_upc  int;
begin
  if v_bpc < 1 then
    raise exception 'producto % no se vende por blister', p_producto_id;
  end if;
  select f.lote_id, f.cantidad_disponible into v_lote, v_disp from public.get_lote_fefo(p_producto_id) f;
  if v_lote is null or coalesce(v_disp, 0) < 1 then
    if not exists (select 1 from public.lotes l where l.producto_id = p_producto_id) then
      perform public.fn_ensure_lote_stock_vendible(p_producto_id);
      select f.lote_id, f.cantidad_disponible into v_lote, v_disp from public.get_lote_fefo(p_producto_id) f;
    end if;
  end if;
  if v_lote is null or coalesce(v_disp, 0) < 1 then
    return null;
  end if;

  update public.lotes
     set cantidad_actual = greatest(0, coalesce(cantidad_actual, 0) - 1),
         activo = case when greatest(0, coalesce(cantidad_actual, 0) - 1) <= 0 then false else activo end
   where id = v_lote;

  select public.es_caja_dos_tamanos(coalesce(nombre, ''), coalesce(presentacion, '')),
         greatest(coalesce(unidades_por_caja, 1), 1)
    into v_dos, v_upc
    from public.productos where id = p_producto_id;

  update public.productos
     set stock_blisters = coalesce(stock_blisters, 0) + v_bpc,
         stock_unidades = case when v_dos then coalesce(stock_unidades, 0) + v_upc else stock_unidades end
   where id = p_producto_id;

  insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
  values (p_producto_id, 'ajuste', 1, coalesce(p_motivo, format('Abrir caja automática (+%s blisters)', v_bpc)), p_user_id);

  return v_lote;
end;
$$;

-- Venta por blister: abre cajas hasta cubrir la cantidad.
create or replace function public.fn_abrir_cajas_para_blisters(p_producto_id bigint, p_cantidad integer, p_user_id bigint)
returns table(stock_blisters integer, lote_id bigint)
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_blist   int;
  v_inicial int;
  v_lote    bigint;
  v_primero bigint;
  v_n       int := 0;
begin
  select coalesce(p.stock_blisters, 0) into v_blist from public.productos p where p.id = p_producto_id for update;
  if not found then
    raise exception 'producto % no existe', p_producto_id;
  end if;
  v_inicial := v_blist;
  while v_blist < p_cantidad loop
    v_lote := public.fn_abrir_una_caja_a_blisters(p_producto_id, p_user_id,
      'Abrir caja automática para venta por blister');
    if v_lote is null then
      raise exception 'stock_blisters insuficiente para producto % (stock %, solicitado %)',
        p_producto_id, v_blist, p_cantidad;
    end if;
    v_primero := coalesce(v_primero, v_lote);
    select coalesce(p.stock_blisters, 0) into v_blist from public.productos p where p.id = p_producto_id;
    v_n := v_n + 1;
    if v_n > 200 then
      raise exception 'stock_blisters insuficiente para producto %', p_producto_id;
    end if;
  end loop;
  return query select v_blist, case when v_inicial = 0 then v_primero else null::bigint end;
end;
$$;

-- Productos con blister: también se puede sacar pieza (abriendo blister).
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

select pg_temp.fc_parche('public.fn_puede_abrir_caja_para_piezas(bigint)',
  $o$  if not found or not v_venta or v_upc < 2 then
    return false;
  end if;$o$,
  $n$  if not found or not v_venta or v_upc < 2 then
    return false;
  end if;

  -- Caja con blisters: siempre se puede sacar pieza abriendo un blister.
  if coalesce(public.fn_blisters_de_caja(p_producto_id), 0) >= 2
     and not public.es_caja_dos_tamanos(
       (select coalesce(nombre, '') from public.productos where id = p_producto_id),
       v_pres) then
    return true;
  end if;$n$);

create or replace function public.fn_piezas_sueltas_disponibles(p_producto_id bigint)
returns integer
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  v_sueltas integer;
  v_upc integer;
  v_ppb integer;
  v_blist integer;
  v_cajas integer;
  v_bpc integer;
  v_dos boolean;
begin
  select coalesce(p.stock_unidades, 0), greatest(coalesce(p.unidades_por_caja, 1), 1),
         coalesce(p.piezas_por_blister, 0), coalesce(p.stock_blisters, 0),
         public.es_caja_dos_tamanos(coalesce(p.nombre, ''), coalesce(p.presentacion, ''))
    into v_sueltas, v_upc, v_ppb, v_blist, v_dos
    from public.productos p where p.id = p_producto_id;
  if not found then
    return 0;
  end if;
  if not public.fn_puede_abrir_caja_para_piezas(p_producto_id) then
    return v_sueltas;
  end if;
  v_cajas := public.fn_cajas_cerradas_vendibles(p_producto_id);
  v_bpc := coalesce(public.fn_blisters_de_caja(p_producto_id), 0);
  if v_bpc >= 2 and not v_dos and v_ppb >= 1 then
    -- piezas sueltas + blisters sueltos + cajas cerradas (todo en piezas)
    return v_sueltas + v_blist * v_ppb + greatest(v_cajas, 0) * v_upc;
  end if;
  return v_sueltas + (greatest(v_cajas, 0) * v_upc);
end;
$$;

-- Venta por pieza: blister primero (si el producto tiene blister), luego caja.
create or replace function public.fn_abrir_cajas_para_piezas(p_producto_id bigint, p_cantidad integer, p_user_id bigint)
returns table(stock_unidades integer, lote_id bigint)
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_sueltas integer;
  v_inicial integer;
  v_upc integer;
  v_lote bigint;
  v_disp integer;
  v_primero bigint := null;
  v_abiertas integer := 0;
  v_sync boolean := false;
  v_hay_lotes boolean;
  v_ppb integer;
  v_chicos integer;
  v_dos boolean;
  v_bpc integer;
  v_blist integer;
begin
  if p_producto_id is null then
    raise exception 'producto_id requerido';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'cantidad invalida para producto %', p_producto_id;
  end if;

  select coalesce(p.stock_unidades, 0), greatest(coalesce(p.unidades_por_caja, 1), 1),
         coalesce(p.piezas_por_blister, 0), coalesce(p.stock_blisters, 0),
         public.es_caja_dos_tamanos(coalesce(p.nombre, ''), coalesce(p.presentacion, ''))
    into v_sueltas, v_upc, v_ppb, v_chicos, v_dos
    from public.productos p
   where p.id = p_producto_id
   for update;
  if not found then
    raise exception 'producto % no existe', p_producto_id;
  end if;

  v_inicial := v_sueltas;
  v_bpc := coalesce(public.fn_blisters_de_caja(p_producto_id), 0);

  if v_sueltas >= p_cantidad or not public.fn_puede_abrir_caja_para_piezas(p_producto_id) then
    if v_sueltas < p_cantidad then
      raise exception 'piezas sueltas insuficientes para producto % (faltan %)',
        p_producto_id, p_cantidad - v_sueltas;
    end if;
    return query select v_sueltas, null::bigint;
    return;
  end if;

  -- Producto con blister: caja → blisters → piezas.
  if v_bpc >= 2 and not v_dos and v_ppb >= 1 then
    while v_sueltas < p_cantidad loop
      select coalesce(p.stock_blisters, 0) into v_blist from public.productos p where p.id = p_producto_id;
      if v_blist <= 0 then
        v_lote := public.fn_abrir_una_caja_a_blisters(p_producto_id, p_user_id,
          format('Abrir caja automática para venta por pieza (+%s blisters)', v_bpc));
        if v_lote is null then
          raise exception 'piezas sueltas insuficientes para producto % (faltan %)',
            p_producto_id, p_cantidad - v_sueltas;
        end if;
        v_primero := coalesce(v_primero, v_lote);
        continue;
      end if;
      v_sueltas := v_sueltas + v_ppb;
      update public.productos
         set stock_blisters = v_blist - 1, stock_unidades = v_sueltas
       where id = p_producto_id;
      insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
      values (p_producto_id, 'ajuste', 1, format('Abrir blister automático para venta por pieza (+%s)', v_ppb), p_user_id);
      v_abiertas := v_abiertas + 1;
      if v_abiertas > 500 then
        raise exception 'piezas sueltas insuficientes para producto % (faltan %)',
          p_producto_id, p_cantidad - v_sueltas;
      end if;
    end loop;
    return query select v_sueltas, case when v_inicial = 0 then v_primero else null::bigint end;
    return;
  end if;

  -- Sin blister (o caja de dos tamaños): caja → piezas, como antes.
  while v_sueltas < p_cantidad loop
    select f.lote_id, f.cantidad_disponible into v_lote, v_disp from public.get_lote_fefo(p_producto_id) f;
    if not found or coalesce(v_disp, 0) < 1 then
      if not v_sync then
        select exists(select 1 from public.lotes l where l.producto_id = p_producto_id) into v_hay_lotes;
        if not v_hay_lotes then
          perform public.fn_ensure_lote_stock_vendible(p_producto_id);
        end if;
        v_sync := true;
        continue;
      end if;
      raise exception 'piezas sueltas insuficientes para producto % (faltan %)',
        p_producto_id, p_cantidad - v_sueltas;
    end if;

    update public.lotes
       set cantidad_actual = greatest(0, coalesce(cantidad_actual, 0) - 1),
           activo = case when greatest(0, coalesce(cantidad_actual, 0) - 1) <= 0 then false else activo end
     where id = v_lote;

    v_sueltas := v_sueltas + v_upc;
    if v_dos and v_ppb >= 1 then
      v_chicos := v_chicos + v_ppb;
    end if;

    update public.productos
       set stock_unidades = v_sueltas,
           stock_blisters = case when v_dos and v_ppb >= 1 then v_chicos else stock_blisters end
     where id = p_producto_id;

    insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
    values (p_producto_id, 'ajuste', 1,
      case when v_dos and v_ppb >= 1 then format('Abrir caja para venta por tamaño (+%s grandes, +%s chicos)', v_upc, v_ppb)
           else format('Abrir caja automática para venta por pieza (+%s)', v_upc) end,
      p_user_id);

    v_primero := coalesce(v_primero, v_lote);
    v_abiertas := v_abiertas + 1;
    if v_abiertas > 200 then
      raise exception 'piezas sueltas insuficientes para producto % (faltan %)',
        p_producto_id, p_cantidad - v_sueltas;
    end if;
  end loop;

  return query select v_sueltas, case when v_inicial = 0 then v_primero else null::bigint end;
end;
$$;

-- Venta: el blister también abre caja sola.
select pg_temp.fc_parche('public.create_sale_transaction_v2(bigint,text,numeric,jsonb,bigint,text,text,text)',
  $o$    elsif v_modo_venta = 'blister' then
      if coalesce(v_stock_blisters_actual, 0) < v_cantidad then
        raise exception 'stock_blisters insuficiente para producto % (stock %, solicitado %)',
          v_producto_id, coalesce(v_stock_blisters_actual, 0), v_cantidad;
      end if;$o$,
  $n$    elsif v_modo_venta = 'blister' then
      v_piezas_ya := coalesce((v_piezas_comprometidas ->> ('b' || v_producto_id::text))::integer, 0);
      if coalesce(public.fn_blisters_disponibles(v_producto_id), 0) < v_piezas_ya + v_cantidad then
        raise exception 'stock_blisters insuficiente para producto % (stock %, solicitado %)',
          v_producto_id, coalesce(public.fn_blisters_disponibles(v_producto_id), 0), v_piezas_ya + v_cantidad;
      end if;
      v_piezas_comprometidas := v_piezas_comprometidas
        || jsonb_build_object('b' || v_producto_id::text, v_piezas_ya + v_cantidad);$n$);

select pg_temp.fc_parche('public.create_sale_transaction_v2(bigint,text,numeric,jsonb,bigint,text,text,text)',
  $o$    elsif v_modo_venta = 'blister' then
      v_stock_blisters_nuevo := v_stock_blisters_actual - v_cantidad;$o$,
  $n$    elsif v_modo_venta = 'blister' then
      v_lote_pieza := null;
      if coalesce(v_stock_blisters_actual, 0) < v_cantidad then
        select a.stock_blisters, a.lote_id
          into v_stock_blisters_actual, v_lote_pieza
        from public.fn_abrir_cajas_para_blisters(v_producto_id, v_cantidad, p_user_id) a;
      end if;
      v_stock_blisters_nuevo := v_stock_blisters_actual - v_cantidad;$n$);

select pg_temp.fc_parche('public.create_sale_transaction_v2(bigint,text,numeric,jsonb,bigint,text,text,text)',
  $o$      insert into public.pedido_items (
        pedido_id, producto_id, cantidad, precio_unitario, lote_id
      ) values (
        v_pedido_id, v_producto_id, v_cantidad, v_db_precio, null
      );$o$,
  $n$      insert into public.pedido_items (
        pedido_id, producto_id, cantidad, precio_unitario, lote_id
      ) values (
        v_pedido_id, v_producto_id, v_cantidad, v_db_precio, v_lote_pieza
      );$n$);

-- Normalización: piezas sueltas que completan blisters → blisters.
with cambios as (
  select p.id, p.stock_unidades as antes_u, p.stock_blisters as antes_b,
         coalesce(p.piezas_por_blister, 0) as ppb
    from public.productos p
   where coalesce(public.fn_blisters_de_caja(p.id), 0) >= 2
     and not public.es_caja_dos_tamanos(coalesce(p.nombre, ''), coalesce(p.presentacion, ''))
     and coalesce(p.piezas_por_blister, 0) >= 2
     and coalesce(p.stock_unidades, 0) >= coalesce(p.piezas_por_blister, 0)
), upd as (
  update public.productos p
     set stock_blisters = coalesce(p.stock_blisters, 0) + c.antes_u / c.ppb,
         stock_unidades = c.antes_u % c.ppb
    from cambios c
   where p.id = c.id
  returning p.id, c.antes_u, c.antes_b, p.stock_unidades, p.stock_blisters, c.ppb
)
insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
select u.id, 'ajuste', 0,
       format('Reacomodo: %s piezas sueltas → %s blisters de %s + %s piezas (mismo total)',
              u.antes_u, u.stock_blisters - coalesce(u.antes_b, 0), u.ppb, u.stock_unidades),
       2
  from upd u;

notify pgrst, 'reload schema';
