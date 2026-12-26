-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Levic · factura A 9012920825 · 16-dic-2026 · 6 renglones · 31 pzas
-- Subtotal 527.52 + IVA 9.08 (solo algodon) = total CFDI 536.60
-- La cola usa el subtotal 527.52 para que Recibir cuadre con el costo sin IVA.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Foto del algodon nuevo: sql/patch_fotos_levic_9012920825.sql DESPUES del deploy.
-- =============================================================================

rollback;

-- ========== Levic 9012920825 ==========
-- Levic · A 9012920825 · UUID 39EB5DD7-1D08-48DF-9C18-8210C7829D44
-- Timbrado 2026-12-16 05:24:32 · entrega 833942431 · orden #291821261216004130
-- Agente BOS YAIR RAMIREZ · ruta TL0210 · PUE efectivo · receptor Luis Angel Palillero Ventura
-- Costo = precio neto de la factura, sin IVA. Lote de fabrica si. Caducidad null.
-- 1 alta stock 0: algodon plisado Quirmex 25 g EAN 7503003406310.
-- 5 ya estaban: solo costo / ficha vacia, no PVP.
-- Nombres de ficha, no del ticket.

begin;

create temp table _fc_lv_9012920825 (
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

insert into _fc_lv_9012920825 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501349012004', 'FC-BE76D409', 'Amcef IM ceftriaxona 1 g', 'AMS004 AMCEF I.M. 1 FA 1G/3.5 ML', 10, 13.61, 22, 'generico', 'Medicamentos', 'Antibióticos', 'Solución inyectable', 'Amcef', 'AMSA', 'Caja con frasco ámpula 1 g y diluyente 3.5 ml', 'Ceftriaxona', '1 g / 3.5 ml', true, true, null, 'J26J086'),
  (2, '7502213042325', 'EQ-HIS075', 'Terfhicid 100 mg', 'HIS075 TERFHICID 40 CAPS 100 MG', 2, 47.83, 77, 'generico', 'Antibiótico', null, 'Cápsula', 'Terfhicid', 'Farmacéutica Hispanoamericana', 'Caja con 40 cápsulas', 'Nitrofurantoína', '100 mg', true, true, null, '6G872'),
  (3, '785120755442', 'FC-04D83B46', 'Pralex 10 mg', 'MAI154 PRALEX 28 TAB 10 MG', 3, 41.75, 67, 'generico', 'Medicamentos', null, 'Tabletas', 'Pralex', 'Mavi', 'Caja con 28 tabletas', 'Escitalopram', '10 mg', true, true, null, '6E0806'),
  (4, '7501075715927', 'EQ-NOV025', 'Vermisen 200 mg', 'NOV025 VERMISEN 6 TAB 200 MG', 3, 12.50, 20, 'generico', 'Medicamentos', null, 'Tableta', 'Vermisen', 'Novag', 'Caja con 6 tabletas', 'Albendazol', '200 mg', true, true, null, '790056'),
  (5, '7503003406310', 'FC-03406310', 'Algodón plisado Quirmex 25 g', 'QIR001 ALGODÓN PLISADO 1 BOL 25 G', 12, 4.73, 6, 'marca', 'Botiquín', 'Material de curación', 'Algodón', 'Quirmex', 'Quirmex', 'Bolsa 25 g', null, null, false, false, null, 'A6722626'),
  (6, '7502223111400', 'EQ-QUM070', 'Drosequim adulto', 'QUM070 DROSEQUIM AD 1 JBE 300/160/200 ML', 1, 76.25, 122, 'generico', 'Respiratorio', null, 'Jarabe', 'Drosequim', 'Quimpharma', 'Frasco 200 ml', 'Dropropizina / Bromhexina', '300/160 mg/100 ml', false, true, null, '26DP29');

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
  'Alta Levic 9012920825 · 2026-12-16 · listo para pistola',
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
  from _fc_lv_9012920825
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
  from _fc_lv_9012920825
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
  from _fc_lv_9012920825
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, subtotal_estimado, estado, notas)
select
  'Levic',
  '9012920825',
  '2026-12-16',
  527.52,
  527.52,
  'borrador',
  'Levic A 9012920825 · UUID 39EB5DD7-1D08-48DF-9C18-8210C7829D44 · 16-dic-2026 05:24 · entrega 833942431 · orden 291821261216004130 · 6 renglones / 31 pzas · subtotal 527.52 · IVA 9.08 solo algodon · total CFDI 536.60 · cola usa subtotal · lote de factura · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '9012920825'
    and coalesce(proveedor, '') ilike '%levic%'
);

update public.recepciones
set
  total_ticket = 527.52,
  subtotal_estimado = 527.52,
  fecha = '2026-12-16',
  proveedor = 'Levic',
  notas = 'Levic A 9012920825 · UUID 39EB5DD7-1D08-48DF-9C18-8210C7829D44 · 16-dic-2026 05:24 · entrega 833942431 · orden 291821261216004130 · 6 renglones / 31 pzas · subtotal 527.52 · IVA 9.08 solo algodon · total CFDI 536.60 · cola usa subtotal · lote de factura · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '9012920825'
  and coalesce(proveedor, '') ilike '%levic%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '9012920825'
  and coalesce(r.proveedor, '') ilike '%levic%'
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
  t.snap,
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
from _fc_lv_9012920825 t
join public.recepciones r
  on r.folio = '9012920825'
 and coalesce(r.proveedor, '') ilike '%levic%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

-- VERIFICACION
select
  r.proveedor,
  r.folio,
  r.estado,
  r.fecha,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.pendiente_alta) as pendiente_alta,
  round(coalesce(sum(i.cantidad * i.costo_estimado), 0)::numeric, 2) as suma_costos
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '9012920825'
  and coalesce(r.proveedor, '') ilike '%levic%'
group by r.id, r.proveedor, r.folio, r.estado, r.fecha, r.total_ticket;

select
  t.linea,
  t.ean,
  t.snap,
  t.qty,
  t.costo,
  t.lote,
  case
    when public.fc_buscar_producto_escaneo(t.ean) is null then 'PENDIENTE_ALTA'
    else 'OK'
  end as match
from _fc_lv_9012920825 t
order by t.linea;

commit;
