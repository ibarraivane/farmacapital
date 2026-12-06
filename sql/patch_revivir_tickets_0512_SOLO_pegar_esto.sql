-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- REVIVIR + cargar tickets 05-dic-2026 en cola Recibir.
-- Equilibrio 454338 · Farma Mayoreo V01000007625 · El Surtidor 171453 ·
-- Farmalive 15175 · City Mark 000655 · Baracentro 79156
-- Merge a GitHub NO crea la cola. Este Run sí.
-- 1) Fuerza estado=borrador (revivir si quedaron cerrados / confirmados).
-- 2) Carga/rearma renglones grises (confirmado=false, caducidad null).
-- Sin dollar-quote. Sin producto_imagenes. Idempotente en borrador.
-- VERIFICACION final: 6 filas en borrador con sin_confirmar > 0.
-- Luego: tablet Recibir → recargar.
-- =============================================================================

-- ========== 0) REVIVIR cabeceras de hoy ==========
begin;

update public.recepciones
set
  estado = 'borrador',
  cerrado_en = null,
  updated_at = now()
where folio in ('454338', 'V01000007625', '171453', '15175', '000655', '79156')
  and estado is distinct from 'borrador';

-- Diagnóstico previo (puede devolver 0 filas si nunca se pegó el ticket)
select
  r.proveedor,
  r.folio,
  r.estado,
  r.fecha,
  r.total_ticket,
  count(i.*) as renglones,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio in ('454338', 'V01000007625', '171453', '15175', '000655', '79156')
group by r.id, r.proveedor, r.folio, r.estado, r.fecha, r.total_ticket
order by r.proveedor, r.folio;

commit;

