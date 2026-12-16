-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Farmaceuticos Tenorio · folios 3920385 y 3923372
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- Fotos: sql/patch_fotos_tenorio_3920385_3923372.sql DESPUES del deploy.
-- =============================================================================

rollback;

-- ========== Tenorio 3920385 · 11-dic-2026 · pedido farmaterventas 0563380 ==========
-- Cliente 20077 Palillero Ventura Luis Angel. Ref 2197580. Ruta Puebla. 1 caja.
-- Factura subtotal 2019.75, IVA 0.00, total 2019.75. Portal 2019.79: se usan importes de factura.
-- Cola: 14 renglones, subtotal encolado 2019.75.
-- Racecadotrilo: la clave de la factura 7503045738410 no pasa verificador.
-- El EAN de la caja es 7503045798480.
-- Si 3920385 ya tiene renglones confirmados, este archivo no los pisa.
-- En la base viva esa caja va en sql/patch_tenorio_3920385_racecadotrilo_SOLO_pegar_esto.sql.
-- Costo = importe / cantidad, sin IVA. Lote de la factura. Caducidad null.
-- 8 altas stock 0. 5 ya estaban: solo costo / ficha vacia, no PVP.
-- Nombres de ficha, no del ticket.

begin;

create temp table _fc_tn_3920385 (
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

insert into _fc_tn_3920385 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501537102067', 'FC-537102067', 'Soltrim trimetoprima/sulfametoxazol 40/200 mg/5 mL suspensión 120 mL', 'SOLTRIM 40/200MG/5ML SUSP. 120ML *BRU*', 2, 26.03, 47, 'generico', 'Antibiótico', 'Antibiótico', 'Suspensión', 'Soltrim', 'Bruluart', 'Caja con frasco 120 ml y vaso dosificador de 5 ml', 'Trimetoprima / sulfametoxazol', '40 mg / 200 mg por 5 ml', true, true, null, '2606678'),
  (2, '7502001162365', 'FC-01162365', 'Mornin 40 mg C/7', 'MORNIN 40MG CAP C/7 *QSO* PE', 5, 16.30, 25, 'generico', 'Gastro', 'Gastro', 'Cápsula', 'Son''s', 'Sons', 'Caja con 7 cápsulas', 'Omeprazol', '40 mg', false, true, null, '26102624'),
  (3, '7501384542191', 'FC-84542191', 'Valproato de magnesio gotas 200 mg/ml', 'VALPROATO DE MAGNESIO 200MG/1ML GTS', 2, 54.72, 88, 'generico', 'Medicamentos', null, 'Gotas', 'Psicofarma', 'Psicofarma', 'Frasco gotero 40 ml', 'Valproato de magnesio', '200 mg/ml', true, false, null, '2830426'),
  (4, '7501384541729', 'FC-84541729', 'Valproato de magnesio suspensión 4 g/100 ml', 'VALPROATO DE MAGNESIO 4GR/100ML SUSP', 1, 53.79, 87, 'generico', 'Medicamentos', null, 'Suspensión', 'Psicofarma', 'Psicofarma', 'Frasco 100 ml', 'Valproato de magnesio', '4 g/100 ml', true, false, null, '0040928'),
  (5, '7502216790865', 'FMX-505289', 'Diclofenaco/complejo B grageas C/30', 'DICLOFENACO/COMPLEJO B TAB C/30 *ULT*', 2, 30.87, 55, 'generico', 'Antiinflamatorio', null, null, 'ULTRA', 'Ultra', 'C/30', 'DICLOFENACO C/COMPLEJO B', null, false, true, null, '5FM34SA'),
  (6, '7501446000348', 'FC-46000348', 'Ácido fólico 5 mg', 'ACIDO FOLICO 5MG TAB C/92 *VDC*', 1, 35.24, 45, 'marca', 'Vitaminas', null, 'Tabletas', 'Valdecasas', 'Valdecasas', 'Caja con frasco 92 tabletas', 'Ácido fólico', '5 mg', true, false, null, '260731'),
  (7, '7501125116810', 'FC-25116810', 'Agrifen', 'AGRIFEN 500/25/5/4MG TABS C/10 *PIS*', 3, 19.01, 31, 'marca', 'Respiratorio', null, 'TABLETAS', 'Agrifen', 'LAB PISA', 'TABLETAS 10', 'PARACETAMOL, CAFEINA, FENILEFRINA, CLORFENAMINA', null, false, true, null, 'U76A002'),
  (8, '7503049078809', 'FC-49078809', 'Candesartán/hidroclorotiazida 16/12.5 mg', 'CANDESARTAN/HIDROCLOROTIAZIDA 16/12.5MG TAB C/14 *AVI*', 1, 271.61, 435, 'generico', 'Hipertensión', 'Cardiovascular', 'Tabletas', 'Avivia', 'Avivia Pharma', 'Caja con 14 tabletas', 'Candesartán cilexetilo / hidroclorotiazida', '16 mg / 12.5 mg', true, false, null, '261515'),
  (9, '7503049078793', 'FC-49078793', 'Candesartán 8 mg', 'CANDESARTAN CILEXETILO 8MG TAB C/28 *AVI*', 1, 307.29, 492, 'generico', 'Hipertensión', 'Cardiovascular', 'Tabletas', 'Avivia', 'Avivia Pharma', 'Caja con 28 tabletas', 'Candesartán cilexetilo', '8 mg', true, false, null, '262105'),
  (10, '7503049078779', 'FC-49078779', 'Candesartán 16 mg', 'CANDESARTAN CILEXETILO 16MG TAB C/28 *AVI*', 1, 339.13, 543, 'generico', 'Hipertensión', 'Cardiovascular', 'Tabletas', 'Avivia', 'Avivia Pharma', 'Caja con 28 tabletas', 'Candesartán cilexetilo', '16 mg', true, false, null, '262617'),
  (11, '7502227426449', 'FC-7426449', 'Nesajar 100/300 mg C/16', 'NESAJAR 100/300MG CAP C/16 *GLP*', 3, 97.34, 170, 'generico', 'Respiratorio', null, 'Capsula', 'Nesajar', 'GELPHARMA', 'C/16 capsulas', 'Pinaverio bromuro; Dimeticona', '100 mg / 300 mg', false, true, null, '262124'),
  (12, '7506412100268', 'FC-12100268', 'Lercanidipino 10 mg', 'LERCANIDIPINO 10MG TAB C/10 *ULT*', 1, 96.40, 155, 'generico', 'Hipertensión', 'Cardiovascular', 'Tabletas', 'Ultra', 'Ultra', 'Caja con 10 tabletas', 'Lercanidipino', '10 mg', true, false, null, '193807'),
  (13, '7506412100275', 'FC-12100275', 'Lercanidipino 10 mg', 'LERCANIDIPINO 10MG TAB C/30 *ULT*', 1, 187.07, 300, 'generico', 'Hipertensión', 'Cardiovascular', 'Tabletas', 'Ultra', 'Ultra', 'Caja con 30 tabletas', 'Lercanidipino', '10 mg', true, false, null, '193807'),
  (14, '7503045798480', 'FC-45798480', 'Racecadotrilo 100 mg', 'RACECADOTRILO 100MG CAP C/9 *MVE*', 1, 75.43, 121, 'generico', 'Gastro', 'Gastro', 'Cápsulas', 'Maver', 'Maver', 'Caja con 9 cápsulas', 'Racecadotrilo', '100 mg', true, false, null, null);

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
  'Alta Farmaceuticos Tenorio 3920385 · 2026-12-11 · listo para pistola',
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
  from _fc_tn_3920385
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
  from _fc_tn_3920385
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (ean) *
  from _fc_tn_3920385
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '3920385',
  '2026-12-11',
  2019.75,
  'borrador',
  'Factura Farmaceuticos Tenorio folio 3920385 · 11-dic-2026 09:20 · pedido farmaterventas 0563380 · cliente 20077 Palillero Ventura · ref 2197580 · ruta Puebla · 1 caja · factura subtotal 2019.75 · en cola 2019.75 · racecadotrilo EAN caja 7503045798480 · cola Recibir, stock al confirmar pistola y MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '3920385'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 2019.75,
  fecha = '2026-12-11',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio folio 3920385 · 11-dic-2026 09:20 · pedido farmaterventas 0563380 · cliente 20077 Palillero Ventura · ref 2197580 · ruta Puebla · 1 caja · factura subtotal 2019.75 · en cola 2019.75 · racecadotrilo EAN caja 7503045798480 · cola Recibir, stock al confirmar pistola y MMAA',
  updated_at = now()
where folio = '3920385'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador'
  and not exists (
    select 1 from public.recepcion_items i
    where i.recepcion_id = recepciones.id
      and i.confirmado
  );

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '3920385'
  and coalesce(r.proveedor, '') ilike '%tenorio%'
  and r.estado = 'borrador'
  and not exists (
    select 1 from public.recepcion_items c
    where c.recepcion_id = r.id
      and c.confirmado
  );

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
from _fc_tn_3920385 t
join public.recepciones r
  on r.folio = '3920385'
 and coalesce(r.proveedor, '') ilike '%tenorio%'
 and r.estado = 'borrador'
 and not exists (
   select 1 from public.recepcion_items c
   where c.recepcion_id = r.id
     and c.confirmado
 )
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
where r.folio = '3920385'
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
from _fc_tn_3920385 t
order by t.linea;

commit;

-- ========== Tenorio 3923372 · 14-dic-2026 ==========
-- Cliente 20077 Palillero Ventura Luis Angel. Ref 2199373. Ruta Puebla. 1 caja.
-- Subtotal 1083.05 + IVA 48.51 (torundas, hisopos, vaso, gasa) = 1131.56.
-- Costo = importe / cantidad, sin IVA. 11 renglones, 39 piezas.
-- 6 altas stock 0. 5 ya estaban: solo costo / ficha vacia, no PVP.
-- Dexametasona/neomicina: misma leyenda en factura; PVP 70 = 5 ml ya en catalogo, PVP 110 = 10 ml.
-- Caducidad null. Fotos despues del deploy.

begin;

create temp table _fc_tn_3923372 (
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

insert into _fc_tn_3923372 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501349029712', 'EQ-AMS288', 'Dexametasona/neomicina gotas 1/3.5 mg/5 mL', 'DEXAMETASONA/NEOMICINA 1.0/3.5MG/1ML', 2, 22.84, 35, 'generico', 'Botiquín', null, null, 'AMSA', 'AMSA', 'FRASCO GOTERO 5 mL', 'Dexametasona/Neomicina', '1/3.5 mg/5 mL', false, true, null, 'G260001'),
  (2, '7501349029668', 'FC-49029668', 'Dexametasona/neomicina gotas 1/3.5 mg/10 mL', 'DEXAMETASONA/NEOMICINA 1.0/3.5MG/1ML', 2, 21.48, 35, 'generico', 'Botiquín', null, 'Gotas', 'AMSA', 'AMSA', 'Frasco gotero 10 ml', 'Dexametasona / neomicina', '1 mg / 3.5 mg por ml', false, false, null, 'G265015'),
  (3, '7502227874264', 'FC-27874264', 'Emproxec 20 mg', 'EMPROXEC 20MG TAB C/10', 3, 37.32, 47, 'marca', 'Alergia', null, 'Tabletas', 'Emproxec', 'Raam', 'Caja con 10 tabletas', 'Epinastina', '20 mg', true, false, null, 'RMP068'),
  (4, '7502009744853', 'FC-09744853', 'Versalver 160 mg', 'VERSALVER 160MG COMP C/14 *MVE*', 5, 78.41, 140, 'marca', 'Medicamentos', null, 'Tabletas', 'Versalver', 'Maver', 'Caja con 14 tabletas', 'Valsartan', '160 mg', true, true, null, '284275'),
  (5, '7502009746536', 'FC-09746536', 'Coriver 500 mg', 'CORIVER 500MG TABS C/20 *MVE*', 5, 10.49, 14, 'marca', 'Medicamentos', 'Analgésico', 'Tabletas', 'Coriver', 'Maver', 'Caja con 20 tabletas', 'Paracetamol', '500 mg', false, false, null, '262594'),
  (6, '7502216793972', 'FC-16793972', 'Paroxetina 20 mg', 'PAROXETINA 20MG TAB C/20 *ULT*', 1, 31.99, 52, 'generico', 'Medicamentos', null, 'Tabletas', 'Ultra', 'Ultra', 'Frasco con 20 tabletas', 'Paroxetina', '20 mg', true, false, null, '6CN379B'),
  (7, '7501825300342', 'EQ-DEG027', 'Ebromin-Plus', 'EBROMIN-P 150/0.1MG/100ML SOL 120ML *DEG*', 4, 25.69, 50, 'generico', 'Medicamentos', 'Respiratorio', 'Solución', 'Ebromin-Plus', 'Degort''s', 'Frasco 120 ml con vaso dosificador', 'Ambroxol / clenbuterol', '7.5 mg / 0.05 mg / 5 ml', true, true, null, '601AA'),
  (8, '7503003406785', 'FC-34067851', 'Torundas de algodón', 'ALGODON TORUNDA 75GR *QRM*', 3, 15.18, 28, 'marca', 'Botiquín', 'Material de curación', 'Algodón', 'Quirmex', 'QUIRMEX', '150 pz 75 g', null, null, false, true, null, 'TA2403026'),
  (9, '7503003406976', 'FC-03406976', 'Hisopos de algodón', 'HISOPOS BOLSA C/300 PZAS *QRM*', 2, 17.40, 22, 'marca', 'Botiquín', 'Material de curación', 'Hisopos', 'Quirmex', 'Quirmex', 'Bolsa con 300 piezas', null, null, false, false, null, 'BZH3003326'),
  (10, '7506552900322', 'FC-29003221', 'Vaso Recolector para Muestras capacidad 120 mL', 'VASO RECOLECTOR ESTERIL 120ML C/1 *QRM*', 10, 4.18, 9, 'marca', 'Cuidado personal', 'Material de curación', 'Vaso recolector', 'Quirmex', 'QUIRMEX', '1 pz', null, null, false, true, null, '220526'),
  (11, '7503003406075', 'FC-03406075', 'Gasa estéril 10×10', 'GASA ESTERIL 10X10CM C/100 *QRM* AZUL', 2, 90.53, 114, 'marca', 'Botiquín', 'Material de curación', 'Gasa', 'Quirmex', 'Quirmex', 'Caja con 100 gasas 10x10 cm', null, null, false, false, null, 'GS403526');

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
  'Alta Farmaceuticos Tenorio 3923372 · 2026-12-14 · listo para pistola',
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
  from _fc_tn_3923372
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
  from _fc_tn_3923372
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
  codigo_barras = coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
from (
  select distinct on (ean) *
  from _fc_tn_3923372
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmaceuticos Tenorio',
  '3923372',
  '2026-12-14',
  1083.05,
  'borrador',
  'Factura Farmaceuticos Tenorio folio 3923372 · 14-dic-2026 08:25 · cliente 20077 Palillero Ventura · ref 2199373 · ruta Puebla · 1 caja · subtotal 1083.05 + IVA 48.51 = 1131.56 · cola Recibir, stock al confirmar pistola y MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '3923372'
    and coalesce(proveedor, '') ilike '%tenorio%'
);

update public.recepciones
set
  total_ticket = 1083.05,
  fecha = '2026-12-14',
  proveedor = 'Farmaceuticos Tenorio',
  notas = 'Factura Farmaceuticos Tenorio folio 3923372 · 14-dic-2026 08:25 · cliente 20077 Palillero Ventura · ref 2199373 · ruta Puebla · 1 caja · subtotal 1083.05 + IVA 48.51 = 1131.56 · cola Recibir, stock al confirmar pistola y MMAA',
  updated_at = now()
where folio = '3923372'
  and coalesce(proveedor, '') ilike '%tenorio%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '3923372'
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
from _fc_tn_3923372 t
join public.recepciones r
  on r.folio = '3923372'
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
where r.folio in ('3920385', '3923372')
  and coalesce(r.proveedor, '') ilike '%tenorio%'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;

select
  t.linea,
  t.ean,
  t.nombre,
  t.qty,
  t.costo,
  case when public.fc_buscar_producto_escaneo(t.ean) is null then 'PENDIENTE_ALTA' else 'OK' end as match,
  t.ya as marcado_ya
from _fc_tn_3923372 t
order by t.linea;

commit;
