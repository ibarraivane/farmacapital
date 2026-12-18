-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tenorio folio 3910767 · 07-dic-2026 · $1,146.29 · 10 renglones / 39 pzas
-- Merge a GitHub NO crea la tarjeta. Este Run sí.
-- Sin bloques dollar-quote. Sin galería extra. Idempotente en borrador.
-- Al final: VERIFICACION con folio 3910767 en borrador.
-- Luego: tablet Recibir → recargar → tarjeta Tenorio 3910767.
-- =============================================================================

-- Farmaceuticos Tenorio · folio 3910767 · 2026-12-07 16:15
-- Cliente 20077 Palillero Ventura Luis Angel. Ref 2191966. Ruta Puebla. 1 caja.
-- Subtotal 1146.29 + IVA 4.17 (solo Bicarbonato) = 1150.46 impreso. Costo = importe / cantidad, sin IVA.
-- Lote de la factura. Caducidad null: MMAA de la caja. No inventar 0000.
-- Ya en catálogo según tickets previos: Cina Landsteiner, Tarmin, Italdermol.
-- Altas: Beneventol susp, Clotrimazol/dexametasona Maver, Aba-Pen, Ideliver Pro 30, Exhantil, Bicarbonato Jaloma 200 g, Hidrocortisona 1% 60 g.
-- 7 alta(s) stock 0. 3 ya estaban: solo costo / ficha vacía, no PVP.
-- Nombres de ficha, no del ticket. Fotos en public/catalogo-propia/ (tras deploy).
-- SIN bloques dollar-quote. Idempotente mientras el ticket siga en borrador.
-- Pegar TODO este archivo en Supabase → SQL Editor → Run.

begin;

create temp table _fc_tn_3910767 (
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

insert into _fc_tn_3910767 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, foto_file, lote
) values
  (1, '7502009745737', 'FC-09745737', 'Beneventol 100 mg/5 ml', 'BENEVENTOL 100MG/5ML SUSP 50ML *MVE*', 2, 100.72, 162, 'generico', 'Antibiótico', null, 'Suspensión', 'Beneventol', 'Maver', 'Frasco 50 ml', 'Cefixima', '100 mg/5 ml', true, false, null, null, '263324'),
  (2, '7502225092486', 'FC-52200809', 'Cina 750 mg', 'CINA 750MG. TAB C/7 *LAN*', 2, 28.49, 46, 'generico', 'Antibiótico', null, 'Tabletas', 'Cina', 'Landsteiner', 'Caja con 7 tabletas', 'Levofloxacino', '750 mg', true, true, 'https://www.farmacapital.mx/catalogo-propia/cina-levofloxacino-750mg-7tab.jpg', 'catalogo-propia/cina-levofloxacino-750mg-7tab.jpg', 'L26D0098'),
  (3, '7502009749490', 'FC-09749490', 'Clotrimazol / dexametasona', 'CLOTRIMAZOL/DEXAMETASONA', 3, 42.38, 68, 'generico', 'Dermocosmético', null, 'Crema', null, 'Maver', 'Tubo 30 g', 'Clotrimazol / dexametasona', '1 g / 0.04 g por 100 g', true, false, null, null, '266691'),
  (4, '7506494600472', 'FC-94600472', 'Aba-Pen 20/400 mg', 'ABA-PEN 20/400MG TAB C/10 *SHO*', 2, 34.56, 56, 'generico', 'Analgésico', 'Antiespasmódico', 'Tabletas', 'Aba-Pen', 'Schoen', 'Caja con 10 tabletas', 'Butilbromuro de hioscina / ibuprofeno', '20 mg / 400 mg', false, false, null, null, '162066'),
  (5, '7502009745485', 'FC-09745485', 'Ideliver Pro 30 mg', 'IDELIVER PRO 30MG TAB LP C/7 *MVE*', 5, 29.59, 48, 'generico', 'Otro', 'Sistema nervioso', 'Tabletas de liberación prolongada', 'Ideliver Pro', 'Maver', 'Caja con 7 tabletas', 'Duloxetina', '30 mg', true, false, null, null, '266051'),
  (6, '7502001165298', 'FC-01165298', 'Exhantil suspensión', 'EXHANTIL 3.7/4.0/0.5GR/100ML SUSP 320ML', 1, 36.66, 59, 'generico', 'Gastro', 'Antiácido', 'Suspensión', 'Exhantil', 'Química Son''s', 'Frasco 320 ml', 'Hidróxido de aluminio / hidróxido de magnesio / dimeticona', '3.7 / 4.0 / 0.5 g por 100 ml', false, false, null, null, '26102742'),
  (7, '7502208891549', 'FC-88915491', 'Tarmin 2 mg', 'TARMIN 2MG. TAB. C/12 *BRU*', 20, 6.22, 10, 'generico', 'Gastro', 'Antidiarreico', 'Tabletas', 'Tarmin', 'Bruluagsa', 'Caja con 12 tabletas', 'Loperamida', '2 mg', false, true, null, null, '6091374'),
  (8, '759684902154', 'FC-84902154', 'Bicarbonato de sodio Jaloma', 'BICARBONATO DE SODIO 200GR *JAL*', 2, 13.02, 17, 'marca', 'Cuidado personal', null, 'Polvo', 'Jaloma', 'Jaloma', 'Empaque 200 g', 'Bicarbonato de sodio', null, false, false, null, null, '0181225'),
  (9, '7501109763078', 'FC-09763078', 'Hidrocortisona 1%', 'HIDROCORTISONA 1% CREMA 60G *QYF*', 1, 66.34, 107, 'generico', 'Dermocosmético', null, 'Crema', null, 'Química y Farmacia', 'Tubo 60 g', 'Hidrocortisona', '1%', false, false, null, null, '26H060'),
  (10, '7501390911011', 'FC-90911011', 'Italdermol', 'ITALDERMOL 15/1GR CREMA 10GR *ITA*', 1, 290.22, 363, 'marca', 'Dermocosmético', 'Cicatrizante', 'Crema', 'Italdermol', 'Italmex', 'Tubo 10 g', 'Extracto acuoso de Triticum vulgare / 2-fenoxietanol', '15 g / 1 g por 100 g', false, true, null, null, '260432');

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
  'Alta Farmaceuticos Tenorio 3910767 · 2026-12-07 · listo para pistola',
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
  from _fc_tn_3910767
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
  from _fc_tn_3910767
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
  from _fc_tn_3910767
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '3910767',
  '2026-12-07',
  1146.29,
  'borrador',
  'Factura Farmaceuticos Tenorio folio 3910767 · 07-dic-2026 16:15 · cliente 20077 Palillero Ventura · ref 2191966 · ruta Puebla · 1 caja · subtotal 1146.29 + IVA 4.17 (solo Bicarbonato Jaloma) = 1150.46 · cola Recibir, stock al confirmar pistola y MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '3910767'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 1146.29,
  fecha = '2026-12-07',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio folio 3910767 · 07-dic-2026 16:15 · cliente 20077 Palillero Ventura · ref 2191966 · ruta Puebla · 1 caja · subtotal 1146.29 + IVA 4.17 (solo Bicarbonato Jaloma) = 1150.46 · cola Recibir, stock al confirmar pistola y MMAA',
  updated_at = now()
where folio = '3910767'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '3910767'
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
from _fc_tn_3910767 t
join public.recepciones r
  on r.folio = '3910767'
 and coalesce(r.proveedor, '') ilike '%tenorio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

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
where r.folio = '3910767'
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
from _fc_tn_3910767 t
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
where r.folio = '3910767'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;
