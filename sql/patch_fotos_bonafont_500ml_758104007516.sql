-- ============================================================================
-- FARMA CAPITAL — Foto propia Bonafont agua natural 500 ml (tras deploy)
-- Pegar cuando https://www.farmacapital.mx/catalogo-propia/bonafont-agua-natural-500ml-758104007516.jpg
-- ya responda 200 (JPG del packshot, no HTML de la tienda).
-- ============================================================================

begin;

update public.productos p
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/bonafont-agua-natural-500ml-758104007516.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/bonafont-agua-natural-500ml-758104007516.jpg'
where p.codigo_barras in ('758104007516', '0758104007516')
   or p.sku in ('FC-04007516', 'FC-ND-04007516');

commit;

select
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.imagen_url
from public.productos p
where p.codigo_barras in ('758104007516', '0758104007516')
   or p.sku in ('FC-04007516', 'FC-ND-04007516');