-- ========== Equilibrio 454338 ==========
-- Equilibrio · folio 454338 · 2026-12-05 · total $1,608.05 · 12 renglones / 43 pzas
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_eq_454338 (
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

insert into _fc_eq_454338 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7502227427392', 'FC-27427392', 'ML-PRIM', 'GEP030 ML-PRIM 12 CAPS 375MG/200MG', 3, 47.54, 60, 'marca', 'Medicamentos', 'Muscular', 'Cápsulas', 'ML-PRIM', 'Gelpharma', 'Caja con 12 cápsulas', 'Metocarbamol / ibuprofeno', '375/200 mg', true, true, null, '260876'),
  (2, '7503004908714', 'EQ-ALP0520', 'Miconazol crema 2%', 'ALP0520 MICONAZOL 1 CMA DE 20 G', 4, 10.89, 18, 'generico', 'Dermatologia', null, 'Crema', 'Alpharma', 'Alpharma', 'Tubo 20 g', 'Miconazol', '2%', false, true, null, '2608811'),
  (3, '7502226293936', 'EQ-ALP0553', 'Metformina LP 750 mg', 'ALP0553 METFORMINA LP 30 TAB 750 MG', 4, 59.38, 96, 'generico', 'Medicamentos', 'Diabetes', 'Tableta de liberación prolongada', 'Alpharma', 'Alpharma', 'Caja con 30 tabletas', 'Metformina', '750 mg', true, false, null, '2610737'),
  (4, '7501349020870', 'EQ-AMS458', 'Ácido alendrónico 70 mg', 'AMS458 ACIDO ALENDRONICO 4 TAB 70 MG', 5, 29.49, 48, 'generico', 'Medicamentos', 'Osteoporosis', 'Tableta', 'AMSA', 'AMSA', 'Caja con 4 tabletas', 'Ácido alendrónico', '70 mg', true, true, null, 'U26A137'),
  (5, '7501342802954', 'FC-28833707', 'Levofloxacino 500 mg', 'BEA302 LEVOFLOXACINO 7 TAB 500 MG', 3, 18.77, 31, 'generico', 'Medicamentos', null, 'Tableta', 'beadvance', 'beadvance', 'Caja con 7 tabletas', 'Levofloxacino', '500 mg', true, true, null, 'U26Y302'),
  (6, '7503181041884', 'FC-1041884', 'Pleniform 40', 'BMI076 PLENIFORM 40 30 TAB 80/60/11.81/500 MG', 1, 81.27, 102, 'marca', 'Suplementos', null, 'Tableta', 'Pleniform', 'Biomiral', 'Caja con 30 tabletas', 'Isoflavonas de soya', null, false, true, null, '26D0002'),
  (7, '7503028771400', 'EQ-COD060', 'Maracina spray', 'COD060 MARACINA 1 SPRAY 30 ML 150 MG /100 ML', 3, 23.79, 30, 'marca', 'Medicamentos', 'Bucal', 'Spray', 'Maracina', null, 'Atomizador 30 ml', 'Bencidamina', '150 mg/100 ml', false, true, null, '6F343'),
  (8, '7502009740763', 'FC-F22C72BE', 'Clamoxin 12H 875/125 mg', 'MAV090 CLAMOXIN 12H 10 TAB 875/125 MG', 5, 52.17, 66, 'marca', 'Medicamentos', null, 'Tableta', 'Clamoxin', 'Maver', 'Caja con 10 tabletas', 'Amoxicilina / ácido clavulánico', '875/125 mg', true, true, null, '263685'),
  (9, '7502009744129', 'EQ-MAV187', 'Erispan Compuesto', 'MAV187 ERISPAN COMPUESTO 1 SOL S/100MG/60 ML', 2, 22.53, 29, 'marca', 'Medicamentos', null, 'Solución', 'Erispan', 'Maver', 'Frasco 60 ml', 'Loratadina / betametasona', '100/5 mg/60 ml', true, true, null, '263905'),
  (10, '7501342803814', 'EQ-BEA379', 'Espironolactona 25 mg', 'BEA379 ESPIRONOLACTONA 20 TAB 25MG', 5, 26.86, 43, 'generico', 'Medicamentos', null, 'Tableta', 'beadvance', 'beadvance', 'Caja con 20 tabletas', 'Espironolactona', '25 mg', true, true, null, '5EM196B'),
  (11, '7502009740497', 'FC-0E0A9E42', 'Clamoxin S suspensión', 'MAV226 CLAMOXIN S 1 SUSP 600/42.90MG/50 ML', 5, 43.91, 55, 'marca', 'Medicamentos', null, 'Suspensión', 'Clamoxin', 'Maver', 'Frasco 50 ml', 'Amoxicilina / ácido clavulánico', '600/42.90 mg/50 ml', true, true, null, '262904'),
  (12, '008400005656', 'EQ-INN022', 'Optimila-H Grin gotas 15 ml', 'INN022 OPTIMILA-H 1 GOT 15 ML (GRIN)', 3, 56.06, 71, 'marca', 'Medicamentos', 'Oftálmico', 'Gotas', 'Optimila-H', 'Grin', 'Frasco gotero 15 ml', 'Manzanilla / hialuronato', null, false, true, null, 'XC00238');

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
  'Alta Equilibrio 454338 · 2026-12-05 · listo para pistola',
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
  from _fc_eq_454338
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
  from _fc_eq_454338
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_eq_454338
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);


insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Equilibrio',
  '454338',
  '2026-12-05',
  1608.05,
  'borrador',
  'Ticket Equilibrio folio 454338 · cliente 307513 Luis Angel · pedido online Iztapalapa 2 · 05-dic-2026 · 12 renglones / 43 pzas · $1,608.05 · lote de fábrica en renglón; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '454338'
    and coalesce(proveedor, '') ilike '%equilibrio%'
);

update public.recepciones
set
  total_ticket = 1608.05,
  fecha = '2026-12-05',
  proveedor = 'Equilibrio',
  notas = 'Ticket Equilibrio folio 454338 · cliente 307513 Luis Angel · pedido online Iztapalapa 2 · 05-dic-2026 · 12 renglones / 43 pzas · $1,608.05 · lote de fábrica en renglón; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '454338'
  and coalesce(proveedor, '') ilike '%equilibrio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '454338'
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
from _fc_eq_454338 t
join public.recepciones r
  on r.folio = '454338'
 and coalesce(r.proveedor, '') ilike '%equilibrio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '454338'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;


