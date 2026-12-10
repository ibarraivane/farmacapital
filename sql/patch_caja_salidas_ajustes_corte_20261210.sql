-- =====================================================================
-- Salidas de efectivo de la caja + ajustes al corte · 10-dic-2026
--
-- Problema: se paga a proveedores (y otros gastos) con efectivo del cajón
-- y no queda registrado; el corte sale con faltante (36 de 55 cortes en
-- 30 días; p. ej. 8-dic −$1,150 vs Tenorio $1,146.29).
--
-- 1) caja_salidas: pago a proveedor / gasto / retiro. Lo registra
--    cualquier empleado desde el POS en el momento en que sale el dinero.
--    reconcile_cash_rango lo resta del efectivo esperado → el corte cuadra.
--    Un «gasto» crea además su renglón en gastos (origen 'caja').
-- 2) Recibir → «¿Cómo se pagó?»: efectivo de la caja (crea la salida),
--    «ya lo pagué desde la caja» (liga una salida previa), transferencia,
--    tarjeta o crédito. Queda en recepciones.pago_metodo y en el gasto
--    de la compra (metodo_pago).
-- 3) cortes_ajustes (solo admin/gerente, cualquier día): el corte original
--    no se toca; diferencia ajustada = diferencia + Σ efecto.
--      pago_proveedor / gasto / retiro  → +monto (explica un faltante)
--      venta_no_registrada              → −monto (explica un sobrante)
--      metodo_equivocado: era_tarjeta → +monto; era_efectivo → −monto
--      corregir_conteo:   faltaba_contar → +monto; se_conto_de_mas → −monto
-- =====================================================================

-- ---------- 1. Salidas ----------
create table if not exists public.caja_salidas (
  id              bigserial primary key,
  tipo            text not null check (tipo in ('pago_proveedor','gasto','retiro')),
  monto           numeric(12,2) not null check (monto > 0),
  proveedor       text,
  concepto        text,
  categoria       text,
  recepcion_id    bigint references public.recepciones(id),
  gasto_id        bigint references public.gastos(id),
  sesion_id       bigint references public.caja_sesiones(id),
  registrado_por  bigint references public.usuarios(id),
  created_at      timestamptz not null default now(),
  anulada_at      timestamptz,
  anulada_por     bigint references public.usuarios(id),
  anulada_motivo  text
);
create index if not exists idx_caja_salidas_created on public.caja_salidas (created_at) where anulada_at is null;
create index if not exists idx_caja_salidas_recepcion on public.caja_salidas (recepcion_id);
alter table public.caja_salidas enable row level security;
revoke all on public.caja_salidas from anon, authenticated;

alter table public.recepciones add column if not exists pago_metodo text;
alter table public.recepciones add column if not exists pago_registrado_at timestamptz;
alter table public.recepciones add column if not exists pago_registrado_por bigint references public.usuarios(id);
alter table public.recepciones drop constraint if exists recepciones_pago_metodo_chk;
alter table public.recepciones add constraint recepciones_pago_metodo_chk check (
  pago_metodo is null or pago_metodo in ('efectivo_caja','transferencia','tarjeta','credito','otro'));

alter table public.gastos drop constraint if exists gastos_origen_chk;
alter table public.gastos add constraint gastos_origen_chk check (origen = any (array[
  'manual','nomina','comision_tpv','comision_online','merma','pagos_servicio',
  'recepcion','gasto_fijo','caja','ajuste_corte']));

create or replace function public.fc_caja_salida_json(s public.caja_salidas)
returns jsonb
language sql stable
set search_path to 'public','pg_temp'
as $$
  select jsonb_build_object(
    'id', s.id, 'tipo', s.tipo, 'monto', s.monto, 'proveedor', s.proveedor,
    'concepto', s.concepto, 'categoria', s.categoria, 'recepcion_id', s.recepcion_id,
    'gasto_id', s.gasto_id, 'created_at', s.created_at,
    'registro', (select nombre from public.usuarios where id = s.registrado_por),
    'anulada', s.anulada_at is not null
  )
