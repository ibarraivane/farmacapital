-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tickets 14-dic-2026: Cityfarma S04948 · Sahuayo 373364 · Nadro 0093382520
-- Equilibrio (Brunadol/Cineprac/Mornin 410.97): folio no sale en la foto — no va aqui.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- =============================================================================

rollback;

-- ========== Cityfarma Iztapalapa S04948 ==========
-- Cityfarma Iztapalapa · Order S04948 · 14-dic-2026 16:56 · Derek Gael · cliente Luis Angel · PAGADO · 9 renglones / 33 pzas · 3829.81 · IVA en Dibar+Opti-Free · MMAA de la caja · cola Recibir
-- 3 alta(s) stock 0 (Arcoxia, Opti-Free, Tukolmuc). Resto ya estaban: solo costo / ficha vacia, no PVP. Dibar EAN canonico 7501868900134.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_cf_s04948 (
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

insert into _fc_cf_s04948 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501125116810', 'FC-25116810', 'Agrifen', 'AGRIFEN TAB C/10 PISA', 20, 16.11, 21, 'marca', 'Respiratorio', null, 'Tabletas', 'Agrifen', 'Pisa', 'Caja con 10 tabletas', 'Paracetamol / cafeina / fenilefrina / clorfenamina', null, false, true, null, null),
  (2, '7501326000864', 'FC-26000864', 'Arcoxia 90 mg', 'ARCOXIA 90 MG C28 CPR', 2, 862.5, 1079, 'marca', 'Antiinflamatorio', null, 'Comprimidos', 'Arcoxia', 'Organon', 'Caja con 28 comprimidos', 'Etoricoxib', '90 mg', true, false, null, null),
  (3, '7501300450210', 'FC-00450210', 'Bactrim F 800/160 mg', 'BACTRIM F 800 160MG C15T 216', 2, 348.27, 436, 'marca', 'Antibiótico', null, 'Tabletas', 'Bactrim', 'Roche', 'Caja con 15 tabletas', 'Sulfametoxazol / trimetoprima', '800/160 mg', true, true, null, null),
  (4, '7501868900134', 'FC-68900134', 'Dibar gasa 10x10 C/100', 'DIBAR GASA 100', 1, 111.89, 140, 'marca', 'Botiquín', 'Material de curación', 'Gasa', 'Dibar', 'Dibar', 'Exhibidor con 100 gasas 10x10', null, null, false, true, null, null),
  (5, '300653145357', 'FC-53145357', 'Opti-Free Express', 'OPTI FREE EXPRESS SOL 120ML', 1, 116.13, 146, 'marca', 'Cuidado de la vista', 'Lentes de contacto', 'Solución', 'Opti-Free', 'Alcon', 'Frasco 120 ml', null, null, false, false, null, null),
  (6, '7503000422658', 'FC-00422658', 'Pentiver ampicilina 500 mg', 'PENTIVER AMPICILINA 500M 12 CAPS MAVER', 3, 24.58, 40, 'generico', 'Antibiótico', null, 'Cápsulas', 'Pentiver', 'Maver', 'Caja con 12 cápsulas', 'Ampicilina', '500 mg', true, true, null, null),
  (7, '7501088505836', 'FC-88505836', 'Troferit Flow 30 mg', 'TROFERIT FLOW 30 30MG TAB C15', 1, 202.83, 254, 'marca', 'Respiratorio', null, 'Tabletas', 'Troferit Flow', 'Chinoin', 'Caja con 15 tabletas', 'Levodropropizina', '30 mg', false, true, null, null),
  (8, '7501088505829', 'FC-88505829', 'Troferit Flow jarabe', 'TROFERIT FLOW JBE 120ML', 2, 193.24, 242, 'marca', 'Respiratorio', null, 'Jarabe', 'Troferit Flow', 'Chinoin', 'Frasco 120 ml', 'Levodropropizina', null, false, true, null, null),
  (9, '650240082283', 'FC-40082283', 'Tukolmuc 600 mg limon', 'TUKOLMUC 600MG ADL SAB LIMON TAB 20', 1, 195.0, 244, 'marca', 'Respiratorio', null, 'Tabletas efervescentes', 'Tukolmuc', 'Genomma', 'Caja con 20 tabletas sabor limon', 'Acetilcisteína', '600 mg', false, false, null, null);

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
  'Alta Cityfarma Iztapalapa S04948 · 2026-12-14 · listo para pistola',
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
  from _fc_cf_s04948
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
  from _fc_cf_s04948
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
  from _fc_cf_s04948
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Cityfarma Iztapalapa',
  'S04948',
  '2026-12-14',
  3829.81,
  'borrador',
  'Cityfarma Iztapalapa · Order S04948 · 14-dic-2026 16:56 · Derek Gael · cliente Luis Angel · PAGADO · 9 renglones / 33 pzas · 3829.81 · IVA en Dibar+Opti-Free · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'S04948'
    and coalesce(proveedor, '') ilike '%cityfarma%'
);

update public.recepciones
set
  total_ticket = 3829.81,
  fecha = '2026-12-14',
  proveedor = 'Cityfarma Iztapalapa',
  notas = 'Cityfarma Iztapalapa · Order S04948 · 14-dic-2026 16:56 · Derek Gael · cliente Luis Angel · PAGADO · 9 renglones / 33 pzas · 3829.81 · IVA en Dibar+Opti-Free · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = 'S04948'
  and coalesce(proveedor, '') ilike '%cityfarma%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'S04948'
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
from _fc_cf_s04948 t
join public.recepciones r
  on r.folio = 'S04948'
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

