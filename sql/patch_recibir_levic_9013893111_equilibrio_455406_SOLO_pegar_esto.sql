-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- 1) Levic Doc.SAP 9013893111 · entrega 833883219 · 11-dic-2026 · $794.58 · 7 renglones / 22 pzas
-- 2) Equilibrio folio 455406 · 14-dic-2026 · $410.97 · 3 renglones / 19 pzas
-- Merge a GitHub NO crea la cola. Este Run sí.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- Fotos Visoti en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

-- ========== LEVIC 9013893111 ==========
-- Levic · Doc.SAP 9013893111 · entrega 833883219 · CFDI 2026-12-11T03:28:07 · PUE efectivo
-- Receptor LUIS ANGEL PALILLERO VENTURA · 7 renglones · 22 pzas · $794.58 (IVA 0)
-- Costo = precio neto CFDI. Lote de fábrica en papel. Caducidad NO: MMAA de la caja.
-- 2 altas stock 0 (Ebromin-Plus DEG027, Coriver 500 mg C/10 MAV436). Resto ya estaban.
-- Coriver C/10: EAN no publicado en ficha; codigo_escaneado = EQ-MAV436 hasta ligar caja.
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_lv_9013893111 (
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

insert into _fc_lv_9013893111 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501342803067', 'EQ-BEA313', 'Dexametasona 1 mg', 'BEA313 DEXAMETASONA 20 TAB 1 MG', 2, 23.23, 38, 'generico', 'Medicamentos', 'Antiinflamatorio', 'Tableta', 'Beadvance', 'Beadvance', 'Caja con 20 tabletas', 'Dexametasona', '1 mg', true, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/1199/desktop.jpg', '26313001'),
  (2, '780083140922', 'FC-2001A890', 'Ampigrin AD', 'COL009 AMPIGRIN AD 3 AMP 500/500/100/30MG/3 ML', 5, 83.74, 134, 'generico', 'Medicamentos', 'Antibiótico', 'Solución inyectable', 'Ampigrin', 'Collins', 'Caja con 3 frascos ámpula + 3 diluyentes 3 ml', 'Ampicilina + dicloxacilina + guaifenesina + clorfenamina', '500/500/100/30 mg/3 ml', true, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/119/desktop.jpg', '26240288'),
  (3, '7501825300342', 'EQ-DEG027', 'Ebromin-Plus', 'DEG027 EBROMIN-PLUS 1 SOL 7.5/0.05MG/5/120 ML', 2, 27.73, 45, 'generico', 'Medicamentos', 'Respiratorio', 'Solución', 'Ebromin-Plus', 'Degort''s', 'Frasco 120 ml con vaso dosificador', 'Ambroxol / clenbuterol', '7.5 mg / 0.05 mg / 5 ml', true, false, 'https://www.farmacapital.mx/catalogo-propia/ebromin-p-solucion-120ml-7501825300342.jpg', '601AA'),
  (4, '7501836002969', 'EQ-LIF064', 'Cineprac 200 mg', 'LIF064 CINEPRAC 20 TAB 200 MG', 3, 42.49, 68, 'generico', 'Medicamentos', 'Gastro', 'Tabletas', 'Cineprac', 'Liferpal', 'Caja con 20 tabletas', 'Trimebutina', '200 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501836002969/1.webp', '26G053'),
  (5, null, 'EQ-MAV436', 'Coriver 500 mg', 'MAV436 CORIVER 10 TAB 500 MG', 2, 5.80, 8, 'marca', 'Medicamentos', 'Analgésico', 'Tabletas', 'Coriver', 'Maver', 'Caja con 10 tabletas', 'Paracetamol', '500 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/coriver-500mg-c10-maver-mav436.jpg', '266961'),
  (6, '7501075727425', 'EQ-NOV179', 'Acetif 500 mg', 'NOV179 ACETIF 10 TAB 500 MG', 5, 5.39, 9, 'generico', 'Medicamentos', 'Analgésico', 'Tableta', 'Acetif', 'Novag', 'Caja con 10 tabletas', 'Paracetamol', '500 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/1059/desktop.jpg', '010366'),
  (7, '7502001165328', 'EQ-SON237', 'Expicin 500 mg', 'SON237 EXPICIN 20 CAPS 500 MG', 3, 35.98, 58, 'generico', 'Medicamentos', 'Antibiótico', 'Cápsula', 'Expicin', 'Son''s', 'Caja con 20 cápsulas', 'Ampicilina', '500 mg', true, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/867/desktop.jpg', 'B2608304');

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
  'Alta Levic 9013893111 · 2026-12-11 · listo para pistola',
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
  from _fc_lv_9013893111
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
  from _fc_lv_9013893111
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
  from _fc_lv_9013893111
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Levic',
  '9013893111',
  '2026-12-11',
  794.58,
  'borrador',
  'Factura Levic Doc.SAP 9013893111 · entrega 833883219 · CFDI 11-dic-2026 · PUE efectivo · 7 renglones / 22 pzas · $794.58 · costo = neto · lote de fábrica; MMAA de la caja · Coriver C/10 sin EAN público (EQ-MAV436) · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '9013893111'
    and coalesce(proveedor, '') ilike '%levic%'
);

update public.recepciones
set
  total_ticket = 794.58,
  fecha = '2026-12-11',
  proveedor = 'Levic',
  notas = 'Factura Levic Doc.SAP 9013893111 · entrega 833883219 · CFDI 11-dic-2026 · PUE efectivo · 7 renglones / 22 pzas · $794.58 · costo = neto · lote de fábrica; MMAA de la caja · Coriver C/10 sin EAN público (EQ-MAV436) · cola Recibir',
  updated_at = now()
where folio = '9013893111'
  and coalesce(proveedor, '') ilike '%levic%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '9013893111'
  and coalesce(r.proveedor, '') ilike '%levic%'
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
  (
    v.pid is not null and exists (
      select 1 from public.lotes l
      where l.producto_id = v.pid
        and coalesce(l.activo, true)
        and coalesce(l.cantidad_actual, 0) > 0
    )
  ),
  null
from _fc_lv_9013893111 t
join public.recepciones r
  on r.folio = '9013893111'
 and coalesce(r.proveedor, '') ilike '%levic%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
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
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '9013893111'
  and coalesce(r.proveedor, '') ilike '%levic%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;

-- ========== EQUILIBRIO 455406 ==========
-- Equilibrio · ticket 455406 · 2026-12-14 17:08 · cliente 307513 Palillero · pedido online Iztapalapa 2
-- Total $410.97 (IVA 0) · 3 renglones / 19 pzas. Claves EQF → EAN. Lote de fábrica sí. Caducidad NO.
-- 0 altas nuevas: Brunadol / Cineprac / Mornin ya estaban (Mornin = FC-01162365, no EQ-SON225 Norkin).
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_eq_455406 (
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

insert into _fc_eq_455406 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501537103521', 'FC-103521', 'Brunadol 300/275 mg', 'BRU145 BRUNADOL 10 TAB 275/300 MG', 5, 17.27, 28, 'generico', 'Medicamentos', 'Analgésico', 'Tabletas', 'Brunadol', 'Bruluart', 'Caja con 10 tabletas', 'Paracetamol / naproxeno', '300/275 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/catalogo-web/776/b829c02c56f7.webp', '609414'),
  (2, '7501836002969', 'EQ-LIF064', 'Cineprac 200 mg', 'LIF064 CINEPRAC 20 TAB 200 MG', 4, 42.33, 68, 'generico', 'Medicamentos', 'Gastro', 'Tabletas', 'Cineprac', 'Liferpal', 'Caja con 20 tabletas', 'Trimebutina', '200 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501836002969/1.webp', '26G053'),
  (3, '7502001162365', 'FC-01162365', 'Mornin 40 mg', 'SON225 MORNIN 7 CAPS 40 MG', 10, 15.53, 25, 'generico', 'Medicamentos', null, 'Cápsula', 'Mornin', 'Son''s', 'Caja con 7 cápsulas', 'Omeprazol', '40 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7502001162365/1.webp', '26061602');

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
  'Alta Equilibrio 455406 · 2026-12-14 · listo para pistola',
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
  from _fc_eq_455406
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
  from _fc_eq_455406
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
  from _fc_eq_455406
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Equilibrio',
  '455406',
  '2026-12-14',
  410.97,
  'borrador',
  'Ticket Equilibrio folio 455406 · cliente 307513 Luis Angel · pedido online Iztapalapa 2 · 14-dic-2026 17:08 · 3 renglones / 19 pzas · $410.97 · Brunadol+Cineprac+Mornin · lote de fábrica; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '455406'
    and coalesce(proveedor, '') ilike '%equilibrio%'
);

update public.recepciones
set
  total_ticket = 410.97,
  fecha = '2026-12-14',
  proveedor = 'Equilibrio',
  notas = 'Ticket Equilibrio folio 455406 · cliente 307513 Luis Angel · pedido online Iztapalapa 2 · 14-dic-2026 17:08 · 3 renglones / 19 pzas · $410.97 · Brunadol+Cineprac+Mornin · lote de fábrica; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '455406'
  and coalesce(proveedor, '') ilike '%equilibrio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '455406'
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
  (
    v.pid is not null and exists (
      select 1 from public.lotes l
      where l.producto_id = v.pid
        and coalesce(l.activo, true)
        and coalesce(l.cantidad_actual, 0) > 0
    )
  ),
  null
from _fc_eq_455406 t
join public.recepciones r
  on r.folio = '455406'
 and coalesce(r.proveedor, '') ilike '%equilibrio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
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
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '455406'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;

-- VERIFICACION (ambos tickets)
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
where (r.folio = '9013893111' and coalesce(r.proveedor, '') ilike '%levic%')
   or (r.folio = '455406' and coalesce(r.proveedor, '') ilike '%equilibrio%')
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.proveedor, r.folio;