$$;
revoke all on function public.fc_caja_salida_json(public.caja_salidas) from public, anon, authenticated;

-- Alta interna (la usan el POS, Recibir y nada más).
create or replace function public.fn_caja_registrar_salida(
  p_actor bigint, p_tipo text, p_monto numeric, p_proveedor text, p_concepto text,
  p_categoria text, p_recepcion_id bigint)
returns public.caja_salidas
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_s     public.caja_salidas;
  v_ses   bigint;
  v_gid   bigint;
  v_cat   text := lower(coalesce(nullif(trim(p_categoria), ''), 'otros'));
begin
  if p_tipo not in ('pago_proveedor','gasto','retiro') then
    raise exception 'Tipo de salida inválido';
  end if;
  if coalesce(p_monto, 0) <= 0 then
    raise exception 'El monto debe ser mayor a 0';
  end if;
  if p_tipo = 'gasto' and v_cat not in ('servicios','comisiones','mermas','mantenimiento','publicidad',
      'insumos','seguros','licencias','impuestos','financieros','otros','nomina','renta') then
    v_cat := 'otros';
  end if;

  select id into v_ses from public.caja_sesiones
   where empleado_id = p_actor and estado = 'abierta'
   order by abierta_at desc limit 1;
  if v_ses is null then
    select id into v_ses from public.caja_sesiones
     where estado = 'abierta' order by abierta_at desc limit 1;
  end if;

  insert into public.caja_salidas (tipo, monto, proveedor, concepto, categoria, recepcion_id,
    sesion_id, registrado_por)
  values (p_tipo, round(p_monto, 2), nullif(trim(coalesce(p_proveedor, '')), ''),
    nullif(trim(coalesce(p_concepto, '')), ''), case when p_tipo = 'gasto' then v_cat end,
    p_recepcion_id, v_ses, p_actor)
  returning * into v_s;

  if p_tipo = 'gasto' then
    insert into public.gastos (fecha, categoria, concepto, monto, origen, ref_id, proveedor,
      metodo_pago, registrado_por, notas, afecta_pl)
    values ((now() at time zone 'America/Mexico_City')::date, v_cat,
      coalesce(v_s.concepto, 'Gasto pagado con efectivo de caja'), v_s.monto, 'caja', v_s.id,
      v_s.proveedor, 'efectivo_caja', p_actor, 'Salida de efectivo registrada en caja', true)
    returning id into v_gid;
    update public.caja_salidas set gasto_id = v_gid where id = v_s.id returning * into v_s;
  end if;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (p_actor, (select nombre from public.usuarios where id = p_actor), 'salida_caja',
      'caja_salidas', v_s.id::text,
      jsonb_build_object('tipo', v_s.tipo, 'monto', v_s.monto, 'proveedor', v_s.proveedor,
        'concepto', v_s.concepto, 'recepcion_id', v_s.recepcion_id)::text);
  exception when others then null;
  end;
  return v_s;
end;
$$;
revoke all on function public.fn_caja_registrar_salida(bigint,text,numeric,text,text,text,bigint) from public, anon, authenticated;

