-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6093527639 · 16-dic-2026 · $1,503.75 · 7 renglones / 17 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Fotos en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Nadro · folio 6093527639 · CFDI 2026-12-16 · PUE efectivo · receptor Luis Angel Palillero
-- Entrega Chinampac · 7 renglones · 17 pzas · $1,503.75 (subtotal 1,468.84 + IVA 34.91 en Microdacyn)
-- Costo = valor unitario. Lote de factura si legible. Caducidad NO: MMAA de la caja.
-- 4 altas stock 0 (Graneodin B miel-limon, Graneodin B menta eucalipto, Metamucil Natural 210 g, Metamucil Naranja 174 g).
-- Ya estaban: Graneodin B Frambuesa, Microdacyn 60 ml, Dualgos. Nombres de ficha, no del ticket.
-- Metamucil: Nadro imprime 20800790222 / 20800790253; se guarda GTIN-13 0020800790222 / 0020800790253 para que la pistola (UPC 12) cruce.
-- SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_nd_6093527639 (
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

insert into _fc_nd_6093527639 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501095409004', 'FC-58715517', 'Graneodin B Frambuesa', 'GRANEODIN-B 10MG FRAMB 24 PAST', 1, 120.05, 151, 'marca', 'Respiratorio', 'Dolor de garganta', 'Pastillas', 'Graneodin', 'RB Health', 'Caja con 24 pastillas', 'Benzocaina', '10 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501095409004/1.webp', 'VJ082'),
  (2, '7501095409059', 'FC-95409059', 'Graneodin B Miel-Limón', 'GRANEODIN-B 10MG MIEL-LIM 24PAST', 1, 120.05, 151, 'marca', 'Respiratorio', 'Dolor de garganta', 'Pastillas', 'Graneodin', 'RB Health', 'Caja con 24 pastillas', 'Benzocaina', '10 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/graneodin-b-miel-limon-7501095409059.jpg', 'VK472'),
  (3, '7501058715517', 'FC-ND-58715517', 'Graneodin B Menta Eucalipto', 'GRANEODIN-B 10MG MTA-EUC 24 PAST', 1, 120.05, 151, 'marca', 'Respiratorio', 'Dolor de garganta', 'Pastillas', 'Graneodin', 'RB Health', 'Caja con 24 pastillas', 'Benzocaina', '10 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/graneodin-b-menta-eucalipto-7501058715517.jpg', 'ABH8121'),
  (4, '0020800790222', 'FC-08079022', 'Metamucil Natural', 'METAMUCIL NATURAL PVO 210 G', 1, 307.34, 385, 'marca', 'Medicamentos', 'Fibra', 'Polvo', 'Metamucil', 'Procter & Gamble', 'Bote 210 g', 'Plantago psyllium', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/metamucil-natural-210g-0020800790222.jpg', '51151725A2'),
  (5, '0020800790253', 'FC-08079025', 'Metamucil Naranja', 'METAMUCIL SBLE INST NJA 174 G', 1, 290.99, 364, 'marca', 'Medicamentos', 'Fibra', 'Polvo', 'Metamucil', 'Procter & Gamble', 'Bote 174 g', 'Plantago psyllium', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/metamucil-naranja-174g-0020800790253.jpg', null),
  (6, '7502246642073', 'FC-46642073', 'Microdacyn Solucion 60 ml', 'MICRODACYN ANTISEPTICA 60ML SOL', 2, 109.08, 137, 'marca', 'Botiquín', 'Antiseptico / curacion de heridas', 'Solucion topica', 'Microdacyn', 'Sanfer', 'Frasco 60 ml', 'Acido hipocloroso', null, false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7502246642073/1.webp', 'L082028'),
  (7, '7501836009661', 'FC-36009661', 'Dualgos', 'PARA/IBUPRO 325/200MG 20TAB LGEN', 10, 29.22, 47, 'generico', 'Antiinflamatorio', null, 'Tabletas', 'Liferpal MD', 'Liferpal', 'Caja con 20 tabletas', 'Paracetamol / ibuprofeno', '325/200 mg', false, true, 'https://qyabhoftqfmqwpqcsdrb.supabase.co/storage/v1/object/public/productos/rappi/7501836009661/1.webp', '26G067');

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
  'Alta Nadro 6093527639 · 2026-12-16 · listo para pistola',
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
  from _fc_nd_6093527639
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
  from _fc_nd_6093527639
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
  from _fc_nd_6093527639
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093527639',
  '2026-12-16',
  1503.75,
  'borrador',
  'Nadro México Sur · folio 6093527639 · 16-dic-2026 · entrega Chinampac · PUE efectivo · 7 renglones / 17 pzas · $1,503.75 (IVA $34.91 en Microdacyn) · costo = valor unitario · lote en factura si legible; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093527639'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 1503.75,
  fecha = '2026-12-16',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093527639 · 16-dic-2026 · entrega Chinampac · PUE efectivo · 7 renglones / 17 pzas · $1,503.75 (IVA $34.91 en Microdacyn) · costo = valor unitario · lote en factura si legible; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093527639'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093527639'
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
from _fc_nd_6093527639 t
join public.recepciones r
  on r.folio = '6093527639'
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
where r.folio = '6093527639'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
