-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tickets 12-dic-2026: Nadro 6093341904 · Cityfarma S00517 · IFC 138653 · City Mark 001444 · Equilibrio 455222
-- Merge a GitHub NO crea la cola. Este Run sí.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- =============================================================================

rollback;

-- ========== Nadro 6093341904 ==========
-- Nadro · folio 6093341904 · 2026-12-11 · total $2,765.35 · 13 renglones / 29 pzas
-- 6 alta(s) stock 0. 7 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_nd_6093341904 (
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

insert into _fc_nd_6093341904 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '3337875773430', 'FC-75773430', 'CeraVe limpiador espumoso hidratante', 'AC LIMP CERAVE ESPUM HIDRA 236ML', 1, 195.93, 245, 'marca', 'Cuidado de la piel', null, 'Gel limpiador', 'CeraVe', 'L''Oréal', 'Frasco 236 ml', null, null, false, true, null, null),
  (2, '7501318644335', 'FC-18644335', 'Canesten crema 1%', 'CANESTEN 1% 30 G CRA', 1, 89.25, 112, 'marca', 'Dermatología', null, 'Crema', 'Canesten', 'Bayer', 'Tubo 30 g', 'Clotrimazol', '1%', false, false, null, 'GP03HET'),
  (3, '7501318645080', 'FC-8645080', 'Canesten V crema', 'CANESTEN VAG 20 G CRA', 2, 149.5, 187, 'marca', 'Medicamentos', null, 'Crema vaginal', 'Canesten V', 'Bayer', 'Tubo 20 g + aplicadores', 'Clotrimazol', '1%', false, true, null, null),
  (4, '7501318646223', 'FC-8646223', 'Canesten V 200 mg', 'CANESTEN-V 3 DIAS 200MG 3 OV', 2, 162.5, 204, 'marca', 'Medicamentos', null, 'Óvulo', 'Canesten', 'Bayer', 'Caja con 3 óvulos', 'Clotrimazol', '200 mg', false, true, 'https://www.farmacapital.mx/catalogo-propia/canesten-v-ovulos-200mg-3-7501318646223.jpg', null),
  (5, '7501318645295', 'FC-18645295', 'Canesten V Duo', 'CANESTEN-VD 3D200MG/OVSVE+CRA', 1, 184, 230, 'marca', 'Medicamentos', null, 'Óvulo + crema', 'Canesten', 'Bayer', 'Óvulos + crema vaginal', 'Clotrimazol', '200 mg', false, false, null, null),
  (6, '070942303460', 'FC-42303460', 'GUM Trav-Ler interdental 0.8', 'CEP DENT GUM TRAV-LER INTERDENTAO.8', 2, 66.5, 84, 'marca', 'Cuidado personal', null, 'Cepillo interdental', 'GUM', 'Sunstar', 'Blíster', null, '0.8 mm', false, true, null, null),
  (7, '736085132069', 'FC-85132069', 'Nazil Ofteno', 'NAZIL OFTENO GTS 15 ML', 1, 73.82, 93, 'marca', 'Medicamentos', null, 'Gotas oftálmicas', 'Nazil', 'Sophia', 'Frasco gotero 15 ml', 'Nafazolina', '1 mg/ml', false, true, null, '4034539'),
  (8, '7506452400212', 'FC-52400212', 'Ajolotius jengibre hiedra', 'PAST AJOLOTIUS JENGI-HEDE C/10 S', 10, 19.88, 25, 'marca', 'Herbolario', null, 'Pastillas', 'Ajolotius', 'Bioalimentos Nat', 'Caja con 10 pastillas', 'Jengibre / hiedra', null, false, true, null, 'L032029'),
  (9, '7501124103279', 'FC-24103279', 'Pramigel', 'PRAMIGEL 10/200/50 MG 20 CPR', 2, 285.49, 357, 'marca', 'Medicamentos', null, 'Comprimidos', 'Pramigel', null, 'Caja con 20 comprimidos', null, '10/200/50 mg', true, false, null, null),
  (10, '7506460100753', 'FC-60100753', 'Sico Play fresa', 'PRESERV SICO PLAY FRESA C/3', 1, 42.5, 54, 'marca', 'Salud sexual', null, 'Preservativo', 'Sico', 'Sico', 'Caja con 3', null, null, false, false, null, 'L042030'),
  (11, '7506460100807', 'FC-60100807', 'Sico Play Mix', 'PRESERV SICO PLAY MIX C/5', 1, 67.59, 85, 'marca', 'Salud sexual', null, 'Preservativo', 'Sico', 'Sico', 'Caja con 5', null, null, false, false, null, 'L022031'),
  (12, '7506460100760', 'FC-60100760', 'Sico Play texturizado', 'PRESERV SICO PLAY TEX C/3', 3, 42.5, 54, 'marca', 'Salud sexual', null, 'Preservativo', 'Sico', 'Sico', 'Caja con 3', null, null, false, false, null, 'L092030'),
  (13, '7501058714305', 'FC-50724298', 'Tempra jarabe infantil', 'TEMPRA INF 3.2 G 120ML JBE', 2, 175.72, 220, 'marca', 'Analgésico', null, 'Jarabe', 'Tempra', 'RB Health', 'Frasco 120 ml', 'Paracetamol', '3.2 g / 120 ml', false, true, null, 'ABL5118');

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
  'Alta Nadro 6093341904 · 2026-12-11 · listo para pistola',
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
  from _fc_nd_6093341904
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
  from _fc_nd_6093341904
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
  from _fc_nd_6093341904
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093341904',
  '2026-12-11',
  2765.35,
  'borrador',
  'Nadro México Sur · folio 6093341904 · 11-dic-2026 · entrega FARMACAPITAL (LA CAP) · 13 renglones / 29 pzas · $2,765.35 · costo = valor unitario sin IVA · lote en factura si legible; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093341904'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 2765.35,
  fecha = '2026-12-11',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093341904 · 11-dic-2026 · entrega FARMACAPITAL (LA CAP) · 13 renglones / 29 pzas · $2,765.35 · costo = valor unitario sin IVA · lote en factura si legible; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093341904'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093341904'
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
from _fc_nd_6093341904 t
join public.recepciones r
  on r.folio = '6093341904'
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

