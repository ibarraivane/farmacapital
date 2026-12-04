-- =============================================================================
-- Consultorio: perfil clínico, buscador de receta, cargos de procedimientos,
-- insumos sin cobro, reparto por médico y liquidación semanal
-- 2026-12-04 · FarmaCapital
--
-- Corre Iván en Supabase SQL Editor. Idempotente: se puede volver a correr.
--
-- Qué hace
--   1. medicos: modelo_pago acepta 'salario' | 'porcentaje' | 'fijo'
--      + porcentaje_procedimientos (default 50). admin_upsert_medico lo guarda.
--   2. paciente_ficha (perfil clínico persistente) + RPCs para médico/admin.
--      Copia ALERGIAS/ANTECEDENTES de clientes.notas SIN borrar el original.
--      doctora_completar_consulta deja de sobrescribir clientes.notas.
--   3. cita_cargos (consulta + procedimientos) y medico_liquidaciones.
--      consumibles_consulta pasa a ser «insumos del cargo»: ya no se cobran,
--      se descuentan por FEFO al cerrar la consulta (o al cobrar el cargo).
--   4. POS: fn_venta_pos_con_servicios acepta renglones {cargo_id}. El cargo
--      entra al MISMO ticket (corte, ventas por empleado, gráfica), precio del
--      servidor. create_sale_transaction_secure / empleado_cobrar_venta_pos
--      no se tocan: ya llaman a ese helper.
--   5. cobrar_consulta (firma nueva y firma vieja): ya no suma insumos y el
--      reparto sale del modelo de pago del médico, no del 70/30 fijo.
--   6. empleado_buscar_medicamento_receta: búsqueda en servidor, sin acentos,
--      con existencia real (fn_stock_anaquel).
--   7. Liquidación semanal (lunes a domingo) de lo cobrado.
--   8. Trigger: una receta no puede llevar productos controlados.
--
-- Ver al final el bloque VERIFICACION.
-- =============================================================================

begin;

set local lock_timeout = '5s';

-- ---------------------------------------------------------------------------
-- 0. Helpers internos
-- ---------------------------------------------------------------------------

