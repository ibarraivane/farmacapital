-- 2026-12-09 · Ya aplicado en Supabase (09:12).
-- empleado_promos_pos_hoy y admin_listar_promos_pos se habían creado STABLE.
-- PostgREST ejecuta las STABLE en transacción de solo lectura, y fn_require_empleado /
-- fn_require_admin escriben (sesión/actor) → "cannot execute UPDATE in a read-only
-- transaction" → HTTP 405, y el POS no recibía las promos del día.
alter function public.empleado_promos_pos_hoy(uuid) volatile;
alter function public.admin_listar_promos_pos(uuid) volatile;
notify pgrst, 'reload schema';
