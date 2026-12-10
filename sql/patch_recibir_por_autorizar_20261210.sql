-- =============================================================================
-- Recibir → "Por autorizar" — FarmaCapital / Farmacia Ventura · 2026-12-10
--
-- Antes: al confirmar un renglón en Recibir se creaba el lote y el producto
-- entraba de inmediato a Inventario y POS.
-- Ahora: la vendedora (o el admin) captura igual, pero el renglón queda
-- `revision_estado = 'pendiente'` y NO crea lote. Un admin lo revisa en la
-- pestaña "Por autorizar" y al autorizarlo entra el stock (con cantidad,
-- caducidad, costo y precio de venta finales).
--
-- Tickets de esta semana (desde el lun 7 dic) que YA entraron a inventario
-- también aparecen para revisarse: corregir ajusta su lote; rechazar retira
-- las piezas que queden de ese lote.
--
-- Funciones existentes que se tocan (reemplazo puntual, el resto queda igual):
--   recepcion_entrar_stock_item   candado: no crea lote si el renglón está pendiente
--   recepcion_confirmar_item      ya no exige lote si el renglón está pendiente
--   recepcion_cerrar              no crea lotes de renglones pendientes
--   recepcion_reparar_stock_huerfanos  ignora pendientes
--   fc_recepcion_json             agrega revision_estado / revision_motivo
--   recepcion_historial           cuenta por autorizar / rechazados; no suma rechazados
-- Nuevas: admin_recepcion_por_autorizar, admin_recepcion_por_autorizar_conteo,
--         admin_recepcion_autorizar_item, admin_recepcion_rechazar_item
-- =============================================================================

begin;

-- Reemplazo puntual dentro de una función: falla si el texto no aparece
-- exactamente las veces esperadas (así no se aplica a una versión distinta).
create or replace function pg_temp.fc_parche(p_fn regprocedure, p_old text, p_new text, p_veces int default 1)
returns void language plpgsql as $$
declare
  d text := pg_get_functiondef(p_fn);
  n int := (length(d) - length(replace(d, p_old, ''))) / greatest(length(p_old), 1);
begin
  if position(p_new in d) > 0 and p_new <> p_old then
    raise notice 'parche % ya aplicado, se omite', p_fn;
    return;
  end if;
  if n <> p_veces then
    raise exception 'parche %: se esperaba el texto % vez/veces y aparece %', p_fn, p_veces, n;
  end if;
  execute replace(d, p_old, p_new);
end $$;

-- -----------------------------------------------------------------------------
-- 1. Columnas
-- -----------------------------------------------------------------------------
alter table public.recepcion_items
  add column if not exists revision_estado text,
  add column if not exists revision_motivo text,
  add column if not exists revisado_por bigint,
  add column if not exists revisado_at timestamptz,
  add column if not exists cantidad_capturada integer,
  add column if not exists caducidad_capturada date,
  add column if not exists costo_capturado numeric,
  add column if not exists costo_antes numeric,
  add column if not exists precio_antes numeric,
  add column if not exists precio_publicado numeric;

-- Lo anterior queda como autorizado (ya estaba en inventario), salvo:
--   · los tickets de esta semana (desde lun 7 dic) → se revisan;
--   · renglones de borradores abiertos que aún no tienen lote → flujo nuevo.
update public.recepcion_items i
   set revision_estado = case
     when r.created_at >= (date '2026-12-07')::timestamp at time zone 'America/Mexico_City' then 'pendiente'
     when i.lote_id is null and r.estado = 'borrador' then 'pendiente'
     else 'autorizado'
   end
  from public.recepciones r
 where r.id = i.recepcion_id
   and i.revision_estado is null;

alter table public.recepcion_items alter column revision_estado set default 'pendiente';
update public.recepcion_items set revision_estado = 'pendiente' where revision_estado is null;
alter table public.recepcion_items alter column revision_estado set not null;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'recepcion_items_revision_estado_chk') then
    alter table public.recepcion_items add constraint recepcion_items_revision_estado_chk
      check (revision_estado in ('pendiente', 'autorizado', 'rechazado'));
  end if;
end $$;
create index if not exists recepcion_items_por_autorizar_idx
  on public.recepcion_items (recepcion_id) where revision_estado = 'pendiente';