-- ========== Cityfarma Iztapalapa S00517 ==========
-- Cityfarma Iztapalapa · folio S00517 · 2026-12-12 · total $5,773.73 · 28 renglones / 138 pzas
-- 6 alta(s) stock 0. 22 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_cf_s00517 (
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

insert into _fc_cf_s00517 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7500462746643', 'FC-62746643', 'Ajolotius menta eucalipto', 'AJOLOTIUS C10 PAST MENTA EUCALIPTO', 5, 17.92, 23, 'marca', 'Herbolario', null, 'Pastillas', 'Ajolotius', 'Bioalimentos Nat', 'Caja con 10 pastillas', null, null, false, true, null, 'L8A0831B'),
  (2, '7502216793378', 'FC-16793378', 'Amlodipino 5 mg', 'AMLODIPINO TAB 5MG C100 ULTRA', 4, 30.24, 49, 'generico', 'Medicamentos', null, 'Tabletas', 'Ultra', 'Ultra', 'Frasco con 100 tabletas', 'Amlodipino', '5 mg', true, false, null, '6FM203B'),
  (3, '780083140922', 'FC-2001A890', 'Ampigrin Adulto', 'AMPIGRIN ADULT AMP C 3 AMP COLLINS 40', 5, 72.73, 91, 'marca', 'Medicamentos', null, 'Solución inyectable', 'Ampigrin', 'Collins', 'Caja con 3 ámpulas', 'Ampicilina', null, true, true, null, '26240216'),
  (4, '7501537103767', 'FC-37103767', 'Brulin dexametasona 8 mg/2 ml', 'BRULIN DEXAMETASONA SOL 8MG/2ML C1 AMP 2ML', 10, 6.8, 11, 'generico', 'Medicamentos', null, 'Solución inyectable', 'Brulin', 'Bruluart', 'Ámpula 2 ml', 'Dexametasona', '8 mg/2 ml', true, false, null, '2605425'),
  (5, '7501537103354', 'FC-37103354', 'Brunadol infantil', 'BRUNADOL SUSP INF 100/125 MG 5ML BRULUART 60', 2, 33.79, 55, 'generico', 'Antiinflamatorio', null, 'Suspensión', 'Brunadol', 'Bruluart', 'Frasco 60 ml', 'Paracetamol / naproxeno', '100/125 mg/5 ml', false, true, null, '2608576'),
  (6, '7501318646223', 'FC-8646223', 'Canesten V 200 mg', 'CANESTEN V OVULOS C/3', 2, 153.69, 193, 'marca', 'Medicamentos', null, 'Óvulo', 'Canesten', 'Bayer', 'Caja con 3 óvulos', 'Clotrimazol', '200 mg', false, true, 'https://www.farmacapital.mx/catalogo-propia/canesten-v-ovulos-200mg-3-7501318646223.jpg', 'M260814B'),
  (7, '7501318645080', 'FC-8645080', 'Canesten V crema', 'CANESTEN V CRA 20 GR 40 MAYO 28', 2, 141.95, 178, 'marca', 'Medicamentos', null, 'Crema vaginal', 'Canesten V', 'Bayer', 'Tubo 20 g', 'Clotrimazol', '1%', false, true, null, 'GP03K0V'),
  (8, '7502208894557', 'FC-08894557', 'Ceftriaxona 1 g', 'CEFTRIAXONA 1G SOL INY BRULUART AGOSTO 27', 20, 14.47, 24, 'generico', 'Antibiótico', null, 'Solución inyectable', 'Bruluart', 'Bruluart', 'Frasco ámpula 1 g', 'Ceftriaxona', '1 g', true, false, null, '5101441'),
  (9, '7501537102982', 'FC-DB3B2584', 'Celesbitan', 'CELESBITAN SOL INY 8MG BETAMETASONA BRULUART', 5, 16.8, 27, 'generico', 'Antiinflamatorio', null, 'Solución inyectable', 'Celesbitan', 'Bruluart', 'Frasco ámpula', 'Betametasona', '8 mg', true, true, null, '2610940'),
  (10, '7502009740763', 'FC-F22C72BE', 'Clamoxin 12H 875/125 mg', 'CLAMOXIN 12H 875 125MG C10 TBS AMOXI ACLAV 05 MAVER', 5, 53.16, 67, 'marca', 'Antibiótico', null, 'Tabletas', 'Clamoxin', 'Maver', 'Caja con 10 tabletas', 'Amoxicilina / ácido clavulánico', '875/125 mg', true, true, null, '266592'),
  (11, '7502009740503', 'FC-516C2E89', 'Clamoxin 12H Jr suspensión', 'CLAMOXIN 12H JR 400 MG SUSP AMOXI AC CLAV MAVER', 3, 35.48, 45, 'marca', 'Antibiótico', null, 'Suspensión', 'Clamoxin', 'Maver', 'Frasco suspensión', 'Amoxicilina / ácido clavulánico', '400/57 mg/5 ml', true, true, null, '262743'),
  (12, '7502009740992', 'FC-5F30F9D4', 'Clamoxin 500/125 mg', 'CLAMOXIN 500 125 MG C10 AMOXI A CLAV MAVER', 5, 49.05, 62, 'marca', 'Antibiótico', null, 'Tabletas', 'Clamoxin', 'Maver', 'Caja con 10 tabletas', 'Amoxicilina / ácido clavulánico', '500/125 mg', true, true, null, '256780'),
  (13, '7502009740206', 'FC-6519183A', 'Clamoxin suspensión 125/31.25', 'CLAMOXIN SUSP 125 31 25 MG 5 ML AMOXI A CLAV MAVER', 5, 26.35, 33, 'marca', 'Antibiótico', null, 'Suspensión', 'Clamoxin', 'Maver', 'Frasco 60 ml', 'Amoxicilina / ácido clavulánico', '125/31.25 mg/5 ml', true, true, null, '233190'),
  (14, '7502009740213', 'FC-F48FF7EF', 'Clamoxin suspensión 250/62.5', 'CLAMOXIN SUSP 250 62 5MG 60 ML AMOXI A CLAV MAVER', 5, 32.58, 41, 'marca', 'Antibiótico', null, 'Suspensión', 'Clamoxin', 'Maver', 'Frasco 60 ml', 'Amoxicilina / ácido clavulánico', '250/62.5 mg/5 ml', true, true, null, '263901'),
  (15, '7502009745140', 'FC-09745140', 'Clamoxin S suspensión', 'CLAMOXIN SUSP 600 42 9 5ML AMOXI AC CLAV MAVER', 5, 47.41, 60, 'marca', 'Antibiótico', null, 'Suspensión', 'Clamoxin', 'Maver', 'Frasco 50 ml', 'Amoxicilina / ácido clavulánico', '600/42.9 mg/5 ml', true, true, null, '261836'),
  (16, '7502004401454', 'EQ-OFF010', 'Dexne oftálmico', 'DEXNE OFT GTS 4ML DEXAMETA NEOMI OFFENBACH', 4, 31.71, 51, 'generico', 'Medicamentos', null, 'Gotas oftálmicas', 'Dexne', 'Offenbach', 'Frasco gotero', 'Dexametasona / neomicina', null, true, true, null, '268052'),
  (17, '7503027446279', 'FC-5C8C9C11', 'Gelubrin 600 mg', 'GELUBRIN 600MG C10 CAPS IBUPROFENO PROGELA 280', 10, 19.85, 25, 'marca', 'Antiinflamatorio', null, 'Cápsulas', 'Gelubrin', 'Progela', 'Caja con 10 cápsulas', 'Ibuprofeno', '600 mg', false, true, null, 'U0592'),
  (18, '7501328979496', 'FC-89794961', 'Histiacil NF infantil', 'HISTIACIL NF INF JBE 150 ML 42', 2, 115.77, 145, 'marca', 'Respiratorio', null, 'Jarabe', 'Histiacil', 'Opella', 'Frasco 150 ml', 'Ambroxol / dextrometorfano', null, false, true, null, 'GMX1226'),
  (19, '7501349024328', 'FC-49024328', 'Ketorolaco 30 mg', 'KETOROLACO 30MG C/4 TAB AMSA 100', 10, 6.19, 10, 'generico', 'Analgésico', null, 'Tabletas sublinguales', 'AMSA', 'AMSA', 'Caja con 4 tabletas', 'Ketorolaco', '30 mg', true, true, null, '026F370'),
  (20, '7502216796119', 'FC-16796119', 'Losartán / hidroclorotiazida 100/25 mg', 'LOSARTAN HIDROCLOROTIAZIDA 100 25MG C15TAB ULTRA', 2, 34.85, 56, 'generico', 'Medicamentos', null, 'Tabletas', 'Ultra', 'Ultra', 'Caja con 15 tabletas', 'Losartán / hidroclorotiazida', '100/25 mg', true, false, null, '6GM102A'),
  (21, '7506494600021', 'FC-94600021', 'Losartán / hidroclorotiazida 50/12.5 mg', 'LOSARTAN HIDROCLOROTIAZIDA 50 12.5MG C30COMP SCHOEN', 2, 23.54, 38, 'generico', 'Medicamentos', null, 'Comprimidos', 'Schoen', 'Schoen', 'Caja con 30 comprimidos', 'Losartán / hidroclorotiazida', '50/12.5 mg', true, false, null, '219086'),
  (22, '7501417007666', 'FC-17007666', 'Magnesia Coyoacán', 'MAGNESIA COYOACAN 7GR C 3 CUBOS', 2, 63.61, 80, 'marca', 'Digestivo', null, 'Cubos', 'Magnesia Coyoacán', null, 'Caja con 3 cubos de 7 g', 'Hidróxido de magnesio', '7 g', false, false, null, '0000526'),
  (23, '7501537102067', 'FC-537102067', 'Soltrim suspensión', 'SOLTRIM SUSP 120 ML TRIMETOP SULFAMET BRULUART', 4, 24.26, 39, 'generico', 'Antibiótico', null, 'Suspensión', 'Soltrim', 'Bruluart', 'Frasco 120 ml', 'Trimetoprima / sulfametoxazol', '40/200 mg/5 ml', true, true, null, '2608678'),
  (24, '7501080912083', 'FC-80912083', 'Sterimar solución nasal', 'STERIMAR SOLUCION C 50 ML', 4, 114.84, 144, 'marca', 'Medicamentos', null, 'Spray nasal', 'Sterimar', 'Sofibel', 'Frasco 50 ml', null, null, false, true, null, 'FE4247B'),
  (25, '7501008499702', 'FC-08499702', 'Tabcin Pods Noche', 'TABCIN PODS NOCHE C12 CAPS OCTUBRE 27 BAYER', 5, 65.11, 82, 'marca', 'Respiratorio', null, 'Cápsulas', 'Tabcin', 'Bayer', 'Caja con 12 cápsulas', 'Paracetamol / fenilefrina / dextrometorfano / doxilamina', null, false, true, null, 'X26TP7'),
  (26, '7501349025844', 'FC-49025844', 'Telmisartán 40 mg', 'TELMISARTAN 40MG C28 AMSA', 4, 31.95, 52, 'generico', 'Hipertensión', null, 'Tabletas', 'AMSA', 'AMSA', 'Caja con 28 tabletas', 'Telmisartán', '40 mg', true, true, null, 'U26J357'),
  (27, '7501058715555', 'FC-58715555', 'Tempra Fen infantil', 'TEMPRA FEN INF 100ML FSA', 4, 182.18, 228, 'marca', 'Antiinflamatorio', null, 'Suspensión', 'Tempra', 'RB Health', 'Frasco 100 ml', 'Ibuprofeno', '200 mg/5 ml', false, true, null, 'AJC509'),
  (28, '7501058714305', 'FC-50724298', 'Tempra jarabe infantil', 'TEMPRA JBE INF 3 2 100ML', 2, 174.41, 219, 'marca', 'Analgésico', null, 'Jarabe', 'Tempra', 'RB Health', 'Frasco 120 ml', 'Paracetamol', '3.2 g / 120 ml', false, true, null, 'ABJ6607');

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
  'Alta Cityfarma Iztapalapa S00517 · 2026-12-12 · listo para pistola',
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
  from _fc_cf_s00517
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
  from _fc_cf_s00517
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
  from _fc_cf_s00517
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Cityfarma Iztapalapa',
  'S00517',
  '2026-12-12',
  5773.73,
  'borrador',
  'Cityfarma Iztapalapa · ticket recolección S00517 · 12-dic-2026 13:15 · cliente Luis Angel · 28 renglones / 138 pzas · $5,773.73 · lote de fábrica en renglón; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'S00517'
    and coalesce(proveedor, '') ilike '%cityfarma%'
);

