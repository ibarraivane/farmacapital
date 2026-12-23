-- Buscador de la receta: alternativas para el médico (2026-12-16)
--
-- Al elegir un grupo (principio activo) en el buscador, la doctora ve además:
--   1) «También contienen X»: productos que combinan X con otro principio activo.
--   2) «Otras opciones de la misma clase»: otros principios activos de la misma
--      clase terapéutica ATC de la OMS (nivel 4, p. ej. P02CA = derivados del
--      bencimidazol: albendazol ↔ mebendazol).
--
-- No son equivalentes: la dosis y las indicaciones cambian. Solo se muestran
-- como opciones; la elección es del médico.
--
-- Clases heterogéneas (las «otros …» de la ATC) se marcan alternativas = false
-- y no generan sugerencias.

-- ── Tablas ─────────────────────────────────────────────────────────────────

create table if not exists public.clase_terapeutica (
  atc          text primary key check (atc ~ '^[A-Z][0-9]{2}[A-Z]{2}$'),
  nombre       text not null,
  alternativas boolean not null default true,
  updated_at   timestamptz not null default now()
);

create table if not exists public.principio_activo_clase (
  -- Principio activo normalizado, igual que una pieza de fn_grupo_principio_activo().
  sustancia  text primary key,
  -- Código ATC: 7 caracteres si se conoce la sustancia exacta, 5 si solo la clase.
  atc        text not null check (atc ~ '^[A-Z][0-9]{2}[A-Z]{2}([0-9]{2})?$'),
  revisado   boolean not null default false,
  notas      text,
  updated_at timestamptz not null default now()
);

alter table public.clase_terapeutica enable row level security;
alter table public.principio_activo_clase enable row level security;
-- Sin políticas: solo las funciones SECURITY DEFINER las leen.

-- ── Clases ─────────────────────────────────────────────────────────────────

