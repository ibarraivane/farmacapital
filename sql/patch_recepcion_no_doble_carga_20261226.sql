-- Recibir: un ticket confirmado no vuelve a sumar stock si se reabre.
-- Tampoco se da de alta un EAN que solo cambia en un dígito respecto de otro ya activo.
-- Pegar en Supabase → SQL Editor → Run.

begin;

create table if not exists public.recepcion_stock_aplicado (
  recepcion_id bigint not null references public.recepciones(id),
  producto_id bigint not null references public.productos(id),
  numero_lote text not null default '',
  cantidad integer not null check (cantidad >= 0),
  lote_id bigint,
  updated_at timestamptz not null default now(),
  primary key (recepcion_id, producto_id, numero_lote)
);

alter table public.recepcion_stock_aplicado enable row level security;
revoke all on table public.recepcion_stock_aplicado from public, anon, authenticated;

insert into public.recepcion_stock_aplicado (recepcion_id, producto_id, numero_lote, cantidad, lote_id)
select i.recepcion_id,
       i.producto_id,
       coalesce(nullif(btrim(i.numero_lote), ''), ''),
       sum(i.cantidad)::integer,
       min(i.lote_id)
from public.recepcion_items i
where i.lote_id is not null
  and i.producto_id is not null
  and i.confirmado
  and i.cantidad > 0
group by i.recepcion_id, i.producto_id, coalesce(nullif(btrim(i.numero_lote), ''), '')
on conflict (recepcion_id, producto_id, numero_lote) do nothing;

create or replace function public.fc_ean_un_digito(p_a text, p_b text)
returns boolean
language sql
immutable
parallel safe
as $fc$
  with n as (
    select
      regexp_replace(coalesce(p_a, ''), '\D', '', 'g') as a,
      regexp_replace(coalesce(p_b, ''), '\D', '', 'g') as b
  )
  select
    length(n.a) = length(n.b)
    and length(n.a) >= 8
    and n.a <> n.b
    and (
      select count(*)
      from generate_series(1, length(n.a)) as g(i)
      where substr(n.a, g.i, 1) <> substr(n.b, g.i, 1)
    ) = 1
  from n;
$fc$;

create or replace function public.fc_recepcion_bloquear_reabrir()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $fc$
begin
  if old.estado = 'confirmada' and new.estado = 'borrador' then
    raise exception 'Este ticket ya entró a inventario. Reabrirlo volvería a sumar el stock.';
  end if;
  return new;
end;
$fc$;

drop trigger if exists trg_recepcion_bloquear_reabrir on public.recepciones;
create trigger trg_recepcion_bloquear_reabrir
before update of estado on public.recepciones
for each row
execute function public.fc_recepcion_bloquear_reabrir();