create or replace function public.fn_norm_busqueda(p text)
returns text
language sql
immutable
as $$
  select translate(lower(coalesce(p, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou');
$$;

create or replace function public.fn_actor_rol(p_actor bigint)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select lower(coalesce(rol, '')) from public.usuarios where id = p_actor;
$$;

create or replace function public.fn_require_medico_o_admin(p_token uuid)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user bigint;
  v_rol  text;
begin
  v_user := public.fn_require_empleado(p_token);
  v_rol := public.fn_actor_rol(v_user);
  if v_rol not in ('admin', 'gerente', 'doctora', 'consultorio', 'medico') then
    raise exception 'Requiere rol médico o admin' using errcode = '42501';
  end if;
  return v_user;
end;
$$;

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
  v_tel text := nullif(trim(coalesce(p_telefono, '')), '');
  v_id  bigint;
begin
  if v_tel is null then
    return null;
  end if;
  select id into v_id from public.clientes where trim(telefono) = v_tel order by id limit 1;
  if v_id is null and p_crear then
    insert into public.clientes (nombre, telefono, puntos)
    values (coalesce(nullif(trim(coalesce(p_nombre, '')), ''), 'Paciente'), v_tel, 0)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

create or replace function public.fn_cliente_de_cita(p_cita_id bigint)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cita record;
  v_cli  bigint;
begin
  select id, cliente_id, telefono, nombre into v_cita from public.citas where id = p_cita_id;
  if v_cita.id is null then
    raise exception 'Cita % no encontrada', p_cita_id;
  end if;
  v_cli := v_cita.cliente_id;
  if v_cli is null then
    v_cli := public.fn_cliente_por_telefono(v_cita.telefono, v_cita.nombre, true);
    if v_cli is not null then
      update public.citas set cliente_id = v_cli where id = p_cita_id;
    end if;
  end if;
  return v_cli;
end;
$$;

-- Médico de respaldo cuando la cita no trae médico: solo si hay uno activo.
create or replace function public.fn_medico_unico_activo()
returns bigint
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ids bigint[];
begin
  select array_agg(id) into v_ids from public.medicos where coalesce(activo, true);
  if v_ids is not null and array_length(v_ids, 1) = 1 then
    return v_ids[1];
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Médicos: salario / porcentaje / fijo + porcentaje de procedimientos
-- ---------------------------------------------------------------------------

alter table public.medicos
  add column if not exists porcentaje_procedimientos numeric not null default 50;

alter table public.procedimientos_medicos
  add column if not exists plantilla_consumibles jsonb default '[]'::jsonb;

-- Hasta hoy la UI llamaba «Sueldo fijo» a 'fijo'. Solo en la primera corrida
-- (antes de existir medicos_modelo_pago_chk) esos médicos pasan a 'salario'.
update public.medicos
set modelo_pago = 'salario'
where modelo_pago = 'fijo'
  and not exists (
    select 1 from pg_constraint
    where conrelid = 'public.medicos'::regclass and conname = 'medicos_modelo_pago_chk'
  );

do $$
declare
  r record;
begin
  for r in
    select conname
    from pg_constraint
    where conrelid = 'public.medicos'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%modelo_pago%'
  loop
    execute format('alter table public.medicos drop constraint %I', r.conname);
  end loop;
end $$;

alter table public.medicos
  add constraint medicos_modelo_pago_chk
  check (modelo_pago is null or modelo_pago in ('salario', 'porcentaje', 'fijo')) not valid;

comment on column public.medicos.modelo_pago is
  'salario: consulta 100% farmacia · porcentaje: % del médico sobre la consulta · fijo: monto_fijo por consulta';
comment on column public.medicos.porcentaje_procedimientos is
  '% de (precio − costo real de insumos) que se lleva el médico por procedimiento. Extra al salario.';

create or replace function public.admin_upsert_medico(
  p_session_token uuid,
  p_id            bigint,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id bigint;
begin
  perform public.fn_require_admin(p_session_token);

  declare
    v_cols text[];
    v_key  text;
    v_set  text[] := array[]::text[];
    v_sql  text;
  begin
    select array_agg(column_name::text) into v_cols
    from information_schema.columns
    where table_schema='public' and table_name='medicos';

    if p_id is null then
      declare
        v_cols_ins text[] := array[]::text[];
        v_vals_ins text[] := array[]::text[];
      begin
        for v_key in select jsonb_object_keys(p_payload) loop
          if v_key = any(v_cols) then
            v_cols_ins := array_append(v_cols_ins, format('%I', v_key));
            v_vals_ins := array_append(v_vals_ins, format('(($1 ->> %L)::text)::%s', v_key,
              case v_key
                when 'monto_fijo' then 'numeric'
                when 'porcentaje' then 'numeric'
                when 'porcentaje_procedimientos' then 'numeric'
                when 'activo'     then 'boolean'
                else 'text'
              end));
          end if;
        end loop;
        v_sql := format('insert into public.medicos(%s) values(%s) returning id',
          array_to_string(v_cols_ins, ', '),
          array_to_string(v_vals_ins, ', '));
        execute v_sql using p_payload into v_id;
      end;
    else
      for v_key in select jsonb_object_keys(p_payload) loop
        if v_key = any(v_cols) then
          v_set := array_append(v_set, format('%I = (($1 ->> %L)::text)::%s', v_key, v_key,
            case v_key
              when 'monto_fijo' then 'numeric'
              when 'porcentaje' then 'numeric'
              when 'porcentaje_procedimientos' then 'numeric'
              when 'activo'     then 'boolean'
              else 'text'
            end));
        end if;
      end loop;
      if array_length(v_set,1) is null then
        raise exception 'No hay campos válidos para actualizar';
      end if;
      v_sql := format('update public.medicos set %s where id = $2', array_to_string(v_set, ', '));
      execute v_sql using p_payload, p_id;
      if not found then raise exception 'Médico % no encontrado', p_id; end if;
      v_id := p_id;
    end if;
  end;

  return jsonb_build_object('success', true, 'id', v_id);
end;
$$;

grant execute on function public.admin_upsert_medico(uuid, bigint, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Perfil clínico del paciente
-- ---------------------------------------------------------------------------

create table if not exists public.paciente_ficha (
  cliente_id       bigint primary key references public.clientes(id) on delete cascade,
  fecha_nacimiento date,
  sexo             text,
  alergias         text,
  antecedentes     text,
  tipo_sangre      text,
  updated_at       timestamptz not null default now(),
  updated_by       bigint
);

comment on table public.paciente_ficha is
  'Perfil clínico persistente. Solo por RPC security definer (médico y admin). clientes.notas ya no se toca.';

alter table public.paciente_ficha enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'paciente_ficha'
      and policyname = 'paciente_ficha_sin_acceso_directo'
  ) then
    create policy paciente_ficha_sin_acceso_directo on public.paciente_ficha
      for all using (false) with check (false);
  end if;
end $$;

revoke all on table public.paciente_ficha from anon, authenticated;

-- Migración: lo que hoy diga ALERGIAS: / ANTECEDENTES: en clientes.notas.
-- No se borra ni se modifica el original.
insert into public.paciente_ficha (cliente_id, alergias, antecedentes, updated_at)
select
  c.id,
  nullif(trim(coalesce(
    (regexp_match(c.notas, 'ALERGIAS:\s*([^|]*)'))[1], ''
  )), ''),
  nullif(trim(coalesce(
    (regexp_match(c.notas, 'ANTECEDENTES:\s*([^|]*)'))[1], ''
  )), ''),
  now()
from public.clientes c
where c.notas ~ '(ALERGIAS|ANTECEDENTES):'
on conflict (cliente_id) do nothing;

create or replace function public.fn_edad_anios(p_nacimiento date)
returns int
language sql
stable
as $$
  select case when p_nacimiento is null then null
              else extract(year from age(current_date, p_nacimiento))::int end;
$$;

create or replace function public.medico_obtener_paciente_ficha(
  p_session_token uuid,
  p_cliente_id    bigint default null,
  p_telefono      text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cli  bigint;
  v_row  record;
  v_nom  text;
  v_tel  text;
begin
  perform public.fn_require_medico_o_admin(p_session_token);

  v_cli := p_cliente_id;
  if v_cli is null then
    v_cli := public.fn_cliente_por_telefono(p_telefono, null, false);
  end if;
  if v_cli is null then
    return jsonb_build_object('existe', false);
  end if;

  select nombre, telefono into v_nom, v_tel from public.clientes where id = v_cli;
  select * into v_row from public.paciente_ficha where cliente_id = v_cli;

  return jsonb_build_object(
    'existe', v_row.cliente_id is not null,
    'cliente_id', v_cli,
    'nombre', v_nom,
    'telefono', v_tel,
    'fecha_nacimiento', v_row.fecha_nacimiento,
    'edad', public.fn_edad_anios(v_row.fecha_nacimiento),
    'sexo', v_row.sexo,
    'alergias', v_row.alergias,
    'antecedentes', v_row.antecedentes,
    'tipo_sangre', v_row.tipo_sangre,
    'updated_at', v_row.updated_at
  );
end;
$$;

-- Guarda el perfil completo (permite vaciar un campo). Crea el cliente si el
-- paciente aún no está registrado.
create or replace function public.medico_guardar_paciente_ficha(
  p_session_token uuid,
  p_cliente_id    bigint,
  p_telefono      text,
  p_nombre        text,
  p_payload       jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_cli   bigint;
  v_nac   date;
begin
  v_actor := public.fn_require_medico_o_admin(p_session_token);

  v_cli := p_cliente_id;
  if v_cli is null then
    v_cli := public.fn_cliente_por_telefono(p_telefono, p_nombre, true);
  end if;
  if v_cli is null then
    raise exception 'No se pudo identificar al paciente (falta teléfono)';
  end if;

  begin
    v_nac := nullif(trim(coalesce(p_payload->>'fecha_nacimiento', '')), '')::date;
  exception when others then
    v_nac := null;
  end;

  insert into public.paciente_ficha (
    cliente_id, fecha_nacimiento, sexo, alergias, antecedentes, tipo_sangre, updated_at, updated_by
  ) values (
    v_cli, v_nac,
    nullif(trim(coalesce(p_payload->>'sexo', '')), ''),
    nullif(trim(coalesce(p_payload->>'alergias', '')), ''),
    nullif(trim(coalesce(p_payload->>'antecedentes', '')), ''),
    nullif(trim(coalesce(p_payload->>'tipo_sangre', '')), ''),
    now(), v_actor
  )
  on conflict (cliente_id) do update set
    fecha_nacimiento = case when p_payload ? 'fecha_nacimiento' then excluded.fecha_nacimiento else public.paciente_ficha.fecha_nacimiento end,
    sexo             = case when p_payload ? 'sexo'             then excluded.sexo             else public.paciente_ficha.sexo end,
    alergias         = case when p_payload ? 'alergias'         then excluded.alergias         else public.paciente_ficha.alergias end,
    antecedentes     = case when p_payload ? 'antecedentes'     then excluded.antecedentes     else public.paciente_ficha.antecedentes end,
    tipo_sangre      = case when p_payload ? 'tipo_sangre'      then excluded.tipo_sangre      else public.paciente_ficha.tipo_sangre end,
    updated_at       = now(),
    updated_by       = v_actor;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
            'guardar_paciente_ficha', 'paciente_ficha', v_cli::text, '{}'::jsonb);
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'cliente_id', v_cli);
end;
$$;

-- Recetas anteriores del paciente (para «Repetir receta» y el expediente).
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
      where trim(coalesce(r.paciente_telefono, '')) = v_tel
        and r.estado <> 'cancelada'
      order by r.created_at desc
      limit greatest(1, least(coalesce(p_limite, 20), 100))
    ) q
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.medico_obtener_paciente_ficha(uuid, bigint, text) to anon, authenticated;
grant execute on function public.medico_guardar_paciente_ficha(uuid, bigint, text, text, jsonb) to anon, authenticated;
grant execute on function public.medico_listar_recetas_paciente(uuid, text, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Cargos, insumos y liquidaciones
-- ---------------------------------------------------------------------------

create table if not exists public.medico_liquidaciones (
  id            bigserial primary key,
  medico_id     bigint not null references public.medicos(id),
  semana_inicio date not null,
  semana_fin    date not null,
  total         numeric not null default 0,
  pagado_at     timestamptz not null default now(),
  pagado_por    bigint,
  metodo        text,
  notas         text
);

create index if not exists medico_liquidaciones_medico_idx
  on public.medico_liquidaciones (medico_id, semana_inicio desc);

create table if not exists public.cita_cargos (
  id               bigserial primary key,
  cita_id          bigint not null references public.citas(id) on delete cascade,
  cliente_id       bigint references public.clientes(id) on delete set null,
  medico_id        bigint references public.medicos(id) on delete set null,
  tipo             text not null check (tipo in ('consulta', 'procedimiento')),
  procedimiento_id bigint references public.procedimientos_medicos(id) on delete set null,
  nombre           text not null,
  precio           numeric not null default 0,
  costo_insumos    numeric not null default 0,
  parte_medico     numeric,
  parte_farmacia   numeric,
  estado           text not null default 'pendiente'
                     check (estado in ('pendiente', 'cobrado', 'cancelado')),
  pedido_id        bigint references public.pedidos(id) on delete set null,
  cobrado_at       timestamptz,
  liquidacion_id   bigint references public.medico_liquidaciones(id) on delete set null,
  created_by       bigint,
  created_at       timestamptz not null default now()
);

create index if not exists cita_cargos_cita_idx on public.cita_cargos (cita_id);
create index if not exists cita_cargos_cliente_pend_idx
  on public.cita_cargos (cliente_id) where estado = 'pendiente';
create index if not exists cita_cargos_liquidar_idx
  on public.cita_cargos (medico_id, cobrado_at) where estado = 'cobrado' and liquidacion_id is null;
create unique index if not exists cita_cargos_una_consulta_uidx
  on public.cita_cargos (cita_id) where tipo = 'consulta' and estado <> 'cancelado';

comment on table public.cita_cargos is
  'Cargos de una cita: la consulta (se cobra en cobrar_consulta) y cada procedimiento (se cobra en el POS). Partes congeladas al cobrar.';

alter table public.consumibles_consulta
  add column if not exists cargo_id       bigint references public.cita_cargos(id) on delete cascade,
  add column if not exists costo_unitario numeric,
  add column if not exists lote_id        bigint,
  add column if not exists descontado_at  timestamptz;

create index if not exists consumibles_consulta_cargo_idx on public.consumibles_consulta (cargo_id);

comment on column public.consumibles_consulta.precio is
  'Ya no se usa para cobrar: los insumos van incluidos en el precio del procedimiento.';

-- Lo que ya existía (citas de prueba) no debe quedar «pendiente de caja».
update public.consumibles_consulta set cobrado = true where coalesce(cobrado, false) = false;

alter table public.cita_cargos enable row level security;
alter table public.medico_liquidaciones enable row level security;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'public'
                 and tablename = 'cita_cargos' and policyname = 'cita_cargos_sin_acceso_directo') then
    create policy cita_cargos_sin_acceso_directo on public.cita_cargos
      for all using (false) with check (false);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'public'
                 and tablename = 'medico_liquidaciones' and policyname = 'medico_liquidaciones_sin_acceso_directo') then
    create policy medico_liquidaciones_sin_acceso_directo on public.medico_liquidaciones
      for all using (false) with check (false);
  end if;
end $$;

revoke all on table public.cita_cargos from anon, authenticated;
revoke all on table public.medico_liquidaciones from anon, authenticated;
grant usage, select on sequence public.cita_cargos_id_seq to authenticated;
grant usage, select on sequence public.medico_liquidaciones_id_seq to authenticated;

-- Producto tipo `servicio` (inactivo) por procedimiento: el renglón del ticket
-- lleva el nombre real («Sutura simple») sin aparecer en el catálogo del POS.
create or replace function public.fn_producto_servicio_procedimiento(p_proc_id bigint, p_nombre text)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sku text := 'SERV-PROC-' || p_proc_id::text;
  v_id  bigint;
begin
  select id into v_id from public.productos where sku = v_sku;
  if v_id is not null then
    return v_id;
  end if;

  insert into public.productos (
    sku, nombre, categoria, subcategoria, tipo, precio, costo,
    stock, stock_minimo, activo, visible_tienda, requiere_receta,
    venta_unidad, bajo_pedido, controlado, descripcion
  ) values (
    v_sku, coalesce(nullif(trim(p_nombre), ''), 'Procedimiento'),
    'Servicios de salud', null, 'servicio', 0, 0,
    0, 0, false, false, false,
    false, false, false,
    'Procedimiento del consultorio. Se cobra solo desde un cargo de la consulta.'
  ) returning id into v_id;

  begin
    delete from public.enriquecimiento_jobs where estado = 'pendiente' and producto_id = v_id;
  exception when others then null;
  end;

  return v_id;
end;
$$;

-- Salida de inventario por FEFO de los insumos de un cargo. Idempotente por
-- renglón (descontado_at). Congela costo_unitario (promedio de los lotes
-- tomados) y suma costo_insumos del cargo mientras siga pendiente.
-- Si no alcanza el stock, lo que falta se costea al costo del producto y no
-- baja de cero: cerrar la consulta nunca se bloquea por inventario.
create or replace function public.fn_cargo_descontar_insumos(p_cargo_id bigint, p_actor bigint)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ins        record;
  v_restante   int;
  v_lote_id    bigint;
  v_disp       numeric;
  v_tomar      int;
  v_costo_lote numeric;
  v_costo_prod numeric;
  v_acum       numeric;
  v_primer     bigint;
  v_total      numeric;
  v_cita       bigint;
begin
  select cita_id into v_cita from public.cita_cargos where id = p_cargo_id;
  if v_cita is null then
    return 0;
  end if;

  for v_ins in
    select * from public.consumibles_consulta
    where cargo_id = p_cargo_id and descontado_at is null and producto_id is not null
    order by id
    for update
  loop
    v_acum := 0;
    v_primer := null;
    select coalesce(costo, 0) into v_costo_prod from public.productos where id = v_ins.producto_id;
    v_costo_prod := coalesce(v_costo_prod, 0);

    perform public.fn_ensure_lote_stock_vendible(v_ins.producto_id);
    v_restante := greatest(coalesce(v_ins.cantidad, 0), 0);

    while v_restante > 0 loop
      v_lote_id := null;
      v_disp := 0;
      select f.lote_id, f.cantidad_disponible into v_lote_id, v_disp
        from public.get_lote_fefo(v_ins.producto_id) f;
      exit when v_lote_id is null or coalesce(v_disp, 0) <= 0;

      v_tomar := least(v_restante, floor(v_disp)::int);
      exit when v_tomar <= 0;

      select coalesce(costo_unitario, v_costo_prod) into v_costo_lote
        from public.lotes where id = v_lote_id;

      update public.lotes
         set cantidad_actual = greatest(0, coalesce(cantidad_actual, 0) - v_tomar),
             activo = case
               when greatest(0, coalesce(cantidad_actual, 0) - v_tomar) <= 0 then false
               else activo
             end
       where id = v_lote_id;

      v_acum := v_acum + v_tomar * coalesce(v_costo_lote, 0);
      v_primer := coalesce(v_primer, v_lote_id);
      v_restante := v_restante - v_tomar;
    end loop;

    v_acum := v_acum + v_restante * v_costo_prod;

    if coalesce(v_ins.cantidad, 0) - v_restante > 0 then
      begin
        insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id, referencia)
        values (v_ins.producto_id, 'consumo_consultorio', v_ins.cantidad - v_restante,
                format('Insumo de consultorio · cargo #%s · cita #%s', p_cargo_id, v_cita),
                p_actor, p_cargo_id::text);
      exception when check_violation then
        insert into public.movimientos_inventario (producto_id, tipo, cantidad, motivo, usuario_id, referencia)
        values (v_ins.producto_id, 'salida', v_ins.cantidad - v_restante,
                format('consumo_consultorio · cargo #%s · cita #%s', p_cargo_id, v_cita),
                p_actor, p_cargo_id::text);
      end;
    end if;

    update public.consumibles_consulta
       set costo_unitario = case when coalesce(cantidad, 0) > 0 then round(v_acum / cantidad, 4) else 0 end,
           lote_id = v_primer,
           descontado_at = now()
     where id = v_ins.id;
  end loop;

  select coalesce(sum(coalesce(cantidad, 0) * coalesce(costo_unitario, 0)), 0)
    into v_total
    from public.consumibles_consulta
   where cargo_id = p_cargo_id and descontado_at is not null;

  update public.cita_cargos
     set costo_insumos = round(v_total, 2)
   where id = p_cargo_id and estado = 'pendiente';

  return round(v_total, 2);
end;
$$;

-- Crea el cargo de un procedimiento con el precio del servidor y aplica la
-- plantilla de insumos del procedimiento.
create or replace function public.fn_crear_cargo_procedimiento(
  p_cita_id   bigint,
  p_proc_id   bigint,
  p_medico_id bigint,
  p_actor     bigint
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cita   record;
  v_proc   record;
  v_cli    bigint;
  v_medico bigint;
  v_precio numeric;
  v_cargo  bigint;
  v_item   jsonb;
  v_pid    bigint;
  v_cant   int;
  v_nom    text;
begin
  select id, estado, medico_id into v_cita from public.citas where id = p_cita_id for update;
  if v_cita.id is null then
    raise exception 'Cita % no encontrada', p_cita_id;
  end if;
  if lower(coalesce(v_cita.estado::text, '')) in ('cancelada', 'no_asistio') then
    raise exception 'La cita está cancelada o no se presentó';
  end if;

  select id, nombre, precio, plantilla_consumibles, coalesce(activo, true) as activo
    into v_proc from public.procedimientos_medicos where id = p_proc_id;
  if v_proc.id is null then
    raise exception 'Procedimiento % no encontrado', p_proc_id;
  end if;
  if not v_proc.activo then
    raise exception 'El procedimiento % está desactivado', v_proc.nombre;
  end if;

  v_precio := public.peso_publico(coalesce(v_proc.precio, 0));
  if v_precio <= 0 then
    raise exception 'El procedimiento % no tiene precio', v_proc.nombre;
  end if;

  v_cli := public.fn_cliente_de_cita(p_cita_id);
  v_medico := coalesce(p_medico_id, v_cita.medico_id, public.fn_medico_unico_activo());

  insert into public.cita_cargos (
    cita_id, cliente_id, medico_id, tipo, procedimiento_id, nombre, precio, estado, created_by
  ) values (
    p_cita_id, v_cli, v_medico, 'procedimiento', p_proc_id, v_proc.nombre, v_precio, 'pendiente', p_actor
  ) returning id into v_cargo;

  if jsonb_typeof(coalesce(v_proc.plantilla_consumibles, '[]'::jsonb)) = 'array' then
    for v_item in select value from jsonb_array_elements(coalesce(v_proc.plantilla_consumibles, '[]'::jsonb))
    loop
      v_pid := nullif(v_item->>'producto_id', '')::bigint;
      v_cant := greatest(coalesce(nullif(v_item->>'cantidad', '')::int, 1), 1);
      select nombre into v_nom from public.productos where id = v_pid;
      if v_nom is null then
        continue;
      end if;
      insert into public.consumibles_consulta (cita_id, producto_id, nombre, cantidad, precio, cobrado, cargo_id)
      values (p_cita_id, v_pid, v_nom, v_cant, 0, true, v_cargo);
    end loop;
  end if;

  return v_cargo;
end;
$$;

-- Congela partes y marca el cargo cobrado (lo llama el POS al cobrar).
create or replace function public.fn_cargo_cobrar(p_cargo_id bigint, p_pedido_id bigint, p_actor bigint)
returns numeric
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cargo   record;
  v_costo   numeric;
  v_medico  bigint;
  v_pct     numeric;
  v_parte   numeric := 0;
begin
  select * into v_cargo from public.cita_cargos where id = p_cargo_id for update;
  if v_cargo.id is null or v_cargo.estado <> 'pendiente' then
    raise exception 'El cargo % ya no está pendiente', p_cargo_id;
  end if;

  v_costo := public.fn_cargo_descontar_insumos(p_cargo_id, p_actor);

  v_medico := coalesce(
    v_cargo.medico_id,
    (select medico_id from public.citas where id = v_cargo.cita_id),
    public.fn_medico_unico_activo()
  );
  if v_medico is not null then
    select coalesce(porcentaje_procedimientos, 50) into v_pct from public.medicos where id = v_medico;
    v_parte := greatest(0, round((v_cargo.precio - v_costo) * coalesce(v_pct, 50) / 100, 2));
  end if;

  update public.cita_cargos set
    estado = 'cobrado',
    pedido_id = p_pedido_id,
    cobrado_at = now(),
    medico_id = v_medico,
    costo_insumos = v_costo,
    parte_medico = v_parte,
    parte_farmacia = round(v_cargo.precio - v_parte, 2)
  where id = p_cargo_id;

  return v_costo;
end;
$$;

revoke all on function public.fn_producto_servicio_procedimiento(bigint, text) from public, anon, authenticated;
revoke all on function public.fn_cargo_descontar_insumos(bigint, bigint) from public, anon, authenticated;
revoke all on function public.fn_crear_cargo_procedimiento(bigint, bigint, bigint, bigint) from public, anon, authenticated;
revoke all on function public.fn_cargo_cobrar(bigint, bigint, bigint) from public, anon, authenticated;
revoke all on function public.fn_cliente_por_telefono(text, text, boolean) from public, anon, authenticated;
revoke all on function public.fn_cliente_de_cita(bigint) from public, anon, authenticated;
revoke all on function public.fn_medico_unico_activo() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3b. RPCs de cargos (doctora / mostrador)
-- ---------------------------------------------------------------------------

create or replace function public.doctora_agregar_procedimiento_cita(
  p_session_token  uuid,
  p_cita_id        bigint,
  p_procedimiento_id bigint,
  p_medico_id      bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_cargo bigint;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  v_cargo := public.fn_crear_cargo_procedimiento(p_cita_id, p_procedimiento_id, p_medico_id, v_actor);

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
            'agregar_cargo_procedimiento', 'cita_cargos', v_cargo::text,
            jsonb_build_object('cita_id', p_cita_id, 'procedimiento_id', p_procedimiento_id));
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'cargo_id', v_cargo);
end;
$$;

create or replace function public.doctora_quitar_procedimiento_cita(
  p_session_token uuid,
  p_cargo_id      bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_cargo record;
  v_rol   text;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  v_rol := public.fn_actor_rol(v_actor);

  select * into v_cargo from public.cita_cargos where id = p_cargo_id for update;
  if v_cargo.id is null or v_cargo.tipo <> 'procedimiento' then
    raise exception 'Cargo % no encontrado', p_cargo_id;
  end if;
  if v_cargo.estado <> 'pendiente' then
    raise exception 'Solo se puede quitar un cargo pendiente';
  end if;
  if exists (select 1 from public.consumibles_consulta
             where cargo_id = p_cargo_id and descontado_at is not null)
     and v_rol not in ('admin', 'gerente') then
    raise exception 'Los insumos ya se descontaron del inventario; pide a un administrador cancelar el cargo';
  end if;

  delete from public.consumibles_consulta where cargo_id = p_cargo_id and descontado_at is null;
  update public.cita_cargos set estado = 'cancelado' where id = p_cargo_id;

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.doctora_ajustar_insumo_cargo(
  p_session_token uuid,
  p_insumo_id     bigint,
  p_cantidad      int
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ins   record;
  v_estado text;
begin
  perform public.fn_require_empleado(p_session_token);

  select * into v_ins from public.consumibles_consulta where id = p_insumo_id for update;
  if v_ins.id is null or v_ins.cargo_id is null then
    raise exception 'Insumo % no encontrado', p_insumo_id;
  end if;
  select estado into v_estado from public.cita_cargos where id = v_ins.cargo_id;
  if v_estado <> 'pendiente' then
    raise exception 'El cargo ya no está pendiente';
  end if;
  if v_ins.descontado_at is not null then
    raise exception 'La consulta ya se cerró y el insumo se descontó del inventario';
  end if;

  if coalesce(p_cantidad, 0) <= 0 then
    delete from public.consumibles_consulta where id = p_insumo_id;
  else
    update public.consumibles_consulta set cantidad = p_cantidad where id = p_insumo_id;
  end if;
  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.doctora_agregar_insumo_cargo(
  p_session_token uuid,
  p_cargo_id      bigint,
  p_producto_id   bigint,
  p_cantidad      int default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cargo record;
  v_nom   text;
  v_id    bigint;
begin
  perform public.fn_require_empleado(p_session_token);
  if coalesce(p_cantidad, 0) <= 0 then
    raise exception 'cantidad debe ser > 0';
  end if;

  select * into v_cargo from public.cita_cargos where id = p_cargo_id for update;
  if v_cargo.id is null or v_cargo.tipo <> 'procedimiento' or v_cargo.estado <> 'pendiente' then
    raise exception 'El cargo no admite más insumos';
  end if;
  select nombre into v_nom from public.productos where id = p_producto_id;
  if v_nom is null then
    raise exception 'Producto % no encontrado', p_producto_id;
  end if;

  select id into v_id from public.consumibles_consulta
   where cargo_id = p_cargo_id and producto_id = p_producto_id and descontado_at is null limit 1;
  if v_id is not null then
    update public.consumibles_consulta set cantidad = cantidad + p_cantidad where id = v_id;
  else
    insert into public.consumibles_consulta (cita_id, producto_id, nombre, cantidad, precio, cobrado, cargo_id)
    values (v_cargo.cita_id, p_producto_id, v_nom, p_cantidad, 0, true, p_cargo_id)
    returning id into v_id;
  end if;
  return jsonb_build_object('success', true, 'insumo_id', v_id);
end;
$$;

-- Cargos de una cita con sus insumos. Costos y reparto solo para médico/admin.
create or replace function public.empleado_listar_cargos_cita(
  p_session_token uuid,
  p_cita_id       bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_ve    boolean;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  v_ve := public.fn_actor_rol(v_actor) in ('admin', 'gerente', 'doctora', 'consultorio', 'medico');

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', g.id,
        'tipo', g.tipo,
        'procedimiento_id', g.procedimiento_id,
        'nombre', g.nombre,
        'precio', g.precio,
        'estado', g.estado,
        'pedido_id', g.pedido_id,
        'cobrado_at', g.cobrado_at,
        'costo_insumos', case when v_ve then g.costo_insumos end,
        'parte_medico', case when v_ve then g.parte_medico end,
        'parte_farmacia', case when v_ve then g.parte_farmacia end,
        'insumos', coalesce((
          select jsonb_agg(jsonb_build_object(
                   'id', i.id, 'producto_id', i.producto_id, 'nombre', i.nombre,
                   'cantidad', i.cantidad, 'descontado', i.descontado_at is not null
                 ) order by i.id)
          from public.consumibles_consulta i where i.cargo_id = g.id
        ), '[]'::jsonb)
      )
      order by g.id
    )
    from public.cita_cargos g
    where g.cita_id = p_cita_id and g.estado <> 'cancelado'
  ), '[]'::jsonb);
end;
$$;

-- POS: lo que el paciente debe del consultorio.
create or replace function public.empleado_listar_cargos_pendientes_cliente(
  p_session_token uuid,
  p_cliente_id    bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(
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
    )
    from public.cita_cargos g
    left join public.citas c on c.id = g.cita_id
    where g.cliente_id = p_cliente_id
      and g.estado = 'pendiente'
      and g.tipo = 'procedimiento'
  ), '[]'::jsonb);
