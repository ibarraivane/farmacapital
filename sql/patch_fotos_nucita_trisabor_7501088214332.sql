-- ============================================================================
-- FARMA CAPITAL — Foto propia Nucita Trisabor (tras deploy Vercel)
-- Pegar cuando https://www.farmacapital.mx/catalogo-propia/nucita-trisabor-pieza-7501088214332.jpg
-- ya responda 200 (JPG packshot, no SPA HTML).
-- ============================================================================

begin;

update public.productos p
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/nucita-trisabor-pieza-7501088214332.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/nucita-trisabor-pieza-7501088214332.jpg'
where p.codigo_barras = '7501088214332'
   or p.sku in ('FC-08821433', 'FC-ND-08821433');

commit;

select
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.imagen_url
from public.productos p
where p.codigo_barras = '7501088214332'
   or p.sku in ('FC-08821433', 'FC-ND-08821433');
