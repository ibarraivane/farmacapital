-- Foto: Racecadotrilo 100 mg Maver, caja con 9 cápsulas.
-- 2026-12-24
-- URL viva en jsDelivr del commit 9a93d09a. No cambia precio ni stock.
-- Pegar TODO en Supabase → Run. Luego recargar el punto de venta.

begin;

update productos
set
  imagen_url = 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@9a93d09a5796f9702e7cb79d836167ffb2aeba6d/public/catalogo-propia/racecadotrilo-maver-100mg-9-capsulas-7503045798480.jpg',
  imagen_mobile_url = 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@9a93d09a5796f9702e7cb79d836167ffb2aeba6d/public/catalogo-propia/racecadotrilo-maver-100mg-9-capsulas-7503045798480.jpg'
where id = 20702
  and codigo_barras = '7503045798480'
  and sku = 'FC-45798480';

commit;

select id, sku, codigo_barras, nombre, imagen_url
from productos
where id = 20702;
