-- FarmaCapital — Búsqueda unificada de productos (fase 2).
-- Pegar TODO en Supabase → SQL Editor → Run. Idempotente.
-- NO lo corre Cursor en producción: lo aplica Iván (primero en un branch/staging).
--
-- Qué crea
--   1. Extensiones unaccent, pg_trgm y fuzzystrmatch (schema extensions).
--   2. fc_norm_busqueda(text): MISMA normalización que src/lib/busqueda/normalizar.js
--      (minúsculas, sin acentos, unidades pegadas al número, abreviaturas…).
--   3. productos.busqueda_texto + trigger que lo mantiene + índice gin trigram.
--      Formato: "nombre | marca | laboratorio | sustancia | ficha | categoría | sku | ean"
--      (cada parte normalizada por separado; el rango sale de las primeras partes).
--   4. busqueda_alias: sinónimos editables (admin escribe, empleado lee) + semilla.
--   5. busquedas_sin_resultado: lo que se buscó y no apareció.
--   6. buscar_productos(): RPC única de búsqueda (empleado), tope 30, con rango.
--   7. empleado_buscar_productos_venta y admin_buscar_productos_cotizacion
--      reescritas sobre el mismo motor, con la MISMA forma de salida.
--   8. RPCs de administración de sinónimos.
--
-- Sin do $$ (el Editor corta los dollar-quote anidados de comentarios).
-- Rollback: bloque comentado al final del archivo.

begin;

-- ALTER TABLE y DISABLE TRIGGER piden bloqueo exclusivo sobre productos. Si hay una
-- venta abierta, mejor fallar a los 5 s que dejar todo formado detrás del ALTER.
-- Aplicar fuera del horario de mostrador (con ~6,500 filas tarda unos segundos).
set local lock_timeout = '5s';
set local search_path = public, extensions, pg_temp;

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists fuzzystrmatch with schema extensions;

-- ────────────────────────────────────────────────────────────────
-- Columnas que lee la búsqueda (si ya existen no pasa nada)
-- ────────────────────────────────────────────────────────────────
alter table public.productos
  add column if not exists laboratorio text,
  add column if not exists principio_activo text,
  add column if not exists denominacion_generica text,
  add column if not exists denominacion_distintiva text,
  add column if not exists concentracion text,
  add column if not exists presentacion text,
  add column if not exists forma_farmaceutica text,
  add column if not exists subcategoria text,
  add column if not exists busqueda_texto text;

-- ────────────────────────────────────────────────────────────────
-- Normalización
-- ────────────────────────────────────────────────────────────────

-- unaccent() es STABLE; con el diccionario fijo y search_path fijo se puede
-- declarar IMMUTABLE (patrón estándar para columnas/índices).
create or replace function public.fc_unaccent(p_texto text)
returns text
language sql
immutable
strict
set search_path = extensions, public, pg_temp
as $$
  select unaccent('unaccent', p_texto);
$$;

-- Espejo de normalizarCampo() en src/lib/busqueda/normalizar.js.
-- Cualquier cambio aquí exige el mismo cambio allá (y viceversa).
create or replace function public.fc_norm_busqueda(p_texto text)
returns text
language plpgsql
immutable
set search_path = public, extensions, pg_temp
as $$
declare
  t text;
  partes text[];
  salida text[] := '{}';
  w text;
  i int;
