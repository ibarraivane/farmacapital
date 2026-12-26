-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tickets 26-dic-2026: Farmalive 13306 · Sahuayo 321320 · Dulcería La Victoria T260644945 · HS Comercial T660743255
-- El ticket de dulcería imprime DULCERIA LA FAMOSA; el negocio es Dulcería La Victoria, bodega F-20.
-- El ticket de dulces imprime MAYORISTA DE DULCES IZTAPALAPA; el proveedor es HS Comercial.
-- Merge a GitHub NO crea la cola. Este Run si.
-- Sin bloques dollar-quote. Sin galería extra. Caducidad null → MMAA de la caja.
-- Idempotente mientras cada ticket siga en borrador.
-- =============================================================================

rollback;


-- ========== Farmalive 13306 ==========
-- Farmalive Club Iztapalapa 1 · ticket 13306 · 26-dic-2026 14:54 · efectivo 3000 · total 2938.06
-- 17 renglones / 30 pzas. Costo = precio de renglón ya con descuento.
-- Altas: Tesacof infantil, Bisolsek, Bicoestol limón, Vick VapoSports, Nestum trigo con miel, NAN 1 Optimal Pro 2-pack.
-- Nombres de ficha, no del ticket. Caducidad null.


begin;

create temp table _fc_fl_13306 (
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

insert into _fc_fl_13306 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501065038975', 'FC-06503897', 'Tesacof infantil', 'TESACOF JARABE INF 100 ML | HALEON', 1, 102.7, 129, 'marca', 'Respiratorio', null, 'Solución', 'Tesalon', 'Haleon', 'Frasco 100 ml', 'Bromhexina', '80 mg/100 ml', false, false, 'https://www.farmacapital.mx/catalogo-propia/tesacof-infantil-100ml-7501065038975.jpg', null),
  (2, '7501037907193', 'FC-37907193', 'Bisolsek', 'BISOLSEK JBE 120 ML | SANFER', 1, 153.17, 192, 'marca', 'Respiratorio', null, 'Jarabe', 'Bisolsek', 'Sanfer', 'Frasco 120 ml', 'Dextrometorfano', '200 mg', false, false, 'https://www.farmacapital.mx/catalogo-propia/bisolsek-jarabe-120ml-7501037907193.jpg', null),
  (3, '7501037907117', 'FC-7907117', 'Bisolvon solución adulto 120 mL', 'BISOLVON JBE ADTO 120 ML | SANFER', 2, 148.18, 185, 'marca', 'Respiratorio', null, 'Solución oral', 'Bisolvon', 'Sanfer', 'Frasco 120 ml', 'Bromhexina', '160 mg/100 mL', false, true, null, null),
  (4, '7501328979502', 'FC-28979502', 'Histiacil NF adulto jarabe', 'HISTIACIL NF JAR ADTO 150 ML | OPELLA', 2, 120.54, 158, 'marca', 'Respiratorio', null, 'Jarabe', 'Histiacil', 'Opella', 'Frasco 150 ml', 'Dextrometorfano / Ambroxol', null, false, true, null, null),
  (5, '7502250343065', 'FC-50343065', 'Vitacilina ungüento', 'VITACILINA 16 GR 2X1 | KSK', 5, 21.38, 39, 'marca', 'Cuidado personal', null, 'Ungüento', 'Vitacilina', 'KSK', 'Lata 16 g', null, null, false, true, null, null),
  (6, '7506376000277', 'FC-76000277', 'Vitacilina crema humectante', 'CRE VITACILINA FACIAL HUMECTANTE 100 GR | KSK', 1, 74.67, 104, 'marca', 'Cuidado personal', null, 'Crema', 'Vitacilina', 'KSK', 'Tarro 100 g', null, null, false, true, null, null),
  (7, '7506376000260', 'FC-76000260', 'Crema Vitacilina amarilla aclaradora', 'CRE VITACILINA FACIAL ACLARADO 100 GR | KSK', 1, 74.67, 101, 'marca', 'Cuidado personal', null, 'Crema', 'Vitacilina', 'KSK', 'Tarro 100 g', null, null, false, true, null, null),
  (8, '714706910906', 'FC-06910906', 'Broncolin Bicoestol pastillas naranja', 'BICOESTOL PASTILLAS NARANJA C/16 | BRONCOLIN', 2, 26.04, 38, 'marca', 'Respiratorio', null, 'Pastillas', 'Broncolin', 'Broncolin', 'Caja con 16 pastillas', null, null, false, true, null, null),
  (9, '714706910913', 'FC-06910913', 'Broncolin Bicoestol pastillas cereza', 'BICOESTOL PASTILLAS CEREZA C/16 | BRONCOLIN', 2, 26.04, 38, 'marca', 'Respiratorio', null, 'Pastillas', 'Broncolin', 'Broncolin', 'Caja con 16 pastillas', null, null, false, true, null, null),
  (10, '714706910890', 'FC-06910890', 'Broncolin Bicoestol pastillas limón', 'BICOESTOL PASTILLAS LIMON C/16 | BRONCOLIN', 2, 26.04, 38, 'marca', 'Respiratorio', null, 'Pastillas', 'Broncolin', 'Broncolin', 'Caja con 16 pastillas', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/bicoestol-limon-c16-714706910890.jpg', null),
  (11, '7501065026439', 'FC-65026439', 'Tesalon benzonatato 100 mg', 'TESALON PERLAS C/20 NVO | HALEON', 2, 140.32, 188, 'marca', 'Respiratorio', null, 'Perlas', 'Tesalon', 'Haleon', 'Caja con 20 perlas', 'Benzonatato', '100 mg', false, true, null, null),
  (12, '7500435260763', 'FC-35260763', 'Vick VapoSports', 'VICK VAPO SPORTS POMADA TARRO 50 GR | P&G OTC', 1, 115.04, 144, 'marca', 'Cuidado personal', null, 'Pomada', 'Vick', 'P&G', 'Tarro 50 g', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/vick-vaposports-50g-7500435260763.jpg', null),
  (13, '7590002012468', 'FC-02012468', 'Vick VapoRub ungüento', 'VICK TARRO 50 GR | P&G OTC', 1, 104.63, 141, 'marca', 'Botiquín', null, 'Ungüento', 'Vick', 'P&G', 'Tarro 50 g', 'Alcanfor / Mentol / Eucalipto', null, false, true, null, null),
  (14, '7501058616678', 'FC-58616678', 'Nestum arroz', 'NESTUM PROBIOTICOS ARROZ 270 GR | MARCAS NESTLE', 2, 52.43, 63, 'marca', 'Abarrotes', null, 'Cereal', 'Nestum', 'Nestlé', 'Lata 270 g', null, null, false, true, null, null),
  (15, '7501058614193', 'FC-58614193', 'Nestum trigo con miel', 'NESTUM PROBIOTICOS TRIGO MIEL 270 GR | MARCAS NESTLE', 2, 52.43, 63, 'marca', 'Abarrotes', null, 'Cereal', 'Nestum', 'Nestlé', 'Lata 270 g', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/nestum-trigo-miel-270g-7501058614193.jpg', null),
  (16, '7501058616715', 'FC-86167151', 'Nestum avena', 'NESTUM PROBIOTICOS AVENA 270 GR | MARCAS NESTLE', 2, 52.43, 63, 'marca', 'Abarrotes', null, 'Cereal', 'Nestum', 'Nestlé', 'Lata 270 g', null, null, false, true, null, null),
  (17, '7501058626455', 'FC-58626455', 'NAN 1 Optimal Pro', 'LECHE NAN 1 OPTIMAL PRO 1.2 KG 2PACK | MARCAS NESTLE', 1, 917.38, 1147, 'marca', 'Bebés', 'Fórmula infantil', 'Polvo', 'NAN', 'Nestlé', 'Paquete 2 × 1.2 kg', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/nan-1-optimal-pro-2x1-2kg-7501058626455.jpg', null);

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
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(replace(t.sku, '-', ''), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Farmalive 13306 · 2026-12-26 · listo para pistola',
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
  from _fc_fl_13306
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
  from _fc_fl_13306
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
  from _fc_fl_13306
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Farmalive',
  '13306',
  '2026-12-26',
  2938.06,
  'borrador',
  'Farmalive Club Iztapalapa 1 · ticket 13306 · 26-dic-2026 14:54 · subtotal 3044.20 − descuento 106.14 = 2938.06 · efectivo · 17 renglones / 30 pzas · costo = P.U. neto · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '13306'
    and coalesce(proveedor, '') ilike '%farmalive%'
);

update public.recepciones
set
  total_ticket = 2938.06,
  fecha = '2026-12-26',
  proveedor = 'Farmalive',
  notas = 'Farmalive Club Iztapalapa 1 · ticket 13306 · 26-dic-2026 14:54 · subtotal 3044.20 − descuento 106.14 = 2938.06 · efectivo · 17 renglones / 30 pzas · costo = P.U. neto · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '13306'
  and coalesce(proveedor, '') ilike '%farmalive%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '13306'
  and coalesce(r.proveedor, '') ilike '%farmalive%'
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
from _fc_fl_13306 t
join public.recepciones r
  on r.folio = '13306'
 and coalesce(r.proveedor, '') ilike '%farmalive%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;


-- ========== Sahuayo 321320 ==========
-- Sahuayo Central Abastos F26/F28 · ticket 321320 · 26-dic-2026 02:56 · cajero 10085
-- Huggies Supreme E4 Niño x1 · 249.98. El papel no trae EAN: se usa el de la caja de tickets anteriores.
-- Ya estaba en catálogo. Caducidad null.


begin;

create temp table _fc_sah_321320 (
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

insert into _fc_sah_321320 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7501943441767', 'FC-43441767', 'Huggies Supreme etapa 4', 'PZA.HUGGIE SU E4 NIÑO5X36 1/36', 1, 249.98, 290, 'marca', 'Bebés', 'Pañales', 'Pañal', 'Huggies', 'Kimberly-Clark', 'Bolsa con 36 pañales etapa 4', null, null, false, true, null, null);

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
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(replace(t.sku, '-', ''), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Sahuayo 321320 · 2026-12-26 · listo para pistola',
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
  from _fc_sah_321320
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
  from _fc_sah_321320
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
  from _fc_sah_321320
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Sahuayo',
  '321320',
  '2026-12-26',
  249.98,
  'borrador',
  'Sahuayo · ticket 321320 · 26-dic-2026 02:56 · Central Abastos F26/F28 · cajero 10085 · Huggies Supreme E4 Niño x1 · 249.98 · EAN de caja 7501943441767 · sin lote en papel · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = '321320'
    and coalesce(proveedor, '') ilike '%sahuayo%'
);

update public.recepciones
set
  total_ticket = 249.98,
  fecha = '2026-12-26',
  proveedor = 'Sahuayo',
  notas = 'Sahuayo · ticket 321320 · 26-dic-2026 02:56 · Central Abastos F26/F28 · cajero 10085 · Huggies Supreme E4 Niño x1 · 249.98 · EAN de caja 7501943441767 · sin lote en papel · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = '321320'
  and coalesce(proveedor, '') ilike '%sahuayo%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '321320'
  and coalesce(r.proveedor, '') ilike '%sahuayo%'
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
from _fc_sah_321320 t
join public.recepciones r
  on r.folio = '321320'
 and coalesce(r.proveedor, '') ilike '%sahuayo%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;


-- ========== Dulcería La Victoria T260644945 ==========
-- Ticket imprime DULCERIA LA FAMOSA · nota T260644945 · 26-dic-2026 14:43 · tarjeta 346.62
-- RIN CONEJO GRANEL 1/2KG · 346.62 x 1.00 KGS. El papel no trae EAN: no se inventa.
-- Distinto del conejo de 600 g que ya está en catálogo (FC-LV-TURIN600).
-- Escanear la bolsa; si no trae código, usar SKU FC-LV-TURIN1KG.


begin;

create temp table _fc_lv_t260644945 (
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

insert into _fc_lv_t260644945 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, null, 'FC-LV-TURIN1KG', 'Turin Conejo chocolate a granel', 'RIN CONEJO GRANEL 1/2KG · 346.62 x 1.00 KGS', 1, 346.62, 434, 'marca', 'Impulso', null, null, 'Turin', 'Turin', '1 kg a granel', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/turin-conejo-granel-1kg.jpg', null);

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
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(replace(t.sku, '-', ''), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Dulcería La Victoria T260644945 · 2026-12-26 · EAN pendiente de caja',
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
  from _fc_lv_t260644945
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
  from _fc_lv_t260644945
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
  from _fc_lv_t260644945
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'Dulcería La Victoria',
  'T260644945',
  '2026-12-26',
  346.62,
  'borrador',
  'Dulcería La Victoria · ticket imprime La Famosa · nota T260644945 · 26-dic-2026 14:43 · Turin Conejo granel 1.00 kg · 346.62 · tarjeta · el papel no trae EAN · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'T260644945'
    and coalesce(proveedor, '') ilike '%victoria%'
);

update public.recepciones
set
  total_ticket = 346.62,
  fecha = '2026-12-26',
  proveedor = 'Dulcería La Victoria',
  notas = 'Dulcería La Victoria · ticket imprime La Famosa · nota T260644945 · 26-dic-2026 14:43 · Turin Conejo granel 1.00 kg · 346.62 · tarjeta · el papel no trae EAN · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = 'T260644945'
  and coalesce(proveedor, '') ilike '%victoria%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'T260644945'
  and coalesce(r.proveedor, '') ilike '%victoria%'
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
from _fc_lv_t260644945 t
join public.recepciones r
  on r.folio = 'T260644945'
 and coalesce(r.proveedor, '') ilike '%victoria%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;


-- ========== HS Comercial T660743255 ==========
-- Ticket imprime MAYORISTA DE DULCES IZTAPALAPA · nota T660743255 · 26-dic-2026 14:50 · tarjeta 144.20
-- El papel cuenta 3 bolsas. En mostrador se venden las piezas:
-- 2 bolsas × 20 paletas = 40 paletas a 2.00
-- 1 bolsa × 100 gomitas = 100 gomitas a 0.642
-- Escanear la bolsa: el código es el de la bolsa, no el de la pieza suelta.


begin;

create temp table _fc_hs_t660743255 (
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

insert into _fc_hs_t660743255 (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
  (1, '7503030572002', 'FC-30572002', 'Vero paleta Mix Banda de Fuego', 'vero paletas MIX banda de FUEGO 20/20pz · 2 bolsas abiertas a 40 paletas', 40, 2.0, 3, 'marca', 'Impulso', null, null, 'Vero', 'Vero', 'Paleta (bolsa 20)', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/vero-paleta-mix-banda-fuego-7503030572002.jpg', null),
  (2, '759686651012', 'FC-96866512', 'Vero Pica Goma Fresa', 'vero Pica Goma FRESA 24/100pzs · 1 bolsa abierta a 100 gomitas', 100, 0.642, 1, 'marca', 'Impulso', null, null, 'Vero', 'Vero', 'Gomita (bolsa 100)', null, null, false, false, 'https://www.farmacapital.mx/catalogo-propia/vero-pica-goma-fresa-759686651012.jpg', null);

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
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(replace(t.sku, '-', ''), 8)
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta HS Comercial T660743255 · 2026-12-26 · listo para pistola',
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
  from _fc_hs_t660743255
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
  from _fc_hs_t660743255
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
  from _fc_hs_t660743255
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku)
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  'HS Comercial',
  'T660743255',
  '2026-12-26',
  144.20,
  'borrador',
  'HS Comercial · ticket imprime Mayorista de Dulces Iztapalapa · nota T660743255 · 26-dic-2026 14:50 · tarjeta 144.20 · papel 3 bolsas · Recibir abre 40 paletas + 100 gomitas · escanear la bolsa · MMAA de la caja · cola Recibir'
where not exists (
  select 1 from public.recepciones
  where folio = 'T660743255'
    and coalesce(proveedor, '') ilike '%hs comercial%'
);

update public.recepciones
set
  total_ticket = 144.20,
  fecha = '2026-12-26',
  proveedor = 'HS Comercial',
  notas = 'HS Comercial · ticket imprime Mayorista de Dulces Iztapalapa · nota T660743255 · 26-dic-2026 14:50 · tarjeta 144.20 · papel 3 bolsas · Recibir abre 40 paletas + 100 gomitas · escanear la bolsa · MMAA de la caja · cola Recibir',
  updated_at = now()
where folio = 'T660743255'
  and coalesce(proveedor, '') ilike '%hs comercial%'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = 'T660743255'
  and coalesce(r.proveedor, '') ilike '%hs comercial%'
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
from _fc_hs_t660743255 t
join public.recepciones r
  on r.folio = 'T660743255'
 and coalesce(r.proveedor, '') ilike '%hs comercial%'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
    public.fc_buscar_producto_escaneo(t.sku)
  ) as pid
) v on true
order by t.linea;

commit;


-- Pica Goma Fresa: si la bolsa marca el UPC de exportación 759686001619, ese código queda anotado.
update public.productos
set descripcion = case
  when coalesce(descripcion, '') like '%759686001619%' then descripcion
  else trim(both from coalesce(descripcion, '') || ' Si la bolsa marca 759686001619, es el mismo producto.')
end
where sku = 'FC-96866512'
   or codigo_barras = '759686651012';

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
where r.folio in ('13306', '321320', 'T260644945', 'T660743255')
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket
order by r.proveedor, r.folio;
