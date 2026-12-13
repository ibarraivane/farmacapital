-- =============================================================================
-- Caja falsa en cobro POS: cobrar precio de pieza, no el PVP de “caja”
-- 2026-12-13
--
-- Qué pasaba:
--   El POS trata vendas/chupones/potes como “caja falsa”: en mostrador se cobra
--   el precio_unidad (ej. Venda 7.5 cm colores = $20) y el stock vive en lotes
--   (modo caja). Tras #565 el carrito ya mostraba $20, pero
--   precio_caja_cobro_pos seguía usando productos.precio ($22) →
--   "Total mismatch detected (esperado 72.00, recibido 70.00)".
--
-- Qué hace:
--   * Helper es_producto_caja_falsa (misma regla que src/utils/productoCajaFalsa.js).
--   * precio_caja_cobro_pos, si es caja falsa, cobra precio_unidad_efectivo
--     (peso público, igual que cobroLinea del POS). Caducidad FEFO y promos
--     siguen ganando si el ticket cuadra.
--
-- Pegar en Supabase → SQL Editor → Run. Idempotente.
-- =============================================================================

begin;

create or replace function public.es_producto_caja_falsa(
  p_venta_unidad boolean,
  p_upc integer,
  p_precio numeric,
  p_precio_unidad numeric,
  p_nombre text default null,
  p_presentacion text default null,
  p_forma text default null
)
returns boolean
language plpgsql
immutable
parallel safe
as $fn$
declare
  v_upc integer := coalesce(p_upc, 0);
  v_caja numeric := coalesce(p_precio, 0);
  v_uni numeric := coalesce(p_precio_unidad, 0);
  v_ratio numeric;
  v_txt text;
  v_pres text;
  v_frasco boolean;
  v_pieza boolean;
begin
  if coalesce(p_venta_unidad, false) is not true then
    return false;
  end if;
  if v_upc < 2 or v_uni <= 0 or v_caja <= 0 then
    return false;
  end if;

  v_txt := lower(coalesce(p_nombre, '') || ' ' || coalesce(p_presentacion, '') || ' ' || coalesce(p_forma, ''));
  v_pres := btrim(coalesce(p_presentacion, ''));

  v_frasco := v_txt ~ '(óxido|oxido|mercurio)'
           or v_txt ~ '(frasco|pote|tarro)';
  if v_frasco then
    return false;
  end if;

  v_ratio := v_caja / v_uni;
  if v_upc <= 4 and v_ratio >= 2 then
    return false;
  end if;

  v_pieza := v_pres ~* '^pieza\y'
          or v_txt ~ '(c/\s*1|1\s*pza|1\s*pieza|1\s*unidad)';
  if v_pieza and v_ratio <= 1.6 then
    return true;
  end if;
  if v_ratio <= 1.5 and v_upc >= 6 then
    return true;
  end if;
  return false;
end;
$fn$;

comment on function public.es_producto_caja_falsa(boolean, integer, numeric, numeric, text, text, text) is
  'Misma regla que productoCajaEsFalsa en el POS: el “empaque” se vende como pieza.';

create or replace function public.precio_caja_cobro_pos(
  p_producto_id bigint,
  p_cantidad integer,
  p_precio_cliente numeric
)
returns numeric
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_pvp numeric := 0;
  v_catalog numeric;
  v_importe numeric;
  v_promo jsonb;
  v_venta_unidad boolean;
  v_upc integer;
  v_precio_unidad numeric;
  v_costo numeric;
  v_categoria text;
  v_tipo text;
  v_nombre text;
  v_presentacion text;
  v_forma text;
  v_pieza numeric;
begin
  if p_cantidad is null or p_cantidad <= 0 then
    return 0;
  end if;

  select
    coalesce(p.precio, 0),
    coalesce(p.venta_unidad, false),
    greatest(coalesce(p.unidades_por_caja, 1), 1),
    coalesce(p.precio_unidad, 0)::numeric,
    coalesce(p.costo, 0),
    coalesce(p.categoria, ''),
    coalesce(p.tipo, ''),
    coalesce(p.nombre, ''),
    coalesce(p.presentacion, ''),
    coalesce(p.forma_farmaceutica, '')
  into
    v_pvp, v_venta_unidad, v_upc, v_precio_unidad, v_costo,
    v_categoria, v_tipo, v_nombre, v_presentacion, v_forma
  from public.productos p
  where p.id = p_producto_id;

  v_catalog := public.peso_publico(v_pvp);
  v_importe := public.importe_cajas_fefo(p_producto_id, p_cantidad);

  if p_precio_cliente is not null
     and round(p_precio_cliente * p_cantidad, 2) = round(v_importe, 2) then
    return v_importe / p_cantidad;
  end if;

  -- Promo de paquete del día (miércoles, etc.). Solo si cuadra exacto.
  if to_regprocedure('public.fn_promo_pos_linea(bigint,integer,numeric)') is not null then
    v_promo := public.fn_promo_pos_linea(p_producto_id, p_cantidad, p_precio_cliente);
    if v_promo is not null then
      return (v_promo->>'precio_unitario_promo')::numeric;
    end if;
  end if;

  -- Caja falsa: stock en lotes (modo caja) pero el ticket cobra la pieza.
  if public.es_producto_caja_falsa(
       v_venta_unidad, v_upc, v_pvp, v_precio_unidad,
       v_nombre, v_presentacion, v_forma
     ) then
    v_pieza := public.precio_unidad_efectivo(
      v_costo, v_pvp, v_upc, v_categoria, v_tipo, v_precio_unidad
    );
    return public.peso_publico(coalesce(v_pieza, 0));
  end if;

  return v_catalog;
end;
$function$;

grant execute on function public.es_producto_caja_falsa(boolean, integer, numeric, numeric, text, text, text)
  to anon, authenticated, service_role;
grant execute on function public.precio_caja_cobro_pos(bigint, integer, numeric)
  to anon, authenticated, service_role;

-- Verificación: Venda 7.5 cm colores (id 19654) debe cobrar $20, no $22.
select
  public.es_producto_caja_falsa(true, 24, 22, 20, 'Venda elástica 7.5 cm colores C/24', 'C/24', null) as es_falsa_venda,
  public.precio_caja_cobro_pos(19654, 1, 20) as cobro_venda_cliente20,
  public.precio_caja_cobro_pos(19654, 1, null) as cobro_venda_sin_cliente,
  public.es_producto_caja_falsa(true, 100, 347, 8, 'Alka-Seltzer', null, null) as alka_no_falsa;

commit;