end;
$$;

-- Mostrador: «solo procedimiento» (retiro de puntos, inyección con receta...).
-- La cita no genera cobro de consulta; el cargo del procedimiento queda pendiente.
create or replace function public.empleado_crear_cita_solo_procedimiento(
  p_session_token    uuid,
  p_nombre           text,
  p_telefono         text,
  p_fecha            date,
  p_hora             text,
  p_procedimiento_id bigint,
  p_medico_id        bigint default null,
  p_notas            text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_cita  bigint;
  v_cli   bigint;
  v_cargo bigint;
  v_nom   text;
begin
  v_actor := public.fn_require_empleado(p_session_token);

  if p_nombre is null or length(trim(p_nombre)) = 0 then raise exception 'Nombre requerido'; end if;
  if p_telefono is null or length(trim(p_telefono)) = 0 then raise exception 'Teléfono requerido'; end if;
  if p_fecha is null then raise exception 'Fecha requerida'; end if;

  select nombre into v_nom from public.procedimientos_medicos where id = p_procedimiento_id;
  if v_nom is null then
    raise exception 'Procedimiento % no encontrado', p_procedimiento_id;
  end if;

  v_cli := public.fn_cliente_por_telefono(p_telefono, p_nombre, true);

  insert into public.citas (
    nombre, telefono, fecha, hora, motivo, medico_id, notas, estado,
    canal, cliente_id, pago_estado, precio_consulta_cobrado
  ) values (
    trim(p_nombre), trim(p_telefono), p_fecha, p_hora,
    'Solo procedimiento: ' || v_nom, p_medico_id, p_notas, 'agendada',
    'mostrador', v_cli, 'pagada', 0
  ) returning id into v_cita;

  v_cargo := public.fn_crear_cargo_procedimiento(v_cita, p_procedimiento_id, p_medico_id, v_actor);

  return jsonb_build_object('success', true, 'cita_id', v_cita, 'cargo_id', v_cargo);
end;
$$;

-- Plantilla de insumos de un procedimiento (producto + cantidad).
create or replace function public.admin_guardar_plantilla_procedimiento(
  p_session_token uuid,
  p_id            bigint,
  p_plantilla     jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item  jsonb;
  v_out   jsonb := '[]'::jsonb;
  v_pid   bigint;
  v_cant  int;
begin
  perform public.fn_require_admin(p_session_token);
  if jsonb_typeof(coalesce(p_plantilla, '[]'::jsonb)) <> 'array' then
    raise exception 'La plantilla debe ser una lista';
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_plantilla, '[]'::jsonb))
  loop
    v_pid := nullif(v_item->>'producto_id', '')::bigint;
    v_cant := coalesce(nullif(v_item->>'cantidad', '')::int, 1);
    if v_pid is null or v_cant <= 0 then
      continue;
    end if;
    if not exists (select 1 from public.productos where id = v_pid) then
      raise exception 'Producto % no existe', v_pid;
    end if;
    v_out := v_out || jsonb_build_array(jsonb_build_object('producto_id', v_pid, 'cantidad', v_cant));
  end loop;

  update public.procedimientos_medicos set plantilla_consumibles = v_out where id = p_id;
  if not found then
    raise exception 'Procedimiento % no encontrado', p_id;
  end if;
  return jsonb_build_object('success', true, 'plantilla', v_out);