create or replace function public.recepcion_entrar_stock_item(p_item_id bigint, p_cantidad integer, p_proveedor text, p_user_id bigint)
returns bigint
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fc$
declare
  v_item public.recepcion_items%rowtype;
  v_lote_id bigint;
  v_numero text;
  v_folio text;
  v_producto_id bigint;
  v_ya integer;
  v_delta integer;
  v_lote_aplicado bigint;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    return null;
  end if;

  select * into v_item from public.recepcion_items where id = p_item_id for update;
  if not found then raise exception 'renglon no existe'; end if;

  if v_item.pendiente_alta or v_item.producto_id is null then
    v_producto_id := public.fc_buscar_producto_escaneo(v_item.codigo_escaneado);
    if v_producto_id is null then
      return v_item.lote_id;
    end if;
    update public.recepcion_items
    set producto_id = v_producto_id, pendiente_alta = false
    where id = p_item_id;
    select * into v_item from public.recepcion_items where id = p_item_id;
  end if;

  if v_item.revision_estado = 'pendiente' and v_item.lote_id is null
     and coalesce(current_setting('app.fc_autorizando_recepcion', true), '') <> '1' then
    return null;
  end if;

  if v_item.fecha_caducidad is null then
    raise exception 'Caducidad requerida (MMAA de la caja)';
  end if;

  select folio into v_folio from public.recepciones where id = v_item.recepcion_id;
  v_numero := coalesce(
    nullif(btrim(v_item.numero_lote), ''),
    'RX-' || coalesce(nullif(btrim(v_folio), ''), to_char(now(), 'YYYYMMDD'))
      || '-' || v_item.id::text
  );

  -- Reabrir y volver a confirmar no suma otra vez: solo entra lo que falte.
  if v_item.lote_id is null then
    select a.cantidad, a.lote_id
      into v_ya, v_lote_aplicado
    from public.recepcion_stock_aplicado a
    where a.recepcion_id = v_item.recepcion_id
      and a.producto_id = v_item.producto_id
      and a.numero_lote = v_numero;

    if v_lote_aplicado is not null then
      v_delta := greatest(p_cantidad - coalesce(v_ya, 0), 0);
      update public.recepcion_items
      set lote_id = v_lote_aplicado, numero_lote = v_numero
      where id = p_item_id;

      if v_delta > 0 then
        update public.lotes
        set cantidad_actual = coalesce(cantidad_actual, 0) + v_delta,
            activo = true
        where id = v_lote_aplicado;

        insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
        values (
          v_item.producto_id, 'entrada', v_delta,
          format('Recepcion de mercancia (lote %s)', v_numero),
          p_user_id::integer
        );

        update public.recepcion_stock_aplicado
        set cantidad = coalesce(v_ya, 0) + v_delta,
            updated_at = now()
        where recepcion_id = v_item.recepcion_id
          and producto_id = v_item.producto_id
          and numero_lote = v_numero;
      end if;

      update public.productos p
      set stock = coalesce((
        select sum(l.cantidad_actual) from public.lotes l
        where l.producto_id = p.id and coalesce(l.activo, true)
      ), 0)
      where p.id = v_item.producto_id;

      return v_lote_aplicado;
    end if;
  end if;

  if v_item.lote_id is not null then
    update public.lotes
    set
      cantidad_actual = coalesce(cantidad_actual, 0) + p_cantidad,
      activo = true,
      fecha_caducidad = coalesce(fecha_caducidad, v_item.fecha_caducidad),
      costo_unitario = coalesce(v_item.costo_estimado, costo_unitario)
    where id = v_item.lote_id;

    if v_item.costo_estimado is not null and v_item.costo_estimado > 0 then
      update public.productos
      set costo = v_item.costo_estimado
      where id = v_item.producto_id;
    end if;

    insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
    values (
      v_item.producto_id, 'entrada', p_cantidad,
      format('Recibir confirmado (lote %s)', coalesce(v_item.numero_lote, v_item.lote_id::text)),
      p_user_id::integer
    );

    insert into public.recepcion_stock_aplicado (recepcion_id, producto_id, numero_lote, cantidad, lote_id)
    values (
      v_item.recepcion_id,
      v_item.producto_id,
      coalesce(nullif(btrim(v_item.numero_lote), ''), v_numero),
      p_cantidad,
      v_item.lote_id
    )
    on conflict (recepcion_id, producto_id, numero_lote) do update
    set cantidad = public.recepcion_stock_aplicado.cantidad + excluded.cantidad,
        lote_id = excluded.lote_id,
        updated_at = now();

    update public.productos p
    set stock = coalesce((
      select sum(l.cantidad_actual) from public.lotes l
      where l.producto_id = p.id and coalesce(l.activo, true)
    ), 0),
        bajo_pedido = false
    where p.id = v_item.producto_id;

    return v_item.lote_id;
  end if;

  select lote_id into v_lote_id
  from public.receive_merchandise_lote(
    v_item.producto_id, p_cantidad, v_numero,
    v_item.fecha_caducidad, v_item.costo_estimado, p_proveedor, p_user_id
  );

  if v_lote_id is null then
    raise exception
      'No se pudo crear el lote en anaquel para % (producto %). Revisa receive_merchandise_lote.',
      coalesce(v_item.codigo_escaneado, '?'),
      v_item.producto_id;
  end if;

  update public.recepcion_items
  set lote_id = v_lote_id, numero_lote = v_numero
  where id = p_item_id;

  insert into public.recepcion_stock_aplicado (recepcion_id, producto_id, numero_lote, cantidad, lote_id)
  values (v_item.recepcion_id, v_item.producto_id, v_numero, p_cantidad, v_lote_id)
  on conflict (recepcion_id, producto_id, numero_lote) do update
  set cantidad = public.recepcion_stock_aplicado.cantidad + excluded.cantidad,
      lote_id = excluded.lote_id,
      updated_at = now();

  update public.productos p
  set stock = coalesce((
    select sum(l.cantidad_actual) from public.lotes l
    where l.producto_id = p.id and coalesce(l.activo, true)
  ), 0),
      bajo_pedido = false
  where p.id = v_item.producto_id;

  return v_lote_id;
end;
$fc$;

