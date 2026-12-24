-- Fotos Tenorio referencia 2206335. Pegar DESPUES del deploy de public/catalogo-propia/.
-- Solo rellena si imagen_url esta vacia. No pisa una foto que ya este.

begin;

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/carvedilol-maver-6-25mg-14-tab-7503045798237.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/carvedilol-maver-6-25mg-14-tab-7503045798237.jpg'),
    updated_at = now()
where codigo_barras = '7503045798237'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/rixoba-terbinafina-crema-1-15g-7502001164826.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/rixoba-terbinafina-crema-1-15g-7502001164826.jpg'),
    updated_at = now()
where codigo_barras = '7502001164826'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

commit;

select sku, codigo_barras, nombre, imagen_url
from public.productos
where codigo_barras in ('7503045798237', '7502001164826');
