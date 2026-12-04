-- FarmaCapital — Búsqueda: mejoras 3.5, 3.6 y 3.7 (sobre patch_busqueda_unificada_20261204.sql).
-- Pegar TODO en Supabase → SQL Editor → Run. Idempotente.
-- NO lo corre Cursor en producción: lo aplica Iván (primero en un branch/staging).
-- REQUISITO: haber aplicado antes sql/patch_busqueda_unificada_20261204.sql (ya verificado;
-- este archivo no lo modifica, solo redefine tres funciones y agrega filas de sinónimos).
--
-- Qué hace
--   3.5  Palabras de 1 a 3 letras solo coinciden al inicio de palabra
--        ("tos" ya no trae "Ricitos de Oro"). Igual que el front.
--   3.6  busqueda_alias acepta FRASES en `termino` ("agua oxigenada").
--          errata / abreviatura: la frase se sustituye entera en la consulta.
--          sinonimo: la frase se busca tal cual O por sus equivalentes.
--        Semilla: sinónimos de una palabra que faltaban + dos frases.
--        admin_guardar_busqueda_alias deja de exigir "una sola palabra" (tope 6).
--   3.7  Códigos con guion ("XL-3"): busqueda_texto agrega una parte 9 con nombre y marca
--        sin guiones ("xl3"). Las partes 1 a 8 no cambian de posición.
--
-- Toma un bloqueo exclusivo breve sobre productos por el relleno de la parte 9 (≈5 s con 9,600 filas
-- en local): aplicar fuera del horario de mostrador, como el parche anterior.
--
-- Sin bloques anónimos de plpgsql. Reversa: al final del archivo (comentada).

begin;

set local lock_timeout = '5s';
set local search_path = public, extensions, pg_temp;

create extension if not exists fuzzystrmatch with schema extensions;

-- ────────────────────────────────────────────────────────────────
-- 3.6 busqueda_alias: el término puede ser una frase
-- ────────────────────────────────────────────────────────────────
alter table public.busqueda_alias drop constraint if exists busqueda_alias_termino_chk;
alter table public.busqueda_alias
  add constraint busqueda_alias_termino_chk
  check (termino <> '' and termino = btrim(termino) and termino !~ '\s\s');

comment on column public.busqueda_alias.termino is
  'Palabra o frase normalizada (fc_norm_busqueda). Frase = varias palabras separadas por un espacio.';

-- ────────────────────────────────────────────────────────────────
-- 3.7 busqueda_texto: parte 9 = nombre y marca sin guiones (solo si tienen guion)
-- ────────────────────────────────────────────────────────────────
create or replace function public.fc_producto_busqueda_texto(p public.productos)
returns text
language sql
immutable
set search_path = public, extensions, pg_temp
as $$
  select concat_ws(' | ',
    public.fc_norm_busqueda(p.nombre),
    public.fc_norm_busqueda(p.marca),
    public.fc_norm_busqueda(p.laboratorio),
    public.fc_norm_busqueda(concat_ws(' ', p.principio_activo, p.denominacion_generica, p.denominacion_distintiva)),
    public.fc_norm_busqueda(concat_ws(' ', p.concentracion, p.presentacion, p.forma_farmaceutica)),
    public.fc_norm_busqueda(concat_ws(' ', p.categoria, p.subcategoria)),
    public.fc_norm_busqueda(p.sku),
    public.fc_norm_busqueda(p.codigo_barras),
    nullif(
      replace(public.fc_norm_busqueda(concat_ws(' ', p.nombre, p.marca)), '-', ''),
      public.fc_norm_busqueda(concat_ws(' ', p.nombre, p.marca))
    )
  );
$$;

comment on function public.fc_producto_busqueda_texto(public.productos) is
  'busqueda_texto: partes 1-8 como en patch_busqueda_unificada; parte 9 (mejoras 20261204) = nombre y marca sin guiones.';

-- Solo se reescriben las filas cuyo texto cambia (las que tienen guion en nombre o marca).
alter table public.productos disable trigger user;
update public.productos p
   set busqueda_texto = public.fc_producto_busqueda_texto(p)
 where p.busqueda_texto is distinct from public.fc_producto_busqueda_texto(p);
