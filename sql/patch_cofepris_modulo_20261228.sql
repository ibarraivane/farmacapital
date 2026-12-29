-- Módulo COFEPRIS: ventas de antibióticos y controlados, y lista de pendientes.
-- Idempotente. No cambia ventas, inventario ni la bitácora existente.
-- El contenido de la lista de pendientes se captura en la base, no en el repositorio.
set lock_timeout = '3s';

create table if not exists public.cofepris_pendientes (
  id          bigint generated always as identity primary key,
  grupo       text not null,
  grupo_orden integer not null default 0,
  orden       integer not null default 0,
  titulo      text not null,
  detalle     text,
  hecho       boolean not null default false,
  hecho_at    timestamptz,
  hecho_por   bigint,
  activo      boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (grupo, titulo)
);
alter table public.cofepris_pendientes enable row level security;
revoke all on public.cofepris_pendientes from public, anon, authenticated;

drop trigger if exists trg_audit_cofepris_pendientes on public.cofepris_pendientes;
create trigger trg_audit_cofepris_pendientes
  after insert or update or delete on public.cofepris_pendientes
  for each row execute function public.fn_audit_trigger();

-- Antibiótico por sustancia, no por la categoría capturada (que mezcla otros productos).
create or replace function public.fn_cofepris_es_antibiotico(p_principio text, p_nombre text)
returns boolean language sql immutable
set search_path to 'public', 'pg_temp'
as $$
  select lower(translate(coalesce(p_principio,'') || ' ' || coalesce(p_nombre,''),
                         'ÁÉÍÓÚáéíóú', 'AEIOUaeiou'))
    ~ '(amoxicil|ampicil|penicilin|dicloxacil|cef(a|e|i|o|t|u)[a-z]{3}|azitromic|claritromic|eritromic|floxacin|ciproflox|levoflox|doxiciclin|tetraciclin|minociclin|clindamic|lincomic|gentamic|amikac|neomic|tobramic|trimetoprim|sulfameto|metronidaz|secnidaz|tinidaz|nitrofuran|fosfomic|vancomic|mupiroc|rifamp|rifaxim|cloranfen|bacitrac|polimix|fusidic|gimalxina|beneventol|norquinol|sulfadiaz)';
$$;

create or replace function public.admin_cofepris_ventas(p_session_token uuid, p_tipo text, p_limite integer default 800)
returns jsonb language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  perform public.fn_require_admin(p_session_token);
  if p_tipo not in ('antibiotico', 'controlado') then
    raise exception 'Tipo no válido';
  end if;

  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id desc)
    from (
      select pi.id, pe.id as pedido_id, pe.created_at,
             pr.nombre as medicamento, pr.presentacion, pi.cantidad,
             l.numero_lote as lote, l.fecha_caducidad as caducidad,
             l.fecha_recepcion as fecha_adquisicion,
             b.receta, b.medico, b.cedula_medico, b.paciente,
             (b.id is not null) as con_receta
      from public.pedido_items pi
      join public.pedidos pe on pe.id = pi.pedido_id and pe.estado = 'completado'
      join public.productos pr on pr.id = pi.producto_id
      left join public.lotes l on l.id = pi.lote_id
      left join lateral (
        -- La bitácora no guarda el pedido: se liga por lote y hora, solo si no hay ambigüedad.
        select bc.* from public.bitacora_cofepris bc
        where l.numero_lote is not null
          and bc.lote = l.numero_lote
          and bc.created_at between pe.created_at and pe.created_at + interval '5 minutes'
          and (select count(distinct pi2.producto_id)
                 from public.pedido_items pi2
                 join public.lotes l2 on l2.id = pi2.lote_id
                where pi2.pedido_id = pe.id and l2.numero_lote = l.numero_lote) = 1
        order by bc.created_at limit 1
      ) b on true
      where case when p_tipo = 'controlado'
                 then coalesce(pr.controlado, false) or coalesce(pr.grupo_controlado, '') <> ''
                 else public.fn_cofepris_es_antibiotico(pr.principio_activo, pr.nombre)
            end
      order by pe.created_at desc, pi.id desc
      limit greatest(1, least(coalesce(p_limite, 800), 2000))
    ) x
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_cofepris_pendientes(p_session_token uuid)
returns jsonb language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  perform public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', c.id, 'grupo', c.grupo, 'titulo', c.titulo, 'detalle', c.detalle,
             'hecho', c.hecho, 'hecho_at', c.hecho_at)
           order by c.grupo_orden, c.orden, c.id)
    from public.cofepris_pendientes c where c.activo
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_cofepris_marcar_pendiente(p_session_token uuid, p_id bigint, p_hecho boolean)
returns jsonb language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $$
declare v_actor bigint;
begin
  v_actor := public.fn_require_admin(p_session_token);
  update public.cofepris_pendientes
     set hecho = coalesce(p_hecho, false),
         hecho_at = case when p_hecho then now() end,
         hecho_por = case when p_hecho then v_actor end
   where id = p_id and activo;
  if not found then raise exception 'Pendiente no encontrado'; end if;
  return jsonb_build_object('success', true);
end;
$$;

grant execute on function public.admin_cofepris_ventas(uuid, text, integer) to anon, authenticated;
grant execute on function public.admin_cofepris_pendientes(uuid) to anon, authenticated;
grant execute on function public.admin_cofepris_marcar_pendiente(uuid, bigint, boolean) to anon, authenticated;
notify pgrst, 'reload schema';