begin
  if p_texto is null then
    return '';
  end if;

  t := regexp_replace(p_texto, '[\u200B-\u200D\uFEFF\u2060]', '', 'g');
  t := regexp_replace(t, '^\s+|\s+$', '', 'g');
  if t = '' then
    return '';
  end if;

  t := lower(t);
  t := regexp_replace(t, '[µμ]g', 'mcg', 'g');
  t := regexp_replace(t, '[“”‘’„‟«»]', ' ', 'g');
  t := public.fc_unaccent(t);
  t := replace(t, 'ñ', 'n');

  t := regexp_replace(t, '[\u2010-\u2015\u2212]', '-', 'g');
  t := regexp_replace(t, '[\u2044\u2215]', '/', 'g');
  t := regexp_replace(t, '[\u00A0\u2000-\u200A\u202F\u205F\u3000]', ' ', 'g');
  t := regexp_replace(t, '[()\[\]{}"''`´*#]', ' ', 'g');

  -- 1,000 → 1000 ; 12,5 ml → 12.5 ml
  t := regexp_replace(t, '(^|[^\d.,])([1-9]\d{0,2}),(\d{3})(?!\d)', '\1\2\3', 'g');
  t := regexp_replace(t, '(\d),(\d)(?=\s*(?:[a-z]|%))', '\1.\2', 'g');
  t := regexp_replace(t, '[,;:]', ' ', 'g');
  t := regexp_replace(t, '\.(?=\s|$)', '', 'g');
  t := regexp_replace(t, '\s*/\s*', '/', 'g');
  t := regexp_replace(t, '\s+-+\s+', ' ', 'g');
  t := regexp_replace(t, '(\d+(?:\.\d+)?)\s+%', '\1%', 'g');

  -- número + unidad pegados (con o sin espacio): "500 MG" → "500mg"
  t := regexp_replace(t,
    '(^|[^a-z0-9.])(\d+(?:\.\d+)?)\s*(miligramos?|mgs?|microgramos?|mcgs?|ugs?|gramos?|grs?|gr|g|kilogramos?|kilos?|kgs?|mililitros?|mls?|cc|litros?|lts?|l|iu|ui|centimetros?|cms?|milimetros?|mm|metros?|mts?|m)(?![a-z])',
    '\1\2\3', 'g');
  t := regexp_replace(t,
    '(^|[^a-z0-9.])(\d+(?:\.\d+)?)\s*(miligramos?|mgs?|microgramos?|mcgs?|ugs?|gramos?|grs?|gr|g|kilogramos?|kilos?|kgs?|mililitros?|mls?|cc|litros?|lts?|l|iu|ui|centimetros?|cms?|milimetros?|mm|metros?|mts?|m)(?=x\d)',
    '\1\2\3', 'g');

  -- unidad en forma canónica
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(miligramos?|mgs)(?![a-z]|x\d)', '\1\2mg', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(microgramos?|mcgs|ugs?)(?![a-z]|x\d)', '\1\2mcg', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(gramos?|grs?)(?![a-z]|x\d)', '\1\2g', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(kilogramos?|kilos?|kgs)(?![a-z]|x\d)', '\1\2kg', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(mililitros?|mls|cc)(?![a-z]|x\d)', '\1\2ml', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(litros?|lts?)(?![a-z]|x\d)', '\1\2l', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(ui)(?![a-z]|x\d)', '\1\2iu', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(centimetros?|cms)(?![a-z]|x\d)', '\1\2cm', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(milimetros?)(?![a-z]|x\d)', '\1\2mm', 'g');
  t := regexp_replace(t, '(^|[^a-z0-9.])(\d+(?:\.\d+)?)(metros?|mts?)(?![a-z]|x\d)', '\1\2m', 'g');

  t := regexp_replace(t, '\s+', ' ', 'g');
  t := regexp_replace(t, '^ | $', '', 'g');
  if t = '' then
    return '';
  end if;

  -- abreviaturas de mostrador/ticket (token completo; "comp" queda fuera: ambiguo)
  partes := string_to_array(t, ' ');
  for i in 1 .. coalesce(array_length(partes, 1), 0) loop
    w := partes[i];
    salida := salida || (case w
      when 'tab' then 'tabletas' when 'tabs' then 'tabletas' when 'tbs' then 'tabletas' when 'tableta' then 'tabletas'
      when 'cap' then 'capsulas' when 'caps' then 'capsulas' when 'capsula' then 'capsulas'
      when 'comprimido' then 'comprimidos'
      when 'pza' then 'piezas' when 'pzas' then 'piezas' when 'pz' then 'piezas' when 'pzs' then 'piezas' when 'pieza' then 'piezas'
      when 'gts' then 'gotas'
      when 'vit' then 'vitamina'
      when 'susp' then 'suspension'
      when 'jbe' then 'jarabe'
      when 'amp' then 'ampolletas' when 'ampolleta' then 'ampolletas'
      when 'iny' then 'inyectable' when 'inyect' then 'inyectable'
      when 'sob' then 'sobres' when 'sobre' then 'sobres' when 'sachet' then 'sobres' when 'sachets' then 'sobres'
      when 'crem' then 'crema'
      when 'ung' then 'unguento'
      when 'pom' then 'pomada'
      when 'fco' then 'frasco'
      when 'pq' then 'paquete' when 'paq' then 'paquete'
      else w
    end);
  end loop;
  return array_to_string(salida, ' ');
