-- =============================================================================
-- FarmaCapital — Consultorio v2 (2026-12-04)
-- Corre Iván en el SQL Editor de Supabase. Idempotente; se puede pegar dos veces.
-- Requiere sql/patch_consultorio_20261204.sql (ya está en producción).
--
--  0. Registro de lo que ya se aplicó a mano: citas.notas.
--  1. Teléfonos: comparación por últimos 10 dígitos + formato único 52XXXXXXXXXX.
--  2. Recetas: «Imprimir» emite primero; emitir_receta es idempotente por cita
--     (misma cita = mismo folio) y guarda indicaciones_generales.
--  3. Buscador de medicamentos v2: grupos normalizados, existencia vigente
--     (sin lotes vencidos), caducidad próxima, contenido del empaque y orden
--     «primero lo que vence antes». Límite por grupo, no sobre el total.
--  4. «Citas por cobrar» del POS: citas con procedimientos pendientes.
--
-- No borra funciones ni columnas que use el frontend de producción.
-- =============================================================================

begin;

set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 0. Columna que ya se creó a mano en producción (crear_cita fallaba sin ella)
-- ---------------------------------------------------------------------------
alter table public.citas add column if not exists notas text;

-- ---------------------------------------------------------------------------
-- 1. Teléfonos
-- ---------------------------------------------------------------------------
create or replace function public.fn_digits_mx(p_text text)
returns text
language sql
immutable
as $$
  select case
    when p_text is null then ''
    else right(regexp_replace(p_text, '\D', '', 'g'), 10)
  end;
$$;

create or replace function public.fn_telefono_mx_whatsapp(p_text text)
returns text
language plpgsql
immutable
as $$
declare
  d text;
  local10 text;
begin
  if p_text is null then
    return null;
  end if;
  d := regexp_replace(trim(p_text), '\D', '', 'g');
  if d = '' then
    return null;
  end if;
  if length(d) = 11 and d like '1%' then
    return d;
  end if;
  local10 := right(d, 10);
  if length(local10) = 10 then
    return '52' || local10;
  end if;
  return d;
end;
$$;