-- ========== Farma Mayoreo V01000007625 ==========
-- Farma Mayoreo · folio V01000007625 · 2026-12-05 · total $1,037.56 · 6 renglones / 15 pzas
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_fm_7625 (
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

insert into _fc_fm_7625 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501943441729', 'FC-43441729', 'Huggies Supreme etapa 3', 'PAÑAL HUGGIES SUPREME ET-3 36 PIEZAS', 1, 228.71, 286, 'marca', 'Bebé', 'Pañales', 'Pañal', 'Huggies', 'Kimberly-Clark', 'Paquete con 36 piezas', null, null, false, false, null, null),
  (2, '7501065060891', 'FC-65060891', 'Contac Ultra', 'CONTAC ULTRA CON 12 TABLETAS', 2, 29.41, 37, 'marca', 'Medicamentos', 'Respiratorio', 'Tableta', 'Contac', 'Haleon', 'Caja con 12 tabletas', null, null, false, true, null, 'DB6B'),
  (3, '7501065060891', 'FC-65060891', 'Contac Ultra', 'CONTAC ULTRA CON 12 TABLETAS', 8, 29.41, 37, 'marca', 'Medicamentos', 'Respiratorio', 'Tableta', 'Contac', 'Haleon', 'Caja con 12 tabletas', null, null, false, true, null, 'AS3G'),
  (4, '7501165011649', 'FC-65011649', 'Buscapina 10 mg', 'BUSCAPINA 10 MG CON 24 TABLETAS', 2, 174.40, 218, 'marca', 'Medicamentos', 'Gastro', 'Tableta', 'Buscapina', 'Opella', 'Caja con 24 tabletas', 'Butilhioscina', '10 mg', false, true, null, 'GMX0226'),
  (5, '7501277091034', 'EQ-APO142', 'Espadiva 20/400 mg', 'ESPADIVA HIOSCINA, IBUPROFENO 20/400MG CON 10 TABLETAS', 1, 85.97, 108, 'marca', 'Medicamentos', null, 'Tableta', 'Espadiva', 'Apotex', 'Caja con 10 tabletas', 'Butilhioscina / ibuprofeno', '20/400 mg', false, true, null, '0313'),
  (6, '7501299309629', 'FC-99309629', 'Analgen Forte Cólico', 'ANALGEN FORTE COLICO 220/300MG CON 12 TABLETAS', 1, 79.98, 100, 'marca', 'Medicamentos', null, 'Tableta', 'Analgen Forte', 'Siegfried', 'Caja con 12 tabletas', 'Naproxeno / carisoprodol', '220/300 mg', false, false, null, '001066');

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
  'Alta Farma Mayoreo V01000007625 · 2026-12-05 · listo para pistola',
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
  from _fc_fm_7625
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
  from _fc_fm_7625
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_fm_7625
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);


insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farma Mayoreo',
  'V01000007625',
  '2026-12-05',
  1037.56,
  'borrador',
  'Farma Mayoreo · V01000007625 · 05-dic-2026 14:12 · 6 renglones / 15 pzas · Contac Ultra 2 lotes · $1,037.56 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'V01000007625'
    and coalesce(proveedor, '') ilike '%farma mayoreo%'
);

update public.recepciones
set
  total_ticket = 1037.56,
  fecha = '2026-12-05',
  proveedor = 'Farma Mayoreo',
  notas = 'Farma Mayoreo · V01000007625 · 05-dic-2026 14:12 · 6 renglones / 15 pzas · Contac Ultra 2 lotes · $1,037.56 · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = 'V01000007625'
  and coalesce(proveedor, '') ilike '%farma mayoreo%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'V01000007625'
  and coalesce(r.proveedor, '') ilike '%farma mayoreo%'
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
from _fc_fm_7625 t
join public.recepciones r
  on r.folio = 'V01000007625'
 and coalesce(r.proveedor, '') ilike '%farma mayoreo%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = 'V01000007625'
  and coalesce(r.proveedor, '') ilike '%farma mayoreo%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;