update public.recepciones
set
  total_ticket = 5773.73,
  fecha = '2026-12-12',
  proveedor = 'Cityfarma Iztapalapa',
  notas = 'Cityfarma Iztapalapa · ticket recolección S00517 · 12-dic-2026 13:15 · cliente Luis Angel · 28 renglones / 138 pzas · $5,773.73 · lote de fábrica en renglón; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = 'S00517'
  and coalesce(proveedor, '') ilike '%cityfarma%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'S00517'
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
from _fc_cf_s00517 t
join public.recepciones r
  on r.folio = 'S00517'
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

-- ========== IFC F8 Tienda 138653 ==========
-- IFC F8 Tienda · folio 138653 · 2026-12-12 · total $315.00 · 3 renglones / 18 pzas
-- 0 alta(s) stock 0. 3 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_ifc_138653 (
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

insert into _fc_ifc_138653 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7503002045008', 'FC-1FBF5206', 'Reomatolum Del Viejito', 'POMADA REOMATOLUM DEL VIEJITO 60G', 10, 24, 30, 'marca', 'Antiinflamatorio', null, 'Pomada', 'Del Viejito', null, 'Pomo 60 g', null, null, false, true, 'https://www.farmacapital.mx/catalogo-propia/reomatolum-del-viejito-60g.jpg', null),
  (2, null, 'FC-IFC-81676', 'Broche para venda económico Saniclip C/12', 'BROCHE VENDA ECONOMICO C/12 SANICLIP 2953 81676', 2, 12, 15, 'marca', 'Material de curación', null, null, 'Saniclip', 'IFC', 'Paquete con 12 broches', null, null, false, true, null, null),
  (3, '3311000001209', 'FC-D4AC123B', 'Aceite de almendras Mercurio', 'MERCURIO ACEITE ALMENDRAS C/25 790527 84525', 6, 8.5, 11, 'marca', 'Cuidado personal', null, 'Aceite', 'Mercurio', 'Mercurio', 'Frasco (pieza de C/25)', 'Aceite de almendras', null, false, true, null, null);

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
  'Alta IFC F8 Tienda 138653 · 2026-12-12 · listo para pistola',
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
  from _fc_ifc_138653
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
  from _fc_ifc_138653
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
  from _fc_ifc_138653
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'IFC F8 Tienda',
  '138653',
  '2026-12-12',
  315,
  'borrador',
  'IFC F8 Tienda / Farma Centre · folio 138653 · 12-dic-2026 13:06 · MAYOREO+MENUDEO · 3 renglones / 18 pzas · $315.00 · sin EAN GS1 en pomada/broche: ligar código de caja · aceite almendras EAN interno 3311000001209 · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '138653'
    and coalesce(proveedor, '') ilike '%ifc%'
);

