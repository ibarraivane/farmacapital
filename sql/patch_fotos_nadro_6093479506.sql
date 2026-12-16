-- Fotos Nadro 6093479506. Pegar DESPUES del deploy de public/catalogo-propia/.
-- Solo rellena si imagen_url esta vacia. No pisa una foto que ya este.

begin;

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/asepxia-mascarilla-carbon-detox-30g-7798140259459.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/asepxia-mascarilla-carbon-detox-30g-7798140259459.jpg'),
    updated_at = now()
where codigo_barras = '7798140259459'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

update public.productos
set imagen_url = 'https://www.farmacapital.mx/catalogo-propia/tampax-pearl-super-plus-16-7500435253529.jpg',
    imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/tampax-pearl-super-plus-16-7500435253529.jpg'),
    updated_at = now()
where codigo_barras = '7500435253529'
  and coalesce(nullif(trim(imagen_url), ''), '') = '';

commit;