-- ========== El Surtidor 171453 ==========
-- El Surtidor · folio 171453 · 2026-12-05 · total $497.10 · 5 renglones / 14 pzas
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_su_171453 (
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

insert into _fc_su_171453 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501125149221', 'FC-25149221', 'Electrolit fresa-kiwi 625 ml', 'ELECTROLIT LIQ 625ML FRESA-KIWI', 2, 19.00, 24, 'marca', 'Suero', null, 'Solución', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (2, '7501033956133', 'FC-33956133', 'Glucerna líquido chocolate 237 ml', 'GLUCERNA LIQ 237ML CHOCOLATE', 2, 47.50, 60, 'marca', 'Suplementos', null, 'Líquido', 'Glucerna', 'Abbott', 'Brick 237 ml', null, null, false, true, null, null),
  (3, '7501033956140', 'FC-33956140', 'Glucerna SR líquido fresa 237 ml', 'GLUCERNA SR LIQ 237ML FRESA', 5, 47.50, 60, 'marca', 'Suplementos', null, 'Líquido', 'Glucerna', 'Abbott', 'Brick 237 ml', null, null, false, true, null, null),
  (4, '7501019006623', 'FC-19006623', 'Saba Buenas Noches Extra Larga', 'SABA BUENAS NOCHES 8 EX LARGA', 2, 19.80, 25, 'marca', 'Higiene femenina', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 8 piezas', null, null, false, true, null, null),
  (5, '7501019068911', 'FC-19068911', 'Saba Pantiprotectores Largos', 'SABA PANTY PROTEC LARGOS C/28', 3, 29.00, 37, 'marca', 'Higiene femenina', null, 'Pantiprotectores', 'Saba', 'Essity', 'Paquete con 28 piezas', null, null, false, false, null, null);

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
  'Alta El Surtidor 171453 · 2026-12-05 · listo para pistola',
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
  from _fc_su_171453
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
  from _fc_su_171453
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_su_171453
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);


insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'El Surtidor',
  '171453',
  '2026-12-05',
  497.10,
  'borrador',
  'El Surtidor · venta 171453 · Bodega F48 · 05-dic-2026 13:36 · Luis Angel · 5 renglones / 14 pzas · $497.10 · costo neto tras descuento · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '171453'
    and coalesce(proveedor, '') ilike '%surtidor%'
);

update public.recepciones
set
  total_ticket = 497.10,
  fecha = '2026-12-05',
  proveedor = 'El Surtidor',
  notas = 'El Surtidor · venta 171453 · Bodega F48 · 05-dic-2026 13:36 · Luis Angel · 5 renglones / 14 pzas · $497.10 · costo neto tras descuento · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '171453'
  and coalesce(proveedor, '') ilike '%surtidor%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '171453'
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
from _fc_su_171453 t
join public.recepciones r
  on r.folio = '171453'
 and coalesce(r.proveedor, '') ilike '%surtidor%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '171453'
  and coalesce(r.proveedor, '') ilike '%surtidor%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;


