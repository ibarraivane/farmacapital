-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tickets 26-dic-2026: Cityfarma S04714 y S04769 · La Hacienda 46766 · Baracentro 79821
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin galería extra. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- =============================================================================

rollback;

-- ========== Cityfarma Iztapalapa S04714 ==========
-- 26-dic-2026 13:33 · cliente Luis Angel · 18 renglones / 51 pzas · total 4505.42
-- Costo = P.U. del ticket. Altas: Advil Max 400 mg, Clamoxin 12H C/14, kit HomeCare,
-- Melox Plus cereza C/50, nifedipino Ultra 30 mg, salbutamol AMSA 10 ml, Terramicina 500 mg C/16.
-- Ajolotius reforzado con propóleo × 3 no entra: fue devolución.
-- Si S04714 ya se está recibiendo, NO volver a correr este bloque: usar
-- sql/patch_quitar_ajolotius_s04714_SOLO_pegar_esto.sql


begin;

create temp table _fc_cf_s04714 (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,4) not null,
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

insert into _fc_cf_s04714 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501108767527', 'FC-08767527', 'Advil Max 400 mg', 'ADVIL MAX 400MG C10', 3, 86.46, 109, 'marca', 'Analgésico', null, 'Cápsulas', 'Advil', 'Haleon', 'Caja con 10 cápsulas', 'Ibuprofeno', '400 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/advil-max-400mg-10-7501108767527.jpg', null),
  (2, '650240070839', 'FC-070839', 'Alliviax 550 mg', 'ALLIVIAX 550MG C/6 TAB GENOMMA LAB', 2, 60.51, 34, 'marca', 'Antiinflamatorio', null, 'Tabletas', 'Alliviax', 'Genomma Lab', 'Caja con 6 tabletas', 'Naproxeno', '550 mg', false, true, null, null),
  (3, '7501299309629', 'FC-99309629', 'Analgen Forte Cólico', 'ANALGEN COLIC FORTE TAB C12', 3, 75.48, 105, 'marca', 'Medicamentos', null, 'Tabletas', 'Analgen Forte', 'Siegfried', 'Caja con 12 tabletas', 'Naproxeno / carisoprodol', '220/300 mg', false, true, null, null),
  (4, '7501008433676', 'FC-08433676', 'Cafiaspirina', 'CAFIASPIRINA 40TAB', 3, 42.05, 60, 'marca', 'Medicamentos', null, 'Tabletas', 'Cafiaspirina', 'Bayer', 'Caja con 40 tabletas', 'Ácido acetilsalicílico / cafeína', null, false, true, null, null),
  (5, '7501008433515', 'FC-08433515', 'Cafiaspirina', 'CAFIASPIRINA C100 TABS', 2, 134.12, 170, 'marca', 'Medicamentos', null, 'Tabletas', 'Cafiaspirina', 'Bayer', 'Caja con 100 tabletas', 'Ácido acetilsalicílico / cafeína', null, false, true, null, null),
  (6, '7502009746055', 'FC-09746055', 'Clamoxin 12H 875/125 mg', 'CLAMOXIN 12H 875 125MG C14T', 3, 70.05, 113, 'generico', 'Antibiótico', null, 'Tabletas', 'Clamoxin', 'Maver', 'Caja con 14 tabletas', 'Amoxicilina / ácido clavulánico', '875/125 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/clamoxin-12h-14-7502009746055.jpg', null),
  (7, '7502009740763', 'FC-F22C72BE', 'Clamoxin 12H', 'CLAMOXIN 12H 875 125MG C10 TBS', 10, 52.03, 89, 'generico', 'Antibiótico', null, 'Tabletas', 'Clamoxin', 'Maver', 'Caja con 10 tabletas', 'Amoxicilina / ácido clavulánico', '875/125 mg', true, true, null, null),
  (8, '7502256723687', 'FC-56723687', 'Kit micronebulizador adulto HomeCare', 'KIT MICRONEBULIZADOR ADUL HOMECARE', 2, 28.35, 36, 'marca', 'Dispositivo médico', null, 'Kit', 'HomeCare', 'HomeCare', 'Kit adulto con mascarilla', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/homecare-micronebulizador-adulto-7502256723687.jpg', null),
  (9, '0736085278507', 'FC-85278507', 'Manzanilla Sophia', 'MANZANILLA SOPHIA GOTAS', 2, 62.1, 80, 'generico', 'Herbolario', null, 'Solución', 'Sophia', 'Sophia', 'Frasco 15 ml', 'Manzanilla', null, false, true, null, null),
  (10, '7451079003523', 'FC-79003523', 'Mejoralito pediátrico', 'MEJORALITO PED 80MG C30 TABS', 4, 60.51, 79, 'marca', 'Medicamentos', null, 'Tabletas', 'Mejoralito', 'GSK', 'Caja con 30 tabletas', 'Paracetamol', '80 mg', false, true, null, null),
  (11, '7891317048839', 'FC-17048839', 'Melox Plus cereza', 'MELOX PLUS C50 TABS CEREZA', 2, 128.79, 161, 'marca', 'Gastro', null, 'Tabletas masticables', 'Melox Plus', 'Eurofarma', 'Caja con 50 tabletas', 'Hidróxido de aluminio / hidróxido de magnesio / simeticona', '200/200/25 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/melox-plus-cereza-50-7891317048839.jpg', null),
  (12, '7502216796331', 'FC-16796331', 'Nifedipino 30 mg', 'NIFEDIPINO 30MG C30 COMP ULTRA LIBERACION PROLONGADA', 3, 49.14, 79, 'generico', 'Hipertensión', null, 'Comprimidos', 'Nifedipino', 'Ultra', 'Caja con 30 comprimidos', 'Nifedipino', '30 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/nifedipino-ultra-30mg-30-7502216796331.jpg', null),
  (13, '7501095467264', 'FC-95467264', 'Sal de Uvas', 'SAL DE UVAS EXHIBIDOR C 50 SOBRES', 1, 155.56, 220, 'marca', 'Gastro', null, 'Sobres', 'Sal de Uvas', 'Picot', 'Exhibidor con 50 sobres', null, null, false, true, null, null),
  (14, '7501349028050', 'FC-49028050', 'Salbutamol 5 mg/ml', 'SALBUTAMOL 5MG SOL NEBUL 10ML AMSA', 2, 34.27, 55, 'generico', 'Respiratorio', null, 'Solución para nebulizar', 'Salbutamol', 'AMSA', 'Frasco 10 ml', 'Salbutamol', '5 mg/ml', true, false, 'https://www.farmacapital.mx/catalogo-propia/salbutamol-amsa-10ml-7501349028050.jpg', null),
  (15, '7500435181402', 'FC-5181402', 'Sedalmerck', 'SEDALMERCK EXH C10 SBRS C4TAB', 3, 136.12, 190, 'marca', 'Analgésico', null, 'Tabletas', 'Sedalmerck', 'P&G', 'Exhibidor con 10 sobres de 4 tabletas', 'Paracetamol / cafeína / fenilefrina', null, false, true, null, null),
  (16, '7501080954212', 'FC-80954212', 'Sterimar Infantil', 'STERIMAR INF 50ML', 2, 187.77, 199, 'marca', 'Respiratorio', null, 'Spray', 'Sterimar', 'Church & Dwight', 'Spray 50 ml', 'Agua de mar', null, false, true, null, null),
  (17, '7501287630926', 'FC-87630926', 'Terramicina 500 mg', 'TERRAMICINA CAP C16', 2, 272.52, 341, 'marca', 'Antibiótico', null, 'Cápsulas', 'Terramicina', 'Pfizer', 'Caja con 16 cápsulas', 'Oxitetraciclina', '500 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/terramicina-500mg-16-7501287630926.jpg', null),
  (18, '7501287630506', 'FC-87630506', 'Terramicina 125 mg', 'TERRAMICINA TROCIS 125 MG C 24', 2, 196.38, 245, 'marca', 'Medicamentos', null, 'Trociscos', 'Terramicina', 'Pfizer', 'Caja con 24 trociscos', 'Oxitetraciclina', '125 mg', true, true, null, null);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (select 1 from public.productos p where p.sku = t.sku) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(coalesce(t.ean, t.sku), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Cityfarma S04714 · 2026-12-26 · listo para pistola',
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
  from _fc_cf_s04714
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
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_cf_s04714
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (p.costo is distinct from t.costo or coalesce(p.precio, 0) <= 0);

update public.productos p
set
  nombre = case when nullif(trim(coalesce(p.nombre, '')), '') is null then t.nombre else p.nombre end,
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
  from _fc_cf_s04714
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Cityfarma Iztapalapa', 'S04714', '2026-12-26', 4505.42, 'borrador', 'Cityfarma Iztapalapa · Order S04714 · 26-dic-2026 13:33 · Berenice Dominguez · cliente Luis Angel · 18 renglones / 51 pzas · 4505.42 · Ajolotius 250 ml × 3 no entra: devolución · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'S04714' and coalesce(proveedor, '') ilike '%cityfarma%'
);

update public.recepciones
set total_ticket = 4505.42, fecha = '2026-12-26', proveedor = 'Cityfarma Iztapalapa', notas = 'Cityfarma Iztapalapa · Order S04714 · 26-dic-2026 13:33 · Berenice Dominguez · cliente Luis Angel · 18 renglones / 51 pzas · 4505.42 · Ajolotius 250 ml × 3 no entra: devolución · MMAA de la caja · cola Recibir', updated_at = now()
where folio = 'S04714' and coalesce(proveedor, '') ilike '%cityfarma%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'S04714'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_cf_s04714 t
join public.recepciones r
  on r.folio = 'S04714'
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

-- ========== Cityfarma Iztapalapa S04769 ==========
-- 26-dic-2026 14:45 · Betnovate loción capilar 50 ml x1 · 538.48
-- El producto estaba inactivo: este Run lo reactiva. Precio de venta estaba en 0; se publica 674 (costo +25%).

begin;

-- Betnovate 50 ml ya existía, pero inactivo y con marca Etat Pur. Sin activarlo el escaneo no lo encuentra.
update public.productos
set
  activo = true,
  nombre = 'Betnovate loción capilar',
  marca = 'Betnovate',
  laboratorio = 'Stiefel',
  presentacion = 'Frasco con 50 ml',
  forma_farmaceutica = 'Loción capilar',
  principio_activo = 'Betametasona',
  concentracion = '0.094 g/100 ml',
  categoria = 'Dermatología',
  requiere_receta = true
where codigo_barras = '7501043110853';

create temp table _fc_cf_s04769 (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,4) not null,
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

insert into _fc_cf_s04769 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501043110853', 'FC-43110853', 'Betnovate loción capilar', 'BETNOVATE LOC CAP 50ML', 1, 538.48, 674, 'marca', 'Dermatología', null, 'Loción capilar', 'Betnovate', 'Stiefel', 'Frasco con 50 ml', 'Betametasona', '0.094 g/100 ml', true, true, null, null);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (select 1 from public.productos p where p.sku = t.sku) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(coalesce(t.ean, t.sku), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Cityfarma S04769 · 2026-12-26 · listo para pistola',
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
  from _fc_cf_s04769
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
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_cf_s04769
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (p.costo is distinct from t.costo or coalesce(p.precio, 0) <= 0);

update public.productos p
set
  nombre = case when nullif(trim(coalesce(p.nombre, '')), '') is null then t.nombre else p.nombre end,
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
  from _fc_cf_s04769
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Cityfarma Iztapalapa', 'S04769', '2026-12-26', 538.48, 'borrador', 'Cityfarma Iztapalapa · Order S04769 · 26-dic-2026 14:45 · Berenice Dominguez · cliente Luis Angel · Betnovate loción capilar 50 ml x1 · 538.48 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'S04769' and coalesce(proveedor, '') ilike '%cityfarma%'
);

