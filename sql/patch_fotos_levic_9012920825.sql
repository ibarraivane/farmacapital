-- Fotos Levic 9012920825. Pegar DESPUES del deploy de public/catalogo-propia/.
-- Solo rellena si imagen_url esta vacia. No pisa una foto que ya este.

begin;

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/quirmex-algodon-plisado-25g-7503003406310.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/quirmex-algodon-plisado-25g-7503003406310.jpg'),
    updated_at = now()
where codigo_barras = '7503003406310'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

commit;

select id, sku, codigo_barras, nombre, imagen_url
from public.productos
where codigo_barras = '7503003406310';
