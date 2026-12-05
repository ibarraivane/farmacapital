-- Receta libre (sin cita) para el módulo «Recetas» de la doctora.
-- Idempotente. Iván corre esto en Supabase SQL Editor.
-- Requiere: patch_consultorio_20261204 + patch_consultorio_v2_20261204.

begin;
set local lock_timeout = '5s';

-- Las recetas del módulo libre no cuelgan de una cita.
alter table public.recetas_consultorio
  alter column cita_id drop not null;

create or replace function public.empleado_emitir_receta_libre(
  p_session_token uuid,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor      bigint;
  v_folio      text;
  v_id         bigint;
  v_nombre     text;
  v_cedula     text;
  v_meds       jsonb;
  v_firma_modo text;
  v_dias       int;
  v_seg_fecha  date;
  v_indic      text;
  v_pac_nom    text;
  v_pac_tel    text;
  v_cli        bigint;
begin
  v_actor := public.fn_require_medico_o_admin(p_session_token);

  v_nombre := nullif(trim(coalesce(p_payload->>'medico_nombre', '')), '');
  v_cedula := nullif(trim(coalesce(p_payload->>'medico_cedula', '')), '');
  if v_nombre is null then
    return jsonb_build_object('success', false, 'error', 'Falta el nombre del médico que prescribe.');
  end if;
  if v_cedula is null then
    return jsonb_build_object('success', false, 'error', 'Falta la cédula profesional (obligatoria en México).');
  end if;

  v_pac_nom := nullif(trim(coalesce(p_payload->>'paciente_nombre', '')), '');
  if v_pac_nom is null then
    return jsonb_build_object('success', false, 'error', 'Captura el nombre del paciente.');
  end if;
  v_pac_tel := nullif(trim(coalesce(p_payload->>'paciente_telefono', '')), '');

  v_meds := coalesce(p_payload->'medicamentos', '[]'::jsonb);
  if jsonb_typeof(v_meds) <> 'array' or jsonb_array_length(v_meds) < 1 then
    return jsonb_build_object('success', false, 'error', 'Agrega al menos un medicamento.');
  end if;

  if coalesce(trim(coalesce(p_payload->>'diagnostico', '')), '') = '' then
    return jsonb_build_object('success', false, 'error', 'Captura el diagnóstico antes de emitir la receta.');
  end if;

  v_firma_modo := case when p_payload->>'firma_modo' = 'digital' then 'digital' else 'fisica' end;
  if v_firma_modo = 'digital' and coalesce(trim(p_payload->>'firma_data_url'), '') = '' then
    return jsonb_build_object('success', false, 'error', 'Falta la firma digital o elige firma física.');
  end if;

  v_dias := nullif(p_payload->>'seguimiento_dias', '')::int;
  if v_dias is not null and v_dias > 0 then
    v_seg_fecha := current_date + v_dias;
  end if;

  v_indic := nullif(trim(coalesce(p_payload->>'indicaciones_generales', '')), '');

  -- Enlaza o crea cliente si hay teléfono (últimos 10 dígitos).
  if v_pac_tel is not null then
    begin
      v_cli := public.fn_cliente_por_telefono(v_pac_tel, v_pac_nom, true);
    exception when others then
      v_cli := null;
    end;
  end if;

  v_folio := public.fn_siguiente_folio_receta();

  insert into public.recetas_consultorio (
    folio, cita_id, medico_id, medico_nombre, medico_cedula,
    medico_especialidad, medico_institucion,
    paciente_nombre, paciente_telefono, paciente_edad, paciente_sexo,
    diagnostico, notas, alergias_snapshot, medicamentos,
    firma_modo, firma_data_url, estado,
    seguimiento_dias, seguimiento_nota, seguimiento_fecha, indicaciones_generales, paciente_peso
  ) values (
    v_folio,
    null,
    nullif(p_payload->>'medico_id', '')::bigint,
    v_nombre,
    v_cedula,
    nullif(trim(coalesce(p_payload->>'medico_especialidad', '')), ''),
    nullif(trim(coalesce(p_payload->>'medico_institucion', '')), ''),
    v_pac_nom,
    v_pac_tel,
    nullif(trim(coalesce(p_payload->>'paciente_edad', '')), ''),
    nullif(trim(coalesce(p_payload->>'paciente_sexo', '')), ''),
    nullif(trim(p_payload->>'diagnostico'), ''),
    nullif(trim(coalesce(p_payload->>'notas', '')), ''),
    nullif(trim(coalesce(p_payload->>'alergias_snapshot', '')), ''),
    v_meds,
    v_firma_modo,
    nullif(p_payload->>'firma_data_url', ''),
    'en_caja',
    v_dias,
    nullif(trim(coalesce(p_payload->>'seguimiento_nota', '')), ''),
    v_seg_fecha,
    v_indic,
    nullif(trim(coalesce(p_payload->>'paciente_peso', '')), '')
  )
  returning id into v_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (
      v_actor,
      (select nombre from public.usuarios where id = v_actor),
      'emitir_receta_libre', 'recetas_consultorio', v_id::text,
      jsonb_build_object(
        'folio', v_folio,
        'cliente_id', v_cli,
        'paciente_nombre', v_pac_nom
      )
    );
  exception when others then null;
  end;

  return jsonb_build_object(
    'success', true,
    'receta_id', v_id,
    'folio', v_folio,
    'estado', 'en_caja',
    'cliente_id', v_cli,
    'seguimiento_fecha', v_seg_fecha
  );
end;
$$;

grant execute on function public.empleado_emitir_receta_libre(uuid, jsonb) to anon, authenticated;

select
  'VERIFICACION' as tipo,
  (select exists(
     select 1 from information_schema.columns
     where table_schema = 'public' and table_name = 'recetas_consultorio'
       and column_name = 'cita_id' and is_nullable = 'YES'
   )) as cita_id_nullable,
  (select to_regprocedure('public.empleado_emitir_receta_libre(uuid,jsonb)') is not null) as rpc_ok;

commit;
