-- =====================================================================
-- Caja sin turnos (14-dic-2026)
--
-- Pedido de Ivan: las vendedoras cambian de turno y el sistema no debe
-- pedir ni depender de matutino/vespertino para abrir o cerrar caja.
--
-- Qué cambia:
--   * Abrir caja ya no exige turno asignado en RH ni bloquea a quien ya
--     cortó hoy. Basta con que el cajón esté libre.
--   * La pantalla de apertura deja de bloquear por turno
--     (empleado_jornada_hoy siempre trae turno_abrir y ya_cerro_turno=false).
--   * El corte, sus totales y el historial aceptan p_turno nulo y trabajan
--     por sesión de caja (de la apertura al corte), que es como ya se
--     calculaba el dinero.
--   * La vendedora ve en el historial todos sus cortes, no solo los del
--     turno que tiene en RH.
--
-- Qué NO cambia:
--   * No se borra ninguna columna ni dato. caja_sesiones.turno y
--     cortes_caja.turno se siguen llenando con una etiqueta automática
--     (misma regla de hoy: si ya cortó uno en el día, el otro; si no, la
--     hora con frontera 15:30). Nadie la elige y la pantalla ya no la
--     muestra. La usan, sin cambios, la meta de Mi Día (cuántas cajas
--     abrió en el día) y la puntualidad del reporte mensual.
--   * El cálculo del dinero (fn_ventana_corte, reconcile_cash_rango) no
--     se toca.
--   * Las cajas abiertas siguen igual: no se reabren ni se re-etiquetan.
--
-- Se puede correr con la caja abierta: solo reemplaza funciones.
-- Reverso: sql/rollback_caja_sin_turnos_20261214.sql
-- =====================================================================

begin;

-- 1. Etiqueta automática del turno (nunca nula, no depende de RH) ---------
create or replace function public.fn_etiqueta_turno_caja(p_user_id bigint)
returns text
language plpgsql
stable
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_ahora   timestamp := now() at time zone 'America/Mexico_City';
  v_fecha   date      := (now() at time zone 'America/Mexico_City')::date;
  v_minutos int;
  v_ya_mat  boolean;
  v_ya_vesp boolean;
begin
  v_minutos := (extract(hour from v_ahora)::int * 60) + extract(minute from v_ahora)::int;
  v_ya_mat  := public.fn_empleado_ya_tuvo_turno_hoy(p_user_id, 'matutino',   v_fecha);
  v_ya_vesp := public.fn_empleado_ya_tuvo_turno_hoy(p_user_id, 'vespertino', v_fecha);

  -- Solo es una etiqueta para reportes; nada se bloquea con ella.
  if v_ya_mat and not v_ya_vesp then
    return 'vespertino';
  end if;
  if v_ya_vesp and not v_ya_mat then
    return 'matutino';
  end if;
  return case when v_minutos < (15 * 60 + 30) then 'matutino' else 'vespertino' end;
end;
$function$;

revoke all on function public.fn_etiqueta_turno_caja(bigint) from public, anon, authenticated;