-- POS: «Salida de efectivo»
create or replace function public.empleado_registrar_salida_caja(p_session_token uuid, p_salida jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  j       jsonb := coalesce(p_salida, '{}'::jsonb);
  v_s     public.caja_salidas;
  v_monto numeric;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  begin
    v_monto := round(coalesce(nullif(j->>'monto', '')::numeric, 0), 2);
  exception when others then
    return jsonb_build_object('success', false, 'error', 'Monto inválido');
  end;
  if v_monto <= 0 then
    return jsonb_build_object('success', false, 'error', 'El monto debe ser mayor a 0');
  end if;
  if v_monto > 50000 then
    return jsonb_build_object('success', false, 'error', 'Monto demasiado alto para una salida de caja');
  end if;
  if coalesce(j->>'tipo', '') = 'pago_proveedor' and trim(coalesce(j->>'proveedor', '')) = '' then
    return jsonb_build_object('success', false, 'error', 'Escribe a qué proveedor se le pagó');
  end if;
  if coalesce(j->>'tipo', '') in ('gasto', 'retiro') and trim(coalesce(j->>'concepto', '')) = '' then
    return jsonb_build_object('success', false, 'error', 'Escribe en qué se usó el dinero');
  end if;
  begin
    v_s := public.fn_caja_registrar_salida(v_actor, j->>'tipo', v_monto, j->>'proveedor',
      j->>'concepto', j->>'categoria', null);
  exception when raise_exception then
    return jsonb_build_object('success', false, 'error', sqlerrm);
  end;
  return jsonb_build_object('success', true, 'salida', public.fc_caja_salida_json(v_s));
end;
$$;

-- Salidas del turno en curso (para mostrarlas en POS / corte) o de un rango.
create or replace function public.empleado_salidas_caja(
  p_session_token uuid, p_desde timestamptz default null, p_hasta timestamptz default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor  bigint;
  v_rol    text;
  v_desde  timestamptz;
  v_hasta  timestamptz := coalesce(p_hasta, now());
  v_ses    public.caja_sesiones;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  select rol into v_rol from public.usuarios where id = v_actor;
  if p_desde is null then
    select * into v_ses from public.caja_sesiones
     where empleado_id = v_actor and estado = 'abierta' order by abierta_at desc limit 1;
    v_desde := coalesce(v_ses.abierta_at, date_trunc('day', now() at time zone 'America/Mexico_City')
                                          at time zone 'America/Mexico_City');
  else
    v_desde := p_desde;
    if coalesce(v_rol, '') = 'vendedor' and p_desde < now() - interval '2 days' then
      v_desde := now() - interval '2 days';
    end if;
  end if;
  return jsonb_build_object(
    'success', true,
    'desde', v_desde,
    'salidas', coalesce((
      select jsonb_agg(public.fc_caja_salida_json(s) order by s.created_at desc)
        from public.caja_salidas s
       where s.created_at > v_desde and s.created_at <= v_hasta and s.anulada_at is null), '[]'::jsonb),
    'total', coalesce((
      select sum(s.monto) from public.caja_salidas s
       where s.created_at > v_desde and s.created_at <= v_hasta and s.anulada_at is null), 0),
    'sin_ticket', coalesce((
      select jsonb_agg(public.fc_caja_salida_json(s) order by s.created_at desc)
        from public.caja_salidas s
       where s.tipo = 'pago_proveedor' and s.recepcion_id is null and s.anulada_at is null
         and s.created_at > now() - interval '15 days'), '[]'::jsonb)
  );
end;
$$;

-- Anular una salida mal capturada (admin), solo si todavía no entró a un corte.
create or replace function public.admin_anular_salida_caja(p_session_token uuid, p_id bigint, p_motivo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  v_s     public.caja_salidas;
begin
  v_actor := public.fn_require_admin(p_session_token);
  if trim(coalesce(p_motivo, '')) = '' then
    return jsonb_build_object('success', false, 'error', 'Escribe el motivo');
  end if;
  select * into v_s from public.caja_salidas where id = p_id and anulada_at is null;
  if v_s.id is null then
    return jsonb_build_object('success', false, 'error', 'Salida no encontrada');
  end if;
  if exists (select 1 from public.cortes_caja c
              where c.anulado_at is null and c.created_at > v_s.created_at) then
    return jsonb_build_object('success', false, 'error',
      'Esa salida ya entró en un corte. Corrígelo con un ajuste al corte.');
  end if;
  update public.caja_salidas
     set anulada_at = now(), anulada_por = v_actor, anulada_motivo = trim(p_motivo)
   where id = p_id;
  if v_s.gasto_id is not null then
    update public.gastos set eliminado_at = now() where id = v_s.gasto_id and eliminado_at is null;
  end if;
  if v_s.recepcion_id is not null then
    update public.recepciones set pago_metodo = null where id = v_s.recepcion_id and pago_metodo = 'efectivo_caja';
    update public.gastos set metodo_pago = null
     where origen = 'recepcion' and ref_id = v_s.recepcion_id;
  end if;
  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'anular_salida_caja',
      'caja_salidas', p_id::text, trim(p_motivo));
  exception when others then null;
  end;
  return jsonb_build_object('success', true);
end;
$$;

-- ---------- 2. Recibir: ¿cómo se pagó? ----------
create or replace function public.recepcion_registrar_pago(
  p_session_token uuid, p_recepcion_id bigint, p_metodo text,
  p_monto numeric default null, p_salida_id bigint default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  r       public.recepciones;
  v_monto numeric;
  v_s     public.caja_salidas;
  v_met   text;
begin
  v_actor := public.fn_require_empleado(p_session_token);
  select * into r from public.recepciones where id = p_recepcion_id;
  if r.id is null then
    return jsonb_build_object('success', false, 'error', 'Ticket no encontrado');
  end if;
  if p_metodo not in ('efectivo_caja','salida_previa','transferencia','tarjeta','credito','otro') then
    return jsonb_build_object('success', false, 'error', 'Forma de pago inválida');
  end if;
  if exists (select 1 from public.caja_salidas where recepcion_id = r.id and anulada_at is null) then
    return jsonb_build_object('success', false, 'error', 'Este ticket ya tiene registrado su pago con efectivo de caja');
  end if;

  v_met := case when p_metodo = 'salida_previa' then 'efectivo_caja' else p_metodo end;

  if p_metodo = 'efectivo_caja' then
    v_monto := round(coalesce(nullif(p_monto, 0), nullif(r.total_ticket, 0), r.subtotal_estimado, 0), 2);
    if v_monto <= 0 then
      return jsonb_build_object('success', false, 'error', 'Escribe cuánto se pagó');
    end if;
    v_s := public.fn_caja_registrar_salida(v_actor, 'pago_proveedor', v_monto, r.proveedor,
      concat_ws(' · ', 'Pago ticket', nullif(trim(r.folio), '')), null, r.id);
  elsif p_metodo = 'salida_previa' then
    update public.caja_salidas
       set recepcion_id = r.id
     where id = p_salida_id and tipo = 'pago_proveedor' and recepcion_id is null and anulada_at is null
    returning * into v_s;
    if v_s.id is null then
      return jsonb_build_object('success', false, 'error', 'Esa salida ya no está disponible');
    end if;
  end if;

  update public.recepciones
     set pago_metodo = v_met, pago_registrado_at = now(), pago_registrado_por = v_actor
   where id = r.id;
  update public.gastos set metodo_pago = v_met
   where origen = 'recepcion' and ref_id = r.id and eliminado_at is null;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'recepcion_pago',
      'recepciones', r.id::text, jsonb_build_object('metodo', p_metodo, 'salida_id', v_s.id,
        'monto', v_s.monto)::text);
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'pago_metodo', v_met,
    'salida', case when v_s.id is not null then public.fc_caja_salida_json(v_s) end);
end;
$$;

-- ---------- 3. El efectivo esperado descuenta las salidas ----------
create or replace function pg_temp.fc_parche(p_fn regprocedure, p_old text, p_new text, p_veces int default 1)
returns void language plpgsql as $f$
declare v_def text; v_n int;
begin
  v_def := pg_get_functiondef(p_fn);
  v_n := (length(v_def) - length(replace(v_def, p_old, ''))) / length(p_old);
  if v_n <> p_veces then
    raise exception 'fc_parche %: se esperaban % coincidencias y hay %', p_fn, p_veces, v_n;
  end if;
  execute replace(v_def, p_old, p_new);
end $f$;

select pg_temp.fc_parche('public.reconcile_cash_rango(timestamp with time zone,timestamp with time zone)',
  $o$  v_dev_cred numeric := 0;
begin$o$,
  $n$  v_dev_cred numeric := 0;
  v_salidas numeric := 0;
begin$n$);
select pg_temp.fc_parche('public.reconcile_cash_rango(timestamp with time zone,timestamp with time zone)',
  $o$  return jsonb_build_object(
    'efectivo_sistema',   v_ef_pedidos + v_ef_serv - v_dev_ef + v_dev_in,$o$,
  $n$  -- Pagos a proveedor, gastos y retiros con efectivo del cajón.
  select coalesce(sum(monto), 0)
    into v_salidas
  from public.caja_salidas
  where anulada_at is null
    and created_at > p_inicio
    and created_at <= p_fin;

  return jsonb_build_object(
    'efectivo_sistema',   v_ef_pedidos + v_ef_serv - v_dev_ef + v_dev_in - v_salidas,
    'salidas_efectivo',   v_salidas,$n$);
select pg_temp.fc_parche('public.reconcile_cash_rango(timestamp with time zone,timestamp with time zone)',
  $o$      'credito_otorgado', 0, 'tarjeta_pedidos', 0, 'tarjeta_servicios', 0,$o$,
  $n$      'credito_otorgado', 0, 'tarjeta_pedidos', 0, 'tarjeta_servicios', 0, 'salidas_efectivo', 0,$n$);

select pg_temp.fc_parche('public.registrar_corte_caja(uuid,text,numeric,numeric,numeric,numeric,numeric,numeric,numeric,text,numeric,text,jsonb,boolean)',
  $o$      'credito_otorgado',         v_r->'credito_otorgado',$o$,
  $n$      'credito_otorgado',         v_r->'credito_otorgado',
      'salidas_efectivo',         v_r->'salidas_efectivo',$n$);

-- ---------- 4. Ajustes al corte ----------
create table if not exists public.cortes_ajustes (
  id              bigserial primary key,
  corte_id        bigint not null references public.cortes_caja(id),
  tipo            text not null check (tipo in ('pago_proveedor','gasto','retiro','venta_no_registrada',
                                                'metodo_equivocado','corregir_conteo')),
  sentido         text,
  monto           numeric(12,2) not null check (monto > 0),
  efecto          numeric(12,2) not null,
  descripcion     text not null,
  categoria       text,
  recepcion_id    bigint references public.recepciones(id),
  gasto_id        bigint references public.gastos(id),
  registrado_por  bigint references public.usuarios(id),
  created_at      timestamptz not null default now(),
  anulado_at      timestamptz,
  anulado_por     bigint references public.usuarios(id)
);
create index if not exists idx_cortes_ajustes_corte on public.cortes_ajustes (corte_id) where anulado_at is null;
alter table public.cortes_ajustes enable row level security;
revoke all on public.cortes_ajustes from anon, authenticated;

create or replace function public.fn_corte_ajustes_json(p_corte_id bigint)
returns jsonb
language sql stable
security definer
set search_path to 'public','pg_temp'
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'tipo', a.tipo, 'sentido', a.sentido, 'monto', a.monto, 'efecto', a.efecto,
      'descripcion', a.descripcion, 'recepcion_id', a.recepcion_id, 'created_at', a.created_at,
      'registro', u.nombre) order by a.created_at), '[]'::jsonb)
    from public.cortes_ajustes a
    left join public.usuarios u on u.id = a.registrado_por
   where a.corte_id = p_corte_id and a.anulado_at is null