-- ========== Farmalive 15175 ==========
-- Farmalive · folio 15175 · 2026-12-05 · total $3,368.30 · 20 renglones / 76 pzas
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_fl_15175 (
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

insert into _fc_fl_15175 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501537163266', 'FC-37163266', 'Tribedoce Compuesto amp C/3', 'IV TRIBEDOCE COMPUESTO AMP C/3 | BRULUART', 4, 54.10, 68, 'marca', 'Vitaminas', null, 'Ampolleta', 'Tribedoce', 'Bruluart', 'Caja con 3 ampolletas', null, null, true, true, null, null),
  (2, '7501537182960', 'FC-71829601', 'Tribedoce 50000 amp C/5', 'IV TRIBEDOCE 50000 AMP C/5 | BRULUART', 5, 74.19, 93, 'marca', 'Vitaminas', null, 'Ampolleta', 'Tribedoce', 'Bruluart', 'Caja con 5 ampolletas', 'Complejo B', '50000', true, true, null, null),
  (3, '7501537103422', 'FC-37103422', 'Tribedoce DX amp C/3', 'TRIBEDOCE DX AMP C/3 | BRULUART', 5, 56.64, 71, 'marca', 'Vitaminas', null, 'Ampolleta', 'Tribedoce', 'Bruluart', 'Caja con 3 ampolletas', null, null, true, true, null, null),
  (4, '7501125104268', 'FC-25104268', 'Electrolit fresa 625 ml', 'ELECTROLIT FRESA 625 ML | LAB PISA', 2, 19.60, 25, 'marca', 'Suero', null, 'Solución', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (5, '650240007750', 'FC-40007750', 'Silka Medic talco Extrasec', 'SILKA MEDIC TALCO EXTRASEC 150 GR | GENOMMA LAB', 1, 56.94, 72, 'marca', 'Dermatologia', null, 'Talco', 'Silka Medic', 'Genomma', 'Frasco 150 g', null, null, false, false, null, null),
  (6, '7501125174797', 'FC-25174797', 'Electrolit mora azul 625 ml', 'ELECTROLIT MORA AZUL 625 ML | LAB PISA', 2, 19.60, 25, 'marca', 'Suero', null, 'Solución', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (7, '7501125149221', 'FC-25149221', 'Electrolit fresa-kiwi 625 ml', 'ELECTROLIT FRESA-KIWI 625 ML | LAB PISA', 2, 19.60, 25, 'marca', 'Suero', null, 'Solución', 'Electrolit', 'Pisa', 'Botella 625 ml', null, null, false, true, null, null),
  (8, '7501033953347', 'FC-33953347', 'Ensure polvo fresa', 'ENSURE PVO FRESA 400 GR | ABBOTT OTC', 1, 284.05, 356, 'marca', 'Suplementos', null, 'Polvo', 'Ensure', 'Abbott', 'Lata 400 g', null, null, false, true, null, null),
  (9, '7501033953361', 'FC-33953361', 'Ensure polvo chocolate', 'ENSURE PVO CHOCOLATE 400 GR | ABBOTT OTC', 1, 284.05, 356, 'marca', 'Suplementos', null, 'Polvo', 'Ensure', 'Abbott', 'Lata 400 g', null, null, false, true, null, null),
  (10, '7501058616678', 'FC-58616678', 'Nestum Probióticos arroz', 'NESTUM PROBIOTICOS ARROZ 270 GR | MARCAS NESTLE', 1, 52.43, 66, 'marca', 'Bebé', 'Cereales', 'Polvo', 'Nestum', 'Nestlé', 'Caja 270 g', null, null, false, false, null, null),
  (11, '7501108763475', 'FC-08763475', 'Advil 200 mg', 'ADVIL 200 MG CAPS C/10 | HALEON', 2, 53.61, 68, 'marca', 'Medicamentos', null, 'Cápsula', 'Advil', 'Haleon', 'Caja con 10 cápsulas', 'Ibuprofeno', '200 mg', false, true, null, null),
  (12, '0780083141585', 'FC-83141585', 'Soviclor crema', 'SOVICLOR CREMA 5 GR | COLLINS', 2, 20.48, 26, 'marca', 'Dermatologia', null, 'Crema', 'Soviclor', 'Collins', 'Tubo 5 g', null, null, false, false, null, null),
  (13, '0780083148805', 'EQ-COL226', 'Dolprofen 800 mg', 'DOLPROFEN 800 MG TAB C/10 | COLLINS', 6, 22.54, 37, 'generico', 'Medicamentos', null, 'Tableta', 'Dolprofen', 'Collins', 'Caja con 10 tabletas', 'Ibuprofeno', '800 mg', false, true, null, null),
  (14, '7502214983573', 'FC-14983573', 'Prudence Caribbean C/5', 'COND PRUDENCE CARIBBEAN C/5 | DKT MEXICO', 6, 38.22, 48, 'marca', 'Salud sexual', null, 'Condón', 'Prudence', 'DKT', 'Caja con 5 piezas', null, null, false, true, null, null),
  (15, '7502214985805', 'FC-14985805', 'Prudence Chicle C/5', 'COND PRUDENCE CHICLE C/5 | DKT MEXICO', 6, 42.23, 53, 'marca', 'Salud sexual', null, 'Condón', 'Prudence', 'DKT', 'Caja con 5 piezas', null, null, false, false, null, null),
  (16, '7502214985386', 'FC-14985386', 'Prudence Extra Pleasure C/3', 'COND PRUDENCE EXTRA PLEASURE C/3 | DKT MEXICO', 6, 39.37, 50, 'marca', 'Salud sexual', null, 'Condón', 'Prudence', 'DKT', 'Caja con 3 piezas', null, null, false, false, null, null),
  (17, '7502214985348', 'FC-14985348', 'Prudence Full Sensitive C/3', 'COND PRUDENCE FULL SENSITIVE C/3 | DKT MEXICO', 6, 39.37, 50, 'marca', 'Salud sexual', null, 'Condón', 'Prudence', 'DKT', 'Caja con 3 piezas', null, null, false, true, null, null),
  (18, '650240052545', 'FC-00525451', 'XL-3 tabletas C/10', 'XL-3 TAB C/10 | GENOMMA LAB', 10, 28.42, 46, 'generico', 'Medicamentos', null, 'Tableta', 'XL-3', 'Genomma', 'Caja con 10 tabletas', null, null, false, true, null, null),
  (19, '650240017100', 'FC-40017100', 'XL-3 VR tabletas C/24', 'XL-3 VR TAB C/24 | GENOMMA LAB', 2, 0.01, 1, 'marca', 'Medicamentos', null, 'Tableta', 'XL-3', 'Genomma', 'Caja con 24 tabletas', null, null, false, true, null, null),
  (20, '650240017094', 'FC-00170941', 'XL-3 Xtra tabletas C/12', 'XL-3 XTRA TAB C/12 | GENOMMA LAB', 6, 30.00, 48, 'generico', 'Medicamentos', null, 'Tableta', 'XL-3', 'Genomma', 'Caja con 12 tabletas', null, null, false, true, null, null);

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
  'Alta Farmalive 15175 · 2026-12-05 · listo para pistola',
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
  from _fc_fl_15175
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
  from _fc_fl_15175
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_fl_15175
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);


insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmalive',
  '15175',
  '2026-12-05',
  3368.30,
  'borrador',
  'Farmalive Club Iztapalapa 1 · ticket 15175 · 05-dic-2026 12:31 · cliente 10000516 FarmaCapital · 20 renglones / 76 pzas · $3,368.30 · promos $0.01 consolidadas · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '15175'
    and coalesce(proveedor, '') ilike '%farmalive%'
);

update public.recepciones
set
  total_ticket = 3368.30,
  fecha = '2026-12-05',
  proveedor = 'Farmalive',
  notas = 'Farmalive Club Iztapalapa 1 · ticket 15175 · 05-dic-2026 12:31 · cliente 10000516 FarmaCapital · 20 renglones / 76 pzas · $3,368.30 · promos $0.01 consolidadas · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '15175'
  and coalesce(proveedor, '') ilike '%farmalive%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '15175'
  and coalesce(r.proveedor, '') ilike '%farmalive%'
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
from _fc_fl_15175 t
join public.recepciones r
  on r.folio = '15175'
 and coalesce(r.proveedor, '') ilike '%farmalive%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '15175'
  and coalesce(r.proveedor, '') ilike '%farmalive%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;


-- ========== City Mark 000655 ==========
-- City Mark · folio 000655 · 2026-12-05 · total $1,257.48 · 18 renglones / 27 pzas
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_cm_000655 (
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

insert into _fc_cm_000655 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7506306226722', 'FC-06226722', 'Axe Men Young spray 150 ml', 'DESOD AXE MEN YOUNG SPY 150ML', 2, 45.83, 58, 'marca', 'Cuidado personal', null, 'Spray', 'Axe', 'Unilever', '150 ml', null, null, false, false, null, null),
  (2, '7506306245686', 'FC-06245686', 'Axe Epic Fresh spray 150 ml', 'DESOD AXE MEN EPIC-F 48H SPY 150ML', 2, 45.83, 58, 'marca', 'Cuidado personal', null, 'Spray', 'Axe', 'Unilever', '150 ml', null, null, false, true, null, null),
  (3, '7506306202832', 'FC-06202832', 'Axe Collision spray 150 ml', 'DESOD AXE COLLISION SPY 150ML', 2, 45.83, 58, 'marca', 'Cuidado personal', null, 'Spray', 'Axe', 'Unilever', '150 ml', null, null, false, false, null, null),
  (4, '7791293025803', 'FC-93025803', 'Axe Excite spray 150 ml', 'DESOD AXE MEN EXCITE SPY 150ML', 2, 45.83, 58, 'marca', 'Cuidado personal', null, 'Spray', 'Axe', 'Unilever', '150 ml', null, null, false, true, null, null),
  (5, '7791293025780', 'FC-93025780', 'Axe Apollo spray 150 ml', 'DESOD AXE MEN APOLLO SPY 150ML', 2, 45.83, 58, 'marca', 'Cuidado personal', null, 'Spray', 'Axe', 'Unilever', '150 ml', null, null, false, true, null, null),
  (6, '75076656', 'FC-076656', 'Rexona Clinical Sport 3×', 'DESOD REXONA CLIN SPORT 3X 96H 58G', 2, 87.20, 109, 'marca', 'Cuidado personal', null, 'Stick', 'Rexona', 'Unilever', 'Pack 3×58 g', null, null, false, false, null, null),
  (7, '7501361113000', 'FC-61113000', 'Odolex talco desodorante 300 g', 'TCO DESOD ODOLEX 300 G', 1, 27.44, 35, 'marca', 'Cuidado personal', null, 'Talco', 'Odolex', null, '300 g', null, null, false, false, null, null),
  (8, '7891024028018', 'FC-24028018', 'Colgate Total 12 Clean Mint enjuague 500 ml', 'ENJ BUC COLGATE TOTAL12 CLEAN 500ML', 1, 79.86, 100, 'marca', 'Cuidado personal', 'Bucal', 'Enjuague', 'Colgate', 'Colgate-Palmolive', '500 ml', null, null, false, false, null, null),
  (9, '7501019007606', 'FC-19007606', 'Saba Confort Manzanilla Nocturna con alas', 'TAS SANIT SABA CONF MZLLA NOCT C/A8M', 2, 19.94, 25, 'marca', 'Higiene femenina', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 8 piezas', null, null, false, false, null, null),
  (10, '7501019030352', 'FC-19030352', 'Saba Confort Manzanilla Regular con alas', 'TAS SANIT SABA CONF MZLLA REG A10', 2, 24.00, 30, 'marca', 'Higiene femenina', null, 'Toallas sanitarias', 'Saba', 'Essity', 'Paquete con 10 piezas', null, null, false, true, null, null),
  (11, '7501022188507', 'FC-22188507', 'Ricitos de Oro lavanda y leche shampoo + crema', 'SH RICITOS DE ORO DE LAV Y LECH 400ML C/ CR A CORP 100ML', 1, 90.90, 114, 'marca', 'Cuidado bebé', null, 'Pack', 'Ricitos de Oro', 'Grisi', '400 ml + 100 ml', null, null, false, true, null, null),
  (12, '037836033742', 'FC-36033742', 'Ricitos de Oro leche de almendras shampoo 250 ml', 'SH RICITOS DE ORO LECH ALMEN 250ML', 1, 69.90, 88, 'marca', 'Cuidado bebé', null, 'Shampoo', 'Ricitos de Oro', 'Grisi', '250 ml', null, null, false, false, null, null),
  (13, '650240057489', 'FC-40057489', 'Tío Nacho anti-caída células madre shampoo 415 ml', 'SH TIO NACHO A-CAI C-MADRE 415ML JUN27', 1, 85.84, 108, 'marca', 'Cuidado del cabello', null, 'Shampoo', 'Tío Nacho', 'Genomma', '415 ml', null, null, false, false, null, null),
  (14, '037836040535', 'FC-36040535', 'Ricitos de Oro crema corporal lavanda', 'RICITOS DE ORO 100ML CRA CORP LAVANDA 6 AB C3', 2, 18.90, 24, 'marca', 'Cuidado bebé', null, 'Crema corporal', 'Ricitos de Oro', 'Grisi', '100 ml', null, null, false, true, null, null),
  (15, '7501007457796', 'FC-07457796', 'Pantene Brillo Extremo shampoo 400 ml', 'SH PANT BRILLO EXTREMO 400 ML', 1, 74.96, 94, 'marca', 'Cuidado del cabello', null, 'Shampoo', 'Pantene', 'P&G', '400 ml', null, null, false, false, null, null),
  (16, '7506306254503', 'FC-06254503', 'Savile células madre shampoo 180 ml', 'SH SAVILE 180ML CELULAS MADRE C12', 1, 17.67, 23, 'marca', 'Cuidado del cabello', null, 'Shampoo', 'Savile', 'Unilever', '180 ml', null, null, false, false, null, null),
  (17, '7506306251977', 'FC-06251977', 'Savile células madre acondicionador 700 ml', 'AC SAVILE CELULAR MADRE 700ML', 1, 36.04, 46, 'marca', 'Cuidado del cabello', null, 'Acondicionador', 'Savile', 'Unilever', '700 ml', null, null, false, false, null, null),
  (18, '7506306237407', 'FC-06237407', 'Sedal Ceramidas co-creación shampoo 190 ml', 'SH SEDAL CO-CREAT CERAMIDAS 190ML', 1, 16.49, 21, 'marca', 'Cuidado del cabello', null, 'Shampoo', 'Sedal', 'Unilever', '190 ml', null, null, false, false, null, null);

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
  'Alta City Mark 000655 · 2026-12-05 · listo para pistola',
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
  from _fc_cm_000655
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
  from _fc_cm_000655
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_cm_000655
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);


insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'City Mark',
  '000655',
  '2026-12-05',
  1257.48,
  'borrador',
  'Bodega F-42 / City Mark · Caja 02 · folio 000655 · 05-dic-2026 13:57 · Público en general · TC $1,257.48 · 18 renglones / 27 pzas · P.U. del ticket · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '000655'
    and coalesce(proveedor, '') ilike '%city mark%'
);

update public.recepciones
set
  total_ticket = 1257.48,
  fecha = '2026-12-05',
  proveedor = 'City Mark',
  notas = 'Bodega F-42 / City Mark · Caja 02 · folio 000655 · 05-dic-2026 13:57 · Público en general · TC $1,257.48 · 18 renglones / 27 pzas · P.U. del ticket · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '000655'
  and coalesce(proveedor, '') ilike '%city mark%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '000655'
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
from _fc_cm_000655 t
join public.recepciones r
  on r.folio = '000655'
 and coalesce(r.proveedor, '') ilike '%city mark%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '000655'
  and coalesce(r.proveedor, '') ilike '%city mark%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;


-- ========== Baracentro 79156 ==========
-- Baracentro · folio 79156 · 2026-12-05 · total $223.50 · 2 renglones / 3 pzas
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- Lima Grande sin EAN en ticket → match por SKU hasta pistola.

begin;

create temp table _fc_ba_79156 (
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

insert into _fc_ba_79156 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501438363321', 'FC-38363321', 'Kuul Fix Me Urban Wax', 'KUUL FIX ME URB', 2, 91.00, 114, 'marca', 'Cuidado del cabello', null, 'Cera', 'Kuul', 'Kuul', 'Tarro 100 g', null, null, false, false, null, null),
  (2, null, 'FC-BARA-LIMA-G', 'Lima grande', 'LIMA GRANDE C 1', 1, 41.50, 52, 'marca', 'Cuidado personal', 'Uñas', 'Lima', null, null, '1 pieza', null, null, false, false, null, null);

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
  'Alta Baracentro 79156 · 2026-12-05 · listo para pistola',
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
  from _fc_ba_79156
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
  from _fc_ba_79156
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_ba_79156
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);


insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Baracentro',
  '79156',
  '2026-12-05',
  223.50,
  'borrador',
  'Baracentro · folio 79156 · Pasillo F34 · 05-dic-2026 14:21 · 2 renglones / 3 pzas · $223.50 · Kuul Fix Me Urban Wax + lima grande · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '79156'
    and coalesce(proveedor, '') ilike '%baracentro%'
);

update public.recepciones
set
  total_ticket = 223.50,
  fecha = '2026-12-05',
  proveedor = 'Baracentro',
  notas = 'Baracentro · folio 79156 · Pasillo F34 · 05-dic-2026 14:21 · 2 renglones / 3 pzas · $223.50 · Kuul Fix Me Urban Wax + lima grande · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '79156'
  and coalesce(proveedor, '') ilike '%baracentro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '79156'
  and coalesce(r.proveedor, '') ilike '%baracentro%'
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
from _fc_ba_79156 t
join public.recepciones r
  on r.folio = '79156'
 and coalesce(r.proveedor, '') ilike '%baracentro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '79156'
  and coalesce(r.proveedor, '') ilike '%baracentro%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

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
where r.folio in ('454338', 'V01000007625', '171453', '15175', '000655', '79156')
  and r.estado = 'borrador'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.proveedor, r.folio;