-- ========== Sahuayo 373364 ==========
-- Sahuayo · ticket 373364 · 14-dic-2026 05:13 · Central Abastos F26/F28 · cajero 10086 · Huggies Supreme E4 Niño x2 · 499.64 · sin lote en papel; MMAA de la caja · cola Recibir
-- 0 alta(s). Ya estaba: solo costo / nombre Niño.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_sah_373364 (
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

insert into _fc_sah_373364 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501943441767', 'FC-43441767', 'Huggies Supreme etapa 4 Niño', 'PZA.HUGGIE SU E4 NIÑO5X36 1/36', 2, 249.82, 313, 'marca', 'Bebés', 'Pañales', 'Pañal', 'Huggies', 'Kimberly-Clark', 'Bolsa con 36 pañales etapa 4 niño', null, null, false, true, null, null);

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
  'Alta Sahuayo 373364 · 2026-12-14 · listo para pistola',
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
  from _fc_sah_373364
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
  from _fc_sah_373364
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
  from _fc_sah_373364
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Sahuayo',
  '373364',
  '2026-12-14',
  499.64,
  'borrador',
  'Sahuayo · ticket 373364 · 14-dic-2026 05:13 · Central Abastos F26/F28 · cajero 10086 · Huggies Supreme E4 Niño x2 · 499.64 · sin lote en papel; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '373364'
    and coalesce(proveedor, '') ilike '%sahuayo%'
);

update public.recepciones
set
  total_ticket = 499.64,
  fecha = '2026-12-14',
  proveedor = 'Sahuayo',
  notas = 'Sahuayo · ticket 373364 · 14-dic-2026 05:13 · Central Abastos F26/F28 · cajero 10086 · Huggies Supreme E4 Niño x2 · 499.64 · sin lote en papel; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '373364'
  and coalesce(proveedor, '') ilike '%sahuayo%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '373364'
  and coalesce(r.proveedor, '') ilike '%sahuayo%'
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
from _fc_sah_373364 t
join public.recepciones r
  on r.folio = '373364'
 and coalesce(r.proveedor, '') ilike '%sahuayo%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- ========== Nadro 0093382520 ==========
-- Nadro México Sur · folio 0093382520 · 13-dic-2026 · entrega FARMACAPITAL (LA CAPI) · 4 renglones / 9 pzas · 1461.23 · costo = valor unitario sin IVA · lote en factura; MMAA de la caja · cola Recibir
-- 2 alta(s): Coriver 650, Kalamyn. Arcalion y Salbutamol (Bresaltec) ya estaban.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_nd_0093382520 (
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

insert into _fc_nd_0093382520 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '3594450400215', 'FC-50400215', 'Arcalion 200 mg', 'ARCALION 200 MG 60 CPR (SULBUTIAMINA)', 1, 1181.05, 1477, 'marca', 'Medicamentos', null, 'Comprimidos', 'Arcalion', 'Beckman', 'Caja con 60 comprimidos', 'Sulbutiamina', '200 mg', false, true, 'https://www.farmacapital.mx/catalogo-propia/arcalion-200mg-60-comprimidos-3594450400215.jpg', '8145940'),
  (2, '7502009746543', 'FC-09746543', 'Coriver 650 mg', 'CORIVER 650 MG 24 TAB LGEN (PARACETAMOL)', 2, 24.67, 40, 'generico', 'Analgésico', null, 'Tabletas', 'Coriver', 'Maver', 'Caja con 24 tabletas', 'Paracetamol', '650 mg', false, false, null, '265942'),
  (3, '7500462933777', 'FC-62933777', 'Kalamyn loción calamina', 'KALAMYN LOC CALAMINA 180 ML LGEN', 2, 28.05, 45, 'generico', 'Dermatología', null, 'Loción', 'Kalamyn', 'ADN Pharma', 'Frasco 180 ml', 'Calamina', null, false, false, null, '1032529'),
  (4, '7506022327635', 'FC-22327635', 'Bresaltec 100 µg', 'SALBUTAMOL 100UG INH 200DOSI LGEN', 4, 41.44, 67, 'generico', 'Respiratorio', null, 'Aerosol', 'Bresaltec', 'Jayor', 'Inhalador 200 dosis', 'Salbutamol', '100 µg/dosis', true, true, null, '2021021');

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
  'Alta Nadro 0093382520 · 2026-12-13 · listo para pistola',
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
  from _fc_nd_0093382520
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
  from _fc_nd_0093382520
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
  from _fc_nd_0093382520
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '0093382520',
  '2026-12-13',
  1461.23,
  'borrador',
  'Nadro México Sur · folio 0093382520 · 13-dic-2026 · entrega FARMACAPITAL (LA CAPI) · 4 renglones / 9 pzas · 1461.23 · costo = valor unitario sin IVA · lote en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '0093382520'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 1461.23,
  fecha = '2026-12-13',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 0093382520 · 13-dic-2026 · entrega FARMACAPITAL (LA CAPI) · 4 renglones / 9 pzas · 1461.23 · costo = valor unitario sin IVA · lote en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '0093382520'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '0093382520'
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
from _fc_nd_0093382520 t
join public.recepciones r
  on r.folio = '0093382520'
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
where r.folio in ('S04948', '373364', '0093382520')
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.proveedor, r.folio;