end;
$$;

comment on function public.fc_norm_busqueda(text) is
  'Búsqueda unificada: espejo de normalizarCampo() (src/lib/busqueda/normalizar.js).';

-- ────────────────────────────────────────────────────────────────
-- productos.busqueda_texto + trigger + índice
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
    public.fc_norm_busqueda(p.codigo_barras)
  );
$$;

create or replace function public.trg_productos_busqueda_texto()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
begin
  new.busqueda_texto := public.fc_producto_busqueda_texto(new);
  return new;
end;
$$;

drop trigger if exists trg_productos_busqueda_texto on public.productos;
create trigger trg_productos_busqueda_texto
  before insert or update of
    nombre, marca, laboratorio, principio_activo, denominacion_generica,
    denominacion_distintiva, concentracion, presentacion, forma_farmaceutica,
    categoria, subcategoria, sku, codigo_barras
  on public.productos
  for each row execute function public.trg_productos_busqueda_texto();

-- Relleno inicial. Los triggers de usuario se apagan solo durante este UPDATE
-- para no llenar la auditoría con una columna derivada; el trigger de búsqueda
-- se vuelve a encender abajo y la fila ya queda calculada aquí.
alter table public.productos disable trigger user;
update public.productos p
   set busqueda_texto = public.fc_producto_busqueda_texto(p)
 where p.busqueda_texto is distinct from public.fc_producto_busqueda_texto(p);
alter table public.productos enable trigger user;

create index if not exists productos_busqueda_texto_trgm_idx
  on public.productos using gin (busqueda_texto extensions.gin_trgm_ops);

-- ────────────────────────────────────────────────────────────────
-- Sinónimos
-- ────────────────────────────────────────────────────────────────
-- tipo:
--   sinonimo    → la consulta busca el término O el equivalente (OR)
--   abreviatura → el término se sustituye por el equivalente (nunca está en catálogo)
--   errata      → el término se sustituye por el equivalente (mal escrito habitual)
-- termino: UNA palabra normalizada (fc_norm_busqueda). apunta_a: normalizado.
create table if not exists public.busqueda_alias (
  id bigserial primary key,
  termino text not null,
  apunta_a text not null,
  tipo text not null default 'sinonimo',
  activo boolean not null default true,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by bigint,
  constraint busqueda_alias_tipo_chk check (tipo in ('sinonimo', 'abreviatura', 'errata')),
  constraint busqueda_alias_termino_chk check (termino <> '' and termino !~ '\s'),
  constraint busqueda_alias_apunta_chk check (apunta_a <> '' and apunta_a <> termino)
);

create unique index if not exists busqueda_alias_termino_apunta_uidx
  on public.busqueda_alias (termino, apunta_a);

alter table public.busqueda_alias enable row level security;
revoke all on public.busqueda_alias from anon, authenticated;
drop policy if exists busqueda_alias_sin_acceso_directo on public.busqueda_alias;
create policy busqueda_alias_sin_acceso_directo
  on public.busqueda_alias for all using (false) with check (false);

