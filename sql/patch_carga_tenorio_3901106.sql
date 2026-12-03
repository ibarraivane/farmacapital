-- Farmaceuticos Tenorio · folio 3901106 · 2026-12-02 09:01
-- Cliente 20077 Palillero Ventura Luis Angel. Ref 2186227. Ruta Puebla. 1 caja.
-- Subtotal 2577.68 + IVA 142.89 (solo Systane) = 2720.57 impreso. Costo = importe / cantidad, sin IVA.
-- Lote de la factura. Caducidad null: MMAA de la caja. No inventar 0000.
-- Ya en catálogo: Doxiciclina Alpharma, Roxidolin, Agecaps, Systane CADP 4/3/1.9.
-- Altas: Panoto-S, Endoestat, Espironolactona Randall, Eutirox, Systane Ultra 10 ml.
-- 5 alta(s) stock 0. 4 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. Fotos en public/catalogo-propia/ (tras deploy).
-- SIN bloques dollar-quote. Idempotente mientras el ticket siga en borrador.
-- Pegar TODO este archivo en Supabase → SQL Editor → Run.

begin;

create temp table _fc_tn_3901106 (
  linea integer primary key,
  ean text not null,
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
  foto_file text,
  lote text
) on commit drop;

insert into _fc_tn_3901106 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, foto_file, lote
) values
  (1, '7502226291857', 'FC-26291857', 'Doxiciclina Alpharma 100 mg C/10', 'DOXICICLINA 100MG TAB C/10 *ALP*', 5, 28.80, 47, 'generico', 'Antibiótico', null, 'Tableta', 'Alpharma', 'Alpharma', 'Caja con 10 tabletas', 'Doxiciclina', '100 mg', true, true, null, null, '2608472'),
  (2, '7502227870259', 'FC-27870259', 'Roxidolin 100 mg', 'ROXIDOLIN 100MG CAP C/10 *RAM*', 2, 22.96, 37, 'generico', 'Antibiótico', null, 'Cápsulas', 'Roxidolin', null, 'Caja con 10 cápsulas', 'Doxiciclina', '100 mg', true, true, null, null, 'RRD236'),
  (3, '4104480706196', 'FC-80706196', 'Panoto-S jarabe', 'PANOTO-S 0.7GR/100ML JBE 200ML *SGF*', 1, 328.25, 411, 'marca', 'Herbolario', null, 'Jarabe', 'Panoto-S', 'Siegfried Rhein', 'Frasco con 200 ml', 'Hedera helix (extracto seco)', '0.7 g/100 ml', false, false, null, null, '26D118B'),
  (4, '7501109769063', 'EQ-QUI139', 'Agecaps minoxidil hombre 5%', 'AGECAPS HOMBRE 5% SOL 60ML *QYF*', 2, 99.81, 125, 'marca', 'Cuidado personal', null, 'Solución', 'Agecaps', null, 'Frasco con 60 ml', 'Minoxidil', '5%', false, true, null, null, '26C135'),
  (5, '7506353200287', 'FC-53200287', 'Endoestat levetiracetam 10 g/100 ml', 'ENDOESTAT 10GR/100ML SOLUC 300ML *NUC*', 1, 248.84, 312, 'marca', 'Otro', 'Neurológico', 'Solución', 'Endoestat', 'Nucitec', 'Frasco con 300 ml', 'Levetiracetam', '10 g/100 ml', true, false, null, null, 'J692036'),
  (6, '7501563381160', 'FC-63381160', 'Espironolactona 25 mg', 'ESPIRONOLACTONA 25MG TAB C/30 *RND*', 5, 27.08, 44, 'generico', 'Cardiovascular', 'Diurético', 'Tabletas', null, 'Randall', 'Caja con 30 tabletas', 'Espironolactona', '25 mg', true, false, null, null, '32519'),
  (7, '7501298234601', 'FC-98234601', 'Eutirox 100 mcg', 'EUTIROX 100MCG TAB C/50 *MRK*', 1, 582.56, 729, 'marca', 'Hormonales', 'Tiroides', 'Tabletas', 'Eutirox', 'Merck', 'Caja con 50 tabletas', 'Levotiroxina sódica', '100 mcg', true, false, null, null, 'M61089'),
  (8, '300651431681', 'FC-51431681', 'Systane Ultra gotas 10 ml', 'SYSTANE ULTRA 1 GTS OFT 10ML *ALC*', 1, 403.75, 505, 'marca', 'Cuidado personal', 'Oftálmico', 'Gotas', 'Systane', 'Alcon', 'Frasco gotero con 10 ml', 'Polietilenglicol 400 / propilenglicol', null, false, false, null, null, '13CV1'),
  (9, '300651429312', 'FC-51429312', 'Systane gotas lubricantes 4/3/1.9', 'SYSTANE 4/3-1.9MG GTS OFT CADP 12-2027', 2, 244.67, 306, 'marca', 'Cuidado personal', 'Oftálmico', 'Gotas', 'Systane', 'Alcon', 'Frasco gotero', 'Polietilenglicol 400 / propilenglicol / HP-guar', '4/3/1.9 mg/ml', false, true, null, null, '1389H');

