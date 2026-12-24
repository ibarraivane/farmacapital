-- Fotos de productos con stock que no tenían imagen.
-- 2026-12-24
-- Solo se asigna si la foto sigue vacía. No cambia precio ni stock.
-- URLs vivas en jsDelivr del commit 124c81474eb907bd1ea93490c2828be0e07f739e.
-- Pegar TODO en Supabase → Run. Luego recargar el punto de venta.
--
-- Fichas que el código de barras contradecía:
-- Histiacil GR3 3664798073232 es caja con 18 pastillas de menta, no jarabe.
-- Celesbitan 7501537102982 es betametasona 8 mg/2 ml, ampolleta con jeringa.
-- Palmolive 7509546017389 es Optims Extra Intensivo 2 en 1, 700 ml.
-- Silk Hair: el frasco dice el aroma; el nombre ya no queda en «confirmar».

begin;

create temporary table tmp_foto_stock_20261224 (
  id bigint primary key,
  ean text not null,
  url text not null
) on commit drop;

insert into tmp_foto_stock_20261224 (id, ean, url) values
  (20703, '7503003406310', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/algodon-quirmex-25g-7503003406310.jpg'),
  (20672, '7503003406334', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/algodon-quirmex-100g-7503003406334.jpg'),
  (20241, '7506306202832', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/axe-collision-150ml-7506306202832.jpg'),
  (20647, '7501318645295', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/canesten-v-duo-7501318645295.jpg'),
  (83, '7501537102982', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/celesbitan-betametasona-8mg-7501537102982.jpg'),
  (20283, '7502209858190', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/cidorix-clopidogrel-75mg-14-7502209858190.jpg'),
  (20666, '7506306251137', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/ego-ultra-intense-450ml-7506306251137.jpg'),
  (20658, '7500435020084', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/head-shoulders-alivio-375ml-7500435020084.jpg'),
  (20507, '3664798073232', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/histiacil-gr3-menta-18-3664798073232.jpg'),
  (20612, '7501943441729', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/huggies-supreme-e3-36-7501943441729.jpg'),
  (20678, '7500462933777', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/kalamyn-locion-crema-7500462933777.jpg'),
  (20656, '7506494600021', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/losartan-hct-schoen-50-12-5-30-7506494600021.jpg'),
  (20436, '7501007535487', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/motrin-pediatrico-gotas-15ml-7501007535487.jpg'),
  (20181, '7501075727159', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/moxifloxacino-novofrox-400mg-7-7501075727159.jpg'),
  (20671, '7509552933925', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/obao-dermo-eficacia-65g-7509552933925.jpg'),
  (20661, '7501027254436', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/obao-frescura-intensa-65g-7501027254436.jpg'),
  (20670, '7509552844849', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/obao-ritual-fresia-65g-7509552844849.jpg'),
  (20265, '7500435145152', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/oral-b-kids-spiderman-37ml-7500435145152.jpg'),
  (20669, '7509546687001', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/palmolive-neutro-balance-680ml-7509546687001.jpg'),
  (20668, '7509546017389', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/palmolive-optims-2en1-700ml-7509546017389.jpg'),
  (20248, '75085520', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/rexona-invisible-balm-ocean-41g-75085520.jpg'),
  (20660, '7501019006654', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/saba-buenas-noches-12-7501019006654.jpg'),
  (20659, '7501019002069', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/saba-teens-noche-10-7501019002069.jpg'),
  (1277, '7502245720024', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/silk-hair-kiwi-fresa-120ml-7502245720024.jpg'),
  (1279, '7502245720031', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/silk-hair-petalos-120ml-7502245720031.jpg'),
  (1276, '7502245720062', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/silk-hair-naranja-120ml-7502245720062.jpg'),
  (1275, '7502245720086', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/silk-hair-coco-120ml-7502245720086.jpg'),
  (1278, '7502245720093', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/silk-hair-cereza-fresa-7502245720093.jpg'),
  (1280, '7502245720109', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/silk-hair-uva-60ml-7502245720109.jpg'),
  (20106, '7501019030048', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/tena-slip-maxi-protect-ch-m-10-7501019030048.jpg'),
  (20608, '7502328440467', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/termometro-homecare-punta-rigida-7502328440467.jpg'),
  (19963, '7501026462238', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/ternura-chupon-ortodontico-7501026462238.jpg'),
  (20676, '650240082283', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/tukolmuc-600mg-limon-20-650240082283.jpg'),
  (20663, '7501565603321', 'https://cdn.jsdelivr.net/gh/ibarraivane/farmacapital@124c81474eb907bd1ea93490c2828be0e07f739e/public/catalogo-propia/venda-enyesada-galia-10cm-7501565603321.jpg');

update productos p
set
  imagen_url = t.url,
  imagen_mobile_url = t.url
from tmp_foto_stock_20261224 t
where p.id = t.id
  and p.codigo_barras = t.ean
  and (p.imagen_url is null or btrim(p.imagen_url) = '');

update productos
set
  forma_farmaceutica = 'Pastillas',
  presentacion = 'Caja con 18 pastillas',
  concentracion = '20 mg'
where id = 20507
  and codigo_barras = '3664798073232'
  and forma_farmaceutica = 'Jarabe';

update productos
set
  nombre = 'Celesbitan betametasona 8 mg',
  concentracion = '8 mg/2 ml',
  presentacion = 'Caja con 1 ampolleta de 2 ml y jeringa',
  forma_farmaceutica = 'Solución inyectable'
where id = 83
  and codigo_barras = '7501537102982'
  and concentracion = 'C/BER 6MG/2 ML';

update productos
set nombre = 'Palmolive Optims Extra Intensivo 2 en 1'
where id = 20668
  and codigo_barras = '7509546017389'
  and nombre = 'Palmolive Optims Extinción 2en1';

update productos set nombre = 'Silk Hair Kiwi Fresa', presentacion = '120 ml'
where id = 1277 and codigo_barras = '7502245720024' and nombre like '%confirmar%';

update productos set nombre = 'Silk Hair Pétalos', presentacion = '120 ml'
where id = 1279 and codigo_barras = '7502245720031' and nombre like '%confirmar%';

update productos set nombre = 'Silk Hair Naranja', presentacion = '120 ml'
where id = 1276 and codigo_barras = '7502245720062' and nombre like '%confirmar%';

update productos set nombre = 'Silk Hair Coco', presentacion = '120 ml'
where id = 1275 and codigo_barras = '7502245720086' and nombre like '%confirmar%';

update productos set nombre = 'Silk Hair Cereza Fresa'
where id = 1278 and codigo_barras = '7502245720093' and nombre like '%confirmar%';

update productos set nombre = 'Silk Hair Uva', presentacion = '60 ml'
where id = 1280 and codigo_barras = '7502245720109' and nombre like '%confirmar%';

commit;

select id, codigo_barras, nombre, presentacion, forma_farmaceutica, imagen_url
from productos
where id in (
  20703, 20672, 20241, 20647, 83, 20283, 20666, 20658, 20507, 20612,
  20678, 20656, 20436, 20181, 20671, 20661, 20670, 20265, 20669, 20668,
  20248, 20660, 20659, 1277, 1279, 1276, 1275, 1278, 1280, 20106,
  20608, 19963, 20676, 20663
)
order by id;
