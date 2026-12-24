-- Receta: dihidroxiyodoquinolina. Catálogo: diyodohidroxiquinoleína (Lambliquin, Stomffler).
-- Idempotente. El buscador del POS carga estos sinónimos al entrar.

insert into public.busqueda_alias (termino, apunta_a, tipo, notas)
select v.termino, v.apunta_a, v.tipo, 'grafía de diyodohidroxiquinoleína 20261224'
from (values
  ('dihidroxiyodoquinolina', 'diyodohidroxiquinoleina', 'sinonimo'),
  ('dihidroxiyodoquinoleina', 'diyodohidroxiquinoleina', 'sinonimo'),
  ('diyodohidroxiquinolina', 'diyodohidroxiquinoleina', 'sinonimo'),
  ('iodoquinol', 'diyodohidroxiquinoleina', 'sinonimo')
) as v(termino, apunta_a, tipo)
where v.apunta_a <> v.termino
on conflict (termino, apunta_a) do nothing;

select termino, apunta_a, tipo, activo
from public.busqueda_alias
where termino in (
  'dihidroxiyodoquinolina',
  'dihidroxiyodoquinoleina',
  'diyodohidroxiquinolina',
  'iodoquinol'
)
order by termino;
