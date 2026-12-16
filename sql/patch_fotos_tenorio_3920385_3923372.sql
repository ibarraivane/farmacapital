-- Fotos Tenorio 3920385 y 3923372. Pegar DESPUES del deploy de public/catalogo-propia/.
-- Solo rellena si imagen_url esta vacia. No pisa una foto que ya este.
-- Pendientes sin packshot usable: Candesartan 8 mg, Candesartan 16 mg,
-- Lercanidipino 10 mg C/10 y C/30.

begin;

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/valproato-magnesio-gotas-40ml-7501384542191.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/valproato-magnesio-gotas-40ml-7501384542191.jpg'),
    updated_at = now()
where codigo_barras = '7501384542191'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/valproato-magnesio-suspension-100ml-7501384541729.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/valproato-magnesio-suspension-100ml-7501384541729.jpg'),
    updated_at = now()
where codigo_barras = '7501384541729'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/acido-folico-valdecasas-5mg-92-7501446000348.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/acido-folico-valdecasas-5mg-92-7501446000348.jpg'),
    updated_at = now()
where codigo_barras = '7501446000348'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/candesartan-hct-avivia-16-12-5-14-7503049078809.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/candesartan-hct-avivia-16-12-5-14-7503049078809.jpg'),
    updated_at = now()
where codigo_barras = '7503049078809'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/dexametasona-neomicina-amsa-10ml-7501349029668.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/dexametasona-neomicina-amsa-10ml-7501349029668.jpg'),
    updated_at = now()
where codigo_barras = '7501349029668'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/emproxec-20mg-10-7502227874264.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/emproxec-20mg-10-7502227874264.jpg'),
    updated_at = now()
where codigo_barras = '7502227874264'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/coriver-500mg-20-7502009746536.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/coriver-500mg-20-7502009746536.jpg'),
    updated_at = now()
where codigo_barras = '7502009746536'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/paroxetina-ultra-20mg-20-7502216793972.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/paroxetina-ultra-20mg-20-7502216793972.jpg'),
    updated_at = now()
where codigo_barras = '7502216793972'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/hisopos-quirmex-300-7503003406976.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/hisopos-quirmex-300-7503003406976.jpg'),
    updated_at = now()
where codigo_barras = '7503003406976'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/gasa-esteril-quirmex-10x10-100-7503003406075.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/gasa-esteril-quirmex-10x10-100-7503003406075.jpg'),
    updated_at = now()
where codigo_barras = '7503003406075'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

select codigo_barras, nombre, imagen_url
from public.productos
where codigo_barras in (
  '7501384542191', '7501384541729', '7501446000348', '7503049078809',
  '7503049078793', '7503049078779', '7506412100268', '7506412100275',
  '7501349029668', '7502227874264', '7502009746536', '7502216793972',
  '7503003406976', '7503003406075'
)
order by codigo_barras;

commit;
