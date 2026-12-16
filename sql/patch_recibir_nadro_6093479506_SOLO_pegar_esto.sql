-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6093479506 · 15-dic-2026 · 821.08 · 5 renglones / 7 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Fotos nuevas en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Nadro · folio 6093479506 · CFDI 2026-12-15 · receptor Luis Angel Palillero
-- Entrega Chinampac · 5 renglones · 7 pzas · total 821.08 (subtotal 809.63 + IVA 11.45)
-- Los centavos del recuadro de totales quedaron cortados en la foto.
-- El total sale de la suma de importes legibles y del IVA 11.45 del renglon Asepxia.
-- Costo = valor unitario. Lote de factura si legible. Caducidad NO: MMAA de la caja.
-- 2 altas stock 0 (Asepxia mascarilla carbon detox 30 g, Tampax Pearl Super Plus 16).
-- Ya en catalogo: Cicloferon crema 5% 2 g, Pridona 250 mg, Ultra Bengue Gel.
-- Nombres de ficha Nadro, no del codigo del ticket.
-- SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_nd_6093479506 (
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

insert into _fc_nd_6093479506 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501299303047', 'FC-9303047', 'Cicloferon crema 5% 2 g', 'CICLOFERON CRA 2G', 2, 52.35, 64, 'marca', 'Medicamentos', 'Dermatológico', 'Crema', 'Cicloferon', 'Liomont', 'Tubo 2 g', 'Aciclovir', '5%', false, true, null, '012514'),
  (2, '7798140259459', 'FC-40259459', 'Asepxia Mascarilla Carbón Detox', 'MASC ASEPXIA CARB-DETOX TB 30G', 1, 71.59, 90, 'marca', 'Cuidado personal', 'Cuidado de la piel', 'Mascarilla', 'Asepxia', 'Genomma Lab', 'Tubo 30 g', 'Carbón activado', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/asepxia-mascarilla-carbon-detox-30g-7798140259459.jpg', 'L042028'),
  (3, '7501384503307', 'FC-84503307', 'Pridona 250 mg', 'PRIDONA 250 MG 50 TAB', 1, 376.02, 430, 'marca', 'Medicamentos', 'Neurología', 'Tableta', 'Pridona', 'Psicofarma', 'Caja con 50 tabletas', 'Primidona', '250 mg', true, true, null, '1460626'),
  (4, '7500435253529', 'FC-35253529', 'Tampax Pearl Super Plus', 'TAMPONES TAMPAX PEARL S PLUS C/16', 2, 68.54, 86, 'marca', 'Cuidado personal', 'Higiene femenina', 'Tampones', 'Tampax', 'P&G', 'Caja con 16 tampones', null, 'Super Plus', false, false, 'https://www.farmacapital.mx/catalogo-propia/tampax-pearl-super-plus-16-7500435253529.jpg', null),
  (5, '650240006647', 'FC-40006647', 'Ultra Bengue Gel', 'ULTRA-BENGUE GEL 35G', 1, 120.24, 140, 'marca', 'Medicamentos', null, 'Gel', 'Ultra Bengue', 'Genomma Lab', 'Tubo 35 g', null, null, false, true, null, 'F242');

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
  'Alta Nadro 6093479506 · 2026-12-15 · listo para pistola',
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
  from _fc_nd_6093479506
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
  from _fc_nd_6093479506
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
  from _fc_nd_6093479506
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093479506',
  '2026-12-15',
  821.08,
  'borrador',
  'Nadro México Sur · folio 6093479506 · 15-dic-2026 · entrega Chinampac · 5 renglones / 7 pzas · 821.08 · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093479506'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 821.08,
  fecha = '2026-12-15',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6093479506 · 15-dic-2026 · entrega Chinampac · 5 renglones / 7 pzas · 821.08 · costo = valor unitario · lote en factura; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6093479506'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093479506'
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
from _fc_nd_6093479506 t
join public.recepciones r
  on r.folio = '6093479506'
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
where r.folio = '6093479506'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
