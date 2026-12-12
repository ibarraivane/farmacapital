-- =====================================================================
-- Reverso exacto de cutover_costo_privado_20261210.sql
-- Deja los permisos de public.productos para anon/authenticated como
-- estaban el 2026-12-10 antes del cambio:
--   - SELECT a nivel tabla (lee todo, costo incluido)
--   - los mismos permisos por columna que ya existían (57 columnas)
-- No toca datos. La función empleado_costos_productos se queda (no estorba).
-- =====================================================================

begin;

revoke select on table public.productos from anon, authenticated;

grant select on table public.productos to anon, authenticated;

grant select (
  id, sku, nombre, categoria, precio, precio_marca, stock, stock_minimo,
  disponible, tipo, marca, descripcion, requiere_receta, activo, created_at,
  descuento_pct, descuento_mxn, precio_similares, precio_del_ahorro,
  fecha_actualizacion_precios, venta_unidad, unidades_por_caja, precio_unidad,
  stock_unidades, codigo_barras, sucursal_id, imagen_url, imagen_mobile_url,
  denominacion_generica, denominacion_distintiva, concentracion,
  forma_farmaceutica, ubicacion_texto, presentacion, principio_activo,
  pricing_rule_id, markup_percentage, calculated_price, manual_price_override,
  price_needs_review, price_updated_at, tasa_iva, costo_incluye_iva,
  subcategoria, laboratorio, bajo_pedido, controlado, grupo_controlado,
  visible_tienda, grupo_publico, variante_publica, vitrina_seccion,
  vitrina_subseccion, updated_at, piezas_por_blister, precio_blister,
  stock_blisters
) on table public.productos to anon, authenticated;

commit;

-- Verificación (debe decir true):
-- select has_column_privilege('anon', 'public.productos', 'costo', 'select');