comment on table public.busqueda_alias is
  'Sinónimos de búsqueda. Lectura: empleado_listar_busqueda_alias. Escritura: solo admin_guardar_busqueda_alias / admin_eliminar_busqueda_alias.';

-- Semilla (misma familia que CATALOG_VERNACULAR_GROUPS en fuzzySearch.js).
insert into public.busqueda_alias (termino, apunta_a, tipo, notas)
select v.termino, v.apunta_a, v.tipo, 'semilla 20261204'
from (values
  ('acetaminofen', 'paracetamol', 'sinonimo'),
  ('paracetamol', 'acetaminofen', 'sinonimo'),
  ('tempra', 'paracetamol', 'sinonimo'),
  ('tylenol', 'paracetamol', 'sinonimo'),
  ('advil', 'ibuprofeno', 'sinonimo'),
  ('motrin', 'ibuprofeno', 'sinonimo'),
  ('clarityne', 'loratadina', 'sinonimo'),
  ('claritin', 'loratadina', 'sinonimo'),
  ('aspirina', 'acido acetilsalicilico', 'sinonimo'),
  ('viagra', 'sildenafil', 'sinonimo'),
  ('cialis', 'tadalafil', 'sinonimo'),
  ('terbutan', 'tervutan', 'sinonimo'),
  ('tervutan', 'oxitetraciclina', 'sinonimo'),
  ('suero', 'electrolit', 'sinonimo'),
  ('suero', 'pedialyte', 'sinonimo'),
  ('rehidratante', 'suero', 'sinonimo'),
  ('panal', 'incontinencia', 'sinonimo'),
  ('curita', 'bandaid', 'sinonimo'),
  ('curita', 'aposito', 'sinonimo'),
  ('condon', 'preservativo', 'sinonimo'),
  ('preservativo', 'condon', 'sinonimo'),
  ('cubrebocas', 'mascarilla', 'sinonimo'),
  ('mascarilla', 'cubrebocas', 'sinonimo'),
  ('bloqueador', 'protector solar', 'sinonimo'),
  ('bloqueador', 'fotoprotector', 'sinonimo'),
  ('dentifrico', 'pasta dental', 'sinonimo'),
  ('cotonete', 'hisopo', 'sinonimo'),
  ('formula', 'enfamil', 'sinonimo'),
  ('formula', 'similac', 'sinonimo'),
  ('sro', 'suero', 'abreviatura'),
  ('ac', 'acido', 'abreviatura'),
  ('bitamina', 'vitamina', 'errata'),
  ('kondon', 'condon', 'errata'),
  ('condom', 'condon', 'errata'),
  ('omeprasol', 'omeprazol', 'errata')
) as v(termino, apunta_a, tipo)
where v.apunta_a <> v.termino
on conflict (termino, apunta_a) do nothing;

-- ────────────────────────────────────────────────────────────────
-- Búsquedas sin resultado
-- ────────────────────────────────────────────────────────────────
create table if not exists public.busquedas_sin_resultado (
  id bigserial primary key,
  termino text not null,
  termino_norm text not null,
  usuario_id bigint,
  origen text,
  created_at timestamptz not null default now()
);

create index if not exists busquedas_sin_resultado_norm_idx
  on public.busquedas_sin_resultado (termino_norm, created_at desc);

alter table public.busquedas_sin_resultado enable row level security;
revoke all on public.busquedas_sin_resultado from anon, authenticated;
drop policy if exists busquedas_sin_resultado_sin_acceso_directo on public.busquedas_sin_resultado;
create policy busquedas_sin_resultado_sin_acceso_directo
  on public.busquedas_sin_resultado for all using (false) with check (false);

