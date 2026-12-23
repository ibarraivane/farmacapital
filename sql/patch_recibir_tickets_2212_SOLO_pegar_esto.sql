-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tickets 22-dic-2026: Cityfarma (Farma City) · El Surtidor · Equilibrio
-- Cityfarma: el renglón subrayado de Seltaferon NO entra (no lo entregaron).
-- Folio, fecha y total impreso no salen en las fotos (encabezado cortado).
-- Folios provisionales: 221226CF · 221226SU · 221226EQ. Si el papel dice otro, avisa.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- =============================================================================

rollback;

-- ========== Cityfarma Iztapalapa / Farma City · folio provisional 221226CF ==========
-- Fotos 1 y 2 del mismo ticket. Sin folio ni fecha en el recorte.
-- Renglón 12 subrayado, oseltamivir suspensión 125 ml, qty 1, 459.06: NO se carga.
-- Vick Drops miel: el ticket cobra 1 exhibidor C/5 a 167.26. En mostrador se vende el sobre.
-- Altas nuevas: Ajolotius 120 ml, Omron RS1, Broncolin gordolobo, OneTouch Ultra C/50.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_cf_221226 (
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

insert into _fc_cf_221226 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7506452400489', 'FC-52400489', 'Ajolotius jarabe original', 'AJOLOTIUS JBE 120ML VERDE ORIGINAL', 4, 40.05, 51.00, 'marca', 'Herbolario', 'Respiratorio', 'Jarabe', 'Ajolotius', 'Ajolotius', 'Frasco 120 ml', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/ajolotius-jarabe-original-120ml-7506452400489.jpg', null),
  (2, '7502001162426', 'FC-01162426', 'Ardosons 215/25/0.75 mg', 'ARDOSONS C20 CAPS INDOMETA BETAMET METOCARB SONS', 2, 61.09, 98.00, 'generico', 'Antiinflamatorio', null, 'Cápsulas', 'Son''s', 'Son''s', 'Caja con 20 cápsulas', 'Indometacina / Betametasona / Metocarbamol', '215/25/0.75 mg', true, true, null, null),
  (3, '4015672111097', 'FC-72111097', 'Omron RS1 baumanómetro de muñeca', 'BAUMA MUN RS1 HEM 6160E OMRON', 1, 508.45, 636.00, 'marca', 'Dispositivo médico', null, 'Aparato', 'Omron', 'Omron', '1 pieza', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/omron-rs1-muneca-4015672111097.jpg', null),
  (4, '7501037907124', 'FC-37907124', 'Bisolvon Infantil', 'BISOLVON INF 120ML', 2, 169.10, 212.00, 'marca', 'Respiratorio', null, 'Jarabe', 'Bisolvon', 'Sanofi', 'Frasco 120 ml', 'Bromhexina', null, false, true, null, null),
  (5, '714706918957', 'FC-06918957', 'Broncolin Properlas propóleo y gordolobo', 'BRONCOLIN PROPERLAS DE PROPOLEO Y GORDOLOBO BOLSA 50G', 2, 26.55, 34.00, 'marca', 'Respiratorio', null, 'Perlas', 'Broncolin', 'Broncolin', 'Bolsa 50 g', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/broncolin-properlas-propoleo-gordolobo-714706918957.jpg', null),
  (6, '714706918940', 'FC-06918940', 'Broncolin Properlas propóleo y jengibre', 'BRONCOLIN PROPERLAS DE PROPOLEO Y JENGIBRE BOLSA 50G', 2, 26.55, 34.00, 'marca', 'Respiratorio', null, 'Perlas', 'Broncolin', 'Broncolin', 'Bolsa 50 g', null, null, false, true, null, null),
  (7, '7501298223704', 'FC-98223704', 'Dolo-Neurobión', 'DOLO NEUROBION TAB C 20', 1, 283.63, 355.00, 'marca', 'Antiinflamatorio', null, 'Tabletas', 'Dolo-Neurobión', null, 'Caja con 20 tabletas', 'Diclofenaco / complejo B', null, false, true, null, null),
  (8, '7501258208178', 'FC-58208178', 'Estranim 75 mg', 'ESTRANIM 75MG OSELTAMIVIR C10 SERRAL', 1, 123.26, 198.00, 'generico', 'Antiviral', null, 'Cápsula', 'Serral', 'Serral', 'Caja con 10 cápsulas', 'Oseltamivir', '75 mg', true, true, null, null),
  (9, '7503008344488', 'FC-08344488', 'Lactopram 430 mg', 'LACTOPRAM AD C20 CAPS LACTOBACILOS PROGE LA', 2, 27.33, 35.00, 'marca', 'Gastro', null, 'Cápsula', 'Lactopram', 'Progela', 'Caja con 20 cápsulas', 'Lactobacillus', '430 mg', false, true, null, null),
  (10, '7501349022249', 'FC-49022249', 'Levetiracetam 1000 mg', 'LEVETIRACETAM 1000MG C30 TAB AMSA', 3, 118.18, 190.00, 'generico', 'Medicamentos', null, 'Tableta', 'AMSA', 'AMSA', 'Caja con 30 tabletas', 'Levetiracetam', '1000 mg', true, true, null, null),
  (11, '353885771504', 'FC-85771504', 'OneTouch Ultra tiras reactivas', 'ONE TOUCH ULTRA TIRAS REAC C50', 1, 320.01, 401.00, 'marca', 'Dispositivo médico', 'Diabetes', 'Tiras reactivas', 'OneTouch', 'LifeScan', 'Caja con 50 tiras', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/one-touch-ultra-c-50-tiras-353885771504.jpg', null),
  (12, '7500435246286', 'FC-35246286', 'Vick Drops miel', 'VICK DROPS MIEL · sobre 20 pastillas · exhibidor C/5 del ticket, EAN 7500435246316', 5, 33.45, 42.00, 'marca', 'Respiratorio', null, 'Pastillas', 'Vick', 'P&G', 'Sobre con 20 pastillas', null, null, false, true, 'https://www.farmacapital.mx/catalogo-propia/vick-drops-miel-7500435246286.jpg', null),
  (13, '7501008499689', 'FC-08499689', 'Tabcin Active', 'TABCIN ACTIVE PODS ALIV GRIPE Y TOS TAB 12', 6, 60.95, 77.00, 'marca', 'Respiratorio', null, 'Cápsulas', 'Tabcin', 'Bayer', 'Caja con 12 cápsulas', null, null, false, true, null, null),
  (14, '7501008499702', 'FC-08499702', 'Tabcin Noche', 'TABCIN PODS NOCHE C12 CAPS', 8, 60.95, 77.00, 'marca', 'Respiratorio', null, 'Cápsulas', 'Tabcin', 'Bayer', 'Caja con 12 cápsulas', null, null, false, true, null, null),
  (15, '7501001116187', 'FC-01116187', 'Vick 44 jarabe', 'VICK 44 AD INF 120 ML ROJO', 3, 116.11, 146.00, 'marca', 'Respiratorio', null, 'Jarabe', 'Vick', 'P&G', 'Frasco 120 ml', 'Guaifenesina / dextrometorfano', null, false, true, null, null),
  (16, '7501001116200', 'FC-01116200', 'Vick 44 Exp infantil', 'VICK 44 INF T EXP 120ML JBE', 2, 119.89, 150.00, 'marca', 'Respiratorio', null, 'Jarabe', 'Vick', 'P&G', 'Frasco 120 ml', 'Guaifenesina', null, false, true, null, null),
  (17, '7503001007663', 'FC-01007663', 'Wamindel solución infantil', 'WAMINDEL 1 SOL 120ML PARACETAMOL WANDEL', 3, 15.60, 25.00, 'generico', 'Analgésico', null, 'Solución', 'Wandel', 'Wandel', 'Frasco 120 ml', 'Paracetamol', '3.2 g/100 ml', false, true, null, null),
  (18, '650240017094', 'FC-40017094', 'XL-3 Xtra', 'XL3 XTRA C 12', 5, 55.05, 69.00, 'marca', 'Analgésico', null, 'Tabletas', 'XL-3', 'Genomma', 'Caja con 12 tabletas', null, null, false, true, null, null),
  (19, '650240017100', 'FC-40017100', 'XL-3 VR', 'XL3 VR C 24 TABL', 5, 93.01, 117.00, 'marca', 'Respiratorio', null, 'Tabletas', 'XL-3', 'Genomma', 'Caja con 24 tabletas', null, null, false, true, null, null);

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
  'Alta Cityfarma Iztapalapa 221226CF · 2026-12-22 · listo para pistola',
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
  from _fc_cf_221226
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
  from _fc_cf_221226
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
  from _fc_cf_221226
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Cityfarma Iztapalapa',
  '221226CF',
  '2026-12-22',
  4767.11,
  'borrador',
  'Cityfarma Iztapalapa · Farma City · folio provisional 221226CF (encabezado no sale en la foto) · 22-dic-2026 · 19 renglones / 58 pzas · suma de renglones recibidos 4767.11 · fuera el renglón subrayado de oseltamivir suspensión 125 ml 459.06 (no entregado) · Vick Drops miel: exhibidor C/5 abierto a 5 sobres, escanear el sobre 7500435246286 · papel subtotal 5082.25 incluye el renglón no entregado · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '221226CF'
    and coalesce(proveedor, '') ilike '%cityfarma%'
);

update public.recepciones
set
  total_ticket = 4767.11,
  fecha = '2026-12-22',
  proveedor = 'Cityfarma Iztapalapa',
  notas = 'Cityfarma Iztapalapa · Farma City · folio provisional 221226CF (encabezado no sale en la foto) · 22-dic-2026 · 19 renglones / 58 pzas · suma de renglones recibidos 4767.11 · fuera el renglón subrayado de oseltamivir suspensión 125 ml 459.06 (no entregado) · Vick Drops miel: exhibidor C/5 abierto a 5 sobres, escanear el sobre 7500435246286 · papel subtotal 5082.25 incluye el renglón no entregado · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '221226CF'
  and coalesce(proveedor, '') ilike '%cityfarma%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '221226CF'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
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
from _fc_cf_221226 t
join public.recepciones r
  on r.folio = '221226CF'
 and coalesce(r.proveedor, '') ilike '%cityfarma%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- Vick Drops miel: el EAN 7500435246286 estaba como mentol. El sobre es miel.
-- El ticket trae el EAN del exhibidor 7500435246316; Recibir acepta los dos
-- porque el exhibidor queda anotado en la descripción.
update public.productos
set
  nombre = 'Vick Drops miel',
  marca = coalesce(nullif(trim(marca), ''), 'Vick'),
  presentacion = 'Sobre con 20 pastillas',
  forma_farmaceutica = coalesce(nullif(trim(forma_farmaceutica), ''), 'Pastillas'),
  laboratorio = coalesce(nullif(trim(laboratorio), ''), 'P&G'),
  categoria = coalesce(nullif(trim(categoria), ''), 'Respiratorio'),
  imagen_url = coalesce(nullif(trim(imagen_url), ''), 'https://www.farmacapital.mx/catalogo-propia/vick-drops-miel-7500435246286.jpg'),
  imagen_mobile_url = coalesce(nullif(trim(imagen_mobile_url), ''), 'https://www.farmacapital.mx/catalogo-propia/vick-drops-miel-7500435246286.jpg'),
  descripcion = case
    when coalesce(descripcion, '') like '%7500435246316%' then descripcion
    else trim(both from coalesce(descripcion, '') || ' Exhibidor C/5 EAN 7500435246316. Sobre 7500435246286.')
  end
where codigo_barras = '7500435246286';

-- ========== El Surtidor · folio provisional 221226SU ==========
-- Foto 3. Encabezado cortado: EMPLEADO 3 Fernando. Total impreso 1457.56.
-- Electrolit neto 19.00, mismo precio de mayoreo de tickets anteriores de El Surtidor.
-- Pedialyte CZA SR30: el ticket imprime 7501033920134. Alta con ese EAN (el de la caja).
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_su_221226 (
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

insert into _fc_su_221226 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501123013340', 'FC-23013340', 'Bedoyecta', 'BEDOYECTA CAPSULAS C/30', 3, 182.02, 228.00, 'marca', 'Vitaminas', null, 'Cápsulas', 'Bedoyecta', 'Grossman', 'Caja con 30 cápsulas', null, null, false, true, null, null),
  (2, '7501125104268', 'FC-25104268', 'Electrolit Fresa', 'ELECTROLIT LIQ 625ML FRESA', 4, 19.00, 24.00, 'marca', 'Hidratación', null, 'Suero oral', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (3, '7501125174797', 'FC-25174797', 'Electrolit Mora Azul', 'ELECTROLIT LIQ 625ML MORA AZUL', 3, 19.00, 24.00, 'marca', 'Hidratación', null, 'Suero oral', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (4, '7501125104688', 'FC-25104688', 'Electrolit Naranja-Mandarina', 'ELECTROLIT LIQ 625ML NARANJA-MANDARINA', 5, 19.00, 24.00, 'marca', 'Hidratación', null, 'Suero oral', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (5, '7501125103582', 'FC-25103582', 'Electrolit Piña', 'ELECTROLIT LIQ 625ML PINA', 3, 19.00, 24.00, 'marca', 'Hidratación', null, 'Suero oral', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (6, '7501125144851', 'FC-25144851', 'Electrolit Uva', 'ELECTROLIT LIQ 625ML UVA', 3, 19.00, 24.00, 'marca', 'Hidratación', null, 'Suero oral', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (7, '7501033956140', 'FC-33956140', 'Glucerna fresa', 'GLUCERNA SR LIQ 237ML FRESA', 3, 47.50, 60.00, 'marca', 'Suplemento', null, 'Líquido', 'Glucerna', 'Abbott', 'Botella 237 ml', null, null, false, true, null, null),
  (8, '7501033920134', 'FC-33920134', 'Pedialyte cereza 30 mEq', 'PEDIALYTE 500ML CZA SR30', 2, 26.00, 33.00, 'marca', 'Hidratación', null, 'Suero oral', 'Pedialyte', 'Abbott', 'Frasco 500 ml', 'Electrolitos orales', '30 mEq', false, false, 'https://www.farmacapital.mx/catalogo-propia/pedialyte-cereza-30meq-500ml-7501033956638.jpg', null),
  (9, '7501033954740', 'FC-33954740', 'Pedialyte Sr Manzana', 'PEDIALYTE SR 60 MANZANA 500ML', 2, 26.00, 33.00, 'marca', 'Hidratación', null, 'Suero oral', 'Pedialyte', 'Abbott', 'Frasco 500 ml', null, null, false, true, null, null),
  (10, '7501033956775', 'FC-33956775', 'Pedialyte Sr Uva', 'PEDIALYTE SR 60 UVA 500ML', 2, 26.00, 33.00, 'marca', 'Hidratación', null, 'Suero oral', 'Pedialyte', 'Abbott', 'Frasco 500 ml', null, null, false, true, null, null),
  (11, '650240032325', 'FC-40032325', 'Suerox 8 Iones Lima Limón', 'SUEROX 630ML IONES LIMA LIMON', 2, 15.50, 20.00, 'marca', 'Hidratación', null, 'Bebida', 'Suerox', 'Genomma', 'Botella 630 ml', null, null, false, true, null, null),
  (12, '650240032301', 'FC-40032301', 'Suerox 8 Iones Naranja Mandarina', 'SUEROX 630ML IONES NARANJA-MANDARINA', 2, 15.50, 20.00, 'marca', 'Hidratación', null, 'Bebida', 'Suerox', 'Genomma', 'Botella 630 ml', null, null, false, true, null, null),
  (13, '650240032271', 'FC-40032271', 'Suerox 8 Iones Uva', 'SUEROX 630ML IONES UVA', 2, 15.50, 20.00, 'marca', 'Hidratación', null, 'Bebida', 'Suerox', 'Genomma', 'Botella 630 ml', null, null, false, true, null, null),
  (14, '020800600347', 'FC-00600347', 'Tampax Super Plus', 'TAMPAX 10 SUPER PLUS NARANJA', 4, 44.50, 56.00, 'marca', 'Higiene', null, 'Tampones', 'Tampax', 'P&G', 'Caja con 10', null, null, false, true, null, null);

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
  'Alta El Surtidor 221226SU · 2026-12-22 · listo para pistola',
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
  from _fc_su_221226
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
  from _fc_su_221226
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
  from _fc_su_221226
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'El Surtidor',
  '221226SU',
  '2026-12-22',
  1457.56,
  'borrador',
  'El Surtidor · folio provisional 221226SU (encabezado no sale; empleado 3 Fernando) · 22-dic-2026 · 14 renglones / 40 pzas · 1457.56 · costo = total del renglón / piezas, ya con descuento · Pedialyte CZA SR30 EAN del ticket 7501033920134 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '221226SU'
    and coalesce(proveedor, '') ilike '%surtidor%'
);

update public.recepciones
set
  total_ticket = 1457.56,
  fecha = '2026-12-22',
  proveedor = 'El Surtidor',
  notas = 'El Surtidor · folio provisional 221226SU (encabezado no sale; empleado 3 Fernando) · 22-dic-2026 · 14 renglones / 40 pzas · 1457.56 · costo = total del renglón / piezas, ya con descuento · Pedialyte CZA SR30 EAN del ticket 7501033920134 · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '221226SU'
  and coalesce(proveedor, '') ilike '%surtidor%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '221226SU'
  and coalesce(r.proveedor, '') ilike '%surtidor%'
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
from _fc_su_221226 t
join public.recepciones r
  on r.folio = '221226SU'
 and coalesce(r.proveedor, '') ilike '%surtidor%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- ========== Equilibrio · folio provisional 221226EQ ==========
-- Foto 4. Cliente Luis Angel Palillero Ventura. Total 1333.66 · 66 piezas.
-- Claves EQF → EAN. Lote de fábrica sí. Caducidad del papel NO se escribe.
-- 2 altas: Sinkel dexametasona 8 mg/2 ml · Oseltamivir suspensión 6 mg/ml 60 ml.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_eq_221226 (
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

insert into _fc_eq_221226 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7503002047811', 'EQ-GEP039', 'Geldako ketorolaco 10 mg', 'GEP039 GELDAKO 10 CAPS 10 MG', 12, 21.15, 34.00, 'generico', 'Analgésico', null, 'Cápsula', 'Geldako', 'Gelpharma', 'Caja con 10 cápsulas', 'Ketorolaco', '10 mg', true, true, null, '261853'),
  (2, '7502256040067', 'EQ-DNK001', 'Sinkel dexametasona 8 mg/2 ml', 'DNK001 SINKEL 1 FA 8 MG/2 ML', 20, 7.51, 13.00, 'generico', 'Medicamentos', null, 'Solución inyectable', 'Sinkel', 'Dankel', 'Caja con 1 ampolleta 2 ml', 'Dexametasona', '8 mg/2 ml', true, false, 'https://www.farmacapital.mx/catalogo-propia/sinkel-dexametasona-8mg-7502256040067.jpg', 'D26248'),
  (3, '780083148805', 'EQ-COL226', 'Dolprofen 800 mg', 'COL226 DOLPROFEN 10 TAB 800 MG', 3, 19.67, 32.00, 'generico', 'Antiinflamatorio', null, 'Tableta', 'Dolprofen', 'Collins', 'Caja con 10 tabletas', 'Ibuprofeno', '800 mg', false, true, null, '26142013'),
  (4, '7501349024328', 'EQ-AMS496', 'Ketorolaco sublingual 30 mg', 'AMS496 KETOROLACO SL 4 TAB 30 MG', 10, 5.58, 9.00, 'generico', 'Analgésico', null, 'Tableta sublingual', 'AMSA', 'AMSA', 'Caja con 4 tabletas sublinguales', 'Ketorolaco', '30 mg', true, true, null, 'U26F370'),
  (5, '7502223112346', 'EQ-QUM043', 'Histapharm 5 mg', 'QUM043 HISTAPHARM 10 TAB 5 MG', 2, 23.52, 38.00, 'generico', 'Alergia', null, 'Tableta', 'Histapharm', 'Quimpharma', 'Caja con 10 tabletas', 'Desloratadina', '5 mg', false, true, null, '26HU59'),
  (6, '7501342803418', 'EQ-BEA342', 'Dexametasona 0.5 mg', 'BEA342 DEXAMETASONA 20 TAB 0.5 MG', 2, 7.07, 12.00, 'generico', 'Antiinflamatorio', null, 'Tableta', 'beadvance', 'Beadvance', 'Caja con 20 tabletas', 'Dexametasona', '0.5 mg', true, true, null, '26342001'),
  (7, '7502009746321', 'EQ-MAV300', 'Nisolver prednisolona 1 mg/ml', 'MAV300 NISOLVER 1 SOL 100 ML', 6, 69.59, 87.00, 'marca', 'Medicamentos', null, 'Solución oral', 'Nisolver', 'Maver', 'Frasco 100 ml', 'Prednisolona', '1 mg/ml', true, true, null, '263224'),
  (8, '7501299309407', 'EQ-PHG028', 'Oseltamivir suspensión 6 mg/ml', 'PHG028 OSELTAMIVIR SUSP 6 MG/ML', 1, 193.21, 310.00, 'generico', 'Antiviral', null, 'Suspensión', 'PharmaGen', 'PharmaGen', 'Frasco 60 ml', 'Oseltamivir', '6 mg/ml', true, false, 'https://www.farmacapital.mx/catalogo-propia/oseltamivir-pharmagen-suspension-60ml-7501299309407.jpg', '016064'),
  (9, '7501384504908', 'EQ-ALP0300', 'Ácido acetilsalicílico efervescente 300 mg', 'ALP0300 ACIDO ACETILSALICILICO EF 20 TAB 300 MG', 3, 19.07, 31.00, 'generico', 'Analgésico', null, 'Tableta efervescente', 'Psicofarma', 'Psicofarma', 'Caja con 20 tabletas', 'Ácido acetilsalicílico', '300 mg', false, true, null, 'S011026'),
  (10, '7501573902966', 'EQ-BIO103', 'Nafich crema 1%', 'BIO103 NAFICH 1 CMA 1% 15 G', 2, 13.03, 21.00, 'generico', 'Dermatología', null, 'Crema', 'Nafich', 'Biomep', 'Tubo 15 g', 'Terbinafina', '1%', false, true, null, 'CG2603'),
  (11, '7501075715927', 'EQ-NOV025', 'Vermisen 200 mg', 'NOV025 VERMISEN 6 TAB 200 MG', 5, 11.93, 20.00, 'generico', 'Gastro', null, 'Tableta', 'Vermisen', 'Novag', 'Caja con 6 tabletas', 'Albendazol', '200 mg', false, true, null, '790055');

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
  'Alta Equilibrio 221226EQ · 2026-12-22 · listo para pistola',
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
  from _fc_eq_221226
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
  from _fc_eq_221226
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
  from _fc_eq_221226
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Equilibrio',
  '221226EQ',
  '2026-12-22',
  1333.66,
  'borrador',
  'Equilibrio · folio provisional 221226EQ (encabezado no sale) · cliente Luis Angel Palillero Ventura · 22-dic-2026 · 11 renglones / 66 pzas · 1333.66 · IVA 0 · lote de fábrica en el renglón; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '221226EQ'
    and coalesce(proveedor, '') ilike '%equilibrio%'
);

update public.recepciones
set
  total_ticket = 1333.66,
  fecha = '2026-12-22',
  proveedor = 'Equilibrio',
  notas = 'Equilibrio · folio provisional 221226EQ (encabezado no sale) · cliente Luis Angel Palillero Ventura · 22-dic-2026 · 11 renglones / 66 pzas · 1333.66 · IVA 0 · lote de fábrica en el renglón; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '221226EQ'
  and coalesce(proveedor, '') ilike '%equilibrio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '221226EQ'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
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
from _fc_eq_221226 t
join public.recepciones r
  on r.folio = '221226EQ'
 and coalesce(r.proveedor, '') ilike '%equilibrio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- Pedialyte cereza: el ticket trae 7501033920134. Si la botella nueva marca 7501033956638,
-- ese código queda en la descripción para que la pistola lo reconozca.
update public.productos
set descripcion = case
  when coalesce(descripcion, '') like '%7501033956638%' then descripcion
  else trim(both from coalesce(descripcion, '') || ' EAN vigente de catálogo Abbott 7501033956638.')
end
where codigo_barras = '7501033920134';

-- VERIFICACION
select
  r.proveedor,
  r.folio,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.pendiente_alta) as sin_catalogo
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio in ('221226CF', '221226SU', '221226EQ')
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.proveedor, r.folio;
