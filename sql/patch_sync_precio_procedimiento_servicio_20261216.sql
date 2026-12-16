-- YA APLICADO EN PRODUCCIÓN el 2026-12-16 ~08:30 (Iván: "lo que manda es el procedimiento del doctor").
-- 1) Igualar los servicios de mostrador al precio del procedimiento:
--    SERV-INY-IM 30→40, SERV-PRESION 20→30, SERV-OXIMETRIA 20→30, SERV-GLUCOSA 40→50 (sigue desactivado).
update productos p
   set precio = pm.precio, fecha_actualizacion_precios = now()
  from (values ('SERV-INY-IM', 3), ('SERV-PRESION', 1), ('SERV-OXIMETRIA', 15), ('SERV-GLUCOSA', 2)) m(sku, proc_id)
  join procedimientos_medicos pm on pm.id = m.proc_id
 where p.sku = m.sku and p.precio is distinct from pm.precio;

-- 2) Mantenerlos iguales: migración sync_precio_procedimiento_servicio_20261216
create table if not exists public.servicio_procedimiento_precio (
  sku text primary key,
  procedimiento_id bigint not null references public.procedimientos_medicos(id)
);
insert into public.servicio_procedimiento_precio (sku, procedimiento_id) values
  ('SERV-INY-IM', 3), ('SERV-PRESION', 1), ('SERV-OXIMETRIA', 15), ('SERV-GLUCOSA', 2)
on conflict (sku) do update set procedimiento_id = excluded.procedimiento_id;
alter table public.servicio_procedimiento_precio enable row level security;
revoke all on public.servicio_procedimiento_precio from anon, authenticated;

create or replace function public.fn_sync_precio_desde_procedimiento()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if new.precio is distinct from old.precio then
    update public.productos p
       set precio = new.precio, fecha_actualizacion_precios = now()
      from public.servicio_procedimiento_precio m
     where m.procedimiento_id = new.id and p.sku = m.sku
       and p.precio is distinct from new.precio;
  end if;
  return new;
end;
$$;

create or replace function public.fn_sync_precio_desde_servicio()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  if new.precio is distinct from old.precio then
    update public.procedimientos_medicos pm
       set precio = new.precio
      from public.servicio_procedimiento_precio m
     where m.sku = new.sku and pm.id = m.procedimiento_id
       and pm.precio is distinct from new.precio;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_precio_desde_procedimiento on public.procedimientos_medicos;
create trigger trg_sync_precio_desde_procedimiento
  after update of precio on public.procedimientos_medicos
  for each row execute function public.fn_sync_precio_desde_procedimiento();

drop trigger if exists trg_sync_precio_desde_servicio on public.productos;
create trigger trg_sync_precio_desde_servicio
  after update of precio on public.productos
  for each row when (new.sku like 'SERV-%')
  execute function public.fn_sync_precio_desde_servicio();

revoke all on function public.fn_sync_precio_desde_procedimiento() from public, anon, authenticated;
revoke all on function public.fn_sync_precio_desde_servicio() from public, anon, authenticated;
