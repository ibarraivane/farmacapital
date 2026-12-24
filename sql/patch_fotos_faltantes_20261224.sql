-- Fotos que ya estaban en catalogo-propia y no tenían imagen_url,
-- más packshots nuevos del 24-dic-2026.
-- Solo llena imagen_url vacío. No pisa una foto que ya esté puesta.
-- Las 10 primeras URLs ya responden en farmacapital.mx.
-- Las 17 nuevas apuntan a jsDelivr de este commit, porque en farmacapital.mx
-- todavía responden la página de inicio y no la foto.
-- origen: distribuidor.

begin;

create temporary table tmp_foto_20261224 (
  ean text primary key,
  url text not null
) on commit drop;

insert into tmp_foto_20261224 (ean, url) values
  ('7502009746536', 'https://www.farmacapital.mx/catalogo-propia/coriver-500mg-20-7502009746536.jpg'),
  ('7502227874264', 'https://www.farmacapital.mx/catalogo-propia/emproxec-20mg-10-7502227874264.jpg'),
  ('7501349029668', 'https://www.farmacapital.mx/catalogo-propia/dexametasona-neomicina-amsa-10ml-7501349029668.jpg'),
  ('7503003406075', 'https://www.farmacapital.mx/catalogo-propia/gasa-esteril-quirmex-10x10-100-7503003406075.jpg'),
  ('7503003406976', 'https://www.farmacapital.mx/catalogo-propia/hisopos-quirmex-300-7503003406976.jpg'),
  ('7501384542191', 'https://www.farmacapital.mx/catalogo-propia/valproato-magnesio-gotas-40ml-7501384542191.jpg'),
  ('7501446000348', 'https://www.farmacapital.mx/catalogo-propia/acido-folico-valdecasas-5mg-92-7501446000348.jpg'),
  ('7503049078809', 'https://www.farmacapital.mx/catalogo-propia/candesartan-hct-avivia-16-12-5-14-7503049078809.jpg'),
  ('7502216793972', 'https://www.farmacapital.mx/catalogo-propia/paroxetina-ultra-20mg-20-7502216793972.jpg'),
  ('7501384541729', 'https://www.farmacapital.mx/catalogo-propia/valproato-magnesio-suspension-100ml-7501384541729.jpg'),
  ('7502208894977', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/portem-paracetamol-750mg-10-7502208894977.jpg'),
  ('7506494600403', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/senosidos-schoen-8-6mg-20-7506494600403.jpg'),
  ('7501825300786', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/sediclon-dicicloverina-10mg-30-7501825300786.jpg'),
  ('7502009749490', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/clotrimazol-dexametasona-maver-30g-7502009749490.jpg'),
  ('7502009746543', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/coriver-650mg-24-7502009746543.jpg'),
  ('7502216793378', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/amlodipino-ultra-5mg-100-7502216793378.jpg'),
  ('7502216796119', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/losartan-hct-ultra-100-25-15-7502216796119.jpg'),
  ('7506460100760', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/sico-play-texturizado-3-7506460100760.jpg'),
  ('7501361606205', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/sinuberase-capsulas-12-7501361606205.jpg'),
  ('7501159580182', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/sinuberase-ampolletas-10-7501159580182.jpg'),
  ('7506353200287', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/endoestat-levetiracetam-300ml-7506353200287.jpg'),
  ('7501109763078', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/hidrocortisona-quifa-1-60g-7501109763078.jpg'),
  ('300653145357', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/opti-free-express-120ml-300653145357.jpg'),
  ('7506331302002', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/relozibin-ertapenem-1g-7506331302002.jpg'),
  ('7502208894557', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/ceftriaxona-bruluart-1g-7502208894557.jpg'),
  ('7506442700629', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/irbesartan-camber-300mg-28-7506442700629.jpg'),
  ('7506460100753', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@b3f9443b141e75743264b80e79a91d6d911d8c9b/public/catalogo-propia/sico-play-fresa-3-7506460100753.jpg');

update public.productos p
set imagen_url = t.url,
    imagen_mobile_url = coalesce(nullif(btrim(p.imagen_mobile_url), ''), t.url)
from tmp_foto_20261224 t
where p.codigo_barras = t.ean
  and (p.imagen_url is null or btrim(p.imagen_url) = '');

insert into public.producto_imagenes (producto_id, url, posicion, es_principal, origen)
select
  p.id,
  t.url,
  coalesce((select max(i.posicion) from public.producto_imagenes i where i.producto_id = p.id), 0) + 1,
  true,
  'distribuidor'
from public.productos p
join tmp_foto_20261224 t on p.codigo_barras = t.ean
where p.imagen_url = t.url
  and not exists (
    select 1 from public.producto_imagenes i
    where i.producto_id = p.id and i.url = t.url
  );

select p.id, p.codigo_barras, left(p.nombre, 48) as nombre, p.stock,
       left(coalesce(p.imagen_url, ''), 120) as imagen
from public.productos p
join tmp_foto_20261224 t on p.codigo_barras = t.ean
order by p.nombre;

commit;
