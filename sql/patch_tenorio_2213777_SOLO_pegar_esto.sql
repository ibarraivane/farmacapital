-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Farmaceuticos Tenorio · referencia 2213777 · 28-dic-2026
-- El numero de factura no sale en la foto (el encabezado esta cortado).
-- La tarjeta usa la referencia impresa 2213777. Si el papel dice otro folio, avisa.
-- Factura subtotal 1217.07 + IVA 93.75 = total 1310.82. La cola usa el subtotal.
-- Costo = importe / cantidad, sin IVA. 9 renglones / 22 pzas.
-- 2 altas stock 0: Labello Cereza · Ansof sulfato ferroso 200 mg.
-- 7 ya estaban: solo costo / ficha vacia, no PVP.
-- Caducidad null → MMAA de la caja. Lote si, el de la factura.
-- Syncol Max: el lote queda sobre el doblez del papel y no se lee completo; va vacio.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Idempotente en borrador.
-- Fotos de las altas: public/catalogo-propia/ (se ven tras el deploy).
-- =============================================================================

rollback;

begin;

create temp table _fc_tn_2213777 (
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

insert into _fc_tn_2213777 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501258210393', 'FC-D9391288', 'Azitromicina', 'AZITROMICINA 200MG/5ML. SUSP 15ML *SRR*', 2, 59.74, 110, 'generico', 'Antibiótico', null, 'SUSPENSION', 'Serral', 'Serral', '1 SUSPENSION', 'AZITROMICINA', '200MG/5/15 ML', false, true, null, '261267'),
  (2, '7502009740770', 'EQ-MAV088', 'Cefabroxil suspensión 250/15 mg/5/75 mL', 'CEFABROXIL 250/15MG/5ML SUSP. 75ML *MVE*', 2, 40.76, 75, 'marca', 'Antibiótico', null, 'Suspensión', 'Maver', 'Maver', 'Suspensión 75 mL', 'Cefalexina / Ambroxol', '250 mg / 15 mg / 5 mL', true, true, null, '265689'),
  (3, '7500462746698', 'FC-62746698', 'Ajolotius Jarbe con Bioalimentos/propoleo y vitamina C y A', 'AJOLOTIUS MIEL PROPÓLEO JBE 250ML. *AJL*', 4, 59.38, 80, 'marca', 'Vitaminas', null, 'JARABE', 'Ajolotius', 'BIOALIMENTOS NAT', 'JARABE', 'Bioalimentos / propoleo', null, false, true, null, 'LAP1131C'),
  (4, '7500462746605', 'FC-62746605', 'Jarabe Ajolotiux Orig Con Miel', 'AJOLOTIUS MIEL JBE 250ML *AJL*', 5, 49.34, 80, 'generico', 'Vitaminas', null, 'JARABE', 'Ajolotiux', 'BIOALIMENTOS NAT', '250 mL', 'Mezcla herbal con Vitaminas C & A', null, false, true, null, 'LBN1131C'),
  (5, '7501054502777', 'FC-54502777', 'Labello Cereza', 'CADP 06-2027 LABELLO CEREZA 4.7GR C/1', 2, 50.87, 64, 'marca', 'Cuidado personal', 'Emolientes labiales', 'Bálsamo labial', 'Labello', 'Beiersdorf', '4.8 g', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/labello-cereza-4-8g-7501054502777.jpg', '60575357'),
  (6, '656599041315', 'FC-99041315', 'Ansof sulfato ferroso 200 mg', 'ANSOF 200MG TAB C/30 *VTY*', 2, 24.44, 40, 'generico', 'Suplemento', 'Hierro', 'Tableta', 'Victory', 'Victory', 'Caja con 30 tabletas', 'Sulfato ferroso', '200 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/ansof-sulfato-ferroso-200mg-30-tab-656599041315.jpg', '268129'),
  (7, '020800753067', 'FC-00753067', 'Pepto-Bismol suspensión 118 mL', 'CADP 12-2027 PEPTO BISMOL 262MG/15ML', 1, 100.91, 127, 'marca', 'Gastro', null, 'Suspension oral', 'Pepto-Bismol', 'P&G OTC', 'Frasco 118 ml', 'Subsalicilato de bismuto', '262 mg/15 mL', false, true, null, '6030171951'),
  (8, '7501070600730', 'FC-34092301', 'Syncol Max tabletas', 'SYNCOL MAX 650/60/15MG COMP C/12 *SNF*', 2, 103.12, 120, 'marca', 'Respiratorio', null, 'TABLETAS', 'Syncol Max', 'SANFER', 'Caja 12 tabletas', 'Naproxeno + Paracetamol', '650/60/15 mg', false, true, null, null),
  (9, '7502274792115', 'FMX-303280', 'Melnotex 5 mg tabletas C/20', 'MELNOTEX 5MG TAB C/20 *SFR*', 2, 37.04, 70, 'generico', 'Medicamentos', null, 'Tableta', 'SOLFRAN', 'Solfran', 'C/20', 'MELATONINA', '5 mg', false, true, null, '62824');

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
  'Alta Farmaceuticos Tenorio 2213777 · 2026-12-28 · listo para pistola',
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
  from _fc_tn_2213777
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
  from _fc_tn_2213777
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
  from _fc_tn_2213777
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '2213777',
  '2026-12-28',
  1217.07,
  'borrador',
  'Factura Farmaceuticos Tenorio · referencia 2213777 (numero de factura no sale en la foto) · impreso 28-dic-2026 08:21 · 1 caja · empaco TANIAAJ · subtotal 1217.07 · IVA 93.75 · total 1310.82 · cola usa subtotal · 9 renglones / 22 pzas · costo = importe / cantidad, sin IVA · lote de la factura · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '2213777'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 1217.07,
  fecha = '2026-12-28',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio · referencia 2213777 (numero de factura no sale en la foto) · impreso 28-dic-2026 08:21 · 1 caja · empaco TANIAAJ · subtotal 1217.07 · IVA 93.75 · total 1310.82 · cola usa subtotal · 9 renglones / 22 pzas · costo = importe / cantidad, sin IVA · lote de la factura · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '2213777'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '2213777'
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
from _fc_tn_2213777 t
join public.recepciones r
  on r.folio = '2213777'
 and coalesce(r.proveedor, '') ilike '%tenorio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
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
where r.folio = '2213777'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;
