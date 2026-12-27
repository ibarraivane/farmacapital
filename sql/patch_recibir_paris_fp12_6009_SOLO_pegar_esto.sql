-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Farmacia Paris · nota FP12-6009 · 26-dic-2026 18:00
-- 1 Similaxol 78 · frasco 50 tabletas · $103.00
-- El ticket no imprime código. Escanear el frasco: EAN 75020286.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin galería extra. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- =============================================================================

rollback;

begin;

create temp table _fc_paris_fp126009 (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,4) not null,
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

insert into _fc_paris_fp126009 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '75020286', 'FC-75020286', 'Similaxol 78', 'SIMILAXOL 78-50 CPR (FENOLETALEINA AMARILLA)', 1, 103.00, 129, 'marca', 'Gastro', null, 'Tabletas', 'Similia', 'Propulsora de Homeopatía', 'Frasco con 50 tabletas', 'Fenolftaleína amarilla', '100 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/similaxol-78-50-75020286.jpg', null);

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
    when not exists (select 1 from public.productos p where p.sku = t.sku) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(coalesce(t.ean, t.sku), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Farmacia Paris FP12-6009 · 2026-12-26 · listo para pistola',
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
  select distinct on (coalesce(ean, sku)) *
  from _fc_paris_fp126009
  order by coalesce(ean, sku), linea
) t
where (t.ean is null or not exists (
    select 1 from public.productos p
    where nullif(btrim(p.codigo_barras), '') = t.ean
  ))
  and not exists (
    select 1 from public.productos p
    where p.sku = t.sku
      and (
        t.ean is null
        or nullif(btrim(p.codigo_barras), '') is null
        or nullif(btrim(p.codigo_barras), '') = t.ean
      )
  )
  and (t.ean is null or public.fc_buscar_producto_escaneo(t.ean) is null)
  and public.fc_buscar_producto_escaneo(t.sku) is null;

update public.productos p
set
  costo = t.costo,
  precio = case when coalesce(p.precio, 0) <= 0 then t.precio else p.precio end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_paris_fp126009
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
)
  and (p.costo is distinct from t.costo or coalesce(p.precio, 0) <= 0);

update public.productos p
set
  nombre = case when nullif(trim(coalesce(p.nombre, '')), '') is null then t.nombre else p.nombre end,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  principio_activo = coalesce(nullif(trim(p.principio_activo), ''), t.principio_activo),
  concentracion = coalesce(nullif(trim(p.concentracion), ''), t.concentracion),
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), t.laboratorio),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.imagen),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.imagen),
  codigo_barras = case
    when t.ean is not null then coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
    else p.codigo_barras
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_paris_fp126009
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Farmacia Paris', 'FP12-6009', '2026-12-26', 103.00, 'borrador', 'Farmacia Paris · nota FP12-6009 · 26-dic-2026 18:00 · Similaxol 78 x1 · 103.00 · escanear EAN 75020286 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'FP12-6009' and coalesce(proveedor, '') ilike '%paris%'
);

update public.recepciones
set total_ticket = 103.00, fecha = '2026-12-26', proveedor = 'Farmacia Paris', notas = 'Farmacia Paris · nota FP12-6009 · 26-dic-2026 18:00 · Similaxol 78 x1 · 103.00 · escanear EAN 75020286 · MMAA de la caja · cola Recibir', updated_at = now()
where folio = 'FP12-6009' and coalesce(proveedor, '') ilike '%paris%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'FP12-6009'
  and coalesce(r.proveedor, '') ilike '%paris%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_paris_fp126009 t
join public.recepciones r
  on r.folio = 'FP12-6009'
 and coalesce(r.proveedor, '') ilike '%paris%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

select
  r.proveedor,
  r.folio,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.pendiente_alta) as sin_catalogo
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = 'FP12-6009'
  and coalesce(r.proveedor, '') ilike '%paris%'
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;