alter table public.productos enable trigger user;

-- ────────────────────────────────────────────────────────────────
-- 3.6 Semilla (idempotente). Los destinos son sustancia o marca real del producto.
-- ────────────────────────────────────────────────────────────────
insert into public.busqueda_alias (termino, apunta_a, tipo, notas)
select v.termino, v.apunta_a, v.tipo, 'semilla mejoras 20261204'
from (values
  ('buscapina', 'butilhioscina', 'sinonimo'),
  ('neomelubrina', 'metamizol', 'sinonimo'),
  ('tafil', 'alprazolam', 'sinonimo'),
  ('rivotril', 'clonazepam', 'sinonimo'),
  ('vick', 'vaporub', 'sinonimo'),
  ('mertiolate', 'merthiolate', 'errata'),
  ('postday', 'levonorgestrel', 'sinonimo'),
  ('pastilla del dia siguiente', 'levonorgestrel', 'sinonimo'),
  ('agua oxigenada', 'peroxido de hidrogeno', 'sinonimo')
) as v(termino, apunta_a, tipo)
where v.apunta_a <> v.termino
on conflict (termino, apunta_a) do nothing;

-- ────────────────────────────────────────────────────────────────
-- 3.5 + 3.6 Motor de búsqueda (misma firma y salida que la versión anterior)
-- ────────────────────────────────────────────────────────────────
create or replace function public._buscar_productos_core(
  p_busqueda text,
  p_limite int,
  p_origen text,
  p_usuario bigint
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_raw text := btrim(coalesce(p_busqueda, ''));
  v_lim int := greatest(1, least(coalesce(p_limite, 20), 30));
  v_digits text;
  v_norm text;
  v_req text[];
  v_todos text[];
  v_ancla text;
  v_ancla_alts text[];
  v_typo boolean := false;
  v_pasada int;
  v_res jsonb;
  v_frase record;
  v_tokstr text;
begin
  if length(v_raw) < 2 then
    return '[]'::jsonb;
  end if;

  -- 1) Escaneo exacto: EAN/UPC (con o sin cero inicial) o SKU.
  v_digits := regexp_replace(v_raw, '\D', '', 'g');
  select coalesce(jsonb_agg(x.fila order by x.ord), '[]'::jsonb)
    into v_res
  from (
    select
      row_number() over (order by p.id) as ord,
      jsonb_build_object(
        'id', p.id,
        'nombre', p.nombre,
        'marca', p.marca,
        'presentacion', p.presentacion,
        'sku', p.sku,
        'codigo_barras', p.codigo_barras,
        'imagen_url', p.imagen_url,
        'precio', round(coalesce(p.precio, 0), 2),
        'stock', coalesce(p.stock, 0),
        'rango', 0
      ) as fila
    from public.productos p
    where coalesce(p.activo, true) = true
      and (
        (length(v_digits) >= 6
         and v_digits = v_raw
         and p.busqueda_texto like '%' || ltrim(v_digits, '0') || '%'
         and ltrim(regexp_replace(coalesce(p.codigo_barras, ''), '\D', '', 'g'), '0') = ltrim(v_digits, '0'))
        or (p.sku is not null and lower(btrim(p.sku)) = lower(v_raw))
      )
    limit v_lim
  ) x;

  if jsonb_array_length(v_res) > 0 then
    return v_res;
  end if;

  -- 2) Texto. Consulta normalizada y errata/abreviatura sustituidas.
  v_norm := public.fc_norm_busqueda(v_raw);
  if v_norm = '' then
    return '[]'::jsonb;
  end if;

  -- Frases (más de una palabra) de tipo errata/abreviatura: se sustituyen enteras.
  for v_frase in
    select al.termino, al.apunta_a
    from public.busqueda_alias al
    where al.activo and al.tipo in ('errata', 'abreviatura') and al.termino like '% %'
      and position(' ' || al.termino || ' ' in ' ' || v_norm || ' ') > 0
    order by array_length(string_to_array(al.termino, ' '), 1) desc, al.id
  loop
    v_norm := btrim(replace(' ' || v_norm || ' ', ' ' || v_frase.termino || ' ', ' ' || v_frase.apunta_a || ' '));
  end loop;

  select string_agg(coalesce(a.apunta_a, t.tok), ' ' order by t.ord)
    into v_norm
  from unnest(string_to_array(v_norm, ' ')) with ordinality as t(tok, ord)
  left join lateral (
    select al.apunta_a
    from public.busqueda_alias al
    where al.activo and al.tipo in ('errata', 'abreviatura') and al.termino = t.tok
    order by al.id
    limit 1
  ) a on true
  where t.tok <> '';

  -- Frases de tipo sinónimo: cada una viaja como UN token (las palabras unidas con chr(1))
  -- que luego se busca tal cual o por sus equivalentes.
  v_tokstr := ' ' || v_norm || ' ';
  for v_frase in
    select al.termino
    from public.busqueda_alias al
    where al.activo and al.tipo = 'sinonimo' and al.termino like '% %'
      and position(' ' || al.termino || ' ' in v_tokstr) > 0
    order by array_length(string_to_array(al.termino, ' '), 1) desc, al.id
  loop
    v_tokstr := replace(v_tokstr, ' ' || v_frase.termino || ' ', ' ' || replace(v_frase.termino, ' ', chr(1)) || ' ');
  end loop;

  v_todos := array(select x from unnest(string_to_array(btrim(v_tokstr), ' ')) as x where x <> '');
  v_req := array(
    select x from unnest(v_todos) as x
    where x not in ('para', 'de', 'del', 'al', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas',
                    'y', 'o', 'en', 'con', 'por', 'sin', 'tipo', 'adulto', 'adultos', 'adulta', 'adultas',
                    'pieza', 'piezas', 'pza', 'pzas', 'caja', 'cajas')
  );
  if coalesce(array_length(v_req, 1), 0) = 0 then
    v_req := v_todos;
  end if;
  if coalesce(array_length(v_req, 1), 0) = 0 then
    return '[]'::jsonb;
  end if;

  -- Ancla para que el índice trigram recorte: la palabra alfabética más larga.
  select x into v_ancla
  from unnest(v_req) as x
  where x ~ '^[a-z]{4,}$'
  order by length(x) desc
  limit 1;

  v_ancla_alts := array(
    select al.apunta_a
    from public.busqueda_alias al
    where al.activo and al.tipo = 'sinonimo' and al.termino = v_ancla
  );

  -- Pasada 1: coincidencia escrita tal cual (rápida). Pasada 2: además tolera
  -- errores de dedo (distancia de Levenshtein por palabra, mismo tope que el front);
  -- solo corre si la primera trae menos de 3 resultados, que es cuando hace falta.
  for v_pasada in 1 .. 2 loop
    v_typo := (v_pasada = 2);

  with alts as (
    select
      t.ord,
      t.tok,
      (t.tok ~ '^\d+(\.\d+)?(mg|mcg|g|kg|ml|l|iu|cm|mm|m|%)$') as es_dosis,
      (t.tok ~ '^\d+(\.\d+)?$') as es_numero,
      (length(t.tok) >= 5 and t.tok !~ '[\d/\s-]') as permite_typo,
      -- Palabras de 1 a 3 letras: solo al inicio de palabra ("tos" no es "ricitos").
      (t.tok ~ '^[a-z]{1,3}$') as es_corto,
      '(^|[^a-z])' || t.tok as rx_corto,
      -- Mismo tope de errores que el front (distanciaMaxima): 1 hasta 6 letras, 2 con 7, ~35 % después.
      greatest(
        case when length(t.tok) <= 6 then 1
             when length(t.tok) = 7 then 2
             else least(4, floor(length(t.tok) * 0.35)::int) end,
        floor(length(t.tok) * 0.34)::int
      ) as tope,
      '(^|[^0-9.])' || regexp_replace(t.tok, '([.%+*?()\[\]{}|\\^$])', '\\\1', 'g') as rx_pre,
      array_prepend(
        t.tok,
        coalesce((
          select array_agg(al.apunta_a order by al.id)
          from public.busqueda_alias al
          where al.activo and al.tipo = 'sinonimo' and al.termino = t.tok
        ), '{}'::text[])
      ) as opciones
    from (
      select replace(u.x, chr(1), ' ') as tok, u.ord
      from unnest(v_req) with ordinality as u(x, ord)
    ) as t
  ),
  cand as (
    select
      p.id, p.nombre, p.marca, p.presentacion, p.sku, p.codigo_barras, p.imagen_url,
      p.precio, p.stock, p.busqueda_texto,
      split_part(p.busqueda_texto, ' | ', 1) as f_nombre,
      split_part(p.busqueda_texto, ' | ', 2) as f_marca,
      split_part(p.busqueda_texto, ' | ', 3) as f_lab,
      split_part(p.busqueda_texto, ' | ', 4) as f_activo
    from public.productos p
    where coalesce(p.activo, true) = true
      and p.busqueda_texto is not null
      and (
        v_ancla is null
        or position(v_ancla in p.busqueda_texto) > 0
        or exists (select 1 from unnest(v_ancla_alts) as aa(x) where position(aa.x in p.busqueda_texto) > 0)
        or v_typo
      )
      and not exists (
        select 1
        from alts al
        where not (
          exists (
            select 1
            from unnest(al.opciones) as o(op)
            where case
              when op = al.tok and al.es_dosis then p.busqueda_texto ~ (al.rx_pre || '($|[^a-z0-9])')
              when op = al.tok and al.es_numero then p.busqueda_texto ~ (al.rx_pre || '($|[^0-9.])')
              when op = al.tok and al.es_corto then p.busqueda_texto ~ al.rx_corto
              else position(op in p.busqueda_texto) > 0
            end
          )
          or (v_typo and al.permite_typo and exists (
            select 1
            from regexp_split_to_table(p.busqueda_texto, '[\s|/-]+') as w(x)
            where abs(length(w.x) - length(al.tok)) <= 2
              and levenshtein_less_equal(al.tok, w.x, al.tope) <= al.tope
          ))
        )
      )
  ),
  rankeado as (
    select
      c.*,
      case
        when c.f_nombre = v_norm or c.f_marca = v_norm then 1
        when c.f_lab = v_norm or c.f_activo = v_norm then 2
        when c.f_nombre like v_norm || '%' or c.f_marca like v_norm || '%' then 2
        when c.f_lab like v_norm || '%' then 3
        when position(v_norm in c.f_nombre) > 0 or position(v_norm in c.f_marca) > 0
             or position(v_norm in c.f_activo) > 0 then 4
        when position(v_norm in c.f_lab) > 0 then 5
        when not exists (
          select 1
          from alts al
          where not exists (
            select 1
            from unnest(al.opciones) as o(op)
            where position(op in (c.f_nombre || ' ' || c.f_marca || ' ' || c.f_activo)) > 0
          )
        ) then 6
        else 10
      end as rango,
      word_similarity(v_norm, c.busqueda_texto) as parecido
    from cand c
  )
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'nombre', r.nombre,
      'marca', r.marca,
      'presentacion', r.presentacion,
      'sku', r.sku,
      'codigo_barras', r.codigo_barras,
      'imagen_url', r.imagen_url,
      'precio', round(coalesce(r.precio, 0), 2),
      'stock', coalesce(r.stock, 0),
      'rango', r.rango
    )
    order by r.rango, (case when coalesce(r.stock, 0) > 0 then 0 else 1 end), r.parecido desc, r.nombre, r.id
  ), '[]'::jsonb)
  into v_res
  from (
    select * from rankeado
    order by rango, (case when coalesce(stock, 0) > 0 then 0 else 1 end), parecido desc, nombre, id
    limit v_lim
  ) r;

    exit when v_pasada = 2 or jsonb_array_length(v_res) >= 3;
  end loop;

  if jsonb_array_length(v_res) = 0 and length(v_norm) >= 3 then
    insert into public.busquedas_sin_resultado (termino, termino_norm, usuario_id, origen)
    select left(v_raw, 120), left(v_norm, 120), p_usuario, left(p_origen, 40)
    where not exists (
      select 1 from public.busquedas_sin_resultado b
      where b.termino_norm = left(v_norm, 120)
        and b.usuario_id is not distinct from p_usuario
        and b.created_at > now() - interval '1 minute'
    );
  end if;

  return v_res;
