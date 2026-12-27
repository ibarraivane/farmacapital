-- Ternura 18 Pzs Chupon Ortodontico (FC-26462092): el mostrador cobra $8, no $6.
-- Inventario ya mostraba precio $8. El POS usaba precio_unidad $6 porque la ficha
-- está marcada como venta por pieza. Pegar en Supabase → SQL Editor → Run.

begin;

update public.productos
set precio_unidad = 8,
    updated_at = now()
where id = 19963
  and sku = 'FC-26462092'
  and codigo_barras = '7501026462238'
  and precio = 8
  and precio_unidad is distinct from 8;

commit;

select
  sku,
  nombre,
  precio,
  precio_unidad,
  public.precio_caja_cobro_pos(id, 1, null) as cobro_pos
from public.productos
where id = 19963
  and sku = 'FC-26462092';