insert into public.clase_terapeutica (atc, nombre, alternativas) values
  ('A02AA', 'Antiácidos con magnesio', true),
  ('A02AC', 'Antiácidos con calcio', true),
  ('A02BB', 'Prostaglandinas', true),
  ('A02BC', 'Inhibidores de la bomba de protones', true),
  ('A03AA', 'Antiespasmódicos sintéticos', true),
  ('A03BB', 'Antiespasmódicos derivados de la belladona', true),
  ('A03FA', 'Procinéticos', true),
  ('A04AA', 'Antieméticos antagonistas 5-HT3', true),
  ('A05AA', 'Ácidos biliares', true),
  ('A06AB', 'Laxantes estimulantes', true),
  ('A06AC', 'Laxantes formadores de volumen', true),
  ('A06AD', 'Laxantes osmóticos', true),
  ('A07DA', 'Antidiarreicos antipropulsivos', true),
  ('A07EC', 'Aminosalicilatos', true),
  ('A07FA', 'Probióticos antidiarreicos', true),
  ('A08AA', 'Anorexígenos de acción central', true),
  ('A08AB', 'Antiobesidad de acción periférica', true),
  ('A10AE', 'Insulinas de acción prolongada', true),
  ('A10BA', 'Biguanidas', true),
  ('A10BB', 'Sulfonilureas', true),
  ('A10BF', 'Inhibidores de alfa-glucosidasa', true),
  ('A10BG', 'Tiazolidinedionas', true),
  ('A10BH', 'Inhibidores de DPP-4 (gliptinas)', true),
  ('A10BJ', 'Agonistas del receptor GLP-1', true),
  ('A10BK', 'Inhibidores de SGLT2', true),
  ('A11CC', 'Vitamina D y análogos', true),
  ('A11GA', 'Vitamina C', true),
  ('B01AB', 'Heparinoides', true),
  ('B01AC', 'Antiagregantes plaquetarios', true),
  ('B01AF', 'Inhibidores directos del factor Xa', true),
  ('B03AA', 'Hierro ferroso oral', true),
  ('B03AB', 'Hierro férrico oral', true),
  ('B03AC', 'Hierro parenteral', true),
  ('B03BA', 'Vitamina B12', true),
  ('B03BB', 'Ácido fólico', true),
  ('C01BC', 'Antiarrítmicos clase IC', true),
  ('C01DA', 'Nitratos orgánicos', true),
  ('C02AB', 'Antihipertensivos de acción central (metildopa)', true),
  ('C03AA', 'Diuréticos tiazídicos', true),
  ('C03BA', 'Diuréticos tipo tiazida', true),
  ('C03CA', 'Diuréticos de asa', true),
  ('C03DA', 'Antagonistas de aldosterona', true),
  ('C04AD', 'Vasodilatadores periféricos derivados de purina', true),
  ('C05CA', 'Venotónicos bioflavonoides', true),
  ('C07AA', 'Betabloqueadores no selectivos', true),
  ('C07AB', 'Betabloqueadores cardioselectivos', true),
  ('C07AG', 'Bloqueadores alfa y beta', true),
  ('C08CA', 'Calcioantagonistas dihidropiridínicos', true),
  ('C08DA', 'Calcioantagonistas fenilalquilaminas', true),
  ('C09AA', 'Inhibidores de la ECA', true),
  ('C09CA', 'Antagonistas de angiotensina II (ARA II)', true),
  ('C10AA', 'Estatinas', true),
  ('C10AB', 'Fibratos', true),
  ('D01AC', 'Antimicóticos tópicos imidazólicos', true),
  ('D05BA', 'Psoralenos', true),
  ('D06BA', 'Sulfonamidas tópicas', true),
  ('D07AC', 'Corticoides tópicos potentes', true),
  ('D10AD', 'Retinoides tópicos para acné', true),
  ('G03AD', 'Anticonceptivos de emergencia', true),
  ('G03CA', 'Estrógenos', true),
  ('G03DA', 'Progestágenos derivados del pregneno', true),
  ('G03XB', 'Antiprogestágenos', true),
  ('G04BD', 'Antiespasmódicos urinarios', true),
  ('G04BE', 'Inhibidores de PDE5 (disfunción eréctil)', true),
  ('G04CA', 'Alfabloqueadores para próstata', true),
  ('G04CB', 'Inhibidores de 5-alfa reductasa', true),
  ('H02AB', 'Glucocorticoides', true),
  ('H03AA', 'Hormonas tiroideas', true),
  ('H03BB', 'Antitiroideos', true),
  ('J01AA', 'Tetraciclinas', true),
  ('J01CA', 'Penicilinas de amplio espectro', true),
  ('J01CE', 'Penicilinas sensibles a betalactamasa', true),
  ('J01CF', 'Penicilinas resistentes a betalactamasa', true),
  ('J01DB', 'Cefalosporinas de 1.ª generación', true),
  ('J01DC', 'Cefalosporinas de 2.ª generación', true),
  ('J01DD', 'Cefalosporinas de 3.ª generación', true),
  ('J01DH', 'Carbapenémicos', true),
  ('J01FA', 'Macrólidos', true),
  ('J01FF', 'Lincosamidas', true),
  ('J01GB', 'Aminoglucósidos', true),
  ('J01MA', 'Fluoroquinolonas', true),
  ('J01XE', 'Nitrofuranos', true),
  ('J02AC', 'Antimicóticos sistémicos triazólicos', true),
  ('J05AB', 'Antivirales para herpes', true),
  ('J05AC', 'Antivirales para influenza (aminas cíclicas)', true),
  ('J05AH', 'Inhibidores de neuraminidasa', true),
  ('L02BB', 'Antiandrógenos', true),
  ('L04AA', 'Inmunosupresores selectivos', true),
  ('M01AB', 'AINE derivados del ácido acético', true),
  ('M01AC', 'AINE oxicams', true),
  ('M01AE', 'AINE derivados del ácido propiónico', true),
  ('M01AG', 'AINE fenamatos', true),
  ('M01AH', 'AINE inhibidores de COX-2 (coxibs)', true),
  ('M04AA', 'Inhibidores de la xantina oxidasa', true),
  ('M04AC', 'Antigotosos (colchicina)', true),
  ('M05BA', 'Bisfosfonatos', true),
  ('N01BA', 'Anestésicos locales tipo éster', true),
  ('N01BB', 'Anestésicos locales tipo amida', true),
  ('N02BA', 'Analgésicos salicilatos', true),
  ('N02BB', 'Analgésicos pirazolonas', true),
  ('N02BE', 'Analgésicos anilidas (paracetamol)', true),
  ('N02CC', 'Triptanes', true),
  ('N03AA', 'Antiepilépticos barbitúricos', true),
  ('N03AB', 'Antiepilépticos hidantoínas', true),
  ('N03AF', 'Antiepilépticos carboxamidas', true),
  ('N03AG', 'Antiepilépticos derivados de ácidos grasos', true),
  ('N05AH', 'Antipsicóticos diazepinas, oxazepinas y tiazepinas', true),
  ('N05BB', 'Ansiolíticos derivados del difenilmetano', true),
  ('N05CH', 'Agonistas de melatonina', true),
  ('N06AB', 'Antidepresivos ISRS', true),
  ('N07CA', 'Antivertiginosos', true),
  ('P01AB', 'Nitroimidazoles', true),
  ('P01BA', 'Aminoquinolinas', true),
  ('P02CA', 'Antiparasitarios derivados del bencimidazol', true),
  ('P02CF', 'Antiparasitarios avermectinas', true),
  ('P03AC', 'Escabicidas piretrinas', true),
  ('R01AA', 'Descongestionantes nasales', true),
  ('R01AD', 'Corticoides nasales', true),
  ('R03AC', 'Broncodilatadores beta-2 inhalados', true),
  ('R03BA', 'Corticoides inhalados', true),
  ('R03BB', 'Anticolinérgicos inhalados', true),
  ('R03DA', 'Xantinas', true),
  ('R03DC', 'Antagonistas de leucotrienos', true),
  ('R05CA', 'Expectorantes', true),
  ('R05CB', 'Mucolíticos', true),
  ('R05DA', 'Antitusivos derivados del opio', true),
  ('R05DB', 'Antitusivos de acción periférica', true),
  ('R06AA', 'Antihistamínicos éteres aminoalquílicos', true),
  ('R06AB', 'Antihistamínicos alquilaminas', true),
  ('R06AC', 'Antihistamínicos etilendiaminas', true),
  ('R06AE', 'Antihistamínicos derivados de piperazina', true),
  ('R06AX', 'Antihistamínicos de segunda generación', true),
  ('S01AA', 'Antibióticos oftálmicos', true),
  ('S01EC', 'Glaucoma: inhibidores de anhidrasa carbónica', true),
  ('S01ED', 'Glaucoma: betabloqueadores', true),
  ('S01EE', 'Glaucoma: análogos de prostaglandinas', true),
  ('S01GA', 'Descongestionantes oftálmicos', true),
  ('S01GX', 'Antialérgicos oftálmicos', true)
