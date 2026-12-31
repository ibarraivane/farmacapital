-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Nadro México Sur · folio 6094032344 · 30-dic-2026 · $1,236.31 · 4 renglones / 9 pzas
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin producto_imagenes. Caducidad null → MMAA de la caja.
-- Idempotente mientras el ticket siga en borrador.
-- Fotos de altas en public/catalogo-propia/ (tras deploy Vercel).
-- =============================================================================

rollback;

-- Nadro · folio 6094032344 · CFDI 2026-12-30 · receptor Luis Angel Palillero
-- Entrega Chinampac · UUID 2AE9ED92-8B0C-4B07-A955-7E68160BD2FB
-- 4 renglones · 9 pzas · $1,236.31 (subtotal 1,214.90 + IVA 21.41)
-- IVA 16% solo en los tres geles. Tetralisal tasa 0. Costo = valor unitario.
-- Lote de factura solo en Tetralisal (4075). Caducidad NO: MMAA de la caja.
-- 2 altas stock 0: Xtreme gel Professional 500 g y 100 g.
-- Ya estaban: Xtreme gel Professional 250 g (id 1409), Tetralisal 300 mg (id 6917).
-- Tetralisal estaba inactivo: sin reactivarlo el escaneo no lo encuentra.
-- Fracción 04 en la factura → requiere_receta.

begin;

-- Tetralisal ya existía, inactivo, precio 0 y sin receta. Reactivar antes del match.
update public.productos
set
  activo = true,
  nombre = 'Tetralisal 300 mg',
  marca = 'Galderma',
  laboratorio = coalesce(nullif(trim(laboratorio), ''), 'Galderma'),
  presentacion = 'Caja con 20 cápsulas',
  forma_farmaceutica = 'Cápsulas',
  principio_activo = 'Limeciclina',
  concentracion = '300 mg',
  categoria = 'Antibiótico',
  subcategoria = null,
  tipo = 'marca',
  requiere_receta = true,
  imagen_url = 'https://www.farmacapital.mx/catalogo-propia/tetralisal-300mg-20-capsulas-7502003560473.jpg',
  imagen_mobile_url = 'https://www.farmacapital.mx/catalogo-propia/tetralisal-300mg-20-capsulas-7502003560473.jpg'
where id = 6917
  and codigo_barras = '7502003560473';

create temp table _fc_nd_6094032344 (
  linea integer primary key,
  ean text,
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

insert into _fc_nd_6094032344 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501199416878', 'FC-199416878', 'Xtreme gel Professional 500 g', 'GEL X-TREME PROFESSIONAL500G', 1, 30.16, 38, 'marca', 'Cuidado personal', 'Cabello', 'Gel', 'Xtreme', 'Henkel', 'Tarro 500 g', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/xtreme-gel-professional-500g-7501199416878.jpg', null),
  (2, '7503002163023', 'FC-02163023', 'Xtreme gel Professional 250 g', 'GEL X-TREME TRANSP 250 G', 4, 19.89, 31, 'marca', 'Cuidado personal', 'Cabello', 'Gel', 'Xtreme', 'Henkel', 'Envase 250 g', null, null, false, true, 'https://www.farmacapital.mx/catalogo-propia/xtreme-gel-profesional-250g.jpg', null),
  (3, '7501199416861', 'FC-199416861', 'Xtreme gel Professional 100 g', 'GEL X-TREME TRANSP VIAJE 100G', 2, 12.02, 16, 'marca', 'Cuidado personal', 'Cabello', 'Gel', 'Xtreme', 'Henkel', 'Tarro 100 g', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/xtreme-gel-professional-100g-7501199416861.jpg', null),
  (4, '7502003560473', 'FC-03560473', 'Tetralisal 300 mg', 'TETRALISAL 300 MG 20 CAPS', 2, 540.57, 676, 'marca', 'Antibiótico', null, 'Cápsulas', 'Galderma', 'Galderma', 'Caja con 20 cápsulas', 'Limeciclina', '300 mg', true, true, 'https://www.farmacapital.mx/catalogo-propia/tetralisal-300mg-20-capsulas-7502003560473.jpg', '4075');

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
    when t.ean is not null and not exists (
      select 1 from public.productos p
      where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    when t.ean is not null then
      'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.sku, 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Nadro 6094032344 · 2026-12-30 · listo para pistola',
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
  from _fc_nd_6094032344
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
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6094032344
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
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
  codigo_barras = case
    when t.ean is not null then coalesce(nullif(trim(p.codigo_barras), ''), t.ean)
    else p.codigo_barras
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from _fc_nd_6094032344
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Nadro',
  '6094032344',
  '2026-12-30',
  1236.31,
  'borrador',
  'Nadro México Sur · folio 6094032344 · 30-dic-2026 · entrega Chinampac · 4 renglones / 9 pzas · $1,236.31 (subtotal 1,214.90 + IVA 21.41) · costo = valor unitario · lote Tetralisal 4075; MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '6094032344'
    and coalesce(proveedor, '') ilike '%nadro%'
);

update public.recepciones
set
  total_ticket = 1236.31,
  fecha = '2026-12-30',
  proveedor = 'Nadro',
  notas = 'Nadro México Sur · folio 6094032344 · 30-dic-2026 · entrega Chinampac · 4 renglones / 9 pzas · $1,236.31 (subtotal 1,214.90 + IVA 21.41) · costo = valor unitario · lote Tetralisal 4075; MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '6094032344'
  and coalesce(proveedor, '') ilike '%nadro%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '6094032344'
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
  coalesce(nullif(btrim(t.ean), ''), t.sku),
  t.snap,
  t.qty,
  null,
  t.lote,
  t.costo,
  (v.pid is null),
  'pdf',
  false,
  false,
  null
from _fc_nd_6094032344 t
join public.recepciones r
  on r.folio = '6094032344'
 and coalesce(r.proveedor, '') ilike '%nadro%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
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
where r.folio = '6094032344'
  and coalesce(r.proveedor, '') ilike '%nadro%'
group by r.id;
