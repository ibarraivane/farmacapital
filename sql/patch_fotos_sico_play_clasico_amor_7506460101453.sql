-- ============================================================================
-- FARMA CAPITAL — Foto propia Sico Play Clásico Amor (tras deploy)
-- Pegar cuando https://www.farmacapital.mx/catalogo-propia/sico-play-clasico-amor-3-7506460101453.jpg
-- ya responda 200 (JPG del packshot, no HTML de la tienda).
-- ============================================================================

begin;

update public.productos p
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/sico-play-clasico-amor-3-7506460101453.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/sico-play-clasico-amor-3-7506460101453.jpg'
where p.codigo_barras = '7506460101453'
   or p.sku in ('FC-60101453', 'FC-ND-60101453');

commit;

select
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.imagen_url
from public.productos p
where p.codigo_barras = '7506460101453'
   or p.sku in ('FC-60101453', 'FC-ND-60101453');