$$;
revoke all on function public.fn_corte_ajustes_json(bigint) from public, anon, authenticated;

create or replace function public.admin_ajustar_corte(p_session_token uuid, p_corte_id bigint, p_ajuste jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor  bigint;
  j        jsonb := coalesce(p_ajuste, '{}'::jsonb);
  c        public.cortes_caja;
  v_tipo   text := j->>'tipo';
  v_sent   text := nullif(j->>'sentido', '');
  v_monto  numeric;
  v_efecto numeric;
  v_desc   text := trim(coalesce(j->>'descripcion', ''));
  v_cat    text := lower(coalesce(nullif(j->>'categoria', ''), 'otros'));
  v_rec    bigint := nullif(j->>'recepcion_id', '')::bigint;
  v_aj     public.cortes_ajustes;
  v_gid    bigint;
  v_suma   numeric;
begin
  v_actor := public.fn_require_admin(p_session_token);
  select * into c from public.cortes_caja where id = p_corte_id and anulado_at is null;
  if c.id is null then
    return jsonb_build_object('success', false, 'error', 'Corte no encontrado');
  end if;
  begin
    v_monto := round(coalesce(nullif(j->>'monto', '')::numeric, 0), 2);
  exception when others then
    return jsonb_build_object('success', false, 'error', 'Monto inválido');
  end;
  if v_monto <= 0 then
    return jsonb_build_object('success', false, 'error', 'El monto debe ser mayor a 0');
  end if;
  if v_desc = '' then
    return jsonb_build_object('success', false, 'error', 'Explica qué pasó (descripción)');
  end if;

  v_efecto := case
    when v_tipo in ('pago_proveedor', 'gasto', 'retiro') then v_monto
    when v_tipo = 'venta_no_registrada' then -v_monto
    when v_tipo = 'metodo_equivocado' and v_sent = 'era_tarjeta' then v_monto
    when v_tipo = 'metodo_equivocado' and v_sent = 'era_efectivo' then -v_monto
    when v_tipo = 'corregir_conteo' and v_sent = 'faltaba_contar' then v_monto
    when v_tipo = 'corregir_conteo' and v_sent = 'se_conto_de_mas' then -v_monto
  end;
  if v_efecto is null then
    return jsonb_build_object('success', false, 'error', 'Tipo de ajuste inválido');
  end if;
  if v_tipo not in ('metodo_equivocado', 'corregir_conteo') then
    v_sent := null;
  end if;

  insert into public.cortes_ajustes (corte_id, tipo, sentido, monto, efecto, descripcion, categoria,
    recepcion_id, registrado_por)
  values (c.id, v_tipo, v_sent, v_monto, v_efecto, v_desc,
    case when v_tipo = 'gasto' then v_cat end,
    case when v_tipo = 'pago_proveedor' then v_rec end, v_actor)
  returning * into v_aj;

  if v_tipo = 'gasto' then
    if v_cat not in ('servicios','comisiones','mermas','mantenimiento','publicidad','insumos','seguros',
                     'licencias','impuestos','financieros','otros','nomina','renta') then
      v_cat := 'otros';
    end if;
    insert into public.gastos (fecha, categoria, concepto, monto, origen, ref_id, metodo_pago,
      registrado_por, notas, afecta_pl)
    values (c.fecha, v_cat, v_desc, v_monto, 'ajuste_corte', v_aj.id, 'efectivo_caja', v_actor,
      'Pagado con efectivo de caja (ajuste al corte #' || c.id || ')', true)
    returning id into v_gid;
    update public.cortes_ajustes set gasto_id = v_gid where id = v_aj.id;
  end if;
  if v_tipo = 'pago_proveedor' and v_rec is not null then
    update public.recepciones set pago_metodo = 'efectivo_caja', pago_registrado_at = now(),
           pago_registrado_por = v_actor
     where id = v_rec;
    update public.gastos set metodo_pago = 'efectivo_caja'
     where origen = 'recepcion' and ref_id = v_rec and eliminado_at is null;
  end if;

  select coalesce(sum(efecto), 0) into v_suma from public.cortes_ajustes
   where corte_id = c.id and anulado_at is null;
  -- Si con los ajustes ya cuadra, deja de contar como diferencia pendiente.
  if abs(c.diferencia + v_suma) < 0.5 then
    update public.cortes_caja set diferencia_revisada = true where id = c.id;
  end if;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'ajustar_corte',
      'cortes_caja', c.id::text, jsonb_build_object('ajuste_id', v_aj.id, 'tipo', v_tipo,
        'sentido', v_sent, 'monto', v_monto, 'efecto', v_efecto, 'descripcion', v_desc)::text);
  exception when others then null;
  end;

  return jsonb_build_object('success', true, 'corte_id', c.id,
    'diferencia', c.diferencia, 'ajuste_total', v_suma,
    'diferencia_ajustada', round(c.diferencia + v_suma, 2),
    'ajustes', public.fn_corte_ajustes_json(c.id));