create or replace function public.recepcion_cerrar(p_session_token uuid, p_recepcion_id bigint)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fc$
declare
  v_user bigint;
  v_rec public.recepciones%rowtype;
  v_item record;
  v_subtotal numeric := 0;
  v_pendientes int := 0;
  v_mapeados int := 0;
  v_anaquel_sin_cad int := 0;
  v_gris_sin_cad int := 0;
  v_estado text;
  v_diff numeric;
begin
  v_user := public.fn_require_empleado(p_session_token);

  select * into v_rec from public.recepciones where id = p_recepcion_id for update;
  if not found then raise exception 'recepcion no existe'; end if;
  if v_rec.estado <> 'borrador' then raise exception 'esta recepcion ya esta cerrada'; end if;

  for v_item in
    select i.*
    from public.recepcion_items i
    where i.recepcion_id = p_recepcion_id
      and i.confirmado
      and not i.pendiente_alta
      and i.producto_id is not null
      and i.fecha_caducidad is not null
      and i.lote_id is null
    order by i.id
  loop
    perform public.recepcion_entrar_stock_item(
      v_item.id, v_item.cantidad, v_rec.proveedor, v_user
    );
  end loop;

  select
    count(*) filter (where confirmado and not pendiente_alta),
    count(*) filter (where pendiente_alta),
    count(*) filter (where lote_id is not null and fecha_caducidad is null),
    count(*) filter (where not confirmado and not pendiente_alta),
    coalesce(sum(cantidad * coalesce(costo_estimado, 0)) filter (where confirmado), 0)
  into v_mapeados, v_pendientes, v_anaquel_sin_cad, v_gris_sin_cad, v_subtotal
  from public.recepcion_items
  where recepcion_id = p_recepcion_id;

  if v_anaquel_sin_cad > 0 then
    raise exception 'Faltan % caducidad(es) de producto que ya está en anaquel. Escanea y teclea MMAA.', v_anaquel_sin_cad;
  end if;
  if v_mapeados = 0 then
    raise exception 'Confirma al menos un renglón con caducidad (pistola + MMAA).';
  end if;

  -- Mismo camino que la pistola: si el ticket ya sumó este lote, no lo vuelve a sumar.
  for v_item in
    select i.*
    from public.recepcion_items i
    where i.recepcion_id = p_recepcion_id
      and i.confirmado
      and not i.pendiente_alta
      and i.producto_id is not null
      and i.lote_id is null
      and i.revision_estado <> 'pendiente'
    order by i.id
  loop
    if v_item.fecha_caducidad is null then
      raise exception 'Falta caducidad en un renglón confirmado';
    end if;
    perform public.recepcion_entrar_stock_item(
      v_item.id, v_item.cantidad, v_rec.proveedor, v_user
    );
  end loop;

  v_diff := case
    when v_rec.total_ticket is null then 0
    else round(v_subtotal - v_rec.total_ticket, 2)
  end;

  if v_gris_sin_cad > 0 then
    update public.recepciones
    set
      subtotal_estimado = round(v_subtotal, 2),
      diferencia = v_diff,
      capturado_por = coalesce(capturado_por, v_user),
      updated_at = now()
    where id = p_recepcion_id;
    return public.fc_recepcion_json(p_recepcion_id);
  end if;

  if v_pendientes > 0 then
    v_estado := 'pendiente_alta';
  else
    v_estado := 'confirmada';
  end if;

  update public.recepciones
  set
    estado = v_estado,
    subtotal_estimado = round(v_subtotal, 2),
    diferencia = v_diff,
    capturado_por = coalesce(capturado_por, v_user),
    cerrado_en = now(),
    updated_at = now()
  where id = p_recepcion_id;

  return public.fc_recepcion_json(p_recepcion_id);
end;
$fc$;

create or replace function public.recepcion_agregar_item(p_session_token uuid, p_recepcion_id bigint, p_codigo text, p_cantidad integer, p_fecha_caducidad date default null, p_costo numeric default null)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fc$
declare
  v_user bigint;
  v_estado text;
  v_proveedor text;
  v_codigo text;
  v_producto_id bigint;
  v_nombre text;
  v_costo numeric;
  v_item_id bigint;
  v_pendiente boolean := false;
  v_gray public.recepcion_items%rowtype;
  v_existente boolean := false;
  v_cerca_nombre text;
  v_cerca_ean text;