end;
$$;

grant execute on function public.doctora_agregar_procedimiento_cita(uuid, bigint, bigint, bigint) to anon, authenticated;
grant execute on function public.doctora_quitar_procedimiento_cita(uuid, bigint) to anon, authenticated;
grant execute on function public.doctora_ajustar_insumo_cargo(uuid, bigint, int) to anon, authenticated;
grant execute on function public.doctora_agregar_insumo_cargo(uuid, bigint, bigint, int) to anon, authenticated;
grant execute on function public.empleado_listar_cargos_cita(uuid, bigint) to anon, authenticated;
grant execute on function public.empleado_listar_cargos_pendientes_cliente(uuid, bigint) to anon, authenticated;
grant execute on function public.empleado_crear_cita_solo_procedimiento(uuid, text, text, date, text, bigint, bigint, text) to anon, authenticated;
grant execute on function public.admin_guardar_plantilla_procedimiento(uuid, bigint, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. POS: el cargo entra al mismo ticket que los productos
--    (fn_venta_pos_con_servicios de 20261008 + renglones {cargo_id})
-- ---------------------------------------------------------------------------

create or replace function public.fn_venta_pos_con_servicios(
  p_user_id bigint,
  p_metodo_pago text,
  p_total numeric,
  p_cart_items jsonb,
  p_cliente_id bigint default null,
  p_tipo text default 'pos',
  p_tipo_entrega text default null,
  p_direccion text default null
)
returns table(pedido_id bigint, success boolean)
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_item jsonb;
  v_pid bigint;
  v_qty integer;
  v_modo text;
  v_tipo text;
  v_prod jsonb := '[]'::jsonb;
  v_serv jsonb := '[]'::jsonb;
  v_carg jsonb := '[]'::jsonb;
  v_serv_total numeric := 0;
  v_cargo_total numeric := 0;
  v_precio numeric;
  v_costo numeric;
  v_activo boolean;
  v_nombre text;
  v_pedido_id bigint;
  v_ok boolean;
  v_item_id bigint;
  v_flag_prev text;
  v_cid bigint;
  v_cargo record;
  v_sp bigint;
  v_vistos bigint[] := array[]::bigint[];
  v_nombres text[] := array[]::text[];
begin
  if p_cart_items is null or jsonb_typeof(p_cart_items) <> 'array'
     or jsonb_array_length(p_cart_items) = 0 then
    raise exception 'cart_items debe ser un arreglo no vacio';
  end if;

  for v_item in select value from jsonb_array_elements(p_cart_items)
  loop
    if nullif(v_item->>'cargo_id', '') is not null then
      v_carg := v_carg || jsonb_build_array(v_item);
      continue;
    end if;
    v_pid := nullif(coalesce(
      v_item->>'producto_id', v_item->>'product_id', v_item->>'id'
    ), '')::bigint;
    v_tipo := null;
    if v_pid is not null then
      select p.tipo into v_tipo from public.productos p where p.id = v_pid;
    end if;
    if coalesce(v_tipo, '') = 'servicio' then
      v_serv := v_serv || jsonb_build_array(v_item);
    else
      v_prod := v_prod || jsonb_build_array(v_item);
    end if;
  end loop;

  if jsonb_array_length(v_serv) = 0 and jsonb_array_length(v_carg) = 0 then
    return query
    select * from public.create_sale_transaction_v2(
      p_user_id, p_metodo_pago, p_total, p_cart_items,
      p_cliente_id, p_tipo, p_tipo_entrega, p_direccion
    );
    return;
  end if;

  if coalesce(p_tipo, '') <> 'pos' then
    raise exception 'Los servicios de salud solo se cobran en mostrador (POS)';
  end if;
  if p_user_id is null then raise exception 'user_id es requerido'; end if;
  if p_metodo_pago is null or btrim(p_metodo_pago) = '' then
    raise exception 'metodo_pago es requerido';
  end if;
  if p_total is null or p_total < 0 then raise exception 'total invalido'; end if;

  for v_item in select value from jsonb_array_elements(v_serv)
  loop
    v_pid := nullif(coalesce(
      v_item->>'producto_id', v_item->>'product_id', v_item->>'id'
    ), '')::bigint;
    v_qty := nullif(coalesce(v_item->>'cantidad', v_item->>'qty'), '')::integer;
    v_modo := lower(coalesce(v_item->>'modo_venta', 'caja'));

    select public.peso_publico(coalesce(p.precio, 0)), coalesce(p.activo, true), p.nombre
      into v_precio, v_activo, v_nombre
      from public.productos p
     where p.id = v_pid;

    if v_qty is null or v_qty <= 0 then
      raise exception 'cantidad invalida para servicio %', v_nombre;
    end if;
    if v_modo <> 'caja' then
      raise exception 'El servicio % no se vende por unidad ni por blister', v_nombre;
    end if;
    if not v_activo then
      raise exception 'El servicio % está desactivado', v_nombre;
    end if;
    if coalesce(v_precio, 0) <= 0 then
      raise exception 'El servicio % no tiene precio', v_nombre;
    end if;

    v_serv_total := v_serv_total + v_precio * v_qty;
  end loop;

  -- Cargos del consultorio: precio y dueño validados en servidor.
  for v_item in select value from jsonb_array_elements(v_carg)
  loop
    v_cid := (v_item->>'cargo_id')::bigint;
    if v_cid = any(v_vistos) then
      raise exception 'El cargo % viene repetido en el ticket', v_cid;
    end if;
    v_vistos := array_append(v_vistos, v_cid);

    select * into v_cargo from public.cita_cargos where id = v_cid for update;
    if v_cargo.id is null or v_cargo.tipo <> 'procedimiento' then
      raise exception 'Cargo % no encontrado', v_cid;
    end if;
    if v_cargo.estado <> 'pendiente' then
      raise exception 'El cargo "%" ya no está pendiente', v_cargo.nombre;
    end if;
    if p_cliente_id is null or v_cargo.cliente_id is distinct from p_cliente_id then
      raise exception 'El cargo "%" es de otro paciente: identifica al paciente en el POS', v_cargo.nombre;
    end if;
    if coalesce(v_cargo.precio, 0) <= 0 then
      raise exception 'El cargo "%" no tiene precio', v_cargo.nombre;
    end if;

    v_cargo_total := v_cargo_total + v_cargo.precio;
    v_nombres := array_append(v_nombres, v_cargo.nombre);
  end loop;

  if jsonb_array_length(v_prod) > 0 then
    select t.pedido_id, t.success
      into v_pedido_id, v_ok
      from public.create_sale_transaction_v2(
        p_user_id, p_metodo_pago, round(p_total - v_serv_total - v_cargo_total, 2), v_prod,
        p_cliente_id, p_tipo, p_tipo_entrega, p_direccion
      ) t;
    if not coalesce(v_ok, false) or v_pedido_id is null then
      raise exception 'No se pudo crear la venta';
    end if;
  else
    if round(p_total, 2) <> round(v_serv_total + v_cargo_total, 2) then
      raise exception 'Total mismatch detected (esperado %, recibido %)',
        round(v_serv_total + v_cargo_total, 2), round(p_total, 2);
    end if;
    insert into public.pedidos (
      cliente_id, total, estado, tipo, tipo_entrega, metodo_pago, atendido_por, notas
    ) values (
      p_cliente_id, round(p_total, 2), 'completado', 'tienda_fisica',
      p_tipo_entrega, p_metodo_pago, p_user_id, null
    ) returning id into v_pedido_id;
  end if;

  v_flag_prev := coalesce(current_setting('app.fc_consumo_manual', true), '');
  perform set_config('app.fc_consumo_manual', '1', true);

  for v_item in select value from jsonb_array_elements(v_serv)
  loop
    v_pid := nullif(coalesce(
      v_item->>'producto_id', v_item->>'product_id', v_item->>'id'
    ), '')::bigint;
    v_qty := nullif(coalesce(v_item->>'cantidad', v_item->>'qty'), '')::integer;

    select public.peso_publico(coalesce(p.precio, 0)), greatest(coalesce(p.costo, 0), 0)
      into v_precio, v_costo
      from public.productos p
     where p.id = v_pid;

    insert into public.pedido_items (
      pedido_id, producto_id, cantidad, precio_unitario, lote_id
    ) values (
      v_pedido_id, v_pid, v_qty, v_precio, null
    ) returning id into v_item_id;

    insert into public.pedido_item_consumos (
      pedido_item_id, lote_id, modo, cantidad, costo_unitario, costo_origen
    ) values (
      v_item_id, null, 'caja', v_qty, v_costo, 'servicio'
    );
  end loop;

  -- Renglón del procedimiento: sin lote ni stock; el costo es el de los insumos
  -- (se descuentan del inventario aquí si la consulta aún no se había cerrado).
  for v_item in select value from jsonb_array_elements(v_carg)
  loop
    v_cid := (v_item->>'cargo_id')::bigint;
    select * into v_cargo from public.cita_cargos where id = v_cid;

    v_sp := public.fn_producto_servicio_procedimiento(v_cargo.procedimiento_id, v_cargo.nombre);
    v_costo := public.fn_cargo_cobrar(v_cid, v_pedido_id, p_user_id);

    insert into public.pedido_items (
      pedido_id, producto_id, cantidad, precio_unitario, lote_id
    ) values (
      v_pedido_id, v_sp, 1, v_cargo.precio, null
    ) returning id into v_item_id;

    insert into public.pedido_item_consumos (
      pedido_item_id, lote_id, modo, cantidad, costo_unitario, costo_origen
    ) values (
      v_item_id, null, 'caja', 1, v_costo, 'servicio'
    );
  end loop;

  perform set_config('app.fc_consumo_manual', v_flag_prev, true);

  update public.pedidos set total = round(p_total, 2) where id = v_pedido_id;

  if array_length(v_nombres, 1) > 0 then
    update public.pedidos
       set notas = btrim(coalesce(notas, '') || ' Consultorio: ' || array_to_string(v_nombres, ', '))
     where id = v_pedido_id;
  end if;

  return query select v_pedido_id, true;
end;
$function$;

revoke all on function public.fn_venta_pos_con_servicios(bigint, text, numeric, jsonb, bigint, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Cobro de la consulta (firma nueva + firma vieja)
--    Reparto desde el modelo de pago del médico; los insumos ya no se cobran.
-- ---------------------------------------------------------------------------

create or replace function public.fn_reparto_consulta(p_medico_id bigint, p_precio numeric)
returns numeric
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_m record;
begin
  if p_medico_id is null or coalesce(p_precio, 0) <= 0 then
    return 0;
  end if;
  select modelo_pago, porcentaje, monto_fijo into v_m from public.medicos where id = p_medico_id;
  if not found then
    return 0;
  end if;
  if coalesce(v_m.modelo_pago, 'porcentaje') = 'salario' then
    return 0;
  elsif v_m.modelo_pago = 'fijo' then
    return round(least(greatest(coalesce(v_m.monto_fijo, 0), 0), p_precio), 2);
  end if;
  return round(p_precio * least(greatest(coalesce(v_m.porcentaje, 70), 0), 100) / 100, 2);
end;
$$;

revoke all on function public.fn_reparto_consulta(bigint, numeric) from public, anon, authenticated;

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

  select id into v_cli_id from public.clientes where telefono = v_cita.telefono limit 1;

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

create or replace function public.cobrar_consulta(
  p_cita_id       bigint,
  p_cliente_id    bigint,
  p_metodo_pago   text,
  p_session_token uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg numeric;
begin
  begin
    select nullif(trim(valor), '')::numeric into v_cfg
      from public.configuracion where clave = 'precio_consulta' limit 1;
  exception when others then
    v_cfg := null;
  end;
  return public.cobrar_consulta(
    p_session_token    => p_session_token,
    p_cita_id          => p_cita_id,
    p_metodo_pago      => p_metodo_pago,
    p_precio_consulta  => coalesce(v_cfg, 80),
    p_ya_pago_consulta => false,
    p_parte_doctor     => 0,
    p_parte_farmacia   => 0
  );
end;
$$;

grant execute on function public.cobrar_consulta(uuid, bigint, text, numeric, boolean, numeric, numeric) to anon, authenticated;
grant execute on function public.cobrar_consulta(bigint, bigint, text, uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5b. Médico de la cita (la doctora lo elige en la ficha)
-- ---------------------------------------------------------------------------

create or replace function public.doctora_asignar_medico_cita(
  p_session_token uuid,
  p_cita_id       bigint,
  p_medico_id     bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_empleado(p_session_token);
  if not exists (select 1 from public.medicos where id = p_medico_id) then
    raise exception 'Médico % no encontrado', p_medico_id;
  end if;
  update public.citas set medico_id = coalesce(medico_id, p_medico_id) where id = p_cita_id;
  update public.cita_cargos set medico_id = p_medico_id
   where cita_id = p_cita_id and estado = 'pendiente' and medico_id is null;
  return jsonb_build_object('success', true);
end;
$$;

grant execute on function public.doctora_asignar_medico_cita(uuid, bigint, bigint) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. doctora_completar_consulta: perfil clínico en paciente_ficha
--    (ya no sobrescribe clientes.notas) + insumos FEFO al cerrar
-- ---------------------------------------------------------------------------

create or replace function public.doctora_completar_consulta(
  p_session_token    uuid,
  p_cita_id          bigint,
  p_diagnostico      text,
  p_medicamentos     jsonb   default '[]'::jsonb,
  p_procedimientos   jsonb   default '[]'::jsonb,
  p_notas_medico     text    default null,
  p_alergias         text    default null,
  p_antecedentes     text    default null,
  p_consumibles      jsonb   default '[]'::jsonb,
  p_signos_vitales   jsonb   default null,
  p_expediente       jsonb   default null,
  p_receta_surtido   text    default null,
  p_completar        boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor       bigint;
  v_cita        record;
  v_fin_iso     timestamptz := now();
  v_dur_sec     int;
  v_cli         bigint;
  v_nac         date;
  v_cargo       record;
begin
  v_actor := public.fn_require_empleado(p_session_token);

  if p_completar and coalesce(trim(p_diagnostico), '') = '' then
    raise exception 'El diagnóstico es obligatorio para terminar la consulta';
  end if;

  select id, telefono, confirmada_inicio_at into v_cita
  from public.citas where id = p_cita_id;

  if v_cita.id is null then
    raise exception 'Cita % no encontrada', p_cita_id;
  end if;

  if v_cita.confirmada_inicio_at is not null then
    v_dur_sec := greatest(0, extract(epoch from (v_fin_iso - v_cita.confirmada_inicio_at))::int);
  end if;

  update public.citas set
    estado                    = case when p_completar then 'completada' else estado end,
    diagnostico               = coalesce(nullif(trim(p_diagnostico),''), diagnostico),
    medicamentos_prescritos   = case when jsonb_typeof(p_medicamentos)='array' and jsonb_array_length(p_medicamentos) > 0
                                       then p_medicamentos else medicamentos_prescritos end,
    procedimientos_realizados = case when jsonb_typeof(p_procedimientos)='array' and jsonb_array_length(p_procedimientos) > 0
                                       then p_procedimientos else procedimientos_realizados end,
    notas_medico              = coalesce(nullif(trim(coalesce(p_notas_medico,'')),''), notas_medico),
    signos_vitales            = coalesce(p_signos_vitales, signos_vitales),
    expediente_json           = coalesce(p_expediente, expediente_json),
    receta_surtido_en         = coalesce(nullif(p_receta_surtido,''), receta_surtido_en),
    consulta_fin_at           = case when p_completar then v_fin_iso else consulta_fin_at end,
    duracion_consulta_segundos= case when p_completar then v_dur_sec else duracion_consulta_segundos end
  where id = p_cita_id;

  if coalesce(trim(p_alergias), '') <> ''
     or coalesce(trim(p_antecedentes), '') <> ''
     or coalesce(trim(p_expediente->>'sexo'), '') <> '' then
    v_cli := public.fn_cliente_de_cita(p_cita_id);
    if v_cli is not null then
      begin
        v_nac := nullif(trim(coalesce(p_expediente->>'fecha_nacimiento', '')), '')::date;
      exception when others then
        v_nac := null;
      end;
      insert into public.paciente_ficha (cliente_id, fecha_nacimiento, sexo, alergias, antecedentes, updated_at, updated_by)
      values (
        v_cli, v_nac,
        nullif(trim(coalesce(p_expediente->>'sexo', '')), ''),
        nullif(trim(coalesce(p_alergias, '')), ''),
        nullif(trim(coalesce(p_antecedentes, '')), ''),
        now(), v_actor
      )
      on conflict (cliente_id) do update set
        fecha_nacimiento = coalesce(excluded.fecha_nacimiento, public.paciente_ficha.fecha_nacimiento),
        sexo             = coalesce(excluded.sexo, public.paciente_ficha.sexo),
        alergias         = coalesce(excluded.alergias, public.paciente_ficha.alergias),
        antecedentes     = coalesce(excluded.antecedentes, public.paciente_ficha.antecedentes),
        updated_at       = now(),
        updated_by       = v_actor;
    end if;
  end if;

  -- p_consumibles se conserva en la firma por compatibilidad: los insumos
  -- ahora viven en el cargo del procedimiento y no se cobran.

  if p_completar then
    for v_cargo in
      select id from public.cita_cargos
      where cita_id = p_cita_id and tipo = 'procedimiento' and estado in ('pendiente', 'cobrado')
      order by id
    loop
      perform public.fn_cargo_descontar_insumos(v_cargo.id, v_actor);
    end loop;
  end if;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor,
            (select nombre from public.usuarios where id = v_actor),
            'completar_consulta', 'citas', p_cita_id::text,
            jsonb_build_object(
              'diagnostico', p_diagnostico,
              'duracion_seg', v_dur_sec,
              'num_medicamentos', jsonb_array_length(coalesce(p_medicamentos,'[]'::jsonb))
            ));
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'duracion_seg', v_dur_sec);
end;
$$;

grant execute on function public.doctora_completar_consulta(uuid, bigint, text, jsonb, jsonb, text, text, text, jsonb, jsonb, jsonb, text, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Buscador de medicamentos para la receta (servidor)
-- ---------------------------------------------------------------------------

create or replace function public.empleado_buscar_medicamento_receta(
  p_session_token uuid,
  p_q             text,
  p_limit         int default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tokens text[];
  v_lim    int := greatest(1, least(coalesce(p_limit, 30), 100));
  v_q1     text;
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
    select jsonb_agg(row_js order by tier, nombre_n, id)
    from (
      select
        q.id, q.tier, q.nombre_n,
        jsonb_build_object(
          'id', q.id,
          'nombre', q.nombre,
          'principio_activo', q.principio_activo,
          'concentracion', q.concentracion,
          'forma_farmaceutica', q.forma_farmaceutica,
          'presentacion', q.presentacion,
          'marca', q.marca,
          'precio', q.precio,
          'existencia', q.existencia,
          'bajo_pedido', coalesce(q.bajo_pedido, false),
          'controlado', coalesce(q.controlado, false),
          'requiere_receta', coalesce(q.requiere_receta, false)
        ) as row_js
      from (
        select
          p.id, p.nombre, p.principio_activo, p.concentracion, p.forma_farmaceutica,
          p.presentacion, p.marca, p.precio, p.bajo_pedido, p.controlado, p.requiere_receta,
          public.fn_stock_anaquel(p.id) as existencia,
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
      ) q
      order by q.tier, q.nombre_n, q.id
      limit v_lim
    ) r
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_buscar_medicamento_receta(uuid, text, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Receta: sin controlados (requieren receta especial con código de barras)
-- ---------------------------------------------------------------------------

create or replace function public.fn_receta_sin_controlados()
returns trigger
language plpgsql
as $$
begin
  if jsonb_typeof(coalesce(new.medicamentos, '[]'::jsonb)) = 'array'
     and exists (
       select 1
       from jsonb_array_elements(new.medicamentos) m
       join public.productos p on p.id = nullif(m->>'producto_id', '')::bigint
       where coalesce(p.controlado, false)
     ) then
    raise exception 'Requiere receta especial con código de barras (producto controlado)';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_receta_sin_controlados on public.recetas_consultorio;
create trigger trg_receta_sin_controlados
  before insert or update of medicamentos on public.recetas_consultorio
  for each row
  execute function public.fn_receta_sin_controlados();

-- ---------------------------------------------------------------------------
-- 9. Liquidación semanal (admin)
-- ---------------------------------------------------------------------------

create or replace function public.admin_liquidacion_semanal(
  p_session_token uuid,
  p_medico_id     bigint,
  p_fecha         date default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ini  date;
  v_fin  date;
  v_hoy  date := (now() at time zone 'America/Mexico_City')::date;
begin
  perform public.fn_require_admin(p_session_token);

  v_ini := date_trunc('week', coalesce(p_fecha, v_hoy)::timestamp)::date;
  v_fin := v_ini + 6;

  return jsonb_build_object(
    'medico_id', p_medico_id,
    'semana_inicio', v_ini,
    'semana_fin', v_fin,
    'detalle', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'cargo_id', g.id,
          'cita_id', g.cita_id,
          'tipo', g.tipo,
          'nombre', g.nombre,
          'paciente', c.nombre,
          'cobrado_at', g.cobrado_at,
          'precio', g.precio,
          'costo_insumos', g.costo_insumos,
          'parte_medico', coalesce(g.parte_medico, 0),
          'parte_farmacia', coalesce(g.parte_farmacia, 0)
        ) order by g.cobrado_at, g.id
      )
      from public.cita_cargos g
      left join public.citas c on c.id = g.cita_id
      where g.medico_id = p_medico_id
        and g.estado = 'cobrado'
        and g.liquidacion_id is null
        and (g.cobrado_at at time zone 'America/Mexico_City')::date between v_ini and v_fin
    ), '[]'::jsonb),
    'total', coalesce((
      select sum(coalesce(g.parte_medico, 0))
      from public.cita_cargos g
      where g.medico_id = p_medico_id and g.estado = 'cobrado' and g.liquidacion_id is null
        and (g.cobrado_at at time zone 'America/Mexico_City')::date between v_ini and v_fin
    ), 0),
    'atrasado_total', coalesce((
      select sum(coalesce(g.parte_medico, 0))
      from public.cita_cargos g
      where g.medico_id = p_medico_id and g.estado = 'cobrado' and g.liquidacion_id is null
        and (g.cobrado_at at time zone 'America/Mexico_City')::date < v_ini
    ), 0),
    'pendiente_cobro_total', coalesce((
      select sum(coalesce(g.precio, 0))
      from public.cita_cargos g
      where g.medico_id = p_medico_id and g.estado = 'pendiente'
    ), 0)
  );
end;
$$;

create or replace function public.admin_marcar_liquidacion_pagada(
  p_session_token uuid,
  p_medico_id     bigint,
  p_fecha         date default null,
  p_metodo        text default null,
  p_notas         text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor bigint;
  v_ini   date;
  v_fin   date;
  v_hoy   date := (now() at time zone 'America/Mexico_City')::date;
  v_total numeric;
  v_n     int;
  v_liq   bigint;
begin
  v_actor := public.fn_require_admin(p_session_token);

  v_ini := date_trunc('week', coalesce(p_fecha, v_hoy)::timestamp)::date;
  v_fin := v_ini + 6;

  perform 1 from public.cita_cargos
   where medico_id = p_medico_id and estado = 'cobrado' and liquidacion_id is null
     and (cobrado_at at time zone 'America/Mexico_City')::date between v_ini and v_fin
   for update;

  select coalesce(sum(coalesce(parte_medico, 0)), 0), count(*)::int
    into v_total, v_n
    from public.cita_cargos
   where medico_id = p_medico_id and estado = 'cobrado' and liquidacion_id is null
     and (cobrado_at at time zone 'America/Mexico_City')::date between v_ini and v_fin;

  if v_n = 0 then
    raise exception 'No hay cargos cobrados por liquidar en esa semana';
  end if;

  insert into public.medico_liquidaciones (medico_id, semana_inicio, semana_fin, total, pagado_por, metodo, notas)
  values (p_medico_id, v_ini, v_fin, round(v_total, 2), v_actor,
          nullif(trim(coalesce(p_metodo, '')), ''), nullif(trim(coalesce(p_notas, '')), ''))
  returning id into v_liq;

  update public.cita_cargos set liquidacion_id = v_liq
   where medico_id = p_medico_id and estado = 'cobrado' and liquidacion_id is null
     and (cobrado_at at time zone 'America/Mexico_City')::date between v_ini and v_fin;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor),
            'liquidacion_medico', 'medico_liquidaciones', v_liq::text,
            jsonb_build_object('medico_id', p_medico_id, 'total', round(v_total, 2), 'cargos', v_n));
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'liquidacion_id', v_liq, 'total', round(v_total, 2), 'cargos', v_n);
end;
$$;

create or replace function public.admin_listar_liquidaciones_medico(
  p_session_token uuid,
  p_medico_id     bigint default null,
  p_limite        int default 50
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(to_jsonb(l) || jsonb_build_object('medico_nombre', m.nombre) order by l.pagado_at desc)
    from (
      select * from public.medico_liquidaciones
      where p_medico_id is null or medico_id = p_medico_id
      order by pagado_at desc
      limit greatest(1, least(coalesce(p_limite, 50), 200))
    ) l
    left join public.medicos m on m.id = l.medico_id
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.admin_liquidacion_semanal(uuid, bigint, date) to anon, authenticated;
grant execute on function public.admin_marcar_liquidacion_pagada(uuid, bigint, date, text, text) to anon, authenticated;
grant execute on function public.admin_listar_liquidaciones_medico(uuid, bigint, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 10. Cargos pendientes por cliente en el POS: índice y listo
-- ---------------------------------------------------------------------------

commit;

-- =============================================================================
-- VERIFICACION (solo lectura)
-- =============================================================================
select
  (select count(*) from public.paciente_ficha)                         as fichas_migradas,
  (select count(*) from public.cita_cargos)                            as cargos,
  (select count(*) from public.medicos)                                as medicos,
  (select count(*) from pg_proc where proname in (
     'empleado_buscar_medicamento_receta', 'doctora_agregar_procedimiento_cita',
     'admin_liquidacion_semanal', 'medico_obtener_paciente_ficha',
     'fn_venta_pos_con_servicios'))                                    as funciones_ok,
  (select count(*) from public.consumibles_consulta
    where coalesce(cobrado, false) = false)                            as insumos_sin_marcar;