on conflict (atc) do update
  set nombre = excluded.nombre, alternativas = excluded.alternativas, updated_at = now();

-- ── Principios activos del catálogo (claves de fn_grupo_principio_activo) ──
-- Propuesta hecha por software con la ATC de la OMS. revisado = false hasta que
-- la doctora o el responsable sanitario la confirmen.

insert into public.principio_activo_clase (sustancia, atc) values
  ('acarbosa','A10BF01'),
  ('aceclofenaco','M01AB16'),
  ('acemetacina','M01AB11'),
  ('acetilcisteina','R05CB01'),
  ('acetonido de fluocinolona','D07AC04'),
  ('fluocinolona','D07AC04'),
  ('fluocinolona acetonido','D07AC04'),
  ('aciclovir','J05AB01'),
  ('valaciclovir','J05AB11'),
  ('acido acetilsalicilico','N02BA01'),
  ('acido alendronico','M05BA04'),
  ('acido ascorbico','A11GA01'),
  ('acido ascorbico vitamina c','A11GA01'),
  ('vitamina c','A11GA01'),
  ('acido folico','B03BB01'),
  ('acido mefenamico','M01AG01'),
  ('acido ursodeoxicolico','A05AA02'),
  ('ursodesoxicolico','A05AA02'),
  ('albendazol','P02CA03'),
  ('mebendazol','P02CA01'),
  ('ivermectina','P02CF01'),
  ('alopurinol','M04AA01'),
  ('colchicina','M04AC01'),
  ('ambroxol','R05CB06'),
  ('bromhexina','R05CB02'),
  ('carbocisteina','R05CB03'),
  ('guaifenesina','R05CA03'),
  ('dextrometorfano','R05DA09'),
  ('benzonatato','R05DB01'),
  ('benzonato','R05DB01'),
  ('levodropropizina','R05DB27'),
  ('dropropizina','R05DB19'),
  ('amikacina','J01GB06'),
  ('gentamicina','J01GB03'),
  ('amlodipino','C08CA01'),
  ('felodipino','C08CA02'),
  ('nifedipino','C08CA05'),
  ('lercanidipino','C08CA13'),
  ('verapamilo','C08DA01'),
  ('amoxicilina','J01CA04'),
  ('ampicilina','J01CA01'),
  ('bencilpenicilina','J01CE01'),
  ('dicloxacilina','J01CF01'),
  ('apixaban','B01AF02'),
  ('rivaroxaban','B01AF01'),
  ('clopidogrel','B01AC04'),
  ('sulodexida','B01AB11'),
  ('atenolol','C07AB03'),
  ('bisoprolol','C07AB07'),
  ('metoprolol','C07AB02'),
  ('propranolol','C07AA05'),
  ('carvedilol','C07AG02'),
  ('atorvastatina','C10AA05'),
  ('pravastatina','C10AA03'),
  ('rosuvastatina','C10AA07'),
  ('bezafibrato','C10AB02'),
  ('gemfibrozilo','C10AB04'),
  ('azitromicina','J01FA10'),
  ('claritromicina','J01FA09'),
  ('eritromicina','J01FA01'),
  ('clindamicina','J01FF01'),
  ('lincomicina','J01FF02'),
  ('bacillus clausii','A07FA'),
  ('esporas de bacillus clausii','A07FA'),
  ('bacillus coagulans','A07FA'),
  ('lactobacillus','A07FA'),
  ('lactobacillus reuteri dsm','A07FA'),
  ('loperamida','A07DA03'),
  ('mesalazina','A07EC02'),
  ('beclometasona','R03BA01'),
  ('budesonida','R03BA02'),
  ('furoato de mometasona','R01AD09'),
  ('salbutamol','R03AC02'),
  ('ipratropio','R03BB01'),
  ('teofilina','R03DA04'),
  ('montelukast','R03DC03'),
  ('benzocaina','N01BA05'),
  ('lidocaina','N01BB02'),
  ('betahistina','N07CA01'),
  ('cinarizina','N07CA02'),
  ('flunarizina','N07CA03'),
  ('betametasona','H02AB01'),
  ('dexametasona','H02AB02'),
  ('prednisolona','H02AB06'),
  ('prednisona','H02AB07'),
  ('hidrocortisona','H02AB09'),
  ('deflazacort','H02AB13'),
  ('bicalutamida','L02BB03'),
  ('leflunomida','L04AA13'),
  ('bifonazol','D01AC10'),
  ('clotrimazol','D01AC01'),
  ('miconazol','D01AC02'),
  ('nitrato de miconazol','D01AC02'),
  ('ketoconazol','D01AC08'),
  ('fluconazol','J02AC01'),
  ('bimatoprost','S01EE03'),
  ('latanoprost','S01EE01'),
  ('dorzolamida','S01EC03'),
  ('timolol','S01ED01'),
  ('cloranfenicol','S01AA01'),
  ('tobramicina','S01AA12'),
  ('nafazolina','S01GA01'),
  ('olopatadina','S01GX09'),
  ('epinastina','S01GX10'),
  ('trimebutina','A03AA05'),
  ('dicicloverina','A03AA07'),
  ('butilhioscina','A03BB01'),
  ('hioscina','A03BB01'),
  ('metoclopramida','A03FA01'),
  ('cisaprida','A03FA02'),
  ('itoprida','A03FA07'),
  ('cinitaprida','A03FA08'),
  ('ondansetron','A04AA01'),
  ('bumetanida','C03CA02'),
  ('furosemida','C03CA01'),
  ('hidroclorotiazida','C03AA03'),
  ('clortalidona','C03BA04'),
  ('espironolactona','C03DA01'),
  ('calcitriol','A11CC04'),
  ('colecalciferol','A11CC05'),
  ('losartan','C09CA01'),
  ('losartan potasico','C09CA01'),
  ('valsartan','C09CA03'),
  ('irbesartan','C09CA04'),
  ('candesartan cilexetilo','C09CA06'),
  ('telmisartan','C09CA07'),
  ('olmesartan','C09CA08'),
  ('captopril','C09AA01'),
  ('enalapril','C09AA02'),
  ('lisinopril','C09AA03'),
  ('ramipril','C09AA05'),
  ('metildopa','C02AB01'),
  ('dinitrato de isosorbida','C01DA08'),
  ('propafenona','C01BC03'),
  ('pentoxifilina','C04AD03'),
  ('diosmina','C05CA03'),
  ('hidrosmina','C05CA05'),
  ('diosmina hesperidina','C05CA53'),
  ('carbamazepina','N03AF01'),
  ('oxcarbazepina','N03AF02'),
  ('fenitoina','N03AB02'),
  ('primidona','N03AA03'),
  ('valproato de magnesio','N03AG01'),
  ('cefalexina','J01DB01'),
  ('cefalotina','J01DB03'),
  ('cefadroxil','J01DB05'),
  ('cefuroxima','J01DC02'),
  ('cefaclor','J01DC04'),
  ('cefotaxima','J01DD01'),
  ('ceftazidima','J01DD02'),
  ('ceftriaxona','J01DD04'),
  ('ceftibuteno','J01DD14'),
  ('ertapenem','J01DH03'),
  ('celecoxib','M01AH01'),
  ('parecoxib','M01AH04'),
  ('etoricoxib','M01AH05'),
  ('meloxicam','M01AC06'),
  ('piroxicam','M01AC01'),
  ('diclofenaco','M01AB05'),
  ('diclofenaco potasico','M01AB05'),
  ('diclofenaco sodico','M01AB05'),
  ('indometacina','M01AB01'),
  ('sulindaco','M01AB02'),
  ('ketorolaco','M01AB15'),
  ('ketorolaco trometamina','M01AB15'),
  ('ibuprofeno','M01AE01'),
  ('naproxeno','M01AE02'),
  ('naproxeno sodico','M01AE02'),
  ('ketoprofeno','M01AE03'),
  ('flurbiprofeno','M01AE09'),
  ('dexketoprofeno','M01AE17'),
  ('cetirizina','R06AE07'),
  ('levocetirizina','R06AE09'),
  ('hidroxizina','N05BB01'),
  ('loratadina','R06AX13'),
  ('ketotifeno','R06AX17'),
  ('fexofenadina','R06AX26'),
  ('desloratadina','R06AX27'),
  ('difenhidramina','R06AA02'),
  ('dimenhidrinato','R06AA11'),
  ('clorfenamina','R06AB04'),
  ('cloropiramina','R06AC03'),
  ('cianocobalamina','B03BA01'),
  ('cobamamida','B03BA04'),
  ('ciprofloxacino','J01MA02'),
  ('ciprofloxacino g i','J01MA02'),
  ('ofloxacino','J01MA01'),
  ('levofloxacino','J01MA12'),
  ('moxifloxacino','J01MA14'),
  ('nitrofurantoina','J01XE01'),
  ('citalopram','N06AB04'),
  ('escitalopram','N06AB10'),
  ('fluoxetina','N06AB03'),
  ('paroxetina','N06AB05'),
  ('sertralina','N06AB06'),
  ('olanzapina','N05AH03'),
  ('quetiapina','N05AH04'),
  ('melatonina','N05CH01'),
  ('doxiciclina','J01AA02'),
  ('oxitetraciclina','J01AA06'),
  ('clorhidrato de minociclina','J01AA08'),
  ('complejo polimaltosado ferrico','B03AB05'),
  ('fumarato ferroso','B03AA02'),
  ('sulfato ferroso','B03AA07'),
  ('dapagliflozina','A10BK01'),
  ('empagliflozina','A10BK03'),
  ('glibenclamida','A10BB01'),
  ('glimepirida','A10BB12'),
  ('sitagliptina','A10BH01'),
  ('linagliptina','A10BH05'),
  ('metformina','A10BA02'),
  ('pioglitazona','A10BG03'),
  ('semaglutida','A10BJ06'),
  ('insulina glargina','A10AE04'),
  ('dexlansoprazol','A02BC06'),
  ('esomeprazol','A02BC05'),
  ('lansoprazol','A02BC03'),
  ('omeprazol','A02BC01'),
  ('pantoprazol','A02BC02'),
  ('misoprostol','A02BB01'),
  ('hidroxido de magnesio','A02AA04'),
  ('carbonato de magnesio','A02AA01'),
  ('carbonato de calcio','A02AC01'),
  ('estradiol','G03CA03'),
  ('progesterona','G03DA04'),
  ('progesterona micronizada','G03DA04'),
  ('levonorgestrel','G03AD01'),
  ('mifepristona','G03XB01'),
  ('fentermina','A08AA01'),
  ('orlistat','A08AB01'),
  ('tamsulosina','G04CA02'),
  ('finasterida','G04CB01'),
  ('sildenafil','G04BE03'),
  ('tadalafil','G04BE08'),
  ('tolterodina','G04BD07'),
  ('levotiroxina','H03AA01'),
  ('levotiroxina sodica','H03AA01'),
  ('tiamazol','H03BB02'),
  ('hidroxicloroquina','P01BA02'),
  ('metronidazol','P01AB01'),
  ('lactulosa','A06AD11'),
  ('plantago psyllium','A06AC01'),
  ('senosidos','A06AB06'),
  ('senosidos a b','A06AB06'),
  ('picosulfato de sodio','A06AB08'),
  ('picosulfato sodico','A06AB08'),
  ('metamizol sodico','N02BB02'),
  ('paracetamol','N02BE01'),
  ('sumatriptan','N02CC01'),
  ('zolmitriptano','N02CC03'),
  ('metoxaleno','D05BA02'),
  ('metoxaleno ammoidin','D05BA02'),
  ('oseltamivir','J05AH02'),
  ('rimantadina','J05AC02'),
  ('oximetazolina','R01AA05'),
  ('clrhidrato de oximetazolina','R01AA05'),
  ('permetrina','P03AC04'),
  ('sulfadiazina de plata','D06BA01'),
  ('tretinoina','D10AD01')