-- ────────────────────────────────────────────────────────────────
-- Motor de búsqueda (interno: no se concede a anon/authenticated)
-- ────────────────────────────────────────────────────────────────
-- Devuelve un jsonb array YA ORDENADO. Orden:
--   0 coincidencia exacta de EAN/SKU (si la hay, es lo único que devuelve)
--   1..10 rango de texto (nombre/marca idénticos → todos los tokens en la ficha)
--   a igual rango: con stock primero, luego por parecido, luego por nombre.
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

  v_todos := array(select x from unnest(string_to_array(v_norm, ' ')) as x where x <> '');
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
      (length(t.tok) >= 5 and t.tok !~ '[\d/-]') as permite_typo,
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
    from unnest(v_req) with ordinality as t(tok, ord)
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

-- RPC única de búsqueda (empleado). Tope 30 resultados.
create or replace function public.buscar_productos(
  p_session_token uuid,
  p_busqueda text,
  p_limite int default 20,
  p_origen text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
begin
  v_uid := public.fn_require_empleado(p_session_token);
  return public._buscar_productos_core(p_busqueda, least(coalesce(p_limite, 20), 30), p_origen, v_uid);
end;
$$;

grant execute on function public.buscar_productos(uuid, text, int, text) to anon, authenticated;

-- ────────────────────────────────────────────────────────────────
-- RPCs existentes, misma firma y misma forma de salida
-- ────────────────────────────────────────────────────────────────

-- Devoluciones, Pedidos mostrador y Cotizaciones (fallback): {id,nombre,sku,codigo_barras,precio,stock}
create or replace function public.empleado_buscar_productos_venta(
  p_session_token uuid,
  p_busqueda text,
  p_limite int default 12
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
  v_hits jsonb;
begin
  v_uid := public.fn_require_empleado(p_session_token);
  v_hits := public._buscar_productos_core(p_busqueda, greatest(1, least(coalesce(p_limite, 12), 30)), 'venta', v_uid);
  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'id', (e.v ->> 'id')::bigint,
        'nombre', e.v ->> 'nombre',
        'sku', e.v ->> 'sku',
        'codigo_barras', e.v ->> 'codigo_barras',
        'precio', round((e.v ->> 'precio')::numeric, 0),
        'stock', (e.v ->> 'stock')::numeric
      )
      order by e.ord
    )
    from jsonb_array_elements(v_hits) with ordinality as e(v, ord)
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_buscar_productos_venta(uuid, text, int) to anon, authenticated;