-- 2. Abrir caja sin turno -------------------------------------------------
create or replace function public.abrir_sesion_caja(p_session_token uuid, p_denominaciones jsonb, p_nota text default null::text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id bigint;
  v_nombre  text;
  v_ahora   timestamp;
  v_turno   text;
  v_fondo   numeric;
  v_id      bigint;
  v_ocupada text;
  v_sesion  public.caja_sesiones%rowtype;
begin
  v_user_id := public.fn_require_empleado(p_session_token);
  select nombre into v_nombre from public.usuarios where id = v_user_id;

  -- Ya la tiene abierta: reanudar, no volver a contar el fondo.
  select * into v_sesion
  from public.caja_sesiones
  where empleado_id = v_user_id and estado = 'abierta'
  limit 1;
  if v_sesion.id is not null then
    return jsonb_build_object(
      'success', true, 'abierta', true, 'reanudada', true,
      'id', v_sesion.id, 'turno', v_sesion.turno,
      'fondo_contado', v_sesion.fondo_contado,
      'abierta_at', v_sesion.abierta_at,
      'cubre_ambos', public.fn_cubre_ambos_hoy(v_user_id)
    );
  end if;

  -- El cajón es uno solo.
  select u.nombre into v_ocupada
  from public.caja_sesiones s
  join public.usuarios u on u.id = s.empleado_id
  where s.estado = 'abierta'
  limit 1;
  if v_ocupada is not null then
    return jsonb_build_object(
      'success', false,
      'motivo', 'caja_ocupada',
      'error', format('%s todavía tiene la caja abierta. En cuanto haga su corte, abres la tuya.', v_ocupada)
    );
  end if;

  -- Sin turno: cualquier vendedora abre si el cajón está libre. La
  -- etiqueta se guarda sola para reportes.
  v_ahora := now() at time zone 'America/Mexico_City';
  v_turno := public.fn_etiqueta_turno_caja(v_user_id);
  v_fondo := public.fn_sumar_denominaciones(p_denominaciones);

  insert into public.caja_sesiones (
    empleado_id, turno, fecha, fondo_contado, denominaciones, nota_apertura, abierta_at, estado
  ) values (
    v_user_id, v_turno, v_ahora::date, v_fondo,
    coalesce(p_denominaciones, '{}'::jsonb),
    nullif(btrim(coalesce(p_nota, '')), ''),
    now(), 'abierta'
  ) returning id into v_id;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_user_id, v_nombre, 'abrir_caja', 'caja_sesiones', v_id::text,
      jsonb_build_object('turno', v_turno, 'fondo', v_fondo,
                         'cubre_ambos', public.fn_cubre_ambos_hoy(v_user_id)));
  exception when others then null;
  end;

  return jsonb_build_object(
    'success', true, 'abierta', true, 'reanudada', false,
    'id', v_id, 'turno', v_turno, 'fondo_contado', v_fondo,
    'abierta_at', now(),
    'cubre_ambos', public.fn_cubre_ambos_hoy(v_user_id)
  );
end;
$function$;

