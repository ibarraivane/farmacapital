-- Fotos POS: Brulin C/1 sin imagen y Sinkel con la caja diminuta.
-- 2026-12-24
-- URLs vivas en jsDelivr del commit b5ed8757 (los JPG ya están en GitHub).
-- No cambia precio, stock ni nombre.
-- Pegar TODO en Supabase → Run. Luego recargar el punto de venta.

begin;

update productos
set
  imagen_url = 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b5ed87570b2b177b4e097c0731bdbce61fba9ee0/public/catalogo-propia/brulin-dexametasona-8mg-c1-7501537103767.jpg',
  imagen_mobile_url = 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b5ed87570b2b177b4e097c0731bdbce61fba9ee0/public/catalogo-propia/brulin-dexametasona-8mg-c1-7501537103767.jpg'
where id = 20652
  and codigo_barras = '7501537103767'
  and sku = 'FC-37103767';

update productos
set
  imagen_url = 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b5ed87570b2b177b4e097c0731bdbce61fba9ee0/public/catalogo-propia/sinkel-dexametasona-8mg-7502256040067-v2.jpg',
  imagen_mobile_url = 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b5ed87570b2b177b4e097c0731bdbce61fba9ee0/public/catalogo-propia/sinkel-dexametasona-8mg-7502256040067-v2.jpg'
where id = 20717
  and codigo_barras = '7502256040067'
  and sku = 'EQ-DNK001';

commit;

select id, sku, codigo_barras, nombre, imagen_url
from productos
where id in (20652, 20717)
order by id;