begin
  v_user := public.fn_require_empleado(p_session_token);
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'cantidad invalida';
  end if;

  select estado, proveedor into v_estado, v_proveedor
  from public.recepciones where id = p_recepcion_id for update;
  if not found then raise exception 'recepcion no existe'; end if;
  if v_estado not in ('borrador', 'pendiente_alta', 'pendiente_caducidad') then
    raise exception 'Este ticket ya se cerró. Si faltan caducidades, hay que reabrirlo.';
  end if;

  v_codigo := btrim(coalesce(p_codigo, ''));
  if v_codigo = '' then raise exception 'codigo requerido'; end if;

  v_producto_id := public.fc_buscar_producto_escaneo(v_codigo);

  if v_producto_id is null and v_codigo ~ '^[0-9]{8,14}$' then
    select p.nombre, p.codigo_barras
      into v_cerca_nombre, v_cerca_ean
    from public.productos p
    where coalesce(p.activo, true)
      and public.fc_ean_un_digito(v_codigo, p.codigo_barras)
    order by p.id
    limit 1;
    if v_cerca_ean is not null then
      raise exception 'El código % no está en catálogo y se parece a % (%). No se da de alta otro producto. Revisa la caja.',
        v_codigo, v_cerca_nombre, v_cerca_ean;
    end if;
  end if;

  select * into v_gray
  from public.recepcion_items i
  where i.recepcion_id = p_recepcion_id
    and not i.confirmado
    and (
      (v_producto_id is not null and i.producto_id = v_producto_id)
      or public.fc_match_codigo_barras(v_codigo, i.codigo_escaneado)
      or upper(btrim(coalesce(i.codigo_escaneado, ''))) = upper(v_codigo)
    )
  order by i.id
  limit 1;

  if found then
    if p_fecha_caducidad is null then
      raise exception 'Caducidad requerida (MMAA de la caja)';
    end if;
    return public.recepcion_confirmar_item(
      p_session_token, v_gray.id, p_fecha_caducidad, p_cantidad, p_costo
    );
  end if;

  if v_producto_id is not null then
    select nombre, costo into v_nombre, v_costo
    from public.productos where id = v_producto_id;
  else
    if v_codigo ~ '^[0-9]{8,}$' then
      v_pendiente := true;
      v_nombre := 'Pendiente de alta';
    else
      raise exception 'Producto no encontrado. Escanea el codigo de barras de la caja.';
    end if;
  end if;

  if p_costo is not null and p_costo > 0 then
    v_costo := p_costo;
  end if;

  if v_pendiente then
    select id into v_item_id
    from public.recepcion_items
    where recepcion_id = p_recepcion_id
      and pendiente_alta
      and codigo_escaneado = v_codigo
      and fecha_caducidad is not distinct from p_fecha_caducidad
      and costo_estimado is not distinct from v_costo
    limit 1;
  else
    select id into v_item_id
    from public.recepcion_items
    where recepcion_id = p_recepcion_id
      and not pendiente_alta
      and producto_id = v_producto_id
      and confirmado
      and fecha_caducidad is not distinct from p_fecha_caducidad
      and costo_estimado is not distinct from v_costo
    limit 1;
  end if;

  v_existente := (v_item_id is not null);

  if v_existente then
    update public.recepcion_items
    set cantidad = cantidad + p_cantidad, confirmado = true, origen = coalesce(origen, 'pistola')
    where id = v_item_id;
  else
    insert into public.recepcion_items (
      recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
      cantidad, fecha_caducidad, costo_estimado, pendiente_alta,
      origen, confirmado
    ) values (
      p_recepcion_id, v_producto_id, v_codigo, v_nombre,
      p_cantidad, p_fecha_caducidad, v_costo, v_pendiente,
      'pistola', true
    )
    returning id into v_item_id;
  end if;

  if not v_pendiente and p_fecha_caducidad is not null then
    perform public.recepcion_entrar_stock_item(v_item_id, p_cantidad, v_proveedor, v_user);
  end if;

  update public.recepciones set updated_at = now() where id = p_recepcion_id;
  return public.fc_recepcion_json(p_recepcion_id);
end;
$fc$;

revoke all on function public.recepcion_entrar_stock_item(bigint, integer, text, bigint) from public;
revoke all on function public.recepcion_cerrar(uuid, bigint) from public;
revoke all on function public.recepcion_agregar_item(uuid, bigint, text, integer, date, numeric) from public;
grant execute on function public.recepcion_cerrar(uuid, bigint) to anon, authenticated, service_role;
grant execute on function public.recepcion_agregar_item(uuid, bigint, text, integer, date, numeric) to anon, authenticated, service_role;
grant execute on function public.recepcion_entrar_stock_item(bigint, integer, text, bigint) to service_role;
grant execute on function public.fc_ean_un_digito(text, text) to anon, authenticated, service_role;

commit;
