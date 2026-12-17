-- Documentos médicos: «Emitir e imprimir» fallaba siempre (2026-12-16).
--
-- La versión de doctora_emitir_documento que está en producción arma los datos del médico con
-- v_med_row.especialidad y v_med_row.institucion, pero esa función declara la variable como v_med.
-- Postgres responde «missing FROM-clause entry for table "v_med_row"» y no se guarda ningún documento
-- (documentos_medicos tenía 0 registros). El archivo patch_documentos_medicos_2026-12-13.sql ya usa v_med.
--
-- Este parche cambia solo esas referencias en la función que está corriendo. Es idempotente:
-- si ya no hay v_med_row, no hace nada.

set lock_timeout = '5s';

do $$
declare
  v_def text;
begin
  v_def := pg_get_functiondef('public.doctora_emitir_documento(uuid,bigint,bigint,bigint,jsonb)'::regprocedure);
  if position('v_med_row.' in v_def) > 0 then
    execute replace(v_def, 'v_med_row.', 'v_med.');
    raise notice 'doctora_emitir_documento corregida';
  else
    raise notice 'doctora_emitir_documento ya estaba bien';
  end if;
end $$;