-- 3. Jornada de hoy: ya no bloquea por turno ------------------------------
-- Mismas claves que antes, para que una tablet que aún no recarga la
-- pantalla nueva tampoco bloquee.
create or replace function public.empleado_jornada_hoy(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id        bigint;
  v_descanso       boolean;
  v_ambos_rh       boolean;
  v_ambos_efectivo boolean;
  v_abrir          text;
  v_habitual       text;
  v_fecha          date;
  v_corte          record;
  v_ocupada        text;
  v_turnos         jsonb;
begin
  v_user_id  := public.fn_require_empleado(p_session_token);
  v_descanso := coalesce(public.fn_es_descanso_hoy(v_user_id), false);
  v_ambos_rh := coalesce(public.fn_cubre_ambos_hoy(v_user_id), false);
  v_abrir    := public.fn_etiqueta_turno_caja(v_user_id);
  v_habitual := public.fn_turno_caja_de(v_user_id);
  v_fecha    := (now() at time zone 'America/Mexico_City')::date;

  select coalesce(
    (
      select jsonb_agg(t.turno order by t.turno)
      from (
        select distinct s.turno
        from public.caja_sesiones s
        where s.empleado_id = v_user_id
          and s.fecha = v_fecha
          and s.turno in ('matutino', 'vespertino')
      ) t
    ),
    '[]'::jsonb
  ) into v_turnos;

  v_ambos_efectivo := v_ambos_rh or jsonb_array_length(v_turnos) > 1;

  select cc.id, cc.turno,
         to_char(cc.created_at at time zone 'America/Mexico_City', 'HH24:MI') as hora
    into v_corte
  from public.cortes_caja cc
  where cc.empleado_id = v_user_id
    and cc.anulado_at is null
    and ((cc.created_at at time zone 'America/Mexico_City')::date) = v_fecha
  order by cc.created_at desc
  limit 1;

  select u.nombre into v_ocupada
  from public.caja_sesiones s
  join public.usuarios u on u.id = s.empleado_id
  where s.estado = 'abierta'
    and s.empleado_id <> v_user_id
  limit 1;

  return jsonb_build_object(
    'dia_idx_hoy',      public.fn_dia_idx_cdmx(),
    'dia_descanso',     (select dia_descanso from public.usuarios where id = v_user_id),
    'es_descanso',      v_descanso,
    'cubre_ambos',      v_ambos_efectivo,
    'cobertura',        v_ambos_efectivo,
    'turno_habitual',   v_habitual,
    'turno_abrir',      v_abrir,
    'turnos_hoy',       v_turnos,
    'caja_ocupada_por', v_ocupada,
    'mi_corte_id',      v_corte.id,
    'mi_corte_turno',   v_corte.turno,
    'mi_corte_hora',    v_corte.hora,
    'ya_cerro_turno',   false
  );
end;
$function$;

-- 4. Corte: mismos cálculos, sin hablar de turnos -------------------------
create or replace function public.registrar_corte_caja(p_session_token uuid, p_turno text, p_efectivo_declarado numeric, p_efectivo_sistema numeric, p_tarjeta numeric, p_mercadopago numeric, p_diferencia numeric, p_total_general numeric, p_spei numeric default 0, p_notas text default null::text, p_fondo_inicial numeric default 0, p_contado_por text default null::text, p_denominaciones jsonb default null::jsonb, p_confirmar boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_actor_id bigint;
  v_nombre   text;
  v_rol      text;
  v_corte_id bigint;
  v_ahora    timestamp;
  v_fecha    date;
  v_vent     jsonb;
  v_inicio   timestamptz;
  v_fin      timestamptz;
  v_apertura time;
  v_r        jsonb;
  v_sistema  numeric;
  v_tarjeta  numeric;
  v_mp       numeric;
  v_spei     numeric;
  v_fila     public.cortes_caja%rowtype;
  v_sesion   public.caja_sesiones%rowtype;
  v_fondo    numeric;
  v_turno    text;
  v_decl     numeric;
  v_mins     int;
  v_movs     int;
begin
  v_actor_id := public.fn_require_empleado(p_session_token);
  select nombre, rol into v_nombre, v_rol from public.usuarios where id = v_actor_id;

  v_ahora := now() at time zone 'America/Mexico_City';
  v_fecha := v_ahora::date;

  select * into v_sesion
  from public.caja_sesiones
  where empleado_id = v_actor_id and estado = 'abierta'
  limit 1;

  -- El vendedor corta lo suyo. Sin caja abierta no hay corte que hacer.
  if v_sesion.id is null and coalesce(v_rol, '') = 'vendedor' then
    return jsonb_build_object(
      'success', false,
      'motivo', 'sin_sesion',
      'error', 'No tienes caja abierta, así que no hay corte que hacer. Abre caja primero.'
    );
  end if;

  if v_sesion.id is not null then
    v_fondo := v_sesion.fondo_contado;
    v_turno := v_sesion.turno;
  else
    -- Gerencia cerrando a mano (caja huérfana, ajuste). Exige confirmación.
    if not p_confirmar then
      return jsonb_build_object(
        'success', false,
        'motivo', 'sin_sesion_admin',
        'confirmable', true,
        'error', 'No hay ninguna caja abierta. Vas a registrar un corte administrativo, sin sesión de vendedor. ¿Continuar?'
      );
    end if;
    v_fondo := coalesce(p_fondo_inicial, 0);
    -- Solo etiqueta para reportes; la columna no acepta nulo.
    v_turno := case
                 when nullif(p_turno, '') in ('matutino', 'vespertino') then p_turno
                 else public.fn_etiqueta_turno_caja(v_actor_id)
               end;
  end if;

  -- La ventana: desde que se abrió la caja (o el corte anterior) hasta
  -- este instante.
  v_vent   := public.fn_ventana_corte(v_sesion.id, now());
  v_inicio := (v_vent->>'inicio')::timestamptz;
  v_fin    := (v_vent->>'fin')::timestamptz;

  v_decl := public.fn_sumar_denominaciones(p_denominaciones);
  if v_decl is null or v_decl = 0 then
    v_decl := coalesce(p_efectivo_declarado, 0);
  end if;

  v_r       := public.reconcile_cash_rango(v_inicio, v_fin);
  v_sistema := coalesce((v_r->>'efectivo_sistema')::numeric, 0);
  v_tarjeta := coalesce((v_r->>'tarjeta')::numeric,          0);
  v_mp      := coalesce((v_r->>'mercadopago')::numeric,      0);
  v_spei    := coalesce((v_r->>'spei')::numeric,             0);

  -- Freno suave: cortar recién abierta o sin un peso de movimiento casi
  -- siempre es un clic equivocado. Pregunta, no prohíbe.
  if not p_confirmar and v_sesion.id is not null then
    v_mins := floor(extract(epoch from (now() - v_sesion.abierta_at)) / 60)::int;
    v_movs := (case when v_sistema <> 0 or v_tarjeta <> 0 or v_mp <> 0 or v_spei <> 0
                    then 1 else 0 end);

    if v_mins < 30 or v_movs = 0 then
      return jsonb_build_object(
        'success', false,
        'motivo', 'corte_prematuro',
        'confirmable', true,
        'minutos_abierta', v_mins,
        'sin_movimientos', (v_movs = 0),
        'error', case
          when v_mins < 30 and v_movs = 0 then
            format('Abriste la caja hace %s minutos y no hay ventas desde entonces. Si cortas ahora se cierra tu caja y tendrás que volver a contar el fondo para abrirla. ¿Seguro?', v_mins)
          when v_mins < 30 then
            format('Abriste la caja hace %s minutos. Si cortas ahora se cierra tu caja y tendrás que volver a contar el fondo para abrirla. ¿Seguro?', v_mins)
          else
            'No hay ventas desde que abriste la caja. Si cortas ahora se cierra tu caja y tendrás que volver a contar el fondo para abrirla. ¿Seguro?'
        end
      );
    end if;
  end if;

  v_apertura := (v_inicio at time zone 'America/Mexico_City')::time;

  insert into public.cortes_caja (
    turno, empleado_id, fecha, hora_apertura, hora_cierre,
    efectivo_declarado, efectivo_sistema, fondo_inicial,
    total_tarjeta, total_spei, total_mercadopago,
    contado_por, denominaciones, notas
  ) values (
    v_turno, v_actor_id, v_fecha, v_apertura, v_ahora::time,
    v_decl, v_sistema, v_fondo,
    v_tarjeta, v_spei, v_mp,
    nullif(btrim(coalesce(p_contado_por, '')), ''), p_denominaciones, p_notas
  ) returning * into v_fila;

  v_corte_id := v_fila.id;

  if v_sesion.id is not null then
    update public.caja_sesiones
       set estado     = 'cerrada',
           cerrada_at = now(),
           corte_id   = v_corte_id
     where id = v_sesion.id;
  end if;

  begin
    insert into public.audit_log (usuario_id, usuario_nombre, accion, tabla, registro_id, detalle)
    values (v_actor_id, v_nombre, 'corte_caja', 'cortes_caja', v_corte_id::text,
      jsonb_build_object('turno', v_turno, 'diferencia', v_fila.diferencia,
                         'total', v_fila.total_general, 'fondo', v_fila.fondo_inicial,
                         'tarjeta', v_tarjeta, 'mercadopago', v_mp,
                         'ventana_inicio', v_inicio, 'ventana_fin', v_fin,
                         'sesion_id', v_sesion.id, 'desglose', v_r));
  exception when others then null;
  end;

  return jsonb_build_object(
    'success',          true,
    'corte_id',         v_corte_id,
    'efectivo_sistema', v_fila.efectivo_sistema,
    'fondo_inicial',    v_fila.fondo_inicial,
    'esperado',         v_fila.fondo_inicial + v_fila.efectivo_sistema,
    'diferencia',       v_fila.diferencia,
    'total_general',    v_fila.total_general,
    'tarjeta',          v_fila.total_tarjeta,
    'mercadopago',      v_fila.total_mercadopago,
    'spei',             v_fila.total_spei,
    'hora_apertura',    v_fila.hora_apertura,
    'hora_cierre',      v_fila.hora_cierre,
    'turno',            v_turno,
    'ventana_inicio',   v_inicio,
    'ventana_fin',      v_fin,
    'detalle_metodos',  jsonb_build_object(
      'efectivo_pedidos',         v_r->'efectivo_pedidos',
      'efectivo_servicios',       v_r->'efectivo_servicios',
      'efectivo_devoluciones',    v_r->'efectivo_devoluciones',
      'efectivo_cambios_ingreso', v_r->'efectivo_cambios_ingreso',
      'credito_otorgado',         v_r->'credito_otorgado',
      'salidas_efectivo',         v_r->'salidas_efectivo',
      'tarjeta_pedidos',          v_r->'tarjeta_pedidos',
      'tarjeta_servicios',        v_r->'tarjeta_servicios',
      'tarjeta_cambios',          v_r->'tarjeta_cambios'
    )
  );
end;
$function$;

-- 5. ¿Ya cortó hoy? Con p_turno nulo cuenta cualquier corte del día --------
create or replace function public.empleado_corte_turno_en_fecha(p_session_token uuid, p_fecha date, p_turno text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id bigint;
  v_rol text;
  v_turno text;
  v_id bigint;
  v_previo_id bigint;
  v_previo_nombre text;
begin
  v_user_id := public.fn_require_empleado(p_session_token);
  select rol into v_rol from public.usuarios where id = v_user_id;

  v_turno := nullif(nullif(btrim(coalesce(p_turno, '')), ''), 'todos');

  -- Caja abierta = aún no corta. Un corte anterior del mismo día no bloquea.
  if exists (
    select 1
    from public.caja_sesiones s
    where s.empleado_id = v_user_id
      and s.estado = 'abierta'
  ) then
    return jsonb_build_object(
      'existe', false,
      'id', null,
      'sesion_abierta', true
    );
  end if;

  select cc.id into v_id
  from public.cortes_caja cc
  where cc.empleado_id = v_user_id
    and (v_turno is null or cc.turno = v_turno)
    and cc.anulado_at is null
    and ((cc.created_at at time zone 'America/Mexico_City')::date) = p_fecha
  order by cc.created_at desc
  limit 1;

  if v_id is not null then
    return jsonb_build_object(
      'existe', true,
      'id', v_id,
      'propio', true
    );
  end if;

  -- Gerencia: último corte ajeno del día, solo para anular si fue error.
  if coalesce(v_rol, '') in ('admin', 'gerente') then
    select cc.id, u.nombre
      into v_previo_id, v_previo_nombre
    from public.cortes_caja cc
    left join public.usuarios u on u.id = cc.empleado_id
    where (v_turno is null or cc.turno = v_turno)
      and cc.anulado_at is null
      and ((cc.created_at at time zone 'America/Mexico_City')::date) = p_fecha
    order by cc.created_at desc
    limit 1;

    if v_previo_id is not null then
      return jsonb_build_object(
        'existe', false,
        'id', null,
        'previo_id', v_previo_id,
        'previo_nombre', v_previo_nombre
      );
    end if;
  end if;

  return jsonb_build_object('existe', false, 'id', null);
end;
$function$;

-- 6. Tarjeta y MercadoPago a la vista: por caja, no por turno --------------
create or replace function public.empleado_totales_electronicos_turno(p_session_token uuid, p_turno text, p_fecha date)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id bigint;
  v_turno   text;
  v_sesion  public.caja_sesiones%rowtype;
  v_vent    jsonb;
  v_r       jsonb;
begin
  v_user_id := public.fn_require_empleado(p_session_token);

  select * into v_sesion
  from public.caja_sesiones
  where empleado_id = v_user_id and estado = 'abierta'
  limit 1;

  v_turno := nullif(nullif(btrim(coalesce(p_turno, '')), ''), 'todos');

  if v_sesion.id is not null then
    v_r := public.reconcile_cash_rango(v_sesion.abierta_at, now());
  elsif v_turno is null then
    -- Sin caja abierta (corte administrativo): la misma ventana que usará
    -- registrar_corte_caja, desde el corte anterior hasta ahora.
    v_vent := public.fn_ventana_corte(null, now());
    v_r := public.reconcile_cash_rango((v_vent->>'inicio')::timestamptz, now());
  else
    v_r := public.reconcile_shift_cash(v_turno, p_fecha);
  end if;

  return jsonb_build_object(
    'tarjeta',           v_r->'tarjeta',
    'mercadopago',       v_r->'mercadopago',
    'spei',              v_r->'spei',
    'tarjeta_pedidos',   v_r->'tarjeta_pedidos',
    'tarjeta_servicios', v_r->'tarjeta_servicios'
  );
end;
$function$;

-- 7. Historial: la vendedora ve todos sus cortes ---------------------------
create or replace function public.empleado_listar_cortes_caja(p_session_token uuid, p_limite integer default 40, p_fecha_desde date default null::date, p_fecha_hasta date default null::date, p_turno text default null::text)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user_id bigint;
  v_rol text;
begin
  v_user_id := public.fn_require_empleado(p_session_token);
  select rol into v_rol from public.usuarios where id = v_user_id;
  return coalesce((
    select jsonb_agg(row_js order by ord desc nulls last)
    from (
      select
        jsonb_build_object(
          'id',                 c.id,
          'fecha',             (c.fecha + coalesce(c.hora_cierre, c.hora_apertura)),
          'turno',              c.turno,
          'cajero',             u.nombre,
          'contado_por',        c.contado_por,
          'fondo_inicial',      c.fondo_inicial,
          'efectivo_declarado', c.efectivo_declarado,
          'efectivo_sistema',   case when coalesce(v_rol,'') = 'vendedor' then null else c.efectivo_sistema end,
          'esperado',           case when coalesce(v_rol,'') = 'vendedor' then null else (c.fondo_inicial + c.efectivo_sistema) end,
          'diferencia',         c.diferencia,
          'ajuste_total',       coalesce(aj.total, 0),
          'diferencia_ajustada', c.diferencia + coalesce(aj.total, 0),
          'ajustes',            case when coalesce(v_rol,'') = 'vendedor' then '[]'::jsonb
                                     else public.fn_corte_ajustes_json(c.id) end,
          'salidas_efectivo',   coalesce(sal.total, 0),
          'salidas',            coalesce(sal.lista, '[]'::jsonb),
          'diferencia_revisada', coalesce(c.diferencia_revisada, false),
          'tarjeta',            c.total_tarjeta,
          'spei',               c.total_spei,
          'mercadopago',        c.total_mercadopago,
          'total_general',      case when coalesce(v_rol,'') = 'vendedor' then null else c.total_general end,
          'denominaciones',     c.denominaciones,
          'notas',              c.notas,
          'ventana_inicio',     ses.abierta_at,
          'ventana_fin',        coalesce(ses.cerrada_at, c.created_at)
        ) as row_js,
        c.created_at as ord
      from public.cortes_caja c
      left join public.usuarios u on u.id = c.empleado_id
      left join lateral (
        select s.abierta_at, s.cerrada_at
        from public.caja_sesiones s
        where s.corte_id = c.id
           or (
             s.empleado_id = c.empleado_id
             and s.turno = c.turno
             and s.fecha = c.fecha
             and s.estado = 'cerrada'
             and s.cerrada_at is not null
             and abs(extract(epoch from (s.cerrada_at - c.created_at))) < 180
           )
        order by case when s.corte_id = c.id then 0 else 1 end, s.cerrada_at desc nulls last
        limit 1
      ) ses on true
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
      where c.anulado_at is null
        and (p_fecha_desde is null or c.fecha >= p_fecha_desde)
        and (p_fecha_hasta is null or c.fecha <= p_fecha_hasta)
        and (
          coalesce(v_rol, '') = 'vendedor'
          or p_turno is null or p_turno = '' or p_turno = 'todos' or c.turno = p_turno
        )
        and (
          coalesce(v_rol, '') <> 'vendedor'
          or c.empleado_id = v_user_id
        )
      order by c.created_at desc nulls last
      limit greatest(1, least(coalesce(p_limite, 40), 120))
    ) s
  ), '[]'::jsonb);
end;
$function$;

commit;
