-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Equilibrio 26-dic-2026: tickets 457085 y 457084 · Super Acertijo remisión 000122
-- Equilibrio: cliente 307513 · Iztapalapa 2. Super Acertijo: bodega F38, pedido 832296.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin galería extra. Caducidad null → MMAA de la caja.
-- Lote de fábrica sí, el que imprime el ticket. Idempotente en borrador.
-- =============================================================================

rollback;

-- ========== Equilibrio 457085 ==========
-- 26-dic-2026 15:06 · Cloxan solución x5 + Zensif IM x20 · 25 pzas · 363.50
-- Costo = P.U. neto del ticket. Ya estaban en catálogo.

begin;

create temp table _fc_eq_457085 (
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

insert into _fc_eq_457085 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501573902706', 'FC-4F737E93', 'Cloxan solución', 'BIO064 CLOXAN 1 SOL 300MG/120ML', 5, 11.82, 24, 'generico', 'Respiratorio', null, 'Solución', 'Cloxan', 'Biomep', 'Frasco 120 ml', 'Ambroxol', '300 mg/100 ml', false, true, null, 'LG2631'),
  (2, '7506022330574', 'EQ-JAY239', 'Zensif ceftriaxona I.M. 1 g', 'JAY239 ZENSIF I.M. 1 FA 1G/3.5 ML', 20, 15.22, 19, 'generico', 'Antibiótico', null, 'Solución inyectable', 'Zensif', 'Jayor', 'Frasco ámpula 1 g / 3.5 ml', 'Ceftriaxona', '1 g', true, true, null, '3126162');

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
  'Alta Equilibrio 457085 · 2026-12-26 · listo para pistola',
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
  from _fc_eq_457085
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
  from _fc_eq_457085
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
  from _fc_eq_457085
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Equilibrio', '457085', '2026-12-26', 363.50, 'borrador', 'Equilibrio · ticket 457085 · 26-dic-2026 15:06 · cliente 307513 · Cloxan x5 + Zensif x20 · 25 pzas · 363.50 · lote de fábrica · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '457085' and coalesce(proveedor, '') ilike '%equilibrio%'
);

update public.recepciones
set total_ticket = 363.50, fecha = '2026-12-26', proveedor = 'Equilibrio', notas = 'Equilibrio · ticket 457085 · 26-dic-2026 15:06 · cliente 307513 · Cloxan x5 + Zensif x20 · 25 pzas · 363.50 · lote de fábrica · MMAA de la caja · cola Recibir', updated_at = now()
where folio = '457085' and coalesce(proveedor, '') ilike '%equilibrio%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '457085'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_eq_457085 t
join public.recepciones r
  on r.folio = '457085'
 and coalesce(r.proveedor, '') ilike '%equilibrio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;

-- ========== Equilibrio 457084 ==========
-- 26-dic-2026 15:06 · pedido WER-235064 · Sofamix x3 + Cilocid x10 + Bresaltec x4 + Kurtosil x3 · 20 pzas · 503.42
-- Alta nueva: Sofamix. BRU016 en este ticket es Cilocid, no Brulin.
-- Escanear el EAN de la caja.

begin;

create temp table _fc_eq_457084 (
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

insert into _fc_eq_457084 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7506353200218', 'FC-53200218', 'Sofamix salbutamol 5 mg/ml', 'NUC013 SOFAMIX 1 SOL/NEBULIZADOR 5MG/10ML', 3, 30.13, 49, 'generico', 'Respiratorio', null, 'Solución para nebulizar', 'Sofamix', 'Nucitec', 'Frasco 10 ml', 'Salbutamol', '5 mg/ml', true, false, 'https://www.farmacapital.mx/catalogo-propia/sofamix-salbutamol-10ml-7506353200218.jpg', 'A68SC01'),
  (2, '7502208892355', 'FC-88923551', 'Cilocid ácido fólico 5 mg', 'BRU016 CILOCID (ACIDO FOLICO) 20 TAB 5 MG', 10, 6.56, 15, 'marca', 'Vitaminas', null, 'Tabletas', 'Cilocid', 'Bruluagsa', 'Caja con 20 tabletas', 'Ácido fólico', '5 mg', false, true, null, '6091234'),
  (3, '7506022327635', 'FC-22327635', 'Bresaltec 100 µg', 'JAY138 BRESALTEC 1 SUSP/AER 200 DOSIS/100 MCG', 4, 39.99, 69, 'generico', 'Respiratorio', null, 'Aerosol', 'Bresaltec', 'Jayor', 'Inhalador 200 dosis', 'Salbutamol', '100 µg', false, true, null, '2621001'),
  (4, '7502009747656', 'FC-697EEAD0', 'Kurtosil crema', 'MAV357 KURTOSIL 1 CMA 20/1 MG', 3, 62.49, 90, 'generico', 'Dermatología', null, 'Crema', 'Kurtosil', 'Maver', 'Tubo 15 g', 'Ácido fusídico / Betametasona', '20 mg/1 mg', true, true, null, '265737');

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
  'Alta Equilibrio 457084 · 2026-12-26 · listo para pistola',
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
  from _fc_eq_457084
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
  from _fc_eq_457084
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
  from _fc_eq_457084
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Equilibrio', '457084', '2026-12-26', 503.42, 'borrador', 'Equilibrio · ticket 457084 · pedido WER-235064 · 26-dic-2026 15:06 · cliente 307513 · Sofamix x3 + Cilocid x10 + Bresaltec x4 + Kurtosil x3 · 20 pzas · 503.42 · lote de fábrica · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '457084' and coalesce(proveedor, '') ilike '%equilibrio%'
);

