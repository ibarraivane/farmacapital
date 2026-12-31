-- ============================================================================
-- FARMA CAPITAL — Alta Fentermina 30 mg · Acxion (IFA Celtics)
--
-- Caja (fotos de mostrador):
--   Fentermina 30 mg · tableta · caja con 30 tabletas · marca Acxion
--   Hecho en México por Investigación Farmacéutica, S.A. de C.V. · IFA Celtics
--   EAN 7501249605818 · SKU FC-49605818 (últimos 8 del EAN)
--
-- Precio: PMP impreso en caja $491.00 → precio 491. Costo no viene en la caja → null.
--   Antes de cobrar en volumen, capturar costo en Recibir / ficha.
--
-- Lote en caja: 2604579 (no se crea lote aquí; stock 0 hasta Recibir).
-- Caducidad: no legible con certeza en la foto → no se inventa. Capturar MMAA en Recibir.
--
-- CONTROLADO grupo III (fentermina, anorexígeno): solo mostrador con receta.
--   visible_tienda = false (no va a la tienda web).
--
-- Foto: public/catalogo-propia/fentermina-acxion-30mg-t30-7501249605818.jpg
--   (URL tras deploy: https://www.farmacapital.mx/catalogo-propia/fentermina-acxion-30mg-t30-7501249605818.jpg)
--
-- Idempotente. Pegar en Supabase → SQL Editor → Run (archivo completo).
-- ============================================================================

begin;

alter table public.productos
  add column if not exists controlado boolean not null default false;
alter table public.productos
  add column if not exists grupo_controlado text;
alter table public.productos
  add column if not exists visible_tienda boolean not null default true;
alter table public.productos
  add column if not exists laboratorio text;

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  marca, presentacion, principio_activo, concentracion, forma_farmaceutica, laboratorio,
  costo, precio, imagen_url, stock, stock_minimo, activo, requiere_receta,
  controlado, grupo_controlado, visible_tienda
)
select
  'Fentermina 30 mg',
  'FC-49605818',
  '7501249605818',
  'Medicamentos',
  'Control de peso',
  'marca',
  'Alta mostrador · Acxion fentermina 30 mg · caja con 30 tabletas · IFA Celtics · EAN 7501249605818 · PMP $491 · controlado grupo III · requiere receta',
  'Acxion',
  'Caja con 30 tabletas',
  'Fentermina',
  '30 mg',
  'Tableta',
  'IFA Celtics',
  null,
  491,
  'https://www.farmacapital.mx/catalogo-propia/fentermina-acxion-30mg-t30-7501249605818.jpg',
  0,
  1,
  true,
  true,
  true,
  'III',
  false
where public.fc_buscar_producto_escaneo('7501249605818') is null
  and not exists (
    select 1 from public.productos p
    where p.codigo_barras = '7501249605818'
       or p.sku = 'FC-49605818'
  );

update public.productos p
set
  nombre = coalesce(nullif(btrim(p.nombre), ''), 'Fentermina 30 mg'),
  marca = coalesce(nullif(btrim(p.marca), ''), 'Acxion'),
  presentacion = coalesce(nullif(btrim(p.presentacion), ''), 'Caja con 30 tabletas'),
  principio_activo = coalesce(nullif(btrim(p.principio_activo), ''), 'Fentermina'),
  concentracion = coalesce(nullif(btrim(p.concentracion), ''), '30 mg'),
  forma_farmaceutica = coalesce(nullif(btrim(p.forma_farmaceutica), ''), 'Tableta'),
  laboratorio = coalesce(nullif(btrim(p.laboratorio), ''), 'IFA Celtics'),
  categoria = coalesce(nullif(btrim(p.categoria), ''), 'Medicamentos'),
  subcategoria = coalesce(nullif(btrim(p.subcategoria), ''), 'Control de peso'),
  codigo_barras = coalesce(nullif(btrim(p.codigo_barras), ''), '7501249605818'),
  requiere_receta = true,
  controlado = true,
  grupo_controlado = 'III',
  visible_tienda = false,
  activo = true,
  precio = case when coalesce(p.precio, 0) <= 1 then 491 else p.precio end,
  imagen_url = coalesce(
    nullif(btrim(p.imagen_url), ''),
    'https://www.farmacapital.mx/catalogo-propia/fentermina-acxion-30mg-t30-7501249605818.jpg'
  )
where p.codigo_barras = '7501249605818'
   or p.sku = 'FC-49605818';

commit;

select
  p.id,
  p.sku,
  p.codigo_barras as ean,
  p.nombre,
  p.marca,
  p.laboratorio,
  p.principio_activo,
  p.concentracion,
  p.presentacion,
  p.forma_farmaceutica,
  p.categoria,
  p.subcategoria,
  p.tipo,
  p.costo,
  p.precio,
  p.stock,
  p.requiere_receta,
  p.controlado,
  p.grupo_controlado,
  p.visible_tienda,
  left(p.imagen_url, 96) as foto
from public.productos p
where p.codigo_barras = '7501249605818'
   or p.sku = 'FC-49605818';
