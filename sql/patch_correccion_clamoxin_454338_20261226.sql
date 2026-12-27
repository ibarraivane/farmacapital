-- Corrección 26-dic-2026. Ticket Equilibrio 454338 se confirmó dos veces
-- (5-dic y 7-dic) y el renglón Clamoxin S se cargó al pediátrico.
-- Idempotente: si el lote ya quedó en 0, no vuelve a descontar.
-- No toca Clamoxin S: la ficha buena ya marca 5, igual que el conteo.
-- El duplicado FC-09740140 (3) se queda hasta contar todos los frascos S.

begin;

create temp table _fc_corr_454338 (
  lote_id bigint primary key,
  producto_id bigint not null,
  cantidad integer not null,
  stock_antes integer not null
) on commit drop;

insert into _fc_corr_454338 (lote_id, producto_id, cantidad, stock_antes) values
  (3943, 60, 5, 5),       -- Clamoxin 12H 875 C/10: el lote real quedó en 5 porque las ventas comieron el fantasma
  (3791, 66, 5, 13),      -- pediátrico: 5 del 5-dic, renglón que decía Clamoxin S
  (3844, 66, 5, 13),      -- pediátrico: las mismas 5, segunda confirmación
  (3845, 725, 1, 2),      -- Pleniform, segunda carga
  (3841, 832, 4, 12),     -- Miconazol, segunda carga
  (3840, 898, 5, 10),     -- Espironolactona, segunda carga
  (3839, 1026, 3, 5),     -- Maracina, segunda carga
  (3846, 1184, 3, 7),     -- Levofloxacino, segunda carga
  (3837, 1380, 3, 4),     -- Optimila-H, segunda carga
  (3789, 19722, 4, 9),    -- Alendrónico: la primera carga fue 4; la buena es el lote de 5
  (3842, 20610, 4, 8);    -- Metformina LP, segunda carga

-- Si algún lote o el stock ya no coincide, el check aborta y no se descuenta nada.
create temp table _fc_corr_guard (ok boolean not null check (ok)) on commit drop;

insert into _fc_corr_guard (ok)
select false
where exists (
  select 1
  from _fc_corr_454338 c
  join public.lotes l on l.id = c.lote_id
  where l.producto_id <> c.producto_id
     or (
       l.cantidad_actual is distinct from c.cantidad
       and not (
         l.cantidad_actual = 0
         and exists (
           select 1 from public.movimientos_inventario m
           where m.producto_id = c.producto_id
             and m.motivo = 'Corrección doble carga Equilibrio 454338 lote ' || c.lote_id::text
         )
       )
     )
)
or exists (
  select 1
  from _fc_corr_454338 c
  join public.productos p on p.id = c.producto_id
  where p.stock is distinct from c.stock_antes
    and not exists (
      select 1 from public.movimientos_inventario m
      where m.producto_id = c.producto_id
        and m.motivo like 'Corrección doble carga Equilibrio 454338 lote %'
    )
);

update public.lotes l
set cantidad_actual = 0,
    activo = false
from _fc_corr_454338 c
where l.id = c.lote_id
  and l.cantidad_actual = c.cantidad;

insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id)
select c.producto_id, 'salida', c.cantidad,
       'Corrección doble carga Equilibrio 454338 lote ' || c.lote_id::text,
       null
from _fc_corr_454338 c
where not exists (
  select 1 from public.movimientos_inventario m
  where m.producto_id = c.producto_id
    and m.motivo = 'Corrección doble carga Equilibrio 454338 lote ' || c.lote_id::text
);

-- La ficha vieja de Clamoxin S tenía el código del pediátrico.
update public.productos
set codigo_barras = null
where id = 64
  and sku = 'FC-0E0A9E42'
  and codigo_barras = '7502009740497';

commit;

select p.id, p.sku, p.nombre, p.stock, p.codigo_barras, p.activo
from public.productos p
where p.id in (60, 66, 64, 1189, 20593, 725, 832, 898, 1026, 1184, 1380, 19722, 20610)
order by p.id;