update public.recepciones
set total_ticket = 503.42, fecha = '2026-12-26', proveedor = 'Equilibrio', notas = 'Equilibrio · ticket 457084 · pedido WER-235064 · 26-dic-2026 15:06 · cliente 307513 · Sofamix x3 + Cilocid x10 + Bresaltec x4 + Kurtosil x3 · 20 pzas · 503.42 · lote de fábrica · MMAA de la caja · cola Recibir', updated_at = now()
where folio = '457084' and coalesce(proveedor, '') ilike '%equilibrio%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '457084'
  and coalesce(r.proveedor, '') ilike '%equilibrio%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_eq_457084 t
join public.recepciones r
  on r.folio = '457084'
 and coalesce(r.proveedor, '') ilike '%equilibrio%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;


-- ========== Super Acertijo 000122 ==========
-- 26-dic-2026 15:27 · pedido 832296 · Bodega F38 · cliente Luis
-- 1 CIA NATURELLA CUIDADO NOCTURNO C/A 12/8 +PROM · $256.00
-- La caja trae 12 paquetes C/8. Recibir cuenta paquetes, no la caja.
-- Costo por paquete = 256 / 12. Escanear el paquete 7506339394719.
-- Ya está en catálogo: Naturella noche con alas. Sin lote en el papel.

begin;

create temp table _fc_sa_000122 (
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

insert into _fc_sa_000122 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7506339394719', 'FC-01405335', 'Naturella noche con alas', '008844 NATURELLA CUIDADO NOCTURNO C/A 12/8 +PROM', 12, 21.3333, 26, 'marca', 'Higiene', 'Toallas femeninas', 'Toallas sanitarias', 'Naturella', 'P&G', 'Paquete con 8 toallas nocturna con alas', null, null, false, true, null, null);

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
  'Alta Super Acertijo 000122 · 2026-12-26 · listo para pistola',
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
  from _fc_sa_000122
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
  from _fc_sa_000122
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
  from _fc_sa_000122
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select 'Super Acertijo', '000122', '2026-12-26', 256.00, 'borrador', 'Super Acertijo · remisión 000122 · pedido 832296 · 26-dic-2026 15:27 · Bodega F38 · 1 caja Naturella Cuidado Nocturno 12/8 = 12 paquetes C/8 · 256.00 · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '000122' and coalesce(proveedor, '') ilike '%acertijo%'
);

update public.recepciones
set total_ticket = 256.00, fecha = '2026-12-26', proveedor = 'Super Acertijo', notas = 'Super Acertijo · remisión 000122 · pedido 832296 · 26-dic-2026 15:27 · Bodega F38 · 1 caja Naturella Cuidado Nocturno 12/8 = 12 paquetes C/8 · 256.00 · MMAA de la caja · cola Recibir', updated_at = now()
where folio = '000122' and coalesce(proveedor, '') ilike '%acertijo%' and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '000122'
  and coalesce(r.proveedor, '') ilike '%acertijo%'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id, v.pid, coalesce(nullif(btrim(t.ean), ''), t.sku), t.snap,
  t.qty, null, t.lote, t.costo, (v.pid is null), 'pdf', false, false, null
from _fc_sa_000122 t
join public.recepciones r
  on r.folio = '000122'
 and coalesce(r.proveedor, '') ilike '%acertijo%'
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
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar,
  count(*) filter (where i.pendiente_alta) as sin_catalogo
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where (
    (r.folio in ('457085', '457084') and coalesce(r.proveedor, '') ilike '%equilibrio%')
    or (r.folio = '000122' and coalesce(r.proveedor, '') ilike '%acertijo%')
  )
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.folio;