end;
$$;

create or replace function public.admin_anular_ajuste_corte(p_session_token uuid, p_ajuste_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_actor bigint;
  a       public.cortes_ajustes;
  v_suma  numeric;
  v_dif   numeric;
begin
  v_actor := public.fn_require_admin(p_session_token);
  update public.cortes_ajustes set anulado_at = now(), anulado_por = v_actor
   where id = p_ajuste_id and anulado_at is null
  returning * into a;
  if a.id is null then
    return jsonb_build_object('success', false, 'error', 'Ajuste no encontrado');
  end if;
  if a.gasto_id is not null then
    update public.gastos set eliminado_at = now() where id = a.gasto_id and eliminado_at is null;
  end if;
  select coalesce(sum(efecto), 0) into v_suma from public.cortes_ajustes
   where corte_id = a.corte_id and anulado_at is null;
  select diferencia into v_dif from public.cortes_caja where id = a.corte_id;
  if abs(v_dif + v_suma) >= 0.5 then
    update public.cortes_caja set diferencia_revisada = false where id = a.corte_id;
  end if;
  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor, (select nombre from public.usuarios where id = v_actor), 'anular_ajuste_corte',
      'cortes_caja', a.corte_id::text, jsonb_build_object('ajuste_id', a.id)::text);
  exception when others then null;
  end;
  return jsonb_build_object('success', true, 'corte_id', a.corte_id,
    'diferencia_ajustada', round(v_dif + v_suma, 2), 'ajustes', public.fn_corte_ajustes_json(a.corte_id));