-- Una fila por EAN (mismo producto con 2 lotes no debe insertar 2 veces el SKU).
insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when exists (
      select 1 from public.productos p
      where p.sku = t.sku and coalesce(p.codigo_barras, '') <> t.ean
    ) then 'FC-ND-' || right(t.ean, 8)
    else t.sku
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Farmaceuticos Tenorio 3901106 · 2026-12-02 · listo para pistola',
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
  select distinct on (ean) *
  from _fc_tn_3901106
  order by ean, linea
) t
where public.fc_buscar_producto_escaneo(t.ean) is null
  and public.fc_buscar_producto_escaneo(t.sku) is null;

-- Ya existían: costo. PVP solo si estaba en 0.
update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (ean) *
  from _fc_tn_3901106
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (
    p.costo is distinct from t.costo
    or coalesce(p.precio, 0) <= 0
  );

-- Ficha vacía / foto si falta. No pisa una foto que ya esté.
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
  select distinct on (ean) *
  from _fc_tn_3901106
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '3901106',
  '2026-12-02',
  2577.68,
  'borrador',
  'Factura Farmaceuticos Tenorio folio 3901106 · 02-dic-2026 09:01 · cliente 20077 Palillero Ventura · ref 2186227 · ruta Puebla · 1 caja · subtotal 2577.68 + IVA 142.89 (solo Systane) = 2720.57 · cola Recibir, stock al confirmar pistola y MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '3901106'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 2577.68,
  fecha = '2026-12-02',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio folio 3901106 · 02-dic-2026 09:01 · cliente 20077 Palillero Ventura · ref 2186227 · ruta Puebla · 1 caja · subtotal 2577.68 + IVA 142.89 (solo Systane) = 2720.57 · cola Recibir, stock al confirmar pistola y MMAA',
  updated_at = now()
where folio = '3901106'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '3901106'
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
  t.ean,
  t.nombre,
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
from _fc_tn_3901106 t
join public.recepciones r
  on r.folio = '3901106'
 and coalesce(r.proveedor, '') ilike '%tenorio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

insert into public.producto_imagenes
  (producto_id, url, storage_path, posicion, es_principal, origen)
select
  p.id,
  t.imagen,
  t.foto_file,
  coalesce((
    select max(i.posicion) from public.producto_imagenes i
    where i.producto_id = p.id
  ), 0) + 1,
  not exists (
    select 1 from public.producto_imagenes i
    where i.producto_id = p.id and coalesce(i.es_principal, false)
  ),
  'propia'
from _fc_tn_3901106 t
join public.productos p on p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
)
where t.imagen is not null
  and not exists (
    select 1 from public.producto_imagenes i
    where i.producto_id = p.id
      and (i.url = t.imagen or i.storage_path = t.foto_file)
  );

-- Diagnóstico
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
where r.folio = '3901106'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

select
  t.linea,
  t.ean,
  t.nombre,
  t.qty,
  t.costo,
  case when public.fc_buscar_producto_escaneo(t.ean) is null then 'PENDIENTE_ALTA' else 'OK' end as match,
  t.ya as marcado_ya
from _fc_tn_3901106 t
order by t.linea;

commit;