end;
$$;

revoke all on function public._buscar_productos_core(text, int, text, bigint) from public, anon, authenticated;

-- ────────────────────────────────────────────────────────────────
-- 3.6 Admin: el término puede ser una frase (hasta 6 palabras)
-- ────────────────────────────────────────────────────────────────
create or replace function public.admin_guardar_busqueda_alias(
  p_session_token uuid,
  p_id bigint,
  p_termino text,
  p_apunta_a text,
  p_tipo text default 'sinonimo',
  p_activo boolean default true
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
  v_term text;
  v_dest text;
  v_tipo text := lower(coalesce(nullif(btrim(p_tipo), ''), 'sinonimo'));
  v_id bigint;
begin
  v_uid := public.fn_require_admin(p_session_token);
  v_term := public.fc_norm_busqueda(p_termino);
  v_dest := public.fc_norm_busqueda(p_apunta_a);
  if v_term = '' then
    raise exception 'Indica el término';
  end if;
  if array_length(string_to_array(v_term, ' '), 1) > 6 then
    raise exception 'El término puede tener hasta 6 palabras';
  end if;
  if v_dest = '' then
    raise exception 'Indica a qué apunta';
  end if;
  if v_dest = v_term then
    raise exception 'El término y el destino no pueden ser iguales';
  end if;
  if v_tipo not in ('sinonimo', 'abreviatura', 'errata') then
    raise exception 'Tipo inválido';
  end if;

  if p_id is null then
    insert into public.busqueda_alias (termino, apunta_a, tipo, activo, updated_by)
    values (v_term, v_dest, v_tipo, coalesce(p_activo, true), v_uid)
    on conflict (termino, apunta_a) do update
      set tipo = excluded.tipo, activo = excluded.activo, updated_at = now(), updated_by = v_uid
    returning id into v_id;
  else
    update public.busqueda_alias
       set termino = v_term, apunta_a = v_dest, tipo = v_tipo,
           activo = coalesce(p_activo, true), updated_at = now(), updated_by = v_uid
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Sinónimo no encontrado';
    end if;
  end if;

  return jsonb_build_object('id', v_id, 'termino', v_term, 'apunta_a', v_dest, 'tipo', v_tipo,
                            'activo', coalesce(p_activo, true));
end;
$$;

grant execute on function public.admin_guardar_busqueda_alias(uuid, bigint, text, text, text, boolean) to anon, authenticated;

-- ────────────────────────────────────────────────────────────────
-- Verificación
-- ────────────────────────────────────────────────────────────────
select
  (select count(*) from public.productos where busqueda_texto is null) as sin_busqueda_texto,
  (select count(*) from public.productos where busqueda_texto like '% | % | % | % | % | % | % | % | %') as con_parte_9,
  (select count(*) from public.busqueda_alias where activo and termino like '% %') as frases_activas,
  jsonb_array_length(public._buscar_productos_core('tos', 12, 'verificacion', null)) as busca_tos;

commit;

-- ════════════════════════════════════════════════════════════════
-- REVERSA (descomentar y correr SOLO si hay que deshacer). No borra datos de productos.
-- 1) Volver a correr, de sql/patch_busqueda_unificada_20261204.sql, las funciones
--    fc_producto_busqueda_texto, _buscar_productos_core y admin_guardar_busqueda_alias
--    (el bloque `create or replace function` de cada una) y el UPDATE de relleno.
-- 2) Antes de eso, borrar las frases (la restricción anterior no las admite):
--      delete from public.busqueda_alias where termino like '% %';
--      alter table public.busqueda_alias drop constraint busqueda_alias_termino_chk;
--      alter table public.busqueda_alias add constraint busqueda_alias_termino_chk
--        check (termino <> '' and termino !~ '\s');
-- Las filas de sinónimos de una palabra pueden quedarse.
-- ════════════════════════════════════════════════════════════════
