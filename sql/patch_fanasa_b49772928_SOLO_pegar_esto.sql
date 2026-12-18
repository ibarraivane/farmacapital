-- ============================================================================
-- Ticket Fanasa B49772928 → cola Recibir (borrador)
--
-- Factura 03-dic-2026 · FARMACAPITAL LA CAPI · total $1,225.05
-- 3 renglones, CANT=1 cada uno (columna BUL es bulto, no piezas).
-- Costo = PRECIO FARMACIA (importe neto). PVP = costo +25% (marca).
-- EAN de BioGaia (gotas y tabletas) NO legibles en la foto: verificar con la caja (ver LEERME).
-- Stock 0 hasta pistola + MMAA. No inventar caducidad 0000.
-- SIN bloques dollar-quote. Idempotente mientras el ticket siga en borrador.
-- Pegar TODO en Supabase → SQL Editor → Run.
-- Fotos: tras deploy, pegar sql/patch_fotos_fanasa_b49772928.sql
-- ============================================================================

begin;

create temp table _fc_fnb49772928 (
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
  marca text,
  presentacion text,
  forma text,
  laboratorio text,
  principio_activo text,
  concentracion text,
  receta boolean not null,
  alta_nueva boolean not null
) on commit drop;

insert into _fc_fnb49772928
  (linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria, subcategoria,
   marca, presentacion, forma, laboratorio, principio_activo, concentracion, receta, alta_nueva)
values
  (1, '7350012553791', 'FC-12553791', 'Protectis gotas con vitamina D', 'BIOGAIA + VITAMINA D SUPLEMENTO ALIMENTICIO 1 GOT 5 ml', 1, 463.39, 580, 'marca', 'Suplemento', 'Probióticos', 'BioGaia', 'Frasco gotero 5 ml', 'Gotas', 'BioGaia', 'Lactobacillus reuteri DSM 17938 · vitamina D3', 'Vitamina D3 10 µg por dosis (5 gotas)', false, true),
  (2, '7350012550936', 'FC-12550936', 'Protectis probióticos 450 mg', 'BIOGAIA SUPLEMENTO ALIMENTICIO 450 mg 10 TAB', 1, 318.07, 398, 'marca', 'Suplemento', 'Probióticos', 'BioGaia', 'Caja con 10 tabletas masticables', 'Tableta masticable', 'BioGaia', 'Lactobacillus reuteri DSM 17938', '100 millones UFC por tableta', false, true),
  (3, '7501289514460', 'FC-89514460', 'Indaflex 2.5 %', 'INDAFLEX INDOMETACINA 0.025 % CRE 40 g', 1, 318.56, 399, 'marca', 'Medicamentos', 'Analgésicos', 'Indaflex', 'Caja con tubo de 40 g', 'Crema', 'Andrómaco', 'Indometacina', '2.5 %', true, true);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta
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
  t.tipo,
  'Alta Fanasa B49772928 · 2026-12-03 · listo para pistola',
  t.costo,
  t.precio,
  0,
  1,
  true,
  t.receta
from _fc_fnb49772928 t
where t.alta_nueva
  and public.fc_buscar_producto_escaneo(t.ean) is null;

update public.productos p set
  marca = t.marca,
  presentacion = t.presentacion,
  forma_farmaceutica = t.forma,
  principio_activo = t.principio_activo,
  concentracion = coalesce(t.concentracion, p.concentracion),
  subcategoria = t.subcategoria,
  laboratorio = coalesce(nullif(btrim(p.laboratorio), ''), t.laboratorio),
  nombre = t.nombre,
  categoria = t.categoria,
  tipo = t.tipo,
  requiere_receta = t.receta,
  codigo_barras = coalesce(nullif(btrim(p.codigo_barras), ''), t.ean)
from _fc_fnb49772928 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 1 then t.precio
    else p.precio
  end
from _fc_fnb49772928 t
where p.id = public.fc_buscar_producto_escaneo(t.ean)
  and (
    p.costo is distinct from t.costo
    or coalesce(p.precio, 0) <= 1
  );

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Fanasa',
  'B49772928',
  '2026-12-03',
  1225.05,
  'borrador',
  'Pedido Fanasa B49772928 · 03-12-26 · $1,225.05 · BioGaia gotas + tabs, Indaflex crema · cola Recibir; stock al confirmar pistola'
where not exists (
  select 1 from public.recepciones
  where folio = 'B49772928' and coalesce(proveedor, '') ilike '%fanasa%'
);

update public.recepciones
set
  total_ticket = 1225.05,
  fecha = '2026-12-03',
  proveedor = 'Fanasa',
  notas = 'Pedido Fanasa B49772928 · 03-12-26 · $1,225.05 · BioGaia gotas + tabs, Indaflex crema · cola Recibir; stock al confirmar pistola',
  updated_at = now()
where folio = 'B49772928'
  and coalesce(proveedor, '') ilike '%fanasa%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'B49772928'
  and coalesce(r.proveedor, '') ilike '%fanasa%'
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
from _fc_fnb49772928 t
join public.recepciones r
  on r.folio = 'B49772928'
 and coalesce(r.proveedor, '') ilike '%fanasa%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    public.fc_buscar_producto_escaneo(t.ean),
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

select
  i.id,
  i.codigo_escaneado as ean,
  left(i.nombre_snapshot, 48) as nombre,
  i.cantidad,
  i.costo_estimado,
  case when i.pendiente_alta then 'ALTA NUEVA' else 'YA EXISTE' end as estado,
  p.sku,
  left(p.nombre, 48) as nombre_catalogo
from public.recepcion_items i
join public.recepciones r on r.id = i.recepcion_id
left join public.productos p on p.id = i.producto_id
where r.folio = 'B49772928' and coalesce(r.proveedor, '') ilike '%fanasa%'
order by i.id;