-- Cotizaciones (admin): {id,nombre,marca,presentacion,sku,codigo_barras,imagen_url,precio,stock}
create or replace function public.admin_buscar_productos_cotizacion(
  p_session_token uuid,
  p_busqueda text,
  p_limite int default 8
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
  v_hits jsonb;
begin
  v_uid := public.fn_require_admin(p_session_token);
  v_hits := public._buscar_productos_core(p_busqueda, greatest(1, least(coalesce(p_limite, 8), 20)), 'cotizacion', v_uid);
  return coalesce((
    select jsonb_agg(e.v - 'rango' order by e.ord)
    from jsonb_array_elements(v_hits) with ordinality as e(v, ord)
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.admin_buscar_productos_cotizacion(uuid, text, int) to anon, authenticated;

-- ────────────────────────────────────────────────────────────────
-- Lecturas del catálogo: no mandar busqueda_texto al front
-- La columna nueva pesa ~100 caracteres por producto (≈ +16 % por fila) y nadie
-- en el front la usa. Mismas funciones que sql/patch_catalogo_anaquel_sin_vitrina_20260928.sql
-- (con_lotes_pos y pos_delta), solo con "- 'busqueda_texto'".
-- empleado_listar_productos_staff (catálogo de Inventario, antes pr.*) va más abajo,
-- también con "- 'busqueda_texto'".
-- ────────────────────────────────────────────────────────────────
create or replace function public.empleado_listar_productos_con_lotes_pos(p_session_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(((to_jsonb(pr) - 'costo' - 'busqueda_texto') || jsonb_build_object('lotes', lt.js)) order by pr.nombre nulls last)
    from public.productos pr
    left join lateral (
      select
        coalesce(
          jsonb_agg(
            jsonb_build_object(
              'fecha_caducidad', l.fecha_caducidad,
              'cantidad_actual', l.cantidad_actual,
              'activo', l.activo
            )
            order by l.id
          ),
          '[]'::jsonb
        ) as js
      from public.lotes l
      where l.producto_id = pr.id
    ) lt on true
    where coalesce(pr.activo, true) is true
      and coalesce(pr.bajo_pedido, false) = false
  ), '[]'::jsonb);
end;
$$;

create or replace function public.empleado_listar_productos_pos_delta(
  p_session_token uuid,
  p_desde timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
begin
  v_dummy := public.fn_require_empleado(p_session_token);

  return jsonb_build_object(
    'ahora', clock_timestamp(),
    'productos', coalesce((
      select jsonb_agg(((to_jsonb(pr) - 'costo' - 'busqueda_texto') || jsonb_build_object('lotes', lt.js)) order by pr.nombre nulls last)
      from public.productos pr
      left join lateral (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'id', l.id,
              'numero_lote', l.numero_lote,
              'fecha_caducidad', l.fecha_caducidad,
              'cantidad_actual', l.cantidad_actual,
              'activo', l.activo
            )
            order by l.id
          ),
          '[]'::jsonb
        ) as js
        from public.lotes l
        where l.producto_id = pr.id
      ) lt on true
      where pr.updated_at >= p_desde
        and coalesce(pr.bajo_pedido, false) = false
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.empleado_listar_productos_con_lotes_pos(uuid) from public;
grant execute on function public.empleado_listar_productos_con_lotes_pos(uuid) to anon, authenticated;
revoke all on function public.empleado_listar_productos_pos_delta(uuid, timestamptz) from public;
grant execute on function public.empleado_listar_productos_pos_delta(uuid, timestamptz) to anon, authenticated;

-- ────────────────────────────────────────────────────────────────
-- Sinónimos: lectura (empleado) y escritura (admin)
-- Las tres lecturas son VOLATILE a propósito: fn_require_empleado / fn_require_admin
-- renuevan la sesión con un UPDATE, y PostgREST corre las funciones STABLE en una
-- transacción de solo lectura (HTTP 405, y el front se tragaba el error).
-- ────────────────────────────────────────────────────────────────

create or replace function public.empleado_listar_busqueda_alias(p_session_token uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
begin
  v_uid := public.fn_require_empleado(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object('termino', a.termino, 'apunta_a', a.apunta_a, 'tipo', a.tipo)
                     order by a.termino, a.id)
    from public.busqueda_alias a
    where a.activo
  ), '[]'::jsonb);
end;
$$;

create or replace function public.admin_listar_busqueda_alias(p_session_token uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
begin
  v_uid := public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.id, 'termino', a.termino, 'apunta_a', a.apunta_a, 'tipo', a.tipo,
      'activo', a.activo, 'notas', a.notas, 'updated_at', a.updated_at
    ) order by a.termino, a.id)
    from public.busqueda_alias a
  ), '[]'::jsonb);
end;
$$;

-- p_id null = alta. termino y apunta_a se normalizan aquí (misma función que la búsqueda).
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
  if v_term = '' or v_term ~ '\s' then
    raise exception 'El término debe ser una sola palabra';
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

create or replace function public.admin_eliminar_busqueda_alias(p_session_token uuid, p_id bigint)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
  v_n int;
begin
  v_uid := public.fn_require_admin(p_session_token);
  delete from public.busqueda_alias where id = p_id;
  get diagnostics v_n = row_count;
  return jsonb_build_object('eliminados', v_n);
end;
$$;

