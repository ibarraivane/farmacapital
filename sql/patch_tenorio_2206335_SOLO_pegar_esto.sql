-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Farmaceuticos Tenorio · referencia 2206335 · 22-dic-2026
-- El numero de factura no sale en la foto (el encabezado esta cortado).
-- La tarjeta usa la referencia impresa 2206335. Si el papel dice otro folio, avisa.
-- Factura subtotal 975.58 + IVA 27.88 = total 1003.46. La cola usa el subtotal.
-- Costo = importe / cantidad, sin IVA. 10 renglones / 38 pzas.
-- 2 altas stock 0: Carvedilol 6.25 mg Maver · Rixoba crema 1%.
-- 8 ya estaban: solo costo / ficha vacia, no PVP.
-- Caducidad null → MMAA de la caja. Lote si, el de la factura.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Idempotente en borrador.
-- Fotos de las altas: public/catalogo-propia/. El patch de fotos va despues del deploy.
-- =============================================================================

rollback;

begin;

create temp table _fc_tn_2206335 (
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
  lote text
) on commit drop;

insert into _fc_tn_2206335 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7502240450902', 'FC-40450902', 'Wernicros oseltamivir 75 mg', 'WERNICROSS 75MG CAP C/10 *WER*', 3, 98.78, 199, 'marca', 'Antiviral', null, 'Cápsula', 'Wernicros', 'Wermar', 'Caja con 10 cápsulas', 'Oseltamivir', '75 mg', true, true, null, '260212'),
  (2, '7503003406129', 'FC-03406129', 'Gasa estéril 7.5×5', 'GASA ESTERIL 7.5X5CM C/10 *QRM* AZUL', 6, 7.29, 20, 'marca', 'Botiquín', 'Material de curación', 'Gasa', 'Quirmex', 'Quirmex', 'Caja con 10 gasas 7.5×5 cm', null, null, false, true, null, 'GS4902826'),
  (3, '7503003406051', 'FC-03406051', 'Gasa estéril 10×10', 'GASA ESTERIL 10X10CM C/10 *QRM* AZUL', 8, 10.84, 20, 'marca', 'Higiene', 'Curación', 'Gasa', 'Quirmex', 'Quirmex', 'Caja con 10 sobres 10×10 cm', null, null, false, true, null, 'GS2923626'),
  (4, '7502227426449', 'FC-7426449', 'Nesajar 100/300 mg', 'NESAJAR 100/300MG CAP C/16 *GLP*', 2, 97.34, 170, 'generico', 'Medicamentos', null, 'Cápsula', 'Nesajar', 'Gelpharma', 'Caja con 16 cápsulas', 'Pinaverio / Dimeticona', '100 mg / 300 mg', false, true, null, '262124'),
  (5, '75053086', 'EQ-EXA042', 'Cromoglicato sodio gotas 40 mg/mL', 'CROMOGLICATO DE SODIO 40MG/ML GTS OFT', 2, 44.44, 60, 'generico', 'Medicamentos', null, 'Gotas oftálmicas', 'OPKO', null, 'Frasco 5 mL', 'Cromoglicato de sodio', '40 mg/mL', false, true, null, '26200P'),
  (6, '7503045798237', 'FC-45798237', 'Carvedilol 6.25 mg', 'CARVEDILOL 6.25MG TAB C/14 *MVE*', 2, 56.79, 91, 'generico', 'Medicamentos', 'Cardiovascular', 'Tableta', 'Maver', 'Maver', 'Caja con 14 tabletas', 'Carvedilol', '6.25 mg', true, false, 'https://www.farmacapital.mx/catalogo-propia/carvedilol-maver-6-25mg-14-tab-7503045798237.jpg', '267643'),
  (7, '7503003406754', 'FC-03406754', 'Venda elástica 15 cm', 'VENDA ELASTICA 15CMX5MTS *QRM*', 4, 10.94, 20, 'marca', 'Botiquín', 'Material de curación', 'Venda', 'Quirmex', 'Quirmex', 'Rollo 15 cm × 5 m', null, null, false, true, null, 'V153926'),
  (8, '7501537103767', 'FC-37103767', 'Brulin dexametasona 8 mg/2 ml', 'BRULIN 8MG/2ML SOL INY C/1 *BRU*', 8, 6.78, 14, 'generico', 'Medicamentos', null, 'Solución inyectable', 'Brulin', 'Bruluart', 'Ámpula 2 ml', 'Dexametasona', '8 mg/2 ml', true, true, null, '2610937'),
  (9, '7502001164826', 'FC-01164826', 'Rixoba crema 1%', 'RIXOBA 1% CREMA 15GR *QSO*', 2, 13.24, 22, 'generico', 'Dermatología', null, 'Crema', 'Rixoba', 'Química Son''s', 'Tubo 15 g', 'Terbinafina', '1%', false, false, 'https://www.farmacapital.mx/catalogo-propia/rixoba-terbinafina-crema-1-15g-7502001164826.jpg', '26071940'),
  (10, '7503003738404', 'EQ-WER025', 'Rosel 50/3/300 mg', 'ROSEL 50/3/300MG CAP C/24 *WER*', 1, 27.16, 42, 'generico', 'Analgésico', null, 'Cápsula', 'Rosel', 'Wermar', 'Caja con 24 cápsulas', 'Amantadina / Clorfenamina / Paracetamol', '50/3/300 mg', false, true, null, '260696');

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
    when not exists (
      select 1 from public.productos p
      where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Farmaceuticos Tenorio 2206335 · 2026-12-22 · listo para pistola',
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
  from _fc_tn_2206335
  order by ean, linea
) t
where public.fc_buscar_producto_escaneo(t.ean) is null
  and public.fc_buscar_producto_escaneo(t.sku) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (ean) *
  from _fc_tn_2206335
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
  from _fc_tn_2206335
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '2206335',
  '2026-12-22',
  975.58,
  'borrador',
  'Factura Farmaceuticos Tenorio · referencia 2206335 (numero de factura no sale en la foto) · impreso 22-dic-2026 12:29 · 1 caja · empaco Maricela · subtotal 975.58 · IVA 27.88 · total 1003.46 · cola usa subtotal · 10 renglones / 38 pzas · costo = importe / cantidad, sin IVA · lote de la factura · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '2206335'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 975.58,
  fecha = '2026-12-22',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio · referencia 2206335 (numero de factura no sale en la foto) · impreso 22-dic-2026 12:29 · 1 caja · empaco Maricela · subtotal 975.58 · IVA 27.88 · total 1003.46 · cola usa subtotal · 10 renglones / 38 pzas · costo = importe / cantidad, sin IVA · lote de la factura · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '2206335'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '2206335'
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
from _fc_tn_2206335 t
join public.recepciones r
  on r.folio = '2206335'
 and coalesce(r.proveedor, '') ilike '%tenorio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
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
where r.folio = '2206335'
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
from _fc_tn_2206335 t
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
where r.folio = '2206335'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;