update public.recepciones
set total_ticket = 538.48, fecha = '2026-12-26', proveedor = 'Cityfarma Iztapalapa', notas = 'Cityfarma Iztapalapa · Order S04769 · 26-dic-2026 14:45 · Berenice Dominguez · cliente Luis Angel · Betnovate loción capilar 50 ml x1 · 538.48 · MMAA de la caja · cola Recibir', updated_at = now()
where folio = 'S04769' and coalesce(proveedor, '') ilike '%cityfarma%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'S04769'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_cf_s04769 t
join public.recepciones r
  on r.folio = 'S04769'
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

-- ========== La Hacienda 46766 ==========
-- 26-dic-2026 15:34 · bodega G-71 · 1 ungüento veterinario de la Tía 60 g · 145.00
-- EAN 7502235960003 = tarro 60 g. El ticket no imprime el código: escanear el tarro.

begin;

create temp table _fc_lh_46766 (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,4) not null,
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

insert into _fc_lh_46766 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7502235960003', 'FC-35960003', 'Ungüento veterinario de la Tía', 'POMADA DE LA TIA 60G', 1, 145.0, 182, 'marca', 'Veterinaria', null, 'Ungüento', 'De la Tía', 'Ordóñez', 'Tarro 60 g', 'Ajo / sábila', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/unguento-de-la-tia-60g-7502235960003.jpg', null);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (select 1 from public.productos p where p.sku = t.sku) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(coalesce(t.ean, t.sku), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta La Hacienda 46766 · 2026-12-26 · listo para pistola',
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
  from _fc_lh_46766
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
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_lh_46766
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (p.costo is distinct from t.costo or coalesce(p.precio, 0) <= 0);

update public.productos p
set
  nombre = case when nullif(trim(coalesce(p.nombre, '')), '') is null then t.nombre else p.nombre end,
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
  from _fc_lh_46766
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'La Hacienda', '46766', '2026-12-26', 145.00, 'borrador', 'La Hacienda · ticket 46766 · bodega G-71 · 26-dic-2026 15:34 · ungüento de la Tía 60 g x1 · 145.00 · escanear EAN 7502235960003 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '46766' and coalesce(proveedor, '') ilike '%hacienda%'
);

