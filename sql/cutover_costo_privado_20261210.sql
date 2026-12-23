-- =====================================================================
-- Costo privado (paso 2 de 2): retirar la lectura pública de productos.costo
-- y productos.costo_incluye_iva.
-- Fecha: 2026-12-10. Correr SOLO cuando el código que usa
-- empleado_costos_productos ya esté en producción (Vercel) y verificado.
--
-- No borra datos, ni columnas, ni filas, ni políticas. Solo cambia permisos:
--   antes: anon/authenticated leen toda la tabla (SELECT a nivel tabla)
--   después: anon/authenticated leen todas las columnas MENOS costo y
--            costo_incluye_iva. La política RLS (activo = true) no cambia.
-- Reverso exacto: rollback_costo_privado_20261210.sql (segundos).
--
-- Nota: una columna nueva que se agregue a productos después de esto no la
-- verá la llave pública hasta darle GRANT SELECT (columna) a anon, authenticated.
-- =====================================================================

begin;

-- Guardas: si algo no está como se planeó, se aborta sin cambiar nada.
do $$
declare
  v_esperadas text[] := array[
    'id','sku','nombre','categoria','precio','precio_marca','costo','stock',
    'stock_minimo','disponible','tipo','marca','descripcion','requiere_receta',
    'activo','created_at','descuento_pct','descuento_mxn','precio_similares',
    'precio_del_ahorro','fecha_actualizacion_precios','venta_unidad',
    'unidades_por_caja','precio_unidad','stock_unidades','codigo_barras',
    'sucursal_id','imagen_url','imagen_mobile_url','denominacion_generica',
    'denominacion_distintiva','concentracion','forma_farmaceutica',
    'ubicacion_texto','presentacion','principio_activo','pricing_rule_id',
    'markup_percentage','calculated_price','manual_price_override',
    'price_needs_review','price_updated_at','tasa_iva','costo_incluye_iva',
    'subcategoria','laboratorio','bajo_pedido','controlado','grupo_controlado',
    'visible_tienda','grupo_publico','variante_publica','vitrina_seccion',
    'vitrina_subseccion','updated_at','piezas_por_blister','precio_blister',
    'stock_blisters','busqueda_texto','no_resurtir','siempre_tener'];
  v_reales text[];
begin
  select array_agg(attname::text order by attnum) into v_reales
  from pg_attribute
  where attrelid = 'public.productos'::regclass and attnum > 0 and not attisdropped;

  if (select array_agg(x order by x) from unnest(v_reales) x)
     is distinct from (select array_agg(x order by x) from unnest(v_esperadas) x) then
    raise exception 'productos cambió de columnas desde 2026-12-10: revisar la lista antes de correr. Reales: %', v_reales;
  end if;

  if to_regprocedure('public.empleado_costos_productos(uuid, integer[])') is null then
    raise exception 'Falta public.empleado_costos_productos: correr primero patch_costo_privado_20261210.sql';
  end if;
end $$;

-- Quita el SELECT de tabla (y con él los permisos por columna de anon/authenticated).
revoke select on table public.productos from anon, authenticated;

-- Devuelve el SELECT de todas las columnas menos costo y costo_incluye_iva.
grant select (
  id, sku, nombre, categoria, precio, precio_marca, stock, stock_minimo,
  disponible, tipo, marca, descripcion, requiere_receta, activo, created_at,
  descuento_pct, descuento_mxn, precio_similares, precio_del_ahorro,
  fecha_actualizacion_precios, venta_unidad, unidades_por_caja, precio_unidad,
  stock_unidades, codigo_barras, sucursal_id, imagen_url, imagen_mobile_url,
  denominacion_generica, denominacion_distintiva, concentracion,
  forma_farmaceutica, ubicacion_texto, presentacion, principio_activo,
  pricing_rule_id, markup_percentage, calculated_price, manual_price_override,
  price_needs_review, price_updated_at, tasa_iva, subcategoria, laboratorio,
  bajo_pedido, controlado, grupo_controlado, visible_tienda, grupo_publico,
  variante_publica, vitrina_seccion, vitrina_subseccion, updated_at,
  piezas_por_blister, precio_blister, stock_blisters, busqueda_texto,
  no_resurtir, siempre_tener
) on table public.productos to anon, authenticated;

commit;

-- Verificación (debe decir false, false, true):
-- select has_column_privilege('anon', 'public.productos', 'costo', 'select'),
--        has_column_privilege('anon', 'public.productos', 'costo_incluye_iva', 'select'),
--        has_column_privilege('anon', 'public.productos', 'precio', 'select');
