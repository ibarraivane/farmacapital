-- Pantalla del cliente (2026-12-13)
--
-- 1) admin_upsert_banner ya escribe video_url e imagen_url_mobile, pero esas columnas no
--    existían en public.banners: guardar un banner fallaba con
--    «column "video_url" of relation "banners" does not exist». Se agregan.
-- 2) La zona nueva «pantalla» (slot = 'pantalla') no necesita cambio de esquema:
--    slot es texto libre. La tienda la ignora y /pantalla-cliente la usa.
--
-- Idempotente. Solo agrega columnas que aceptan null.

set lock_timeout = '5s';

alter table public.banners add column if not exists video_url text;
alter table public.banners add column if not exists imagen_url_mobile text;

comment on column public.banners.video_url is
  'Video (mp4) del banner. En /pantalla-cliente se reproduce completo y sin sonido; imagen_url sirve de portada.';
comment on column public.banners.slot is
  'hero | strip | tile | popup | semana | pantalla (pantalla = solo en /pantalla-cliente, no en la tienda).';