end;
$$;

-- Historial de cortes: diferencia registrada → ajustada, ajustes y salidas.
select pg_temp.fc_parche('public.empleado_listar_cortes_caja(uuid,integer,date,date,text)',
  $o$          'diferencia',         c.diferencia,$o$,
  $n$          'diferencia',         c.diferencia,
          'ajuste_total',       coalesce(aj.total, 0),
          'diferencia_ajustada', c.diferencia + coalesce(aj.total, 0),
          'ajustes',            case when coalesce(v_rol,'') = 'vendedor' then '[]'::jsonb
                                     else public.fn_corte_ajustes_json(c.id) end,
          'salidas_efectivo',   coalesce(sal.total, 0),
          'salidas',            coalesce(sal.lista, '[]'::jsonb),$n$);
select pg_temp.fc_parche('public.empleado_listar_cortes_caja(uuid,integer,date,date,text)',
  $o$      ) ses on true
      where c.anulado_at is null$o$,
  $n$      ) ses on true
      left join lateral (
        select sum(a.efecto) as total
          from public.cortes_ajustes a
         where a.corte_id = c.id and a.anulado_at is null
      ) aj on true
      left join lateral (
        select sum(s.monto) as total,
               jsonb_agg(jsonb_build_object('tipo', s.tipo, 'monto', s.monto,
                 'proveedor', s.proveedor, 'concepto', s.concepto) order by s.created_at) as lista
          from public.caja_salidas s
         where s.anulada_at is null
           and ses.abierta_at is not null
           and s.created_at > ses.abierta_at
           and s.created_at <= coalesce(ses.cerrada_at, c.created_at)
      ) sal on true
      where c.anulado_at is null$n$);

-- El badge de diferencias cuenta la diferencia ya ajustada.
create or replace function public.empleado_contar_cortes_con_diferencia(p_session_token uuid)
returns integer
language plpgsql
security definer
set search_path to 'public','pg_temp'
as $$
declare
  v_dummy bigint;
  v_n int;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  select count(*)::int into v_n
  from public.cortes_caja cc
  where cc.anulado_at is null
    and cc.diferencia is not null
    and abs(cc.diferencia + coalesce((select sum(a.efecto) from public.cortes_ajustes a
                                       where a.corte_id = cc.id and a.anulado_at is null), 0)) >= 0.5
    and coalesce(cc.diferencia_revisada, false) = false;
  return coalesce(v_n, 0);
end;
$$;

notify pgrst, 'reload schema';
