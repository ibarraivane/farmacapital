-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro · pieza extra del envío 6093711277 · 22-dic-2026 · 1 pza
-- Olopatadina 2 mg/mL Micromex · EAN 7502231321778 · SKU FC-31321778
-- No venía en la factura 6093711277. Ese ticket ya está cerrado: no se reabre.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras este ticket extra siga en borrador.
-- =============================================================================

rollback;

-- Llegó hoy con el pedido Nadro 6093711277 y no estaba en el CFDI.
-- El producto ya está en catálogo. No se da de alta otra vez.
-- Costo de referencia: último costo Nadro ya guardado, $132.72 (factura 6092422484).
-- No hay precio en la factura de hoy. El precio de venta $250 no se toca.
-- total_ticket queda null: esta pieza no se cobró en el CFDI.
-- Presentación de la caja: 2.5 ml (la ficha decía 5 ml por el renglón Farmater).
-- Caducidad NO: MMAA de la caja. Lote null: no venía en factura.

begin;

update public.productos
set
  presentacion = 'Frasco gotero 2.5 ml',
  updated_at = now()
where id = public.fc_buscar_producto_escaneo('7502231321778')
  and sku = 'FC-31321778'
  and presentacion is distinct from 'Frasco gotero 2.5 ml';

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6093711277-EXTRA',
  '2026-12-22',
  null,
  'borrador',
  'Nadro · pieza extra del envío 6093711277 · 22-dic-2026 · Olopatadina 2 mg/mL Micromex · 1 pza · no venía en la factura · costo de referencia último Nadro $132.72 · caducidad null (MMAA de la caja) · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6093711277-EXTRA'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = null,
  fecha = '2026-12-22',
  proveedor = 'Nadro',
  notas = 'Nadro · pieza extra del envío 6093711277 · 22-dic-2026 · Olopatadina 2 mg/mL Micromex · 1 pza · no venía en la factura · costo de referencia último Nadro $132.72 · caducidad null (MMAA de la caja) · cola Recibir',
  updated_at = now()
where folio = '6093711277-EXTRA'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6093711277-EXTRA'
  and coalesce(r.proveedor, '') ilike '%nadro%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id,
  public.fc_buscar_producto_escaneo('7502231321778'),
  '7502231321778',
  'Olopatadina 2 mg/mL',
  1,
  null,
  null,
  132.72,
  (public.fc_buscar_producto_escaneo('7502231321778') is null),
  'pdf',
  false,
  false,
  null
from public.recepciones r
where r.folio = '6093711277-EXTRA'
  and coalesce(r.proveedor, '') ilike '%nadro%'
  and r.estado = 'borrador';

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
  count(*) filter (where i.producto_id is null or i.pendiente_alta) as sin_catalogo
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '6093711277-EXTRA'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