update public.recepciones
set
  total_ticket = 315,
  fecha = '2026-12-12',
  proveedor = 'IFC F8 Tienda',
  notas = 'IFC F8 Tienda / Farma Centre · folio 138653 · 12-dic-2026 13:06 · MAYOREO+MENUDEO · 3 renglones / 18 pzas · $315.00 · sin EAN GS1 en pomada/broche: ligar código de caja · aceite almendras EAN interno 3311000001209 · cola Recibir',
  updated_at = now()
where folio = '138653'
  and coalesce(proveedor, '') ilike '%ifc%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '138653'
  and coalesce(r.proveedor, '') ilike '%ifc%'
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
from _fc_ifc_138653 t
join public.recepciones r
  on r.folio = '138653'
 and coalesce(r.proveedor, '') ilike '%ifc%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- ========== City Mark 001444 ==========
-- City Mark · folio 001444 · 2026-12-12 · total $2,896.14 · 49 renglones / 87 pzas
-- 15 alta(s) stock 0. 34 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_cm_001444 (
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

insert into _fc_cm_001444 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501026462078', 'FC-26462078', 'Ternura chupón flor-balón miel', 'TERNURA FLOR-BALON 18 PZS CHUPON CON MIEL', 1, 61.02, 77, 'marca', 'Bebés', null, 'Chupón', 'Ternura', null, 'Paquete', null, null, false, true, null, null),
  (2, '7506306245990', 'FC-06245990', 'Zest Aqua', 'JBN ZEST AQUA FRESCO 135 G', 7, 17.49, 22, 'marca', 'Cuidado personal', null, 'Jabón en barra', 'Zest', null, '135 g', null, null, false, true, null, null),
  (3, '7506306246010', 'FC-06246010', 'Zest pepino y sábila', 'JBN ZEST PEPINO SABILA RENO 135G', 4, 17.49, 22, 'marca', 'Cuidado personal', null, 'Jabón en barra', 'Zest', null, '135 g', null, null, false, true, null, null),
  (4, '7506346600469', 'FC-46600469', 'Kohn vaso copro', 'KOHN VASO COPRO', 10, 3.96, 5, 'marca', 'Botiquín', null, 'Vaso', 'Kohn', null, '1 pieza', null, null, false, false, null, null),
  (5, '7509552909821', 'FC-52909821', 'Obao Rosa Tea roll-on', 'DESOD OBAO RSA TEN 48H R-ON 65G', 1, 30.72, 39, 'marca', 'Cuidado personal', null, 'Roll-on', 'Obao', null, '65 g', null, null, false, true, null, null),
  (6, '7509552933925', 'FC-52933925', 'Obao Derma Eficacia roll-on', 'DESOD OBAO DER-EFIC PROB R-ON 65GN', 1, 33.97, 43, 'marca', 'Cuidado personal', null, 'Roll-on', 'Obao', null, '65 g', null, null, false, false, null, null),
  (7, '037836040535', 'FC-36040535', 'Ricitos de Oro crema corporal lavanda', 'RICITOS DE ORO 100ML CRA CORP LAVANDA C3 6 AB', 2, 18.9, 24, 'marca', 'Cuidado bebé', null, 'Crema corporal', 'Ricitos de Oro', 'Grisi', '100 ml', null, null, false, true, null, null),
  (8, '4005808802838', 'FC-08802838', 'Nivea Softmilk', 'CRA NIVEA B SOFMILK SEC400ML', 1, 84.49, 106, 'marca', 'Cuidado de la piel', null, 'Crema', 'Nivea', 'Beiersdorf', '400 ml', null, null, false, true, null, null),
  (9, '037836041303', 'FC-36041303', 'Hinds Inspiration líquida 230 ml', 'CRA HINDS INSP LIQ RCA 230ML', 1, 35.79, 45, 'marca', 'Cuidado de la piel', null, 'Crema líquida', 'Hinds', 'Grisi', '230 ml', null, null, false, false, null, null),
  (10, '037836041266', 'FC-36041266', 'Hinds clásica rosa 230 ml', 'CRA HINDS LIQ RSA RCA 230ML', 1, 36.49, 46, 'marca', 'Cuidado personal', null, 'Crema', 'Hinds', 'Grisi', '230 ml', null, null, false, true, null, null),
  (11, '7506425652716', 'FC-25652716', 'Escudo Azul Rey', 'JBN ESCUDO AZUL REY 135G', 5, 13.5, 17, 'marca', 'Higiene', null, 'Jabón', 'Escudo', null, '135 g', null, null, false, true, null, null),
  (12, '7501048695805', 'FC-48695805', 'Protec Vendalastic 10 cm × 5 m', 'PROTEC VENDALASTIC 10CMX5M VENDA ELASTICA C 12 PZS', 1, 85.79, 108, 'marca', 'Botiquín', null, 'Venda elástica', 'Protec', null, '10 cm × 5 m', null, null, false, false, null, null),
  (13, '7501048640829', 'FC-46640629', 'Venda de yeso Protec 20 cm × 2.75 m', 'PROTEC 20CMX2.75M 1 PZA VENDA DE YESO C12 PZS', 4, 39.38, 50, 'marca', 'Botiquín', null, 'Venda de yeso', 'Protec', null, '20 cm × 2.75 m', null, null, false, true, null, null),
  (14, '7891024028018', 'FC-24028018', 'Colgate Total 12 Clean Mint', 'ENJ BUC COLGATE TOTAL12 CLEAN 500ML', 1, 79.86, 100, 'marca', 'Cuidado personal', null, 'Enjuague', 'Colgate', null, '500 ml', null, null, false, true, null, null),
  (15, '7500435129749', 'FC-35129749', 'Oral-B Essential Floss', 'HILO DENT ORAL-B ESS FLOSS 2PACK', 1, 70.77, 89, 'marca', 'Cuidado personal', null, 'Hilo dental', 'Oral-B', null, '2 × 50 m', null, null, false, true, null, null),
  (16, '7501565603321', 'FC-65603321', 'Venda enyesada Galia 10 cm × 2.75 m', 'VENDA ENYESADA GALIA 10 CM X 2.75 M', 4, 20.14, 26, 'marca', 'Botiquín', null, 'Venda de yeso', 'Galia', null, '10 cm × 2.75 m', null, null, false, false, null, null),
  (17, '4068359345674', 'FC-59345674', 'Koleston Rubio Mediano 70', 'KOLESTON TIN RUBIO MEDIANO 70', 1, 53.34, 67, 'marca', 'Cuidado del cabello', null, 'Tinte', 'Koleston', 'Wella', 'Kit 1 aplicación', null, null, false, true, null, null),
  (18, '3614225108860', 'FC-25108860', 'Koleston 674 Tabaco Cobrizo', 'TIN KOLESTON CRA TABACO CZO 674', 1, 53.46, 67, 'marca', 'Cuidado personal', null, 'Tinte', 'Koleston', 'Wella', 'Kit 1 aplicación', null, null, false, true, null, null),
  (19, '7501019002069', 'FC-19002069', 'Saba Teens Noche con alas', 'TAS SANIT SABA TEENS NOC ALAS C/10', 2, 31.72, 40, 'marca', 'Higiene femenina', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 10', null, null, false, false, null, null),
  (20, '7501019007606', 'FC-19007606', 'Saba Confort Manzanilla Nocturna', 'TAS SANIT SABA CONF MZLLA NOCT C/A8M', 2, 19.94, 25, 'marca', 'Higiene femenina', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 8', null, null, false, true, null, null),
  (21, '7501019006654', 'FC-19006654', 'Saba Buenas Noches largas', 'TAS SANIT SABA B-NOCHES LGA C/12', 1, 40.9, 52, 'marca', 'Higiene femenina', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 12', null, null, false, false, null, null),
  (22, '7501019006609', 'FC-19006609', 'Saba Buenas Noches sin alas', 'TAS SANIT SABA B-NOCHES S/ALA C/10', 1, 34.27, 43, 'marca', 'Higiene', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 10', null, null, false, true, null, null),
  (23, '7506192511261', 'FC-92511261', 'Nutribela Bio Colágeno', 'CRA NUTRIBELA10 BIO COLAGENO 300GN', 1, 41.84, 53, 'marca', 'Cuidado personal', null, 'Crema', 'Nutribela', null, '300 g', null, null, false, true, null, null),
  (24, '7506192511643', 'FC-92511643', 'Nutribela sérum argán', 'TRAT CAP NUTRIBELA SER ARGAN 300GN', 1, 41.43, 52, 'marca', 'Cuidado del cabello', null, 'Tratamiento', 'Nutribela', null, '300 g', null, null, false, true, null, null),
  (25, '7506306256026', 'FC-06256026', 'Dove Derma Care Hydra Alivio', 'ACOND DOVE DERMA CARE H-ALIV400ML', 1, 77.95, 98, 'marca', 'Higiene', null, 'Acondicionador', 'Dove', null, '400 ml', null, null, false, true, null, null),
  (26, '7501056340100', 'FC-56340100', 'Sedal Anti Sponge', 'CRA SEDAL ANTI SPONGE 300 ML', 1, 50.06, 63, 'marca', 'Cuidado personal', null, 'Crema', 'Sedal', null, '300 ml', null, null, false, true, null, null),
  (27, '7506195129166', 'FC-95129166', 'Oral-B 3D White Advantage', 'CEP DENT ORAL-B 3DW ADVANT MED2X1', 2, 56.62, 71, 'marca', 'Higiene', null, 'Cepillo dental', 'Oral-B', null, 'Pack 2×1', null, null, false, true, null, null),
  (28, '7506306210905', 'FC-06210905', 'Sedal Micelar Arroz', 'CRA SEDAL P/PEI MICEL - ARROZ 300ML', 1, 50.06, 63, 'marca', 'Cuidado personal', null, 'Crema para peinar', 'Sedal', null, '300 ml', null, null, false, true, null, null),
  (29, '3614225108914', 'FC-25108914', 'Koleston 77 Castaño Bambi', 'TIN KOLESTON CRA CAST BAMBI 77', 1, 53.34, 67, 'marca', 'Cuidado personal', null, 'Tinte', 'Koleston', 'Wella', 'Kit 1 aplicación', null, null, false, true, null, null),
  (30, '7509552844849', 'FC-52844849', 'Obao R-Nat Fresia roll-on', 'DESOD OBAO R-NAT FRESIA R-ON 65G', 1, 30.72, 39, 'marca', 'Cuidado personal', null, 'Roll-on', 'Obao', null, '65 g', null, null, false, false, null, null),
  (31, '7502245720567', 'FC-45720567', 'SilkHair quitaesmalte coco', 'SILKHAIR QUITA ESMALTE COCO 100 ML', 1, 17.2, 22, 'marca', 'Higiene', null, 'Quitaesmalte', 'SilkHair', null, '100 ml', null, null, false, true, null, null),
  (32, '7502245720574', 'FC-45720574', 'SilkHair quitaesmalte uva', 'SILKHAIR QUITA ESMALTE UVA 100ML', 2, 17.21, 22, 'marca', 'Higiene', null, 'Quitaesmalte', 'SilkHair', null, '100 ml', null, null, false, true, null, null),
  (33, '7501027254436', 'FC-27254436', 'Obao Frescura Intensa roll-on', 'DESOD OBAO FRESC INT R-ON 65G', 1, 30.71, 39, 'marca', 'Cuidado personal', null, 'Roll-on', 'Obao', null, '65 g', null, null, false, false, null, null),
  (34, '7509552906158', 'FC-52906158', 'Obao Fresquísima roll-on', 'DESOD OBAOFRESQUISSIMAR-ON65G', 1, 30.72, 39, 'marca', 'Higiene', null, 'Roll-on', 'Obao', null, '65 g', null, null, false, true, null, null),
  (35, '7509552903348', 'FC-52903348', 'Elvive Colorvive mascarilla', 'TRA MASC ELVIVE C-VIVE CAB TEN 300 G', 2, 54.34, 68, 'marca', 'Cuidado del cabello', null, 'Mascarilla', 'Elvive', 'L''Oréal', '300 g', null, null, false, true, null, null),
  (36, '7506306251137', 'FC-06251137', 'Ego Men Ultra Intense gel', 'GEL EGO MEN ULTRA INTENSE 450 ML', 1, 39.39, 50, 'marca', 'Cuidado personal', null, 'Gel', 'Ego', null, '450 ml', null, null, false, false, null, null),
  (37, '7502245720550', 'FC-45720550', 'SilkHair quitaesmalte mora azul', 'SILKHAIR QUITA ESMALTE MORA AZUL 100ML', 1, 17.2, 22, 'marca', 'Higiene', null, 'Quitaesmalte', 'SilkHair', null, '100 ml', null, null, false, true, null, null),
  (38, '7502245720093', 'FC-45720093', 'SilkHair silica cereza/fresa', 'SILICA SILKHAIR-F CEREZ/FRESA 120ML', 1, 33.16, 42, 'marca', 'Cuidado personal', null, 'Silicona capilar', 'SilkHair', null, '120 ml', null, null, false, true, null, null),
  (39, '7502245720086', 'FC-45720086', 'SilkHair silica coco', 'SILICA SILKHAIR-F COCO 120 ML', 2, 33.17, 42, 'marca', 'Cuidado personal', null, 'Silicona capilar', 'SilkHair', null, '120 ml', null, null, false, true, null, null),
  (40, '7502245720024', 'FC-45720024', 'SilkHair silica kiwi/fresa', 'SILICA SILKHAIR-F KIWI / FRSA 120ML', 1, 33.16, 42, 'marca', 'Cuidado personal', null, 'Silicona capilar', 'SilkHair', null, '120 ml', null, null, false, true, null, null),
  (41, '7501054503095', 'FC-54503095', 'Nivea Soft tarro', 'CRA NIVEA SDA TARRO 100 ML', 2, 60.75, 76, 'marca', 'Cuidado personal', null, 'Crema', 'Nivea', 'Beiersdorf', '100 ml', null, null, false, true, null, null),
  (42, '7502245720215', 'FC-45720215', 'SilkHair quitaesmalte cereza', 'QUITA ESM SILKHAIR CEREZA 120 ML', 1, 17.2, 22, 'marca', 'Higiene', null, 'Quitaesmalte', 'SilkHair', null, '120 ml', null, null, false, true, null, null),
  (43, '7509546687001', 'FC-46687001', 'Palmolive Neutro Balance + procolágeno', 'SH PALMOL N-BAL DP+PROCOLAG 680MLN', 1, 80.17, 101, 'marca', 'Higiene', null, 'Shampoo', 'Palmolive', null, '680 ml', null, null, false, false, null, null),
  (44, '7501007457796', 'FC-07457796', 'Pantene Brillo Extremo', 'SH PANT BRILLO EXTREMO 400 ML', 1, 74.96, 94, 'marca', 'Higiene', null, 'Shampoo', 'Pantene', null, '400 ml', null, null, false, true, null, null),
  (45, '7500435020084', 'FC-35020084', 'Head & Shoulders Alivio Instantáneo', 'SH H&S ALIVIO INSTANT 375ML', 1, 73.77, 93, 'marca', 'Higiene', null, 'Shampoo', 'Head & Shoulders', null, '375 ml', null, null, false, false, null, null),
  (46, '7509546017389', 'FC-46017389', 'Palmolive Optims Extinción 2en1', 'SH PALMOL OPT EXTIN 2EN1 700ML', 1, 77.84, 98, 'marca', 'Higiene', null, 'Shampoo', 'Palmolive', null, '700 ml', null, null, false, false, null, null),
  (47, '7502245720079', 'FC-45720079', 'SilkHair silica uva', 'SILKHAIR UVA 120ML SILICA', 2, 33.17, 42, 'marca', 'Cuidado personal', null, 'Silicona capilar', 'SilkHair', null, '120 ml', null, null, false, true, null, null),
  (48, '7502224511704', 'FC-24511704', 'Sedapure Sily Shine granada', 'SEDAPURE SILY SHINE GRAN 120ML SILICA', 2, 45.27, 57, 'marca', 'Cuidado personal', null, 'Silicona capilar', 'Sedapure', null, '120 ml', null, null, false, false, null, null),
  (49, '7502224511698', 'FC-24511698', 'Sedapure Sily Shine piña', 'SEDAPURE SILY SHINE PIÑA 120ML SILICA', 1, 44.76, 56, 'marca', 'Cuidado personal', null, 'Silicona capilar', 'Sedapure', null, '120 ml', null, null, false, false, null, null);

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
  'Alta City Mark 001444 · 2026-12-12 · listo para pistola',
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
  from _fc_cm_001444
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
  from _fc_cm_001444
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
  from _fc_cm_001444
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'City Mark',
  '001444',
  '2026-12-12',
  2896.14,
  'borrador',
  'City Mark · CAJA 02 orden 001444 · ref 104393 · 12-dic-2026 13:45 · público en general · 49 renglones / 87 pzas · $2,896.14 · higiene y cuidado personal · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '001444'
    and coalesce(proveedor, '') ilike '%city mark%'
);

update public.recepciones
set
  total_ticket = 2896.14,
  fecha = '2026-12-12',
  proveedor = 'City Mark',
  notas = 'City Mark · CAJA 02 orden 001444 · ref 104393 · 12-dic-2026 13:45 · público en general · 49 renglones / 87 pzas · $2,896.14 · higiene y cuidado personal · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '001444'
  and coalesce(proveedor, '') ilike '%city mark%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '001444'
  and coalesce(r.proveedor, '') ilike '%city mark%'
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
from _fc_cm_001444 t
join public.recepciones r
  on r.folio = '001444'
 and coalesce(r.proveedor, '') ilike '%city mark%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- ========== Equilibrio 455222 ==========
-- Equilibrio · folio 455222 · 2026-12-12 · total $577.25 · 4 renglones / 22 pzas
-- 1 alta(s) stock 0. 3 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_eq_455222 (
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

insert into _fc_eq_455222 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '0780083144302', 'FC-83144302', 'Collifrin Adulto oximetazolina 0.05%', 'COL145 COLLIFRIN ADULTO 1 SOL 50MG/20 ML', 10, 33.74, 43, 'marca', 'Medicamentos', 'Respiratorio', 'Solución nasal', 'Collifrin', 'Collins', 'Frasco 20 ml', 'Oximetazolina', '0.05%', false, true, null, '26141915'),
  (2, '7502009745218', 'FC-DF8ADDAB', 'Erispan 4 mg/ml', 'MAV360 ERISPAN 1 FA 4MG/1 ML', 4, 21.89, 28, 'marca', 'Medicamentos', null, 'Solución inyectable', 'Erispan', 'Maver', 'Frasco ámpula 1 ml', 'Betametasona', '4 mg/ml', true, true, null, '262224'),
  (3, '7502009741005', 'EQ-MAV115', 'Laritol Ex 30/5 mg', 'MAV115 LARITOL EX 10 TAB 30/5 MG', 4, 21.6, 27, 'marca', 'Alergia', null, 'Tabletas', 'Laritol', 'Maver', 'Caja con 10 tabletas', 'Loratadina / ambroxol', '30/5 mg', false, true, null, '264317'),
  (4, '7503003406334', 'FC-03406334', 'Algodón plisado Quirmex 100 g', 'QIR003 ALGODON PLISADO 1 BOL 100 G', 4, 14.2, 18, 'marca', 'Botiquín', 'Material de curación', 'Algodón', 'Quirmex', 'Quirmex', 'Bolsa 100 g', null, null, false, false, null, 'A1921825');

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
  'Alta Equilibrio 455222 · 2026-12-12 · listo para pistola',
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
  from _fc_eq_455222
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
  from _fc_eq_455222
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
  from _fc_eq_455222
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Equilibrio',
  '455222',
  '2026-12-12',
  577.25,
  'borrador',
  'Ticket Equilibrio folio 455222 · cliente 307513 Luis Angel · pedido online Iztapalapa 2 · 12-dic-2026 14:03 · 4 renglones / 22 pzas · $577.25 · claves EQF→EAN · lote de fábrica en renglón; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '455222'
    and coalesce(proveedor, '') ilike '%equilibrio%'
);

update public.recepciones
set
  total_ticket = 577.25,
  fecha = '2026-12-12',
  proveedor = 'Equilibrio',
  notas = 'Ticket Equilibrio folio 455222 · cliente 307513 Luis Angel · pedido online Iztapalapa 2 · 12-dic-2026 14:03 · 4 renglones / 22 pzas · $577.25 · claves EQF→EAN · lote de fábrica en renglón; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '455222'
  and coalesce(proveedor, '') ilike '%equilibrio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '455222'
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
from _fc_eq_455222 t
join public.recepciones r
  on r.folio = '455222'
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
where r.folio in ('6093341904', 'S00517', '138653', '001444', '455222')
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.proveedor, r.folio;
