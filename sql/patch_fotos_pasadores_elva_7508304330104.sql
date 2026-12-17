-- ============================================================================
-- FARMA CAPITAL — Foto propia Pasadores Elva (tras deploy)
-- Pegar cuando https://www.farmacapital.mx/catalogo-propia/pasadores-elva-7508304330104.jpg
-- ya responda 200 (JPG del blister, no HTML de la tienda).
-- ============================================================================

begin;

update public.productos p
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/pasadores-elva-7508304330104.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/pasadores-elva-7508304330104.jpg'
where p.codigo_barras = '7508304330104'
   or p.sku in ('FC-4330104', 'FC-ND-4330104');

commit;

select
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.imagen_url
from public.productos p
where p.codigo_barras = '7508304330104'
   or p.sku in ('FC-4330104', 'FC-ND-4330104');
