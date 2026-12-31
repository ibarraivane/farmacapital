-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Ticket Nadro 6092944756 (2026-12-01, total $714.44) → cola Recibir (borrador).
-- Merge a GitHub NO crea la cola. Sin dollar-quote. Sin producto_imagenes.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- Producto ya en catálogo: solo costo (y PVP si estaba en 0/1). No toca nombre ni marca.
-- Idempotente mientras el ticket siga en borrador.
-- =============================================================================

rollback;


-- ========== Nadro 6092944756 ==========
-- Nadro · folio 6092944756 · 2026-12-01 · total $714.44 · 6 renglones (10 pzas)
-- Advil, Kenciclen y Tribedoce ya en catálogo: solo costo.
-- Panotos-S, Sinuberase C/48 y termómetro Sensor Clinic: alta nueva.

begin;

create temp table _fc_nd6092944756 (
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
  receta boolean not null
) on commit drop;

insert into _fc_nd6092944756 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta
) values
  (1, '7501108763475', 'FC-08763475', 'Advil ibuprofeno 200 mg', 'Advil ibuprofeno 200 mg', 1, 54.47, 69, 'marca', 'Medicamentos', 'Analgésico', 'Cápsula', 'Advil', 'Haleon', 'C/10', 'Ibuprofeno', '200 mg', false),
  (2, '7501493888302', 'FC-93888302', 'Kenciclen doxiciclina 100 mg', 'Kenciclen doxiciclina 100 mg', 5, 23.86, 39, 'generico', 'Medicamentos', 'Antibiótico', 'Cápsula', 'Kenciclen', 'Kener', 'C/10', 'Doxiciclina', '100 mg', true),
  (3, '4104480412103', 'FC-80412103', 'Panotos-S jarabe', 'Panotos-S jarabe', 1, 234.38, 293, 'marca', 'Medicamentos', 'Respiratorio', 'Jarabe', 'Panotos', 'Siegfried', '100 ml', 'Extracto seco de Hedera helix', '0.7 g / 100 ml', false),
  (4, '7501159580014', 'FC-59580014', 'Sinuberase probióticos', 'Sinuberase probióticos', 1, 185.58, 232, 'marca', 'Medicamentos', 'Gastrointestinal', null, 'Sinuberase', 'Sanofi', 'C/48', 'Esporas de Bacillus clausii', null, false),
  (5, '7506022311924', 'FC-22311924', 'Termómetro digital Sensor Clinic', 'Termómetro digital Sensor Clinic', 1, 42.35, 53, 'marca', 'Botiquín', null, null, 'Sensor Clinic', 'Jayor', null, null, null, false),
  (6, '7501537182960', 'FC-37182960', 'Tribedoce 50000 UI', 'Tribedoce 50000 UI', 1, 71.58, 90, 'marca', 'Medicamentos', 'Vitaminas', 'Ampolleta', 'Bruluart', 'Bruluart', 'Amp C/5', 'Hidroxocobalamina + Tiamina + Piridoxina', '50000 UI / 100 mg / 50 mg', true);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio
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
  'Alta Nadro 6092944756 · 2026-12-01 · listo para pistola',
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
  t.laboratorio
from _fc_nd6092944756 t
where public.fc_buscar_producto_escaneo(t.ean) is null;

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 1 then t.precio
    else p.precio
  end
from _fc_nd6092944756 t
where p.id = public.fc_buscar_producto_escaneo(t.ean);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6092944756',
  '2026-12-01',
  714.44,
  'borrador',
  'Factura Nadro 6092944756 · 01-dic-2026 · 6 renglones / 10 pzas · $714.44 · cola Recibir; stock al confirmar pistola + MMAA'
where not exists (
  select 1 from public.recepciones
  where folio = '6092944756' and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 714.44,
  fecha = '2026-12-01',
  proveedor = 'Nadro',
  notas = 'Factura Nadro 6092944756 · 01-dic-2026 · 6 renglones / 10 pzas · $714.44 · cola Recibir; stock al confirmar pistola + MMAA',
  updated_at = now()
where folio = '6092944756'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6092944756'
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
from _fc_nd6092944756 t
join public.recepciones r
  on r.folio = '6092944756'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select public.fc_buscar_producto_escaneo(t.ean) as pid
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
where r.folio = '6092944756' and coalesce(r.proveedor, '') ilike '%nadro%'
order by i.id;
