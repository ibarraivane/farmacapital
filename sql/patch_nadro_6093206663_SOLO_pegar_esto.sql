-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro folio 6093206663 · 08-dic-2026 · $990.85 · 7 renglones / 8 pzas
-- Merge a GitHub NO crea la tarjeta. Este Run sí.
-- Sin bloques dollar-quote. Sin galería extra. Idempotente en borrador.
-- Al final: VERIFICACION con folio 6093206663 en borrador.
-- Luego: tablet Recibir → recargar → tarjeta Nadro 6093206663.
-- =============================================================================
-- Ficha iNadro / BuscaMed (no código del PDF). LGEN no va como marca.
-- Caducidad NO: MMAA de la caja. 0000 inválido.
-- 3 altas stock 0. 4 ya estaban: solo costo / ficha vacía, no PVP bueno.
-- Fotos nuevas en public/catalogo-propia/ (tras deploy Vercel).

begin;

create temp table _fc_nd6093206663 (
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
  imagen text
) on commit drop;

insert into _fc_nd6093206663 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen
) values
  (1, '7501318645080', 'FC-8645080',
   'Canesten V', 'CANESTEN VAG 20 G CRA',
   1, 149.50, 187, 'marca', 'Medicamentos', 'Ginecología', 'Crema vaginal',
   'Canesten', 'Bayer', 'Tubo 20 g', 'Clotrimazol', '2%', false, true,
   null),
  (2, '7501318646223', 'FC-8646223',
   'Canesten V 200 mg', 'CANESTEN-V 3 DIAS 200MG 3 OV',
   1, 162.50, 204, 'marca', 'Medicamentos', 'Ginecología', 'Óvulo',
   'Canesten', 'Bayer', 'Caja con 3 óvulos', 'Clotrimazol', '200 mg', false, false,
   'https://www.farmacapital.mx/catalogo-propia/canesten-v-ovulos-200mg-3-7501318646223.jpg'),
  (3, '7502226293929', 'FC-26293929',
   'Metformina LP 500 mg', 'METFORMINA LP 500 MG 30 TAB LGEN',
   1, 77.82, 125, 'generico', 'Medicamentos', 'Diabetes', 'Tableta de liberación prolongada',
   null, 'Alpharma', 'Caja con frasco 30 tabletas', 'Metformina', '500 mg', true, true,
   null),
  (4, '7503046016514', 'FC-04601651',
   'Metformina 500 mg', 'METFORMINA LP 500 MG 60 TAB LGEN',
   1, 56.40, 91, 'generico', 'Medicamentos', 'Diabetes', 'Tableta',
   null, 'Ascend Laboratories', 'Caja con 60 tabletas', 'Metformina', '500 mg', true, false,
   'https://www.farmacapital.mx/catalogo-propia/metformina-ascend-500mg-60tab-7503046016514.jpg'),
  (5, '7501019039355', 'FC-19039355',
   'Parches Saba térmicos', 'PARCHES SABA TERMICOS 3 PZ',
   2, 46.19, 58, 'marca', 'Higiene', 'Protección femenina', null,
   'Saba', 'Essity', 'Paquete con 3 parches', null, null, false, true,
   null),
  (6, '7501289511438', 'FC-89511438',
   'Pasta Lassar', 'PASTA-LASSAR ANDROM TB 60 G',
   1, 61.45, 77, 'marca', 'Dermatología', 'Protectores', 'Pasta',
   'Andrómaco', 'Andrómaco', 'Tubo 60 g', 'Óxido de zinc', '25%', false, true,
   null),
  (7, '7501384503307', 'FC-84503307',
   'Pridona 250 mg', 'PRIDONA 250 MG 50 TAB',
   1, 376.02, 471, 'marca', 'Medicamentos', 'Neurología', 'Tableta',
   'Pridona', 'Psicofarma', 'Caja con 50 tabletas', 'Primidona', '250 mg', true, false,
   'https://www.farmacapital.mx/catalogo-propia/pridona-250mg-50tab-7501384503307.jpg');

-- Altas nuevas (solo si el EAN no existe).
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
  'Alta Nadro 6093206663 · 2026-12-08 · listo para pistola',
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
  from _fc_nd6093206663
  where not ya
  order by ean, linea
) t
where public.fc_buscar_producto_escaneo(t.ean) is null
  and public.fc_buscar_producto_escaneo(t.sku) is null;

-- Costos del ticket (PVP solo si estaba en 0).
update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (ean) *
  from _fc_nd6093206663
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
  from _fc_nd6093206663
  order by ean, linea
) t
where p.id = coalesce(
  public.fc_buscar_producto_escaneo(t.ean),
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093206663',
  '2026-12-08',
  990.85,
  'borrador',
  'Factura Nadro 6093206663 · 08-dic-2026 · CFDI · 8 pzas · $990.85 · EAN ficha · cola Recibir; stock al confirmar pistola · MMAA de la caja'
where not exists (
  select 1 from public.recepciones
  where folio = '6093206663' and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 990.85,
  fecha = '2026-12-08',
  proveedor = 'Nadro',
  notas = 'Factura Nadro 6093206663 · 08-dic-2026 · CFDI · 8 pzas · $990.85 · EAN ficha · cola Recibir; stock al confirmar pistola · MMAA de la caja',
  updated_at = now()
where folio = '6093206663'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093206663'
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
  t.ean,
  t.snap,
  t.qty,
  null,
  null,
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
from _fc_nd6093206663 t
join public.recepciones r
  on r.folio = '6093206663'
 and coalesce(r.proveedor, '') ilike '%nadro%'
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
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.pendiente_alta) as sin_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '6093206663'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;

select
  i.codigo_escaneado as ean,
  left(i.nombre_snapshot, 48) as nombre,
  i.cantidad,
  i.costo_estimado,
  case when i.pendiente_alta then 'ALTA NUEVA' else 'YA EXISTE' end as estado,
  p.sku,
  left(p.nombre, 40) as nombre_catalogo
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = '6093206663' and coalesce(r.proveedor, '') ilike '%nadro%'
order by i.id;
