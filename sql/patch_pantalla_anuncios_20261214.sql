-- Aplicado en Supabase el 2026-12-14 (migración pantalla_anuncios_20261214).
-- 1) promos_pos_paquete.anunciar (false = aplica en el POS pero no sale en la pantalla; Ketorolaco).
-- 2) fn_promo_pos_vigente devuelve "anunciar".
-- 3) pantalla_servicios_publicos(): nombre y precio público de 6 servicios, sin sesión.
alter table public.promos_pos_paquete add column if not exists anunciar boolean not null default true;
update public.promos_pos_paquete set anunciar = false where id = 2 and producto_id = 934;
-- (fn_promo_pos_vigente: misma definición de 2026-12-08 + 'anunciar', coalesce(v_pr.anunciar, true))
-- (pantalla_servicios_publicos: ids 1, 2, 15, 3, 5, 14 de procedimientos_medicos, precio con peso_publico)