-- Busca por los últimos 10 dígitos; si crea, guarda en formato 52 + 10.
create or replace function public.fn_cliente_por_telefono(
  p_telefono text,
  p_nombre   text default null,
  p_crear    boolean default false
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_raw text := nullif(trim(coalesce(p_telefono, '')), '');
  v_d10 text := public.fn_digits_mx(p_telefono);
  v_id  bigint;
begin
  if v_raw is null then
    return null;
  end if;
  if length(v_d10) = 10 then
    select id into v_id
    from public.clientes
    where public.fn_digits_mx(telefono) = v_d10
    order by id
    limit 1;
  else
    select id into v_id from public.clientes where trim(telefono) = v_raw order by id limit 1;
  end if;
  if v_id is null and p_crear then
    insert into public.clientes (nombre, telefono, puntos)
    values (
      coalesce(nullif(trim(coalesce(p_nombre, '')), ''), 'Paciente'),
      coalesce(public.fn_telefono_mx_whatsapp(v_raw), v_raw),
      0
    )
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

revoke all on function public.fn_cliente_por_telefono(text, text, boolean) from public, anon, authenticated;

-- Todo teléfono que entre a clientes o citas queda en el mismo formato.
create or replace function public.trg_normalizar_telefono_mx()
returns trigger
language plpgsql
as $$
declare
  v text;
begin
  if new.telefono is not null
     and length(regexp_replace(new.telefono, '\D', '', 'g')) >= 10 then
    v := public.fn_telefono_mx_whatsapp(new.telefono);
    if v is not null then
      new.telefono := v;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_clientes_telefono_mx on public.clientes;
create trigger trg_clientes_telefono_mx
  before insert or update of telefono on public.clientes
  for each row execute function public.trg_normalizar_telefono_mx();

drop trigger if exists trg_citas_telefono_mx on public.citas;
create trigger trg_citas_telefono_mx
  before insert or update of telefono on public.citas
  for each row execute function public.trg_normalizar_telefono_mx();

-- Datos existentes. En clientes solo se normaliza si no choca con otro cliente
-- que ya tenga ese número (los duplicados se listan en VERIFICACION, no se fusionan).
with t as (
  select
    c.id,
    public.fn_telefono_mx_whatsapp(c.telefono) as nuevo,
    row_number() over (
      partition by public.fn_telefono_mx_whatsapp(c.telefono) order by c.id
    ) as rn
  from public.clientes c
  where c.telefono is not null
    and length(regexp_replace(c.telefono, '\D', '', 'g')) >= 10
    and public.fn_telefono_mx_whatsapp(c.telefono) is distinct from c.telefono
)
update public.clientes c
set telefono = t.nuevo
from t
where c.id = t.id
  and t.rn = 1
  and t.nuevo is not null
  and not exists (
    select 1 from public.clientes o where o.id <> c.id and o.telefono = t.nuevo
  );

update public.citas c
set telefono = public.fn_telefono_mx_whatsapp(c.telefono)
where c.telefono is not null
  and length(regexp_replace(c.telefono, '\D', '', 'g')) >= 10
  and public.fn_telefono_mx_whatsapp(c.telefono) is not null
  and public.fn_telefono_mx_whatsapp(c.telefono) is distinct from c.telefono;

update public.recetas_consultorio r
set paciente_telefono = public.fn_telefono_mx_whatsapp(r.paciente_telefono)
where r.paciente_telefono is not null
  and length(regexp_replace(r.paciente_telefono, '\D', '', 'g')) >= 10
  and public.fn_telefono_mx_whatsapp(r.paciente_telefono) is not null
  and public.fn_telefono_mx_whatsapp(r.paciente_telefono) is distinct from r.paciente_telefono;

-- Lecturas que comparaban el texto exacto del teléfono.
create or replace function public.medico_listar_recetas_paciente(
  p_session_token uuid,
  p_telefono      text,
  p_limite        int default 20
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tel text := nullif(trim(coalesce(p_telefono, '')), '');
begin
  perform public.fn_require_medico_o_admin(p_session_token);
  if v_tel is null then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(row_js order by created_at desc)
    from (
      select
        r.created_at,
        jsonb_build_object(
          'id', r.id,
          'folio', r.folio,
          'cita_id', r.cita_id,
          'fecha', (r.created_at at time zone 'America/Mexico_City')::date,
          'diagnostico', r.diagnostico,
          'medico_nombre', r.medico_nombre,
          'estado', r.estado,
          'medicamentos', r.medicamentos
        ) as row_js
      from public.recetas_consultorio r
      where public.fn_digits_mx(r.paciente_telefono) = public.fn_digits_mx(v_tel)
        and r.estado <> 'cancelada'
      order by r.created_at desc
      limit greatest(1, least(coalesce(p_limite, 20), 100))
    ) q
  ), '[]'::jsonb);
end;
$$;

-- (expediente: citas del paciente por últimos 10 dígitos)
create or replace function public.empleado_listar_citas_expediente_paciente(
  p_session_token uuid,
  p_telefono      text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
  v_tel   text;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  v_tel := trim(coalesce(p_telefono, ''));
  if v_tel = '' then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(row_js order by fecha_ord desc, hora_ord desc nulls last)
    from (
      select
        jsonb_build_object(
          'id', c.id,
          'nombre', c.nombre,
          'telefono', c.telefono,
          'fecha', c.fecha,
          'hora', c.hora,
          'motivo', c.motivo,
          'estado', c.estado,
          'pago_estado', c.pago_estado,
          'diagnostico', c.diagnostico,
          'notas_medico', c.notas_medico,
          'medicamentos_prescritos', c.medicamentos_prescritos,
          'signos_vitales', c.signos_vitales,
          'expediente_json', c.expediente_json,
          'procedimientos_realizados', c.procedimientos_realizados,
          'duracion_consulta_segundos', c.duracion_consulta_segundos,
          'confirmada_inicio_at', c.confirmada_inicio_at,
          'consulta_fin_at', c.consulta_fin_at,
          'ingreso_doctor', c.ingreso_doctor,
          'precio_consulta_cobrado', c.precio_consulta_cobrado,
          'consumibles_consulta', coalesce(cc.js, '[]'::jsonb)
        ) as row_js,
        c.fecha as fecha_ord,
        c.hora as hora_ord
      from public.citas c
      left join lateral (
        select jsonb_agg(
          jsonb_build_object(
            'id', x.id,
            'cantidad', x.cantidad,
            'precio', x.precio,
            'cobrado', x.cobrado,
            'nombre', x.nombre,
            'producto_id', x.producto_id
          )
          order by x.id
        ) as js
        from public.consumibles_consulta x
        where x.cita_id = c.id
      ) cc on true
      where public.fn_digits_mx(c.telefono) = public.fn_digits_mx(v_tel)
        and (c.estado)::text <> 'cancelada'
    ) q
  ), '[]'::jsonb);
