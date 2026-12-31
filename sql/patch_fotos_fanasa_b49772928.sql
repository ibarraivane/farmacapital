-- Fotos catalogo-propia · Fanasa B49772928 · corrida DESPUÉS del deploy de Vercel.
-- Archivos:
--   public/catalogo-propia/biogaia-protectis-gotas-vitd-5ml-7350012553791.jpg
--   public/catalogo-propia/biogaia-protectis-tabletas-450mg-10-7350012550936.jpg
--   public/catalogo-propia/indaflex-2.5-crema-40g-7501289514460.jpg
-- SIN bloques dollar-quote. Pegar TODO en Supabase → SQL Editor → Run.

begin;

update public.productos
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/biogaia-protectis-gotas-vitd-5ml-7350012553791.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/biogaia-protectis-gotas-vitd-5ml-7350012553791.jpg'
where (codigo_barras = '7350012553791' or sku in ('FC-12553791', 'FC-ND-12553791'))
  and (
    imagen_url is null
    or btrim(imagen_url) = ''
    or imagen_url not like '%catalogo-propia/biogaia-protectis-gotas-vitd%'
  );

update public.productos
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/biogaia-protectis-tabletas-450mg-10-7350012550936.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/biogaia-protectis-tabletas-450mg-10-7350012550936.jpg'
where (codigo_barras = '7350012550936' or sku in ('FC-12550936', 'FC-ND-12550936'))
  and (
    imagen_url is null
    or btrim(imagen_url) = ''
    or imagen_url not like '%catalogo-propia/biogaia-protectis-tabletas-450mg%'
  );

update public.productos
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/indaflex-2.5-crema-40g-7501289514460.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/indaflex-2.5-crema-40g-7501289514460.jpg'
where (codigo_barras = '7501289514460' or sku in ('FC-89514460', 'FC-ND-89514460'))
  and (
    imagen_url is null
    or btrim(imagen_url) = ''
    or imagen_url not like '%catalogo-propia/indaflex-2.5-crema%'
  );

commit;
