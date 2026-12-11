-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro 6093298897 · 2026-12-10 · $2,090.07 · 8 renglones · 21 pzas
-- Merge a GitHub NO crea la cola. Sin dollar-quote. Sin fotos de galeria en el txn.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- =============================================================================

rollback;

-- ========== Nadro 6093298897 ==========
-- Factura Nadro · folio 6093298897 · 2026-12-10 · total $2,090.07 (subtotal $2,009.74 + IVA $80.33)
-- 4 alta(s) stock 0 (Arcalion, Gasa Quirmex 7.5x5, Paracetamol Alpharma, Sterimar 100 ml).
-- 4 ya estaban (Aliren, Oral-B, Tempra Fen, Koleston 20): solo costo / ficha vacia, no PVP.
-- Costo = total concepto con IVA / cantidad. Nombres de ficha Nadro, no del ticket.
-- SIN dollar-quote. Idempotente en borrador.

begin;

create temp table _fc_nadro_6093298897 (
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

insert into _fc_nadro_6093298897 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501300420558', 'FC-00420558', 'Aliren jarabe 60 mL', 'ALIREN 500/.020/3G- 100ML JBE 60ML', 1, 99.38, 125, 'marca', 'Medicamentos', 'Respiratorio', 'Jarabe', 'Aliren', 'Siegfried Rhein', 'Caja con frasco 60 ml', 'Amantadina / clorfenamina / paracetamol', '0.5/0.02/3 g/100 ml', false, true, null, null),
  (2, '3594450400215', 'FC-50400215', 'Arcalion 200 mg', 'ARCALION 200 MG 60 CPR', 1, 1181.05, 1477, 'marca', 'Medicamentos', 'Neurología', 'Comprimidos', 'Arcalion', 'Beckman', 'Caja con 60 comprimidos', 'Sulbutiamina', '200 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/arcalion-200mg-60-comprimidos-3594450400215.jpg', null),
  (3, '7501086453221', 'FC-86453221', 'Oral-B enjuague bucal Gingivitis 350 ml', 'ENJ BUC ORAL-B GING 350ML', 1, 200.80, 230, 'marca', 'Higiene', 'Higiene bucal', 'Enjuague', 'Oral-B', 'P&G', 'Frasco 350 ml', 'Clorhexidina', '0.12%', false, true, null, null),
  (4, '7503003406129', 'FC-03406129', 'Gasa estéril 7.5×5', 'GASA EST QUIRMEX 7.5X5CM C/10', 10, 10.42, 14, 'marca', 'Botiquín', 'Material de curación', 'Gasa', 'Quirmex', 'Quirmex', 'Caja con 10 gasas 7.5×5 cm', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/quirmex-gasa-esteril-7-5x5-c10-7503003406129.jpg', null),
  (5, '7503004908691', 'FC-04908691', 'Paracetamol 500 mg', 'PARACETAMOL 500 MG 10 TAB LGEN', 5, 5.45, 9, 'generico', 'Medicamentos', 'Analgésico', 'Tabletas', 'Alpharma', 'Alpharma', 'Caja con 10 tabletas', 'Paracetamol', '500 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/paracetamol-alpharma-500mg-c10-7503004908691.jpg', null),
  (6, '7501080912076', 'FC-80912076', 'Sterimar agua de mar spray nasal', 'STERIMAR A/MARL NAS SPY 100ML', 1, 219.52, 258, 'marca', 'Respiratorio', 'Nasal', 'Spray', 'Sterimar', 'Church & Dwight', 'Spray 100 mL', 'Agua de mar isotónica', null, false, false, 'https://www.farmacapital.mx/catalogo-propia/sterimar-agua-de-mar-100ml-7501080912076.jpg', null),
  (7, '7501058715555', 'FC-58715555', 'Tempra Fen infantil ibuprofeno 200 mg/5 mL suspensión 100 mL', 'TEMPRA FEN FSA 2-12 A 100ML SUSP', 1, 200.06, 238, 'marca', 'Antiinflamatorio', 'Infantil', 'Suspensión', 'Tempra', 'RB Health', 'Caja con frasco 100 ml sabor fresa', 'Ibuprofeno', '200 mg/5 ml', false, true, null, null),
  (8, '3614225108709', 'FC-25108709', 'Koleston Negro 20', 'TIN KOL CRA NEGRO 20', 1, 57.84, 68, 'marca', 'Cuidado del cabello', null, 'Tinte', 'Koleston', 'Wella', 'Kit 1 pieza', null, '20', false, true, null, null);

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
  'Alta Nadro 6093298897 · 2026-12-10 · listo para pistola',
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
  from _fc_nadro_6093298897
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
  and not exists (
    select 1 from public.productos p
    where p.sku = (
      case
        when not exists (
          select 1 from public.productos x where x.sku = t.sku
        ) then t.sku
        when t.ean is not null and not exists (
          select 1 from public.productos x
          where x.sku = ('FC-ND-' || right(t.ean, 8))
        ) then 'FC-ND-' || right(t.ean, 8)
        when t.ean is not null then
          'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
        else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.sku, 8)
      end
    )
  );

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nadro_6093298897
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku),
  (
    select p2.id from public.productos p2
    where t.ean is not null
      and nullif(btrim(p2.codigo_barras), '') = t.ean
    order by p2.id
    limit 1
  ),
  (
    select p2.id from public.productos p2
    where p2.sku = t.sku
    order by p2.id
    limit 1
  )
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
  codigo_barras = coalesce(nullif(p.codigo_barras, ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nadro_6093298897
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku),
  (
    select p2.id from public.productos p2
    where t.ean is not null
      and nullif(btrim(p2.codigo_barras), '') = t.ean
    order by p2.id
    limit 1
  ),
  (
    select p2.id from public.productos p2
    where p2.sku = t.sku
    order by p2.id
    limit 1
  )
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093298897',
  '2026-12-10',
  2090.07,
  'borrador',
  'Factura Nadro 6093298897 · 10-dic-2026 · Aliren · Arcalion · Oral-B · Gasa Quirmex · Paracetamol Alpharma · Sterimar · Tempra Fen · Koleston 20 · 8 renglones · 21 pzas · $2,090.07 (IVA $80.33) · cola Recibir; stock al confirmar pistola + MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '6093298897'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 2090.07,
  fecha = '2026-12-10',
  proveedor = 'Nadro',
  notas = 'Factura Nadro 6093298897 · 10-dic-2026 · Aliren · Arcalion · Oral-B · Gasa Quirmex · Paracetamol Alpharma · Sterimar · Tempra Fen · Koleston 20 · 8 renglones · 21 pzas · $2,090.07 (IVA $80.33) · cola Recibir; stock al confirmar pistola + MMAA',
  updated_at = now()
where folio = '6093298897'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093298897'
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
from _fc_nadro_6093298897 t
join public.recepciones r
  on r.folio = '6093298897'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku),
    (
      select p2.id from public.productos p2
      where nullif(btrim(t.ean), '') is not null
        and nullif(btrim(p2.codigo_barras), '') = nullif(btrim(t.ean), '')
      order by p2.id
      limit 1
    ),
    (
      select p2.id from public.productos p2
      where p2.sku = t.sku
      order by p2.id
      limit 1
    )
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
where r.folio = '6093298897'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

select
  t.linea,
  t.ean,
  t.sku,
  t.nombre,
  t.qty,
  t.costo,
  t.lote,
  case
    when coalesce(
      case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
      public.fc_buscar_producto_escaneo(t.sku),
      (
        select p2.id from public.productos p2
        where t.ean is not null
          and nullif(btrim(p2.codigo_barras), '') = t.ean
        order by p2.id
        limit 1
      ),
      (
        select p2.id from public.productos p2
        where p2.sku = t.sku
        order by p2.id
        limit 1
      )
    ) is null then 'PENDIENTE_ALTA' else 'OK' end as match,
  t.ya as marcado_ya
from _fc_nadro_6093298897 t
order by t.linea;

commit;
