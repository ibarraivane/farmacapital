-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tenorio folio 3896219 · 28-nov-2026 · $3,618.51 · 13 renglones / 124 pzas
-- Merge a GitHub NO crea la tarjeta. Este Run sí.
-- Sin bloques dollar-quote. Sin galería extra. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- =============================================================================

-- Farmaceuticos Tenorio · folio 3896219 · 2026-11-28 · total $3,618.51
-- 1 alta(s) stock 0. 12 ya estaban: solo costo / ficha vacia, no PVP.
-- Clindamicina EAN 7501349020788. Lote de fábrica sí. Caducidad NO.
-- Nombres de ficha, no del ticket. SIN dollar-quote.

begin;

create temp table _fc_tn_3896219 (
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

insert into _fc_tn_3896219 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501349020788', 'FC-CF18C740', 'Clindamicina 300 mg', 'CLINDAMICINA 300MG CAP C/16 *ANT*', 3, 29.52, 48, 'generico', 'Medicamentos', 'Antibiótico', 'Cápsulas', 'AMSA', 'AMSA', 'Caja con 16 cápsulas', 'Clindamicina', '300 mg', true, true, null, 'U260079'),
  (2, '7506331302002', 'FC-31302002', 'Relozibin 1 g', 'RELOZIBIN 1GR SOLUC INY C/1 *AUR*', 1, 555.50, 695, 'marca', 'Medicamentos', 'Antibiótico', 'Solución inyectable', 'Relozibin', 'Aurovida', 'Caja con 1 frasco ámpula', 'Ertapenem', '1 g', true, true, null, '2E26073B'),
  (3, '7501471888393', 'EQ-TEC0550', 'Tiarotec 5 mg', 'TIAROTEC 5MG TAB C/20 *TEC*', 4, 36.18, 46, 'marca', 'Medicamentos', 'Endocrino', 'Tabletas', 'Tiarotec', 'Tecnofarma', 'Caja con 20 tabletas', 'Tiamazol', '5 mg', true, true, 'https://www.farmacapital.mx/catalogo-propia/tiarotec-5mg-c20-7501471888393.jpg', '442385'),
  (4, '7502009747144', 'FMX-300936', 'Lady Femm parche térmico', 'LADY FEMM PARCHE TERMICO C/1 *MVE*', 2, 15.58, 20, 'marca', 'Cuidado personal', 'Femenino', 'Parche', 'Lady Femm', 'Maver', 'Caja con 1 parche', null, null, false, true, null, '202603'),
  (5, '7502009746239', 'EQ-MAV295', 'Erispan compuesto 5/0.25 mg', 'ERISPAN COMPUESTO 5.0/0.25MG TAB C/10', 5, 8.65, 11, 'marca', 'Medicamentos', null, 'Tabletas', 'Erispan', 'Maver', 'Caja con 10 tabletas', 'Betametasona / dexclorofeniramina', '5 mg / 0.25 mg', true, true, null, '262985'),
  (6, '7502009740435', 'FC-09740435', 'Laritol 10 mg', 'LARITOL 10MG TAB C/10 *MVE*', 10, 6.18, 8, 'marca', 'Medicamentos', 'Alergia', 'Tabletas', 'Laritol', 'Maver', 'Caja con 10 tabletas', 'Loratadina', '10 mg', false, true, null, '265176'),
  (7, '7502009742828', 'EQ-MAV25B', 'Laritol 10 mg', 'LARITOL 10MG TAB C/20 *MVE*', 5, 8.15, 11, 'marca', 'Medicamentos', 'Alergia', 'Tabletas', 'Laritol', 'Maver', 'Caja con 20 tabletas', 'Loratadina', '10 mg', false, true, 'https://www.farmacapital.mx/catalogo-propia/laritol-10mg-c20-7502009742828.jpg', '264246'),
  (8, '7506494600403', 'FC-94600403', 'Senósidos A-B 8.6 mg', 'SENOSIDOS A-B 8.6MG TAB C/20 *SHO*', 20, 7.38, 12, 'generico', 'Medicamentos', 'Gastro', 'Tabletas', 'Schoen', 'Schoen', 'Caja con 20 tabletas', 'Senósidos A-B', '8.6 mg', false, false, null, '247086'),
  (9, '7502009747021', 'EQ-MAV331', 'Lonvitol', 'LONVITOL 0.5/2.5MG/2.5ML AMPOLLETA C/10', 4, 68.87, 87, 'marca', 'Medicamentos', 'Respiratorio', 'Solución para nebulizar', 'Lonvitol', 'Maver', 'Caja con 10 ampolletas 2.5 ml', 'Ipratropio / salbutamol', '0.5 mg / 2.5 mg / 2.5 ml', true, true, null, '265515'),
  (10, '7501249605634', 'FC-49605634', 'Postday 0.75 mg', 'POST DAY 0.75MG COMP C/2 *IFA*', 20, 46.91, 59, 'marca', 'Salud sexual', null, 'Comprimidos', 'Postday', 'IFA Celtics', 'Caja con 2 comprimidos', 'Levonorgestrel', '0.75 mg', false, true, null, '2605706'),
  (11, '7501249606778', 'EQ-IFA001', 'Postday 1.5 mg', 'POST DAY 1.5MG COMP C/1 *IFA*', 10, 61.03, 77, 'marca', 'Salud sexual', null, 'Comprimido', 'Postday', 'IFA Celtics', 'Caja con 1 comprimido', 'Levonorgestrel', '1.5 mg', false, true, null, '2609261'),
  (12, '7503027446279', 'FC-5C8C9C11', 'Gelubrin 600 mg', 'GELUBRIN 600MG CAP C/10 *PRO*', 20, 20.12, 33, 'generico', 'Antiinflamatorio', null, 'Cápsulas', 'Gelubrin', 'Progela', 'Caja con 10 cápsulas', 'Ibuprofeno', '600 mg', false, true, 'https://www.farmacapital.mx/catalogo-propia/gelubrin-600-7503027446279.jpg', 'U0592'),
  (13, '7503008344785', 'EQ-PGE033', 'Gelubrin 400 mg', 'GELUBRIN 400MG CAP C/10 *PRO*', 20, 13.69, 22, 'generico', 'Analgésico', null, 'Cápsulas', 'Gelubrin', 'Progela', 'Caja con 10 cápsulas', 'Ibuprofeno', '400 mg', false, true, null, 'U0809');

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
  'Alta Tenorio 3896219 · 2026-11-28 · listo para pistola',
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
  from _fc_tn_3896219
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
  from _fc_tn_3896219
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
  from _fc_tn_3896219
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
  'Farmaceuticos Tenorio',
  '3896219',
  '2026-11-28',
  3618.51,
  'borrador',
  'Factura Farmaceuticos Tenorio folio 3896219 · 28-nov-2026 15:25 · cliente 20077 Palillero Ventura · ref 2183323 · ruta Puebla · 1 caja · subtotal $3,613.52 + IVA $4.99 (Lady Femm) = $3,618.51 · costo = importe/cantidad · lote de fábrica; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '3896219'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 3618.51,
  fecha = '2026-11-28',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio folio 3896219 · 28-nov-2026 15:25 · cliente 20077 Palillero Ventura · ref 2183323 · ruta Puebla · 1 caja · subtotal $3,613.52 + IVA $4.99 (Lady Femm) = $3,618.51 · costo = importe/cantidad · lote de fábrica; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '3896219'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '3896219'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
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
from _fc_tn_3896219 t
join public.recepciones r
  on r.folio = '3896219'
 and coalesce(r.proveedor, '') ilike '%tenorio%'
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
where r.folio = '3896219'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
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
where r.folio = '3896219'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;