update public.recepciones
set total_ticket = 145.00, fecha = '2026-12-26', proveedor = 'La Hacienda', notas = 'La Hacienda · ticket 46766 · bodega G-71 · 26-dic-2026 15:34 · ungüento de la Tía 60 g x1 · 145.00 · escanear EAN 7502235960003 · MMAA de la caja · cola Recibir', updated_at = now()
where folio = '46766' and coalesce(proveedor, '') ilike '%hacienda%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '46766'
  and coalesce(r.proveedor, '') ilike '%hacienda%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_lh_46766 t
join public.recepciones r
  on r.folio = '46766'
 and coalesce(r.proveedor, '') ilike '%hacienda%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- ========== Baracentro 79821 ==========
-- 26-dic-2026 15:40 · pasillo F34 · 2 peines de acero reticulado · 39.50 c/u · 79.00
-- El ticket imprime 007502278001275 y ONO PIOJIN RETIC. Escanear 7502278001275.
-- El blister Incredible dice Peine de Acero Reticulado / No-Piojo.

begin;

create temp table _fc_ba_79821 (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,4) not null,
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

insert into _fc_ba_79821 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7502278001275', 'FC-78001275', 'Peine de acero reticulado No-Piojo', 'ONO PIOJIN RETIC', 2, 39.5, 50, 'marca', 'Cuidado personal', 'Cabello', 'Peine', 'Incredible', 'Labs Incredible', '1 pieza', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/peine-reticulado-incredible-7502278001275.jpg', null);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (select 1 from public.productos p where p.sku = t.sku) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(coalesce(t.ean, t.sku), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Baracentro 79821 · 2026-12-26 · listo para pistola',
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
  from _fc_ba_79821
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
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_ba_79821
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (p.costo is distinct from t.costo or coalesce(p.precio, 0) <= 0);

update public.productos p
set
  nombre = case when nullif(trim(coalesce(p.nombre, '')), '') is null then t.nombre else p.nombre end,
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
  from _fc_ba_79821
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Baracentro', '79821', '2026-12-26', 79.00, 'borrador', 'Baracentro · folio 79821 · Pasillo F34 · 26-dic-2026 15:40 · peine de acero reticulado x2 · 79.00 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '79821' and coalesce(proveedor, '') ilike '%baracentro%'
);

update public.recepciones
set total_ticket = 79.00, fecha = '2026-12-26', proveedor = 'Baracentro', notas = 'Baracentro · folio 79821 · Pasillo F34 · 26-dic-2026 15:40 · peine de acero reticulado x2 · 79.00 · MMAA de la caja · cola Recibir', updated_at = now()
where folio = '79821' and coalesce(proveedor, '') ilike '%baracentro%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '79821'
  and coalesce(r.proveedor, '') ilike '%baracentro%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_ba_79821 t
join public.recepciones r
  on r.folio = '79821'
 and coalesce(r.proveedor, '') ilike '%baracentro%'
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
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.pendiente_alta) as sin_catalogo
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where (r.folio = 'S04714' and coalesce(r.proveedor, '') ilike '%cityfarma%')
   or (r.folio = 'S04769' and coalesce(r.proveedor, '') ilike '%cityfarma%')
   or (r.folio = '46766' and coalesce(r.proveedor, '') ilike '%hacienda%')
   or (r.folio = '79821' and coalesce(r.proveedor, '') ilike '%baracentro%')
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.folio;
