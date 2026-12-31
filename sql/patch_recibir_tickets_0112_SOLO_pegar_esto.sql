-- Tickets Recibir 01-dic-2026 · IFC F8 Tienda 136511 · Cityfarma Iztapalapa S345921
-- Merge a GitHub NO los crea. Sin dollar-quote. Sin producto_imagenes.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- Cada ticket es begin/commit independiente.
-- =============================================================================

rollback;

-- ========== IFC F8 Tienda 136511 ==========
-- IFC F8 Tienda · folio 136511 · 2026-12-01 · total $97.50 · 2 renglones
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_ifc_136511 (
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

insert into _fc_ifc_136511 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, null, 'FC-IFC-82084', 'Brocha para tinte con peine de cola', 'BROCHA TINTE C/PEINE DE COLITA SK2220 82084', 10, 5.5, 7, 'marca', 'Cuidado personal', 'Cabello', 'Brocha', null, null, null, null, null, false, true, null, null),
  (2, null, 'FC-IFC-83064', 'Mercurio aceite de aguacate C/25', 'MERCURIO ACEITE AGUACATE C/25 780523 83064', 5, 8.5, 14, 'generico', 'Cuidado personal', null, 'Aceite', 'Mercurio', null, 'C/25', null, null, false, false, null, null);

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
  'Alta IFC F8 Tienda 136511 · 2026-12-01 · listo para pistola',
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
  from _fc_ifc_136511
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
        select 1 from public.productos p where p.sku = t.sku
      ) then t.sku
      when t.ean is not null and not exists (
        select 1 from public.productos p
        where p.sku = ('FC-ND-' || right(t.ean, 8))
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
  from _fc_ifc_136511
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
  codigo_barras = coalesce(nullif(p.codigo_barras, ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_ifc_136511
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
  'IFC F8 Tienda',
  '136511',
  '2026-12-01',
  97.5,
  'borrador',
  'IFC F8 Tienda · folio 136511 · 01-dic-2026 11:24 · cliente Luis · MAYOREO+MENUDEO · total $97.50 · cola Recibir; MMAA de la caja'
where not exists (
  select 1 from public.recepciones
  where folio = '136511'
    and coalesce(proveedor, '') ilike '%ifc%'
);

update public.recepciones
set
  total_ticket = 97.5,
  fecha = '2026-12-01',
  proveedor = 'IFC F8 Tienda',
  notas = 'IFC F8 Tienda · folio 136511 · 01-dic-2026 11:24 · cliente Luis · MAYOREO+MENUDEO · total $97.50 · cola Recibir; MMAA de la caja',
  updated_at = now()
where folio = '136511'
  and coalesce(proveedor, '') ilike '%ifc%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '136511'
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
from _fc_ifc_136511 t
join public.recepciones r
  on r.folio = '136511'
 and coalesce(r.proveedor, '') ilike '%ifc%'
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
where r.folio = '136511'
  and coalesce(r.proveedor, '') ilike '%ifc%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;

-- ========== Cityfarma Iztapalapa S345921 ==========
-- Cityfarma Iztapalapa · folio S345921 · 2026-12-01 · total $2,970.21 · 15 renglones
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table _fc_cf_s345921 (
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

insert into _fc_cf_s345921 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501108763468', 'FC-08763468', 'Advil Fast 200 mg C/20', 'ADVIL FAST 200MG C20', 2, 39.47, 50, 'marca', 'Medicamentos', null, 'Capsulas', 'Advil', null, 'Caja con 20 capsulas', 'Ibuprofeno', '200 mg', false, true, null, null),
  (2, '7501349021570', 'FC-49021570', 'Amoxicilina 500 mg C/10', 'AMOXICILINA 500MG C', 10, 19.94, 32, 'generico', 'Medicamentos', null, 'Capsulas', null, null, null, 'Amoxicilina', '500 mg', true, true, null, null),
  (3, '714706910487', 'FC-06910487', 'Bicoestol pastillas eucalipto C/16', 'BICGESTOL EUCALIPTO', 3, 26.21, 33, 'marca', 'Medicamentos', null, 'Pastillas', 'Broncolin', null, null, null, null, false, true, null, null),
  (4, '7502009743627', 'FC-09743627', 'Cefalexina suspension 250 mg/5 ml', 'CEFALEXINA SUSP 250M', 2, 21.46, 35, 'generico', 'Medicamentos', null, 'Suspension', 'Cefalexina', 'Maver', 'Frasco 100 ml', 'Cefalexina', '250 mg/5 ml', true, true, null, null),
  (5, '7501533702962', 'FC-33702962', 'Celebitan betametasona 8 mg/2 ml', 'CELEBITAN SOL INY 8', 2, 16.8, 21, 'marca', 'Medicamentos', null, 'Solucion inyectable', 'Celebitan', 'Bruluart', 'Caja con 1 ampolleta de 2 ml y jeringa', 'Betametasona', '8 mg/2 ml', true, false, null, null),
  (6, '7502009740140', 'FC-09740140', 'Clamoxin S 600 mg/42.9 mg/5 ml', 'CLAMOXIN SUSP 600 42', 4, 47.41, 76, 'generico', 'Medicamentos', null, 'Suspension', 'Clamoxin S', 'Maver', 'Frasco con 50 ml', 'Amoxicilina / acido clavulanico', '600 mg / 42.9 mg por 5 ml', true, false, null, null),
  (7, '7501349020788', 'FC-CF18C740', 'Clindamicina 300 mg capsulas', 'CLINDAMICINA CAP 300', 2, 29.05, 47, 'generico', 'Medicamentos', null, 'Capsulas', null, null, null, 'Clindamicina', '300 mg', true, true, null, null),
  (8, '785120755459', 'FC-20755459', 'Crostox 10 mg C/30', 'CROSTOX 10MG C30 TAB RO', 2, 56.41, 91, 'generico', 'Medicamentos', null, 'Tabletas', 'Crostox', 'Mavi', 'Caja con 30 tabletas', 'Rosuvastatina', '10 mg', true, false, null, null),
  (9, '785120755466', 'EQ-MAI163', 'Crostox 20 mg C/30', 'CROSTOX 20MG C30TAB', 2, 75.29, 121, 'generico', 'Medicamentos', null, 'Tabletas', 'Crostox', 'Mavi', 'Caja con 30 tabletas', 'Rosuvastatina', '20 mg', true, true, null, null),
  (10, '7501287620507', 'FC-87620507', 'Dynastat parecoxib 40 mg', 'DYNASTAT INY 40MG C', 3, 430.11, 538, 'marca', 'Medicamentos', null, 'Polvo para solucion inyectable', 'Dynastat', 'Pfizer', 'Caja con 2 frascos ampula y 2 ampolletas de diluyente 2 ml', 'Parecoxib', '40 mg', true, false, null, null),
  (11, '7502214980541', 'FC-14980541', 'Preservativos Prudence exhibidor', 'EXHIB PREVO PRUDENCE', 1, 296.08, 371, 'marca', 'Higiene', null, null, 'Prudence', null, 'Exhibidor', null, null, false, false, null, null),
  (12, '7501075717013', 'EQ-NOV157', 'Glunovag 500 mg C/60', 'GLUNOVAG 500 MG C60', 2, 19.48, 32, 'generico', 'Medicamentos', null, 'Tabletas', 'Glunovag', null, 'Caja con 60 tabletas', null, '500 mg', true, true, null, null),
  (13, '7502225094275', 'FC-25094275', 'Hipebe 0.4 mg C/20', 'HIPEBE O 4MG CAP C20', 10, 33.71, 43, 'marca', 'Medicamentos', null, 'Capsulas de liberacion prolongada', 'Hipebe', 'Landsteiner', 'Caja con 20 capsulas', 'Tamsulosina', '0.4 mg', true, false, null, null),
  (14, '7502211780229', 'EQ-LOE013', 'Keraffler jarabe 20 mg/100 ml', 'KERAFFLER 20MG/100ML', 2, 13.68, 22, 'generico', 'Medicamentos', null, 'Jarabe', 'Keraffler', 'Loeffler', 'Frasco 100 ml', 'Ketotifeno', '20 mg/100 ml', false, true, null, null),
  (15, '7502009740435', 'FC-09740435', 'Laritol loratadina 10 mg C/10', 'LARITOL 10MG C 10 TA', 5, 7.15, 9, 'marca', 'Medicamentos', null, 'Tabletas', 'Laritol', 'Maver', 'Caja con 10 tabletas', 'Loratadina', '10 mg', false, true, null, null);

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
  'Alta Cityfarma Iztapalapa S345921 · 2026-12-01 · listo para pistola',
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
  from _fc_cf_s345921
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
        select 1 from public.productos p where p.sku = t.sku
      ) then t.sku
      when t.ean is not null and not exists (
        select 1 from public.productos p
        where p.sku = ('FC-ND-' || right(t.ean, 8))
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
  from _fc_cf_s345921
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
  codigo_barras = coalesce(nullif(p.codigo_barras, ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_cf_s345921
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
  'Cityfarma Iztapalapa',
  'S345921',
  '2026-12-01',
  2970.21,
  'borrador',
  'Cityfarma Iztapalapa · orden S345921 · 01-dic-2026 10:45 · Eduardo Nicanor · cliente Luis Angel Palillero Ventura · total $2,970.21 (suma de renglones; el papel no trae total) · cola Recibir; MMAA de la caja'
where not exists (
  select 1 from public.recepciones
  where folio = 'S345921'
    and coalesce(proveedor, '') ilike '%cityfarma%'
);

update public.recepciones
set
  total_ticket = 2970.21,
  fecha = '2026-12-01',
  proveedor = 'Cityfarma Iztapalapa',
  notas = 'Cityfarma Iztapalapa · orden S345921 · 01-dic-2026 10:45 · Eduardo Nicanor · cliente Luis Angel Palillero Ventura · total $2,970.21 (suma de renglones; el papel no trae total) · cola Recibir; MMAA de la caja',
  updated_at = now()
where folio = 'S345921'
  and coalesce(proveedor, '') ilike '%cityfarma%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'S345921'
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
from _fc_cf_s345921 t
join public.recepciones r
  on r.folio = 'S345921'
 and coalesce(r.proveedor, '') ilike '%cityfarma%'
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
where r.folio = 'S345921'
  and coalesce(r.proveedor, '') ilike '%cityfarma%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;


-- ========== VERIFICACION FINAL ==========
select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where (
    (r.folio = '136511' and coalesce(r.proveedor, '') ilike '%ifc%')
 or (r.folio = 'S345921' and coalesce(r.proveedor, '') ilike '%cityfarma%')
)
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;