-- -----------------------------------------------------------------------------
-- 2. Candado: ningún camino de Recibir crea lote para un renglón pendiente,
--    salvo la autorización del admin (bandera de transacción).
-- -----------------------------------------------------------------------------
select pg_temp.fc_parche(
  'public.recepcion_entrar_stock_item(bigint,integer,text,bigint)'::regprocedure,
  'if v_item.fecha_caducidad is null then',
  'if v_item.revision_estado = ''pendiente'' and v_item.lote_id is null
     and coalesce(current_setting(''app.fc_autorizando_recepcion'', true), '''') <> ''1'' then
    return null; -- Por autorizar: entra al inventario cuando el admin lo autorice.
  end if;

  if v_item.fecha_caducidad is null then'
);

select pg_temp.fc_parche(
  'public.recepcion_confirmar_item(uuid,bigint,date,integer,numeric)'::regprocedure,
  'if not coalesce(v_pendiente, false) and v_lote_id is null then',
  'if not coalesce(v_pendiente, false) and v_lote_id is null
     and (select revision_estado from public.recepcion_items where id = p_item_id) <> ''pendiente'' then'
);

select pg_temp.fc_parche(
  'public.recepcion_cerrar(uuid,bigint)'::regprocedure,
  '      and i.lote_id is null
    order by i.id
  loop
    if v_item.fecha_caducidad is null then',
  '      and i.lote_id is null
      and i.revision_estado <> ''pendiente''
    order by i.id
  loop
    if v_item.fecha_caducidad is null then'
);

select pg_temp.fc_parche(
  'public.recepcion_reparar_stock_huerfanos(uuid)'::regprocedure,
  '      and i.lote_id is null
      and i.cantidad > 0',
  '      and i.lote_id is null
      and i.revision_estado <> ''pendiente''
      and i.cantidad > 0'
);

select pg_temp.fc_parche(
  'public.fc_recepcion_json(bigint)'::regprocedure,
  '''lote_id'', i.lote_id,',
  '''lote_id'', i.lote_id,
        ''revision_estado'', i.revision_estado,
        ''revision_motivo'', i.revision_motivo,'
);

select pg_temp.fc_parche(
  'public.recepcion_historial(uuid,integer)'::regprocedure,
  'AND i.costo_estimado > 0',
  'AND i.costo_estimado > 0
        AND i.revision_estado <> ''rechazado''',
  3
);
select pg_temp.fc_parche(
  'public.recepcion_historial(uuid,integer)'::regprocedure,
  'coalesce(sum(i.cantidad * i.costo_estimado), 0)::numeric(12,2) AS importe',
  'coalesce(sum(i.cantidad * i.costo_estimado), 0)::numeric(12,2) AS importe,
      count(i.id) filter (where i.revision_estado = ''pendiente'')::int AS por_autorizar'
);

-- -----------------------------------------------------------------------------
-- 3. Lista para el admin
-- -----------------------------------------------------------------------------
create or replace function public.admin_recepcion_por_autorizar(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  perform public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(t order by (t->>'creado_at') )
    from (
      select jsonb_build_object(
        'id', r.id,
        'proveedor', r.proveedor,
        'folio', r.folio,
        'fecha', r.fecha,
        'estado', r.estado,
        'total_ticket', r.total_ticket,
        'creado_at', r.created_at,
        'cerrado_en', r.cerrado_en,
        'capturo', (select u.nombre from public.usuarios u where u.id = r.capturado_por),
        'items', (
          select coalesce(jsonb_agg(jsonb_build_object(
            'id', i.id,
            'producto_id', i.producto_id,
            'codigo', i.codigo_escaneado,
            'nombre', coalesce(p.nombre, i.nombre_snapshot, i.codigo_escaneado),
            'cantidad', i.cantidad,
            'fecha_caducidad', i.fecha_caducidad,
            'costo', i.costo_estimado,
            'pendiente_alta', i.pendiente_alta,
            'en_inventario', i.lote_id is not null,
            'revision_estado', i.revision_estado,
            'revision_motivo', i.revision_motivo,
            'revisado_at', i.revisado_at,
            'revisado_por', (select u.nombre from public.usuarios u where u.id = i.revisado_por),
            'precio_antes', i.precio_antes,
            'precio_publicado', i.precio_publicado,
            'producto', case when p.id is null then null else jsonb_build_object(
              'id', p.id, 'nombre', p.nombre, 'presentacion', p.presentacion, 'tipo', p.tipo,
              'categoria', p.categoria, 'precio', p.precio, 'costo', p.costo,
              'unidades_por_caja', p.unidades_por_caja, 'principio_activo', p.principio_activo,
              'concentracion', p.concentracion, 'forma_farmaceutica', p.forma_farmaceutica,
              'marca', p.marca, 'laboratorio', p.laboratorio, 'requiere_receta', p.requiere_receta) end,
            -- Compra anterior: el lote más reciente del producto que no es de este renglón.
            'costo_compra_anterior', (
              select l.costo_unitario from public.lotes l
               where l.producto_id = i.producto_id
                 and l.id is distinct from i.lote_id
                 and coalesce(l.costo_unitario, 0) > 0
                 and l.created_at < coalesce(i.created_at, now())
                 and coalesce(l.numero_lote, '') not like 'SYNC-%'
               order by l.created_at desc, l.id desc limit 1),
            -- Cantidad usual: promedio de las últimas 5 compras de ese producto.
            'cantidad_usual', (
              select round(avg(x.cantidad), 1) from (
                select i2.cantidad from public.recepcion_items i2
                 where i2.producto_id = i.producto_id and i2.id <> i.id
                   and i2.confirmado and i2.revision_estado <> 'rechazado'
                 order by i2.id desc limit 5) x)
          ) order by i.revision_estado <> 'pendiente', i.id), '[]'::jsonb)
          from public.recepcion_items i
          left join public.productos p on p.id = i.producto_id
          where i.recepcion_id = r.id and i.confirmado
        )
      ) t
      from public.recepciones r
      where r.estado <> 'borrador'
        and exists (select 1 from public.recepcion_items i
                     where i.recepcion_id = r.id and i.confirmado and i.revision_estado = 'pendiente')
    ) s(t)
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_recepcion_por_autorizar_conteo(p_session_token uuid)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  perform public.fn_require_admin(p_session_token);
  return (
    select count(*)::int
      from public.recepcion_items i
      join public.recepciones r on r.id = i.recepcion_id
     where r.estado <> 'borrador' and i.confirmado and i.revision_estado = 'pendiente');
end;
$$;

-- -----------------------------------------------------------------------------
-- 4. Autorizar un renglón (con correcciones opcionales)
--    p_cambios: { cantidad, fecha_caducidad (YYYY-MM-DD), costo, precio }
-- -----------------------------------------------------------------------------
create or replace function public.admin_recepcion_autorizar_item(p_session_token uuid, p_item_id bigint, p_cambios jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor   bigint;
  v_item    public.recepcion_items%rowtype;
  v_rec     public.recepciones%rowtype;
  v_qty     integer;
  v_cad     date;
  v_costo   numeric;
  v_precio  numeric;
  v_precio_antes numeric;
  v_costo_antes  numeric;
  v_delta   integer;
  v_lote    bigint;
  v_flag    text;
  c         jsonb := coalesce(p_cambios, '{}'::jsonb);
begin
  v_actor := public.fn_require_admin(p_session_token);

  select * into v_item from public.recepcion_items where id = p_item_id for update;
  if not found then raise exception 'Renglón no existe'; end if;
  select * into v_rec from public.recepciones where id = v_item.recepcion_id;
  if v_item.revision_estado <> 'pendiente' then
    raise exception 'Este renglón ya fue %', v_item.revision_estado;
  end if;
  if not v_item.confirmado then raise exception 'El renglón no está confirmado en Recibir'; end if;
  if v_rec.estado = 'borrador' then
    raise exception 'La vendedora todavía no termina este ticket (sigue en captura)';
  end if;
  if v_item.pendiente_alta or v_item.producto_id is null then
    raise exception 'Este código no está en catálogo. Da de alta el producto primero.';
  end if;

  v_qty   := coalesce(nullif(c->>'cantidad', '')::int, v_item.cantidad);
  v_cad   := coalesce(nullif(c->>'fecha_caducidad', '')::date, v_item.fecha_caducidad);
  v_costo := coalesce(nullif(c->>'costo', '')::numeric, v_item.costo_estimado);
  v_precio := nullif(c->>'precio', '')::numeric;
  if v_qty is null or v_qty <= 0 then raise exception 'Cantidad inválida'; end if;
  if v_cad is null then raise exception 'Falta la caducidad'; end if;
  if v_costo is not null and v_costo < 0 then raise exception 'Costo inválido'; end if;
  if v_precio is not null and v_precio <= 0 then raise exception 'Precio inválido'; end if;

  select precio, costo into v_precio_antes, v_costo_antes from public.productos where id = v_item.producto_id for update;

  -- Lo que capturó la vendedora queda guardado aunque el admin corrija.
  update public.recepcion_items
     set cantidad_capturada  = coalesce(cantidad_capturada, cantidad),
         caducidad_capturada = coalesce(caducidad_capturada, fecha_caducidad),
         costo_capturado     = coalesce(costo_capturado, costo_estimado)
   where id = p_item_id;

  v_flag := coalesce(current_setting('app.fc_autorizando_recepcion', true), '');
  perform set_config('app.fc_autorizando_recepcion', '1', true);

  if v_item.lote_id is null then
    -- Flujo nuevo: el stock entra ahora.
    update public.recepcion_items
       set cantidad = v_qty, fecha_caducidad = v_cad, costo_estimado = v_costo
     where id = p_item_id;
    v_lote := public.recepcion_entrar_stock_item(p_item_id, v_qty, v_rec.proveedor, v_actor);
    if v_lote is null then raise exception 'No se pudo crear el lote'; end if;
  else
    -- Ya estaba en inventario (tickets de esta semana): se ajusta su lote.
    v_delta := v_qty - v_item.cantidad;
    update public.lotes
       set fecha_caducidad = v_cad,
           costo_unitario  = coalesce(v_costo, costo_unitario)
     where id = v_item.lote_id;
    if v_delta > 0 then
      perform public.recepcion_entrar_stock_item(p_item_id, v_delta, v_rec.proveedor, v_actor);
    elsif v_delta < 0 then
      update public.lotes
         set cantidad_actual = greatest(0, coalesce(cantidad_actual, 0) + v_delta),
             activo = greatest(0, coalesce(cantidad_actual, 0) + v_delta) > 0
       where id = v_item.lote_id;
      insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
      values (v_item.producto_id, 'salida', -v_delta,
              format('Ajuste al autorizar Recibir (ticket %s)', coalesce(v_rec.folio, v_rec.id::text)), v_actor::integer);
    end if;
    update public.recepcion_items
       set cantidad = v_qty, fecha_caducidad = v_cad, costo_estimado = v_costo
     where id = p_item_id;
  end if;

  perform set_config('app.fc_autorizando_recepcion', v_flag, true);

  if v_costo is not null and v_costo > 0 then
    update public.productos set costo = v_costo where id = v_item.producto_id;
  end if;
  update public.productos p
     set stock = coalesce((select sum(l.cantidad_actual) from public.lotes l
                            where l.producto_id = p.id and coalesce(l.activo, true)), 0)
   where p.id = v_item.producto_id;

  -- Precio de venta final: mismas reglas que editar la ficha.
  if v_precio is not null and round(v_precio, 2) <> round(coalesce(v_precio_antes, 0), 2) then
    perform public.admin_editar_producto(p_session_token, v_item.producto_id, jsonb_build_object('precio', v_precio));
  end if;

  update public.recepcion_items
     set revision_estado  = 'autorizado',
         revisado_por     = v_actor,
         revisado_at      = now(),
         costo_antes      = v_costo_antes,
         precio_antes     = v_precio_antes,
         precio_publicado = coalesce(v_precio, v_precio_antes)
   where id = p_item_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
            'recepcion_autorizar_item', 'recepcion_items', p_item_id::text,
            jsonb_build_object('recepcion_id', v_item.recepcion_id, 'producto_id', v_item.producto_id,
              'ya_en_inventario', v_item.lote_id is not null,
              'capturado', jsonb_build_object('cantidad', v_item.cantidad, 'caducidad', v_item.fecha_caducidad, 'costo', v_item.costo_estimado),
              'autorizado', jsonb_build_object('cantidad', v_qty, 'caducidad', v_cad, 'costo', v_costo),
              'precio_antes', v_precio_antes, 'precio_nuevo', v_precio));
  exception when others then null; end;

  return jsonb_build_object(
    'success', true, 'item_id', p_item_id, 'producto_id', v_item.producto_id,
    'precio', coalesce(v_precio, v_precio_antes),
    'pendientes_ticket', (select count(*) from public.recepcion_items
                           where recepcion_id = v_item.recepcion_id and confirmado and revision_estado = 'pendiente'));
end;
$$;

-- -----------------------------------------------------------------------------
-- 5. Rechazar un renglón (con motivo). Si ya estaba en inventario, se retiran
--    las piezas que queden de su lote (lo ya vendido no se puede retirar).
-- -----------------------------------------------------------------------------
create or replace function public.admin_recepcion_rechazar_item(p_session_token uuid, p_item_id bigint, p_motivo text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_actor  bigint;
  v_item   public.recepcion_items%rowtype;
  v_rec    public.recepciones%rowtype;
  v_actual integer;
  v_quitar integer := 0;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if btrim(coalesce(p_motivo, '')) = '' then
    raise exception 'Escribe el motivo del rechazo (lo ve la vendedora)';
  end if;

  select * into v_item from public.recepcion_items where id = p_item_id for update;
  if not found then raise exception 'Renglón no existe'; end if;
  select * into v_rec from public.recepciones where id = v_item.recepcion_id;
  if v_item.revision_estado <> 'pendiente' then
    raise exception 'Este renglón ya fue %', v_item.revision_estado;
  end if;

  if v_item.lote_id is not null then
    select coalesce(cantidad_actual, 0) into v_actual from public.lotes where id = v_item.lote_id for update;
    v_quitar := least(coalesce(v_actual, 0), v_item.cantidad);
    if v_quitar > 0 then
      update public.lotes
         set cantidad_actual = cantidad_actual - v_quitar,
             activo = (cantidad_actual - v_quitar) > 0
       where id = v_item.lote_id;
      insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
      values (v_item.producto_id, 'salida', v_quitar,
              format('Rechazado al autorizar Recibir (ticket %s): %s', coalesce(v_rec.folio, v_rec.id::text), btrim(p_motivo)),
              v_actor::integer);
      update public.productos p
         set stock = coalesce((select sum(l.cantidad_actual) from public.lotes l
                                where l.producto_id = p.id and coalesce(l.activo, true)), 0)
       where p.id = v_item.producto_id;
    end if;
  end if;

  update public.recepcion_items
     set revision_estado = 'rechazado',
         revision_motivo = btrim(p_motivo),
         revisado_por    = v_actor,
         revisado_at     = now()
   where id = p_item_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
            'recepcion_rechazar_item', 'recepcion_items', p_item_id::text,
            jsonb_build_object('recepcion_id', v_item.recepcion_id, 'producto_id', v_item.producto_id,
                               'motivo', btrim(p_motivo), 'piezas_retiradas', v_quitar,
                               'ya_vendidas', case when v_item.lote_id is null then 0 else v_item.cantidad - v_quitar end));
  exception when others then null; end;

  return jsonb_build_object(
    'success', true, 'item_id', p_item_id,
    'piezas_retiradas', v_quitar,
    'ya_vendidas', case when v_item.lote_id is null then 0 else v_item.cantidad - v_quitar end,
    'pendientes_ticket', (select count(*) from public.recepcion_items
                           where recepcion_id = v_item.recepcion_id and confirmado and revision_estado = 'pendiente'));
end;
$$;

revoke all on function public.admin_recepcion_por_autorizar(uuid) from public;
revoke all on function public.admin_recepcion_por_autorizar_conteo(uuid) from public;
revoke all on function public.admin_recepcion_autorizar_item(uuid, bigint, jsonb) from public;
revoke all on function public.admin_recepcion_rechazar_item(uuid, bigint, text) from public;
grant execute on function public.admin_recepcion_por_autorizar(uuid) to anon, authenticated;
grant execute on function public.admin_recepcion_por_autorizar_conteo(uuid) to anon, authenticated;
grant execute on function public.admin_recepcion_autorizar_item(uuid, bigint, jsonb) to anon, authenticated;
grant execute on function public.admin_recepcion_rechazar_item(uuid, bigint, text) to anon, authenticated;

notify pgrst, 'reload schema';

commit;
