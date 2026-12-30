-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6093983604 · 29-dic-2026 · $564.50 · 8 renglones / 15 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Fotos de altas en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Nadro · folio 6093983604 · CFDI 2026-12-29 · receptor Luis Angel Palillero
-- Entrega Chinampac · 8 renglones · 15 pzas · $564.50 (subtotal 543.49 + IVA 21.01)
-- IVA en árnica, las dos Nivea y Escudo. Costo = valor unitario (sin IVA).
-- Lote de factura (Escudo no trae). Caducidad NO: MMAA de la caja.
-- 6 altas stock 0: árnica Químicos Cali, celecoxib 200 mg, Nivea Creme 20 mL,
--   Nivea Men Creme 75 mL, etoricoxib 120 mg C/7, etoricoxib 90 mg C/28.
-- Ya estaban: etoricoxib 90 mg C/14 AMSA (id 909), toallitas Escudo C/50 (id 426).
-- Celecoxib y etoricoxib nuevos: fracción IV en la factura → requiere_receta.

begin;

create temp table _fc_nd_6093983604 (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  tipo text not null,
  categoria text not null,
  subcategoria text,
  forma text,
  marca text,
  laboratorio text,
  presentacion text,
  principio_activo text,
  concentracion text,
  receta boolean not null,
  ya boolean not null,
  imagen text,
  lote text
) on commit drop;

insert into _fc_nd_6093983604 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7506246000185', 'FC-46000185', 'Pomada de árnica Químicos Cali', 'ARNICA CALI POM 50 G', 1, 19.90, 25, 'marca', 'Herbolario', null, 'Pomada', 'Químicos Cali', 'Química Cali', 'Tarro 50 g', 'Árnica', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/pomada-arnica-quimicos-cali-50g-7506246000185.jpg', 'L122030'),
  (2, '7506442703835', 'FC-42703835', 'Celecoxib 200 mg', 'CELECOXIB 200 MG 10 CAPS LGEN', 4, 32.18, 52, 'generico', 'Antiinflamatorio', null, 'Cápsulas', 'Camber', 'Amarox', 'Caja con 10 cápsulas', 'Celecoxib', '200 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/celecoxib-200mg-10-capsulas-camber-7506442703835.jpg', 'FD263612'),
  (3, '75000950', 'FC-75000950', 'Nivea Creme lata azul', 'CRA NIVEA SDA CH', 2, 15.81, 20, 'marca', 'Cuidado personal', 'Crema corporal', 'Crema', 'Nivea', 'Beiersdorf', 'Lata 20 mL', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/nivea-creme-lata-20ml-75000950.jpg', 'L122027'),
  (4, '7501054526483', 'FC-54526483', 'Nivea Men Creme', 'CRA NIVEA SDA MEN LATA 75 ML', 1, 53.13, 67, 'marca', 'Cuidado personal', 'Crema corporal', 'Crema', 'Nivea', 'Beiersdorf', 'Lata 75 mL', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/nivea-men-creme-lata-75ml-7501054526483.jpg', 'L122027'),
  (5, '7501349027930', 'FC-49027930', 'Etoricoxib 120 mg', 'ETORICOXIB 120 MG 7 CPR LGEN', 2, 42.12, 68, 'generico', 'Antiinflamatorio', null, 'Comprimidos', 'AMSA', 'AMSA', 'Caja con 7 comprimidos', 'Etoricoxib', '120 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/etoricoxib-120mg-7-comprimidos-amsa-7501349027930.jpg', 'U26A072'),
  (6, '7501349027787', 'EQ-AMS460', 'Etoricoxib 90 mg', 'ETORICOXIB 90 MG 14 CPR LGEN', 2, 49.65, 88, 'generico', 'Medicamentos', null, 'Comprimido', 'AMSA', 'AMSA', 'Caja con 14 comprimidos', 'Etoricoxib', '90 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501349027787/1.webp', 'U26A070'),
  (7, '7506442700582', 'FC-42700582', 'Etoricoxib 90 mg', 'ETORICOXIB 90 MG 28 TAB LGEN', 1, 99.88, 160, 'generico', 'Antiinflamatorio', null, 'Tabletas', 'Camber', 'Amarox', 'Caja con 28 tabletas', 'Etoricoxib', '90 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/etoricoxib-90mg-28-tabletas-camber-7506442700582.jpg', 'E263563'),
  (8, '7506425603404', 'FC-56034041', 'Toallitas húmedas Escudo antibacterial', 'TAS HUM ESCUDO ANTBAC C/50', 2, 13.35, 26, 'marca', 'Higiene', null, 'Toallas húmedas', 'Escudo', 'KIMBERLY CLARK', 'C/50', 'Solucion limpiadora', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7506425603404/1.webp', null);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (
      select 1 from public.productos p where p.sku = t.sku
    ) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p
      where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    when t.ean is not null then
      'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.sku, 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Nadro 6093983604 · 2026-12-29 · listo para pistola',
  t.costo,
  t.precio,
  0,
  1,
  true,
  t.receta,
  t.marca,
  t.presentacion,
  t.forma,
  t.principio_activo,
  t.concentracion,
  t.laboratorio,
  t.imagen,
  t.imagen
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6093983604
  order by coalesce(ean, sku), linea
) t
where (t.ean is null or not exists (
    select 1 from public.productos p
    where nullif(btrim(p.codigo_barras), '') = t.ean
  ))
  and not exists (
    select 1 from public.productos p
    where p.sku = t.sku
      and (
        t.ean is null
        or nullif(btrim(p.codigo_barras), '') is null
        or nullif(btrim(p.codigo_barras), '') = t.ean
      )
  )
  and (t.ean is null or public.fc_buscar_producto_escaneo(t.ean) is null)
  and public.fc_buscar_producto_escaneo(t.sku) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6093983604
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (
    p.costo is distinct from t.costo
    or coalesce(p.precio, 0) <= 0
  );

update public.productos p
set
  nombre = case
    when length(trim(coalesce(p.nombre, ''))) < 8 then t.nombre
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  principio_activo = coalesce(nullif(trim(p.principio_activo), ''), t.principio_activo),
  concentracion = coalesce(nullif(trim(p.concentracion), ''), t.concentracion),
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), t.laboratorio),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.imagen),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.imagen),
  codigo_barras = case
    when t.ean is not null then coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
    else p.codigo_barras
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6093983604
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093983604',
  '2026-12-29',
  564.50,
  'borrador',
  'Nadro México Sur · folio 6093983604 · 29-dic-2026 · entrega Chinampac · 8 renglones / 15 pzas · $564.50 (subtotal 543.49 + IVA 21.01) · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093983604'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 564.50,
  fecha = '2026-12-29',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093983604 · 29-dic-2026 · entrega Chinampac · 8 renglones / 15 pzas · $564.50 (subtotal 543.49 + IVA 21.01) · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093983604'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093983604'
  and coalesce(r.proveedor, '') ilike '%nadro%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id,
  v.pid,
  coalesce(nullif(btrim(t.ean), ''), t.sku),
  t.snap,
  t.qty,
  null,
  t.lote,
  t.costo,
  (v.pid is null),
  'pdf',
  false,
  false,
  null
from _fc_nd_6093983604 t
join public.recepciones r
  on r.folio = '6093983604'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- VERIFICACION
select
  r.proveedor,
  r.folio,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '6093983604'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
