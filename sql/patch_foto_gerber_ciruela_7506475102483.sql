-- ============================================================================
-- Foto Gerber Etapa 2 ciruela · EAN 7506475102483
-- Correr DESPUÉS del deploy (archivo en public/catalogo-propia/).
-- Idempotente. Sin bloques dollar-quote. No va en el mismo begin/commit del alta.
-- ============================================================================

begin;

update public.productos
set
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg'
where codigo_barras = '7506475102483'
   or sku in ('FC-75102483', 'FC-ND-75102483');

insert into public.producto_imagenes
  (producto_id, url, storage_path, posicion, es_principal, origen)
select
  p.id,
  'https://www.farmacapital.mx/catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg',
  'catalogo-propia/gerber-etapa2-ciruela-100g-7506475102483.jpg',
  1,
  true,
  'propia'
from public.productos p
where (p.codigo_barras = '7506475102483'
    or p.sku in ('FC-75102483', 'FC-ND-75102483'))
  and not exists (
    select 1 from public.producto_imagenes i
    where i.producto_id = p.id
      and i.url like '%gerber-etapa2-ciruela-100g-7506475102483%'
  );

update public.producto_imagenes i
set es_principal = (i.url like '%gerber-etapa2-ciruela-100g-7506475102483%')
from public.productos p
where i.producto_id = p.id
  and (p.codigo_barras = '7506475102483'
    or p.sku in ('FC-75102483', 'FC-ND-75102483'));

commit;

select
  p.sku,
  p.codigo_barras as ean,
  left(p.imagen_url, 100) as imagen,
  count(i.id) as fotos_galeria
from public.productos p
left join public.producto_imagenes i on i.producto_id = p.id
where p.codigo_barras = '7506475102483'
   or p.sku in ('FC-75102483', 'FC-ND-75102483')
group by p.id, p.sku, p.codigo_barras, p.imagen_url;