on conflict (sustancia) do update
  set atc = excluded.atc, updated_at = now()
  where principio_activo_clase.revisado = false;

-- ── Función ────────────────────────────────────────────────────────────────

create or replace function public.empleado_alternativas_medicamento_receta(
  p_session_token uuid,
  p_grupo text,
  p_limit integer default 12
) returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_lim    int := greatest(1, least(coalesce(p_limit, 12), 30));
  v_hoy    date := (now() at time zone 'America/Mexico_City')::date;
  v_grupo  text := public.fn_grupo_principio_activo(p_grupo);
  v_comps  text[];
  v_atc    text;
  v_clase  text;
  v_nombre text;
  v_alt    boolean;
  v_out    jsonb;
begin
  perform public.fn_require_empleado(p_session_token);

  if v_grupo is null or v_grupo = '' then
    return jsonb_build_object('grupo', '', 'clase', null, 'combinados', '[]'::jsonb, 'misma_clase', '[]'::jsonb);
  end if;

  v_comps := string_to_array(v_grupo, ' / ');

  if array_length(v_comps, 1) = 1 then
    select pc.atc, ct.atc, ct.nombre, ct.alternativas
      into v_atc, v_clase, v_nombre, v_alt
    from public.principio_activo_clase pc
    join public.clase_terapeutica ct on ct.atc = left(pc.atc, 5)
    where pc.sustancia = v_comps[1];
  end if;

  with prods as (
    select
      p.id, p.nombre, p.principio_activo, p.concentracion, p.forma_farmaceutica,
      p.presentacion, p.marca, p.precio, p.bajo_pedido, p.controlado,
      p.requiere_receta, p.stock,
      public.fn_grupo_principio_activo(p.principio_activo) as grupo,
      regexp_replace(public.fn_norm_busqueda(btrim(coalesce(p.forma_farmaceutica, ''))), 's$', '') as forma_n
    from public.productos p
    where coalesce(p.activo, true)
      and coalesce(p.tipo, '') <> 'servicio'
      and coalesce(p.principio_activo, '') <> ''
  ),
  formas_grupo as (
    select array_agg(distinct forma_n) f from prods where grupo = v_grupo and forma_n <> ''
  ),
  candidatos as (
    -- 1) Combinados que contienen todos los principios del grupo, y algo más.
    select pr.*, 'combinado'::text as relacion, null::text as atc
    from prods pr
    where pr.grupo <> v_grupo
      and string_to_array(pr.grupo, ' / ') @> v_comps
    union all
    -- 2) Otro principio activo (solo, no combinado) de la misma clase ATC.
    select pr.*, 'misma_clase'::text, pc.atc
    from prods pr
    join public.principio_activo_clase pc on pc.sustancia = pr.grupo
    where v_clase is not null
      and coalesce(v_alt, false)
      and position(' / ' in pr.grupo) = 0
      and pr.grupo <> v_grupo
      and left(pc.atc, 5) = v_clase
      -- misma sustancia capturada con otro nombre (p. ej. «losartán potásico»): ya sale en la búsqueda
      and not (length(pc.atc) = 7 and length(v_atc) = 7 and pc.atc = v_atc)
  ),
  con_lotes as (
    select c.*, lt.n_lotes, lt.vigente, lt.cad
    from candidatos c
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
      where l.producto_id = c.id
    ) lt on true
  ),
  calc as (
    select
      k.*,
      case when coalesce(k.n_lotes, 0) = 0 then greatest(coalesce(k.stock, 0), 0)::int
           else k.vigente::int end as existencia_v,
      case when coalesce(k.n_lotes, 0) = 0 then null else k.cad end as cad_v,
      coalesce(k.forma_n = any (fg.f), false) as misma_forma
    from con_lotes k
    cross join formas_grupo fg
  ),
  ranked as (
    select
      c.*,
      row_number() over (
        partition by c.relacion
        order by (c.existencia_v > 0) desc, c.misma_forma desc, c.cad_v asc nulls last,
                 c.existencia_v desc, public.fn_norm_busqueda(c.nombre), c.id
      ) as rn
    from calc c
  ),
  filas as (
    select
      r.relacion, r.rn,
      jsonb_build_object(
        'id', r.id,
        'nombre', r.nombre,
        'principio_activo', r.principio_activo,
        'grupo', r.grupo,
        'relacion', r.relacion,
        'atc', r.atc,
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
      ) as j
    from ranked r
    where r.rn <= v_lim
  )
  select jsonb_build_object(
    'grupo', v_grupo,
    'clase', case when v_clase is not null and coalesce(v_alt, false)
                  then jsonb_build_object('atc', v_clase, 'nombre', v_nombre) end,
    'combinados', coalesce((select jsonb_agg(j order by rn) from filas where relacion = 'combinado'), '[]'::jsonb),
    'misma_clase', coalesce((select jsonb_agg(j order by rn) from filas where relacion = 'misma_clase'), '[]'::jsonb)
  ) into v_out;

  return v_out;
end;
$function$;

revoke all on function public.empleado_alternativas_medicamento_receta(uuid, text, integer) from public;
grant execute on function public.empleado_alternativas_medicamento_receta(uuid, text, integer) to anon, authenticated;
