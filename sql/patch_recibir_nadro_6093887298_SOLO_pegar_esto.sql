-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6093887298 · 27-dic-2026 · $1,972.43 · 11 renglones / 21 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Fotos de altas en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Nadro · folio 6093887298 · CFDI 2026-12-27 · receptor Luis Angel Palillero
-- Entrega Chinampac · 11 renglones · 21 pzas · $1,972.43 (subtotal 1,930.12 + IVA 42.31)
-- IVA solo en Colgate, Nivea y VapoShower. Costo = valor unitario.
-- Lote de factura. Caducidad NO: MMAA de la caja.
-- 5 altas stock 0: ACC 200 mg, Allegra pediátrica 60 mL, Syncol Nocturno, Tukeli, Vick VapoShower.
-- Ya estaban: Allegra 150 mL, Vandix/amoxicilina 75 mL, Colgate Triple Acción 50 mL,
--   Nivea Soft, Normex 60 mL, Tukol-D adulto.
-- Normex: Nadro imprime 7601109790739; el bote y el catálogo son 7501109790739.
-- Tukol-D: la factura trae 650240010712; el catálogo cruza con 6502400107128 (id 606).
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_nd_6093887298 (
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

insert into _fc_nd_6093887298 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7502216931220', 'FC-16931220', 'ACC 200 mg', 'ACC 200 MG 20 TAB EFERV', 2, 194.20, 243, 'marca', 'Respiratorio', 'Tos', 'Tabletas efervescentes', 'ACC', 'Sandoz', 'Caja con 20 tabletas efervescentes', 'Acetilcisteína', '200 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/acc-200mg-20-tabletas-efervescentes-7502216931220.jpg', '26030259'),
  (2, '7501165006171', 'FC-65006171', 'Allegra suspensión 6 mg/mL 150 mL', 'ALLEGRA 600MG SUSP 150 ML', 1, 388.80, 490, 'marca', 'Alergia', 'Antihistamínico', 'Suspensión', 'Allegra', 'Sanofi', 'Frasco 150 mL', 'Fexofenadina', '6 mg/mL', false, true, 'https://www.farmacapital.mx/catalogo-propia/allegra-suspension-150ml.jpg', 'GRA03545'),
  (3, '3664798055610', 'FC-98055610', 'Allegra suspensión pediátrica 6 mg/mL', 'ALLEGRA SUSP PED FCO 60 ML', 1, 208.25, 261, 'marca', 'Alergia', 'Antihistamínico', 'Suspensión', 'Allegra', 'Sanofi', 'Frasco 60 mL', 'Fexofenadina', '6 mg/mL', false, false, 'https://www.farmacapital.mx/catalogo-propia/allegra-suspension-pediatrica-60ml-3664798055610.jpg', 'GRA03499'),
  (4, '7503001007069', 'EQ-WAN013', 'Vandix suspensión 250 mg/5/75 mL', 'AMOXICILINA 250MG 75ML SUSP LGEN', 2, 19.55, 35, 'generico', 'Antibiótico', null, 'Suspensión', 'Wandel', 'Wandel', 'Frasco 75 mL', 'Amoxicilina', '250 mg / 5 mL', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/871/desktop.jpg', 'S6440'),
  (5, '7509546068909', 'FC-60689091', 'Colgate Trip Xtra Blancura', 'C D COLG TRIPL-ACC EXTBL 50ML', 2, 15.80, 21, 'marca', 'Higiene', 'Higiene bucal', 'Pasta dental', 'Colgate', 'Colgate Palmolive', 'Tubo 50 mL', 'Fluoruro de sodio', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7509546068909/1.webp?v=20261004', 'L092028'),
  (6, '7501054549819', 'FC-54549819', 'Crema Nivea Softmilk', 'CRA CORP NIV SOFT M P/SECA 100ML', 4, 25.33, 38, 'marca', 'Cuidado personal', 'Crema corporal', 'Crema', 'Nivea', 'Beiersdorf', '100 ML', 'Emolientes / humectantes', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501054549819/1.webp', 'L122027'),
  (7, '7501109790739', 'FC-09790739', 'Normex leche de magnesia 8.5 g/100 mL 60 mL', 'LECHE-MAGN NORMEX SUSP 60 ML', 3, 13.14, 20, 'generico', 'Medicamentos', 'Antiácido / laxante', 'Suspensión', 'Quifa', 'Química y Farmacia', 'Frasco 60 mL', 'Hidróxido de magnesio', '8.5 g/100 mL', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501109790739/1.webp', '26C105'),
  (8, '7501070600587', 'FC-07060087', 'Syncol Nocturno 650/25 mg', 'SYNCOL NOCTURNO 650/25MG 12 CPR', 1, 116.75, 146, 'marca', 'Medicamentos', 'Dolor y fiebre', 'Comprimidos', 'Syncol', 'Sanfer', 'Caja con 12 comprimidos', 'Paracetamol / difenhidramina', '650/25 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/syncol-nocturno-650-25-12-7501070600587.jpg', '716LC006'),
  (9, '650240039768', 'FC-40039768', 'Tukeli jarabe', 'TUKELI ADUL-INF NATURAL JBE120ML', 1, 154.76, 194, 'marca', 'Respiratorio', 'Tos', 'Jarabe', 'Tukeli', 'Genomma Lab', 'Frasco 120 mL', 'Hedera helix', '0.70 g/100 mL', false, false, 'https://www.farmacapital.mx/catalogo-propia/tukeli-jarabe-120ml-650240039768.jpg', 'F409'),
  (10, '650240010712', 'FC-40010712', 'Tukol-D jarabe adulto', 'TUKOL-D AD JBE 125 ML', 3, 110.08, 138, 'marca', 'Respiratorio', 'Tos', 'Jarabe', 'Tukol-D', 'Genomma Lab', 'Frasco 125 mL', 'Guaifenesina / dextrometorfano', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/606/desktop.jpg', '6083022861'),
  (11, '7500435152976', 'FC-35152976', 'Vick VapoShower', 'VAPOSHOWER VAPOR RELAJANTE 3PAST', 1, 131.48, 165, 'marca', 'Cuidado personal', 'Baño', 'Pastillas para regadera', 'Vick', 'Procter & Gamble', 'Caja con 3 pastillas', 'Mentol / eucalipto / alcanfor', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/vick-vaposhower-3-pastillas-7500435152976.jpg', 'L052028');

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
  'Alta Nadro 6093887298 · 2026-12-27 · listo para pistola',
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
  from _fc_nd_6093887298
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
  from _fc_nd_6093887298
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
  from _fc_nd_6093887298
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093887298',
  '2026-12-27',
  1972.43,
  'borrador',
  'Nadro México Sur · folio 6093887298 · 27-dic-2026 · entrega Chinampac · 11 renglones / 21 pzas · $1,972.43 (subtotal 1,930.12 + IVA 42.31) · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093887298'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 1972.43,
  fecha = '2026-12-27',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093887298 · 27-dic-2026 · entrega Chinampac · 11 renglones / 21 pzas · $1,972.43 (subtotal 1,930.12 + IVA 42.31) · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093887298'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093887298'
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
from _fc_nd_6093887298 t
join public.recepciones r
  on r.folio = '6093887298'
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
where r.folio = '6093887298'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