-- Lo más buscado sin resultado (para decidir qué sinónimo falta).
create or replace function public.admin_listar_busquedas_sin_resultado(
  p_session_token uuid,
  p_dias int default 30,
  p_limite int default 40
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_uid bigint;
begin
  v_uid := public.fn_require_admin(p_session_token);
  return coalesce((
    select jsonb_agg(to_jsonb(r) order by r.veces desc, r.ultima desc)
    from (
      select b.termino_norm as termino, count(*)::int as veces, max(b.created_at) as ultima
      from public.busquedas_sin_resultado b
      where b.created_at > now() - make_interval(days => greatest(1, least(coalesce(p_dias, 30), 365)))
      group by b.termino_norm
      order by count(*) desc, max(b.created_at) desc
      limit greatest(1, least(coalesce(p_limite, 40), 200))
    ) r
  ), '[]'::jsonb);
end;
$$;

grant execute on function public.empleado_listar_busqueda_alias(uuid) to anon, authenticated;
grant execute on function public.admin_listar_busqueda_alias(uuid) to anon, authenticated;
grant execute on function public.admin_guardar_busqueda_alias(uuid, bigint, text, text, text, boolean) to anon, authenticated;
grant execute on function public.admin_eliminar_busqueda_alias(uuid, bigint) to anon, authenticated;
grant execute on function public.admin_listar_busquedas_sin_resultado(uuid, int, int) to anon, authenticated;

-- Catálogo de Inventario (staff): definición viva de producción, único cambio:
-- jsonb_agg((to_jsonb(x) - 'busqueda_texto') ...) en lugar de jsonb_agg(to_jsonb(x) ...).
create or replace function public.empleado_listar_productos_staff(
  p_session_token uuid,
  p_solo_activos boolean default false,
  p_desde timestamptz default null,
  p_offset integer default 0,
  p_limit integer default 1000
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_dummy bigint;
  v_limit integer;
  v_offset integer;
begin
  v_dummy := public.fn_require_empleado(p_session_token);
  v_limit := coalesce(p_limit, 1000);
  if v_limit < 1 or v_limit > 1000 then
    v_limit := 1000;
  end if;
  v_offset := greatest(coalesce(p_offset, 0), 0);

  return coalesce((
    select jsonb_agg((to_jsonb(x) - 'busqueda_texto') order by x.nombre nulls last, x.id)
    from (
      select pr.*
      from public.productos pr
      where (p_solo_activos is not true or pr.activo is true)
        and (p_desde is null or pr.updated_at >= p_desde)
      order by pr.nombre nulls last, pr.id
      offset v_offset
      limit v_limit
    ) x
  ), '[]'::jsonb);
end;
$$;

notify pgrst, 'reload schema';

-- Verificación
select
  (select count(*) from public.productos) as productos,
  (select count(*) from public.productos where busqueda_texto is null) as sin_busqueda_texto,
  (select count(*) from public.busqueda_alias where activo) as alias_activos,
  public.fc_norm_busqueda('Paracetamol 500 MG. Tab C/20') as ejemplo_norm;

commit;

-- ════════════════════════════════════════════════════════════════
-- ROLLBACK (descomentar y correr SOLO si hay que deshacer; no borra datos de productos)
-- Restaura las dos RPCs a su versión anterior (ilike) y quita lo nuevo.
-- Conservan la guarda length(v_digits) >= 4 (sin ella, una búsqueda sin dígitos
-- queda como like '%%' y devuelve el catálogo entero: bug corregido el 25-oct).
-- Las dos lecturas del POS (con_lotes_pos y pos_delta) se dejan SIN busqueda_texto:
-- el front no la usa; si hace falta volver a la versión anterior, ver
-- sql/patch_catalogo_anaquel_sin_vitrina_20260928.sql.
-- ════════════════════════════════════════════════════════════════
-- begin;
--
-- create or replace function public.empleado_buscar_productos_venta(
--   p_session_token uuid, p_busqueda text, p_limite int default 12)
-- returns jsonb language plpgsql security definer set search_path = public, pg_temp
-- as $rb1$
-- declare v_dummy bigint; v_q text; v_digits text; v_lim int;
-- begin
--   v_dummy := public.fn_require_empleado(p_session_token);
--   v_q := trim(coalesce(p_busqueda, ''));
--   v_digits := regexp_replace(v_q, '\D', '', 'g');
--   v_lim := greatest(1, least(coalesce(p_limite, 12), 30));
--   if length(v_q) < 2 then return '[]'::jsonb; end if;
--   return coalesce((
--     select jsonb_agg(to_jsonb(r) order by r.nombre)
--     from (
--       select p.id, p.nombre, p.sku, p.codigo_barras,
--              round(coalesce(p.precio, 0), 0) as precio, coalesce(p.stock, 0) as stock
--       from public.productos p
--       where coalesce(p.activo, true) = true
--         and (p.nombre ilike '%' || v_q || '%'
--              or coalesce(p.sku, '') ilike '%' || v_q || '%'
--              or (length(v_digits) >= 4
--                  and regexp_replace(coalesce(p.codigo_barras, ''), '\D', '', 'g') like '%' || v_digits || '%'))
--       order by p.nombre limit v_lim
--     ) r
--   ), '[]'::jsonb);
-- end;
-- $rb1$;
--
-- create or replace function public.admin_buscar_productos_cotizacion(
--   p_session_token uuid, p_busqueda text, p_limite int default 8)
-- returns jsonb language plpgsql security definer set search_path = public, pg_temp
-- as $rb2$
-- declare v_dummy bigint; v_q text; v_digits text; v_lim int;
-- begin
--   v_dummy := public.fn_require_admin(p_session_token);
--   v_q := trim(coalesce(p_busqueda, ''));
--   v_digits := regexp_replace(v_q, '\D', '', 'g');
--   v_lim := greatest(1, least(coalesce(p_limite, 8), 20));
--   if length(v_q) < 2 then return '[]'::jsonb; end if;
--   return coalesce((
--     select jsonb_agg(to_jsonb(r) order by r.nombre)
--     from (
--       select p.id, p.nombre, p.marca, p.presentacion, p.sku, p.codigo_barras, p.imagen_url,
--              round(coalesce(p.precio, 0), 2) as precio, coalesce(p.stock, 0) as stock
--       from public.productos p
--       where coalesce(p.activo, true) = true
--         and (p.nombre ilike '%' || v_q || '%'
--              or coalesce(p.marca, '') ilike '%' || v_q || '%'
--              or coalesce(p.sku, '') ilike '%' || v_q || '%'
--              or (length(v_digits) >= 4
--                  and regexp_replace(coalesce(p.codigo_barras, ''), '\D', '', 'g') like '%' || v_digits || '%'))
--       order by p.nombre limit v_lim
--     ) r
--   ), '[]'::jsonb);
-- end;
-- $rb2$;
--
-- drop function if exists public.buscar_productos(uuid, text, int, text);
-- drop function if exists public._buscar_productos_core(text, int, text, bigint);
-- drop function if exists public.empleado_listar_busqueda_alias(uuid);
-- drop function if exists public.admin_listar_busqueda_alias(uuid);
-- drop function if exists public.admin_guardar_busqueda_alias(uuid, bigint, text, text, text, boolean);
-- drop function if exists public.admin_eliminar_busqueda_alias(uuid, bigint);
-- drop function if exists public.admin_listar_busquedas_sin_resultado(uuid, int, int);
-- drop table if exists public.busquedas_sin_resultado;
-- drop table if exists public.busqueda_alias;
-- drop trigger if exists trg_productos_busqueda_texto on public.productos;
-- drop function if exists public.trg_productos_busqueda_texto();
-- drop index if exists public.productos_busqueda_texto_trgm_idx;
-- alter table public.productos drop column if exists busqueda_texto;
-- drop function if exists public.fc_producto_busqueda_texto(public.productos);
-- drop function if exists public.fc_norm_busqueda(text);
-- drop function if exists public.fc_unaccent(text);
-- -- Las extensiones unaccent y pg_trgm se dejan (otros objetos podrían usarlas).
--
-- commit;
