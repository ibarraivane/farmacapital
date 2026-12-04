-- Esqueleto mínimo para probar sql/patch_busqueda_unificada_*.sql en un Postgres
-- vacío (NO es Supabase). Un branch de Supabase ya trae todo esto: no lo uses ahí.
create schema if not exists extensions;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

drop table if exists public.productos cascade;
create table public.productos (
  id bigserial primary key,
  nombre text, sku text, codigo_barras text, marca text, categoria text,
  precio numeric, stock numeric, activo boolean default true, imagen_url text,
  costo numeric, bajo_pedido boolean default false, updated_at timestamptz default now()
);

drop table if exists public.lotes cascade;
create table public.lotes (
  id bigserial primary key,
  producto_id bigint references public.productos(id) on delete cascade,
  numero_lote text, fecha_caducidad date, cantidad_actual numeric, activo boolean default true
);

drop table if exists public.usuarios cascade;
create table public.usuarios (id bigint primary key, rol text, activo boolean default true);
insert into public.usuarios values (1, 'admin', true), (2, 'vendedor', true);

drop table if exists public.sesiones cascade;
create table public.sesiones (token uuid primary key, usuario_id bigint, ultimo_uso timestamptz);
insert into public.sesiones values
  ('00000000-0000-0000-0000-000000000001', 1, now()),
  ('00000000-0000-0000-0000-000000000002', 2, now());

-- Como en producción: validar el token renueva la sesión con un UPDATE (por eso
-- ninguna función que lo llame puede ser STABLE bajo PostgREST).
create or replace function public.fn_validar_token_empleado(p_token uuid) returns bigint
language plpgsql as $f$
declare v bigint;
begin
  update public.sesiones set ultimo_uso = now() where token = p_token returning usuario_id into v;
  return v;
end $f$;

create or replace function public.fn_require_empleado(p_token uuid) returns bigint
language plpgsql as $f$
declare v bigint;
begin
  v := public.fn_validar_token_empleado(p_token);
  if v is null then raise exception 'Sesión inválida o expirada' using errcode = '28000'; end if;
  return v;
end $f$;

create or replace function public.fn_require_admin(p_token uuid) returns bigint
language plpgsql as $f$
declare v bigint; r text;
begin
  v := public.fn_require_empleado(p_token);
  select rol into r from public.usuarios where id = v;
  if r not in ('admin', 'gerente') then raise exception 'Requiere rol admin o gerente' using errcode = '42501'; end if;
  return v;
end $f$;