end;
$$;

-- cobrar_consulta: el cliente sale de la cita o de los últimos 10 dígitos
create or replace function public.cobrar_consulta(
  p_session_token    uuid,
  p_cita_id          bigint,
  p_metodo_pago      text,
  p_precio_consulta  numeric,
  p_ya_pago_consulta boolean default false,
  p_parte_doctor     numeric default 0,
  p_parte_farmacia   numeric default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor    bigint;
  v_cita     record;
  v_cli_id   bigint;
  v_precio   numeric;
  v_cfg      numeric;
  v_pedido   bigint;
  v_medico   bigint;
  v_parte_m  numeric;
  v_puntos   int;
begin
  v_actor := public.fn_require_caja_abierta_vendedor(p_session_token);

  select * into v_cita from public.citas where id = p_cita_id for update;
  if v_cita.id is null then
    raise exception 'Cita % no encontrada', p_cita_id;
  end if;

  if coalesce(v_cita.pago_estado, '') = 'pagada' or v_cita.pedido_consulta_id is not null then
    raise exception 'La consulta ya está pagada';
  end if;

  begin
    select nullif(trim(valor), '')::numeric into v_cfg
      from public.configuracion where clave = 'precio_consulta' limit 1;
  exception when others then
    v_cfg := null;
  end;
  v_precio := coalesce(nullif(p_precio_consulta, 0), v_cfg, 80);
  if v_precio <= 0 then
    raise exception 'No hay monto por cobrar';
  end if;

  v_cli_id := coalesce(v_cita.cliente_id, public.fn_cliente_por_telefono(v_cita.telefono, v_cita.nombre, false));

  insert into public.pedidos (cliente_id, total, estado, tipo, metodo_pago, atendido_por)
  values (v_cli_id, v_precio, 'completado', 'consulta', p_metodo_pago, v_actor)
  returning id into v_pedido;

  v_medico := coalesce(v_cita.medico_id, public.fn_medico_unico_activo());
  v_parte_m := public.fn_reparto_consulta(v_medico, v_precio);

  update public.citas set
    pago_estado = 'pagada',
    pedido_consulta_id = v_pedido,
    precio_consulta_cobrado = v_precio,
    ingreso_doctor = v_parte_m,
    ingreso_farmacia = round(v_precio - v_parte_m, 2)
  where id = p_cita_id;

  insert into public.cita_cargos (
    cita_id, cliente_id, medico_id, tipo, nombre, precio, costo_insumos,
    parte_medico, parte_farmacia, estado, pedido_id, cobrado_at, created_by
  ) values (
    p_cita_id, v_cli_id, v_medico, 'consulta', 'Consulta', v_precio, 0,
    v_parte_m, round(v_precio - v_parte_m, 2), 'cobrado', v_pedido, now(), v_actor
  )
  on conflict (cita_id) where tipo = 'consulta' and estado <> 'cancelado' do nothing;

  if v_cli_id is not null then
    v_puntos := floor(v_precio / 10);
    update public.clientes set puntos = coalesce(puntos, 0) + v_puntos where id = v_cli_id;
  end if;

  return jsonb_build_object(
    'success', true,
    'pedido_id', v_pedido,
    'total_final', v_precio,
    'consumibles_total', 0,
    'parte_medico', v_parte_m,
    'puntos_ganados', coalesce(v_puntos, 0)
  );
end;
$$;


-- ---------------------------------------------------------------------------
-- 2. Recetas
-- ---------------------------------------------------------------------------
alter table public.recetas_consultorio add column if not exists indicaciones_generales text;
alter table public.recetas_consultorio add column if not exists paciente_peso text;

-- Misma cita = mismo folio. Imprimir primero emite; reimprimir reutiliza el folio.
create or replace function public.empleado_emitir_receta(
  p_session_token uuid,
  p_cita_id       bigint,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor        bigint;
  v_cita         record;
  v_folio        text;
  v_id           bigint;
  v_nombre       text;
  v_cedula       text;
  v_meds         jsonb;
  v_firma_modo   text;
  v_dias         int;
  v_seg_fecha    date;
  v_prev         record;
  v_indic        text;
begin
  v_actor := public.fn_require_empleado(p_session_token);

  select * into v_cita from public.citas where id = p_cita_id;
  if v_cita.id is null then
    return jsonb_build_object('success', false, 'error', 'Cita no encontrada');
  end if;

  v_nombre := nullif(trim(coalesce(p_payload->>'medico_nombre', '')), '');
  v_cedula := nullif(trim(coalesce(p_payload->>'medico_cedula', '')), '');
  if v_nombre is null then
    return jsonb_build_object('success', false, 'error', 'Falta el nombre del médico que prescribe.');
  end if;
  if v_cedula is null then
    return jsonb_build_object('success', false, 'error', 'Falta la cédula profesional (obligatoria en México).');
  end if;

  v_meds := coalesce(p_payload->'medicamentos', '[]'::jsonb);
  if jsonb_typeof(v_meds) <> 'array' or jsonb_array_length(v_meds) < 1 then
    return jsonb_build_object('success', false, 'error', 'Agrega al menos un medicamento.');
  end if;

  if coalesce(trim(coalesce(p_payload->>'diagnostico', v_cita.diagnostico, '')), '') = '' then
    return jsonb_build_object('success', false, 'error', 'Captura el diagnóstico antes de emitir la receta.');
  end if;

  v_firma_modo := case when p_payload->>'firma_modo' = 'digital' then 'digital' else 'fisica' end;
  if v_firma_modo = 'digital' and coalesce(trim(p_payload->>'firma_data_url'), '') = '' then
    return jsonb_build_object('success', false, 'error', 'Falta la firma digital o elige firma física.');
  end if;

  v_dias := nullif(p_payload->>'seguimiento_dias', '')::int;
  if v_dias is not null and v_dias > 0 then
    v_seg_fecha := coalesce(v_cita.fecha, current_date) + v_dias;
  end if;

  v_indic := nullif(trim(coalesce(p_payload->>'indicaciones_generales', '')), '');

  select r.id, r.folio, r.estado into v_prev
  from public.recetas_consultorio r
  where r.id = coalesce(
          v_cita.receta_id,
          (select r2.id from public.recetas_consultorio r2
            where r2.cita_id = p_cita_id and r2.estado <> 'cancelada'
            order by r2.id desc limit 1)
        )
    and r.estado <> 'cancelada';

  if v_prev.id is not null then
    if v_prev.estado = 'surtida' then
      return jsonb_build_object('success', false, 'error',
        'La receta ' || v_prev.folio || ' ya fue surtida y no se puede modificar.');
    end if;

    update public.recetas_consultorio set
      medico_id = nullif(p_payload->>'medico_id', '')::bigint,
      medico_nombre = v_nombre,
      medico_cedula = v_cedula,
      medico_especialidad = nullif(trim(coalesce(p_payload->>'medico_especialidad', '')), ''),
      medico_institucion = nullif(trim(coalesce(p_payload->>'medico_institucion', '')), ''),
      paciente_edad = nullif(trim(coalesce(p_payload->>'paciente_edad', '')), ''),
      paciente_sexo = nullif(trim(coalesce(p_payload->>'paciente_sexo', '')), ''),
      paciente_peso = nullif(trim(coalesce(p_payload->>'paciente_peso', '')), ''),
      diagnostico = coalesce(nullif(trim(p_payload->>'diagnostico'), ''), v_cita.diagnostico),
      notas = nullif(trim(coalesce(p_payload->>'notas', '')), ''),
      alergias_snapshot = nullif(trim(coalesce(p_payload->>'alergias_snapshot', '')), ''),
      medicamentos = v_meds,
      indicaciones_generales = v_indic,
      firma_modo = v_firma_modo,
      firma_data_url = nullif(p_payload->>'firma_data_url', ''),
      estado = 'en_caja',
      seguimiento_dias = v_dias,
      seguimiento_nota = nullif(trim(coalesce(p_payload->>'seguimiento_nota', '')), ''),
      seguimiento_fecha = v_seg_fecha
    where id = v_prev.id;

    update public.citas set
      receta_id = v_prev.id,
      medicamentos_prescritos = v_meds,
      diagnostico = coalesce(nullif(trim(p_payload->>'diagnostico'), ''), diagnostico),
      seguimiento_dias = coalesce(v_dias, seguimiento_dias),
      seguimiento_nota = coalesce(nullif(trim(coalesce(p_payload->>'seguimiento_nota', '')), ''), seguimiento_nota),
      seguimiento_fecha = coalesce(v_seg_fecha, seguimiento_fecha)
    where id = p_cita_id;

    return jsonb_build_object(
      'success', true,
      'receta_id', v_prev.id,
      'folio', v_prev.folio,
      'estado', 'en_caja',
      'reemitida', true,
      'seguimiento_fecha', v_seg_fecha
    );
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
    p_cita_id,
    nullif(p_payload->>'medico_id', '')::bigint,
    v_nombre,
    v_cedula,
    nullif(trim(coalesce(p_payload->>'medico_especialidad', '')), ''),
    nullif(trim(coalesce(p_payload->>'medico_institucion', '')), ''),
    coalesce(v_cita.nombre, p_payload->>'paciente_nombre'),
    coalesce(v_cita.telefono, p_payload->>'paciente_telefono'),
    nullif(trim(coalesce(p_payload->>'paciente_edad', '')), ''),
    nullif(trim(coalesce(p_payload->>'paciente_sexo', '')), ''),
    coalesce(nullif(trim(p_payload->>'diagnostico'), ''), v_cita.diagnostico),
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

  update public.citas set
    receta_id = v_id,
    medicamentos_prescritos = v_meds,
    diagnostico = coalesce(nullif(trim(p_payload->>'diagnostico'), ''), diagnostico),
    seguimiento_dias = coalesce(v_dias, seguimiento_dias),
    seguimiento_nota = coalesce(nullif(trim(coalesce(p_payload->>'seguimiento_nota', '')), ''), seguimiento_nota),
    seguimiento_fecha = coalesce(v_seg_fecha, seguimiento_fecha)
  where id = p_cita_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (
      v_actor,
      (select nombre from public.usuarios where id = v_actor),
      'emitir_receta', 'recetas_consultorio', v_id::text,
      jsonb_build_object('folio', v_folio, 'cita_id', p_cita_id)
    );
  exception when others then null;
  end;

  return jsonb_build_object(
    'success', true,
    'receta_id', v_id,
    'folio', v_folio,
    'estado', 'en_caja',
    'seguimiento_fecha', v_seg_fecha
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Buscador de medicamentos v2
-- ---------------------------------------------------------------------------

-- Grupo de un principio activo: sin acentos, sin concentraciones, componentes
-- ordenados. «Naproxeno» y «naproxeno sódico» siguen siendo grupos distintos.
create or replace function public.fn_grupo_principio_activo(p text)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  s text;
  r text;
begin
  if p is null or btrim(p) = '' then
    return '';
  end if;
  s := public.fn_norm_busqueda(p);
  s := regexp_replace(s, '\yac\.\s*', 'acido ', 'g');
  s := regexp_replace(
         s,
         '\d+([.,]\d+)?\s*((mg|mcg|ug|gr|g|ml|l|ui|meq)\y|%)(\s*/\s*\d*([.,]\d+)?\s*(mg|mcg|gr|g|ml|dl|l)\y)?',
         ' ', 'g');
  s := regexp_replace(s, '\y\d+([.,]\d+)?\y', ' ', 'g');
  s := regexp_replace(s, '\s*(\+|/|,|;|\yy\y)\s*', '/', 'g');
  s := regexp_replace(s, '[^a-z0-9/ ]', ' ', 'g');

  select string_agg(t, ' / ' order by t) into r
  from (
    select distinct regexp_replace(btrim(x), '\s+', ' ', 'g') as t
    from unnest(string_to_array(s, '/')) as x
    where btrim(x) <> ''
  ) q;

  return coalesce(r, '');
end;
$$;

-- Texto del empaque leído de presentacion / nombre. null si no se puede leer.
create or replace function public.fn_contenido_empaque(
  p_presentacion text,
  p_nombre       text,
  p_forma        text default null
)
returns text
language plpgsql
immutable
set search_path = public, pg_temp
as $$
declare
  v_txt   text;
  v_forma text := public.fn_norm_busqueda(coalesce(p_forma, ''));
  m       text[];
  v_n     text;
  v_u     text;
  v_raw   text;
  v_env   text;
  v_unit  text;
begin
  foreach v_txt in array array[
    public.fn_norm_busqueda(coalesce(p_presentacion, '')),
    public.fn_norm_busqueda(coalesce(p_nombre, ''))
  ] loop
    if btrim(v_txt) = '' then
      continue;
    end if;

    m := regexp_match(
      v_txt,
      '(\d+)\s*(tabletas?|tabs?|capsulas?|caps|comprimidos?|grageas?|ampolletas?|ampulas?|sobres?|parches?|supositorios?|ovulos?|perlas?|pastillas?|piezas?|pzas?|unidades?|tiras?)\y'
    );
    if m is not null then
      v_n := m[1];
      v_raw := m[2];
      v_u := case
        when v_raw like 'tab%' then 'tabletas'
        when v_raw like 'caps%' then 'cápsulas'
        when v_raw like 'comprim%' then 'comprimidos'
        when v_raw like 'grage%' then 'grageas'
        when v_raw like 'ampoll%' or v_raw like 'ampul%' then 'ampolletas'
        when v_raw like 'sobre%' then 'sobres'
        when v_raw like 'parche%' then 'parches'
        when v_raw like 'supos%' then 'supositorios'
        when v_raw like 'ovul%' then 'óvulos'
        when v_raw like 'perla%' then 'perlas'
        when v_raw like 'pastilla%' then 'pastillas'
        when v_raw like 'tira%' then 'tiras'
        else 'piezas'
      end;
      if v_n = '1' then
        v_u := regexp_replace(v_u, 's$', '');
      end if;
      return 'Caja con ' || v_n || ' ' || v_u;
    end if;

    m := regexp_match(v_txt, '\yc/\s*(\d+)\y');
    if m is not null then
      v_n := m[1];
      v_u := case
        when v_forma like 'tablet%' then 'tabletas'
        when v_forma like 'capsul%' then 'cápsulas'
        when v_forma like 'comprim%' then 'comprimidos'
        when v_forma like 'ampoll%' or v_forma like 'inyect%' then 'ampolletas'
        else 'piezas'
      end;
      if v_n = '1' then
        v_u := regexp_replace(v_u, 's$', '');
      end if;
      return 'Caja con ' || v_n || ' ' || v_u;
    end if;
  end loop;

  -- Líquidos y semisólidos: volumen o peso del envase.
  foreach v_txt in array array[
    public.fn_norm_busqueda(coalesce(p_presentacion, '')),
    public.fn_norm_busqueda(coalesce(p_nombre, ''))
  ] loop
    if btrim(v_txt) = '' then
      continue;
    end if;
    if v_forma ~ '(suspension|jarabe|solucion|gotas|spray|emulsion|locion|shampoo)'
       or v_txt ~ '(suspension|jarabe|solucion|gotas|spray|emulsion|locion|shampoo|frasco|envase|bote)' then
      v_env := 'Frasco';
    elsif v_forma ~ '(crema|gel|pomada|unguento|ungüento)'
          or v_txt ~ '(crema|gel|pomada|unguento|tubo)' then
      v_env := 'Tubo';
    else
      v_env := null;
    end if;
    if v_env is null then
      continue;
    end if;
    m := regexp_match(v_txt, '(?:^|[^/0-9.,])(\d+(?:[.,]\d+)?)\s*(ml|l|g|gr|kg)\y');
    if m is not null then
      v_unit := case m[2] when 'ml' then 'mL' when 'l' then 'L' when 'kg' then 'kg' else 'g' end;
      return v_env || ' ' || replace(m[1], ',', '.') || ' ' || v_unit;
    end if;
  end loop;

  return null;
end;
$$;

-- Misma firma que la v1: p_limit ahora es el máximo de presentaciones POR GRUPO
-- (el frontend viejo pasa 30 y sigue funcionando). Se devuelven hasta 6 grupos.
create or replace function public.empleado_buscar_medicamento_receta(
  p_session_token uuid,
  p_q             text,
  p_limit         int default 12
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tokens text[];
  v_lim    int := greatest(1, least(coalesce(p_limit, 12), 40));
  v_q1     text;
  v_hoy    date := (now() at time zone 'America/Mexico_City')::date;
begin
  perform public.fn_require_empleado(p_session_token);

  select array_agg(t) into v_tokens
  from (
    select regexp_replace(x, '[^a-z0-9]', '', 'g') as t
    from regexp_split_to_table(public.fn_norm_busqueda(p_q), '\s+') as x
  ) s
  where t <> '';

  if v_tokens is null then
    return '[]'::jsonb;
  end if;
  v_q1 := v_tokens[1];

  return coalesce((
    with base as (
      select
        p.id, p.nombre, p.principio_activo, p.concentracion, p.forma_farmaceutica,
        p.presentacion, p.marca, p.precio, p.bajo_pedido, p.controlado,
        p.requiere_receta, p.stock,
        public.fn_grupo_principio_activo(p.principio_activo) as grupo,
        public.fn_norm_busqueda(p.nombre) as nombre_n,
        case
          when public.fn_norm_busqueda(p.nombre) like v_q1 || '%' then 0
          when public.fn_norm_busqueda(p.principio_activo) like v_q1 || '%' then 1
          when public.fn_norm_busqueda(p.marca) like v_q1 || '%' then 2
          else 3
        end as tier
      from public.productos p
      where coalesce(p.activo, true)
        and coalesce(p.tipo, '') <> 'servicio'
        and not exists (
          select 1 from unnest(v_tokens) tk
          where public.fn_norm_busqueda(
                  coalesce(p.nombre, '') || ' ' || coalesce(p.principio_activo, '') || ' ' ||
                  coalesce(p.marca, '') || ' ' || coalesce(p.sku, '')
                ) !~ ('(^|[^a-z0-9])' || tk)
        )
    ),
    con_lotes as (
      select
        b.*,
        lt.n_lotes,
        lt.vigente,
        lt.cad
      from base b
      left join lateral (
        select
          count(*) filter (where coalesce(l.activo, true)) as n_lotes,
          coalesce(sum(l.cantidad_actual) filter (
            where coalesce(l.activo, true)
              and l.cantidad_actual > 0
              and (l.fecha_caducidad is null or l.fecha_caducidad >= v_hoy)
          ), 0) as vigente,
          min(l.fecha_caducidad) filter (
            where coalesce(l.activo, true)
              and l.cantidad_actual > 0
              and l.fecha_caducidad >= v_hoy
          ) as cad
        from public.lotes l
        where l.producto_id = b.id
      ) lt on true
    ),
    calc as (
      select
        c.*,
        case when coalesce(c.n_lotes, 0) = 0 then greatest(coalesce(c.stock, 0), 0)::int
             else c.vigente::int end as existencia_v,
        case when coalesce(c.n_lotes, 0) = 0 then null else c.cad end as cad_v,
        min(c.tier) over (partition by c.grupo) as grp_tier
      from con_lotes c
    ),
    ranked as (
      select
        k.*,
        dense_rank() over (order by k.grp_tier, k.grupo) as grp_rank,
        row_number() over (
          partition by k.grupo
          order by (k.existencia_v > 0) desc, k.cad_v asc nulls last,
                   k.existencia_v desc, k.nombre_n, k.id
        ) as rn
      from calc k
    )
    select jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'nombre', r.nombre,
        'principio_activo', r.principio_activo,
        'grupo', r.grupo,
        'concentracion', r.concentracion,
        'forma_farmaceutica', r.forma_farmaceutica,
        'presentacion', r.presentacion,
        'contenido', public.fn_contenido_empaque(r.presentacion, r.nombre, r.forma_farmaceutica),
        'marca', r.marca,
        'precio', r.precio,
        'existencia', r.existencia_v,
        'existencia_vigente', r.existencia_v,
        'caducidad_proxima', r.cad_v,
        'dias_para_vencer', case when r.cad_v is null then null else (r.cad_v - v_hoy) end,
        'por_vencer', coalesce((r.cad_v - v_hoy) <= 180, false),
        'bajo_pedido', coalesce(r.bajo_pedido, false),
        'controlado', coalesce(r.controlado, false),
        'requiere_receta', coalesce(r.requiere_receta, false)
      )
      order by r.grp_rank, r.rn
    )
    from ranked r
    where r.grp_rank <= 6 and r.rn <= v_lim
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_buscar_medicamento_receta(uuid, text, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. «Citas por cobrar» del POS: pacientes con procedimientos pendientes
-- ---------------------------------------------------------------------------
create or replace function public.empleado_listar_citas_cargos_pendientes(
  p_session_token uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(row_js order by fecha_ord, hora_ord)
    from (
      select
        c.fecha as fecha_ord,
        c.hora as hora_ord,
        jsonb_build_object(
          'cita_id', c.id,
          'nombre', c.nombre,
          'telefono', c.telefono,
          'fecha', c.fecha,
          'hora', c.hora,
          'motivo', c.motivo,
          'cliente', (
            select jsonb_build_object(
                     'id', cl.id, 'nombre', cl.nombre,
                     'telefono', cl.telefono, 'puntos', cl.puntos)
            from public.clientes cl
            where cl.id = coalesce(x.cliente_id, c.cliente_id,
                                   public.fn_cliente_por_telefono(c.telefono, null, false))
          ),
          'total', x.total,
          'cargos', x.cargos
        ) as row_js
      from public.citas c
      join lateral (
        select
          min(g.cliente_id) as cliente_id,
          sum(g.precio) as total,
          jsonb_agg(
            jsonb_build_object(
              'id', g.id,
              'cita_id', g.cita_id,
              'tipo', g.tipo,
              'nombre', g.nombre,
              'precio', g.precio,
              'created_at', g.created_at,
              'fecha_cita', c.fecha
            )
            order by g.created_at
          ) as cargos
        from public.cita_cargos g
        where g.cita_id = c.id
          and g.estado = 'pendiente'
          and g.tipo = 'procedimiento'
        having count(*) > 0
      ) x on true
      where coalesce((c.estado)::text, '') <> 'cancelada'
      order by c.fecha, c.hora
      limit 200
    ) q
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_listar_citas_cargos_pendientes(uuid) to anon, authenticated;

commit;

-- =============================================================================
-- VERIFICACION (solo lectura)
-- =============================================================================
select
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'citas' and column_name = 'notas')
                                                                          as citas_notas,
  (select count(*) from pg_proc where proname in (
     'fn_grupo_principio_activo', 'fn_contenido_empaque',
     'empleado_buscar_medicamento_receta', 'empleado_listar_citas_cargos_pendientes',
     'empleado_emitir_receta', 'cobrar_consulta', 'fn_cliente_por_telefono'))
                                                                          as funciones_ok,
  (select count(*) from (
     select public.fn_digits_mx(telefono) d from public.clientes
      where telefono is not null and length(public.fn_digits_mx(telefono)) = 10
      group by 1 having count(*) > 1) q)                                  as telefonos_duplicados,
  (select count(*) from public.clientes
    where telefono is not null
      and length(regexp_replace(telefono, '\D', '', 'g')) >= 10
      and telefono is distinct from public.fn_telefono_mx_whatsapp(telefono))
                                                                          as telefonos_sin_normalizar,
  public.fn_grupo_principio_activo('Amoxicilina 500 mg + Ác. Clavulánico 125 mg')
                                                                          as prueba_grupo;
