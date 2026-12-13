-- Médico del consultorio: Andrik Rodrigo Pérez Chávez.
-- Idempotente. La receta elige de public.medicos; si la tabla está vacía el
-- desplegable solo muestra «Selecciona médico».
-- lock_timeout 5s. Pegar y correr en Supabase.

begin;
set local lock_timeout = '5s';

insert into public.medicos (
  nombre, especialidad, cedula, institucion, turno, porcentaje, porcentaje_procedimientos, activo
)
select
  'Andrik Rodrigo Pérez Chávez',
  'Medicina general',
  '12902081',
  'Facultad de Estudios Superiores Iztacala, UNAM',
  'Lun–vie 15:00–22:30 · Sáb 08:00–15:00',
  70,
  50,
  true
where not exists (
  select 1
  from public.medicos
  where regexp_replace(coalesce(cedula, ''), '\D', '', 'g') = '12902081'
);

update public.medicos
set nombre = 'Andrik Rodrigo Pérez Chávez',
    especialidad = 'Medicina general',
    institucion = 'Facultad de Estudios Superiores Iztacala, UNAM',
    turno = 'Lun–vie 15:00–22:30 · Sáb 08:00–15:00',
    activo = true
where regexp_replace(coalesce(cedula, ''), '\D', '', 'g') = '12902081';

update public.configuracion
set valor = 'Andrik Rodrigo Pérez Chávez'
where clave = 'nombre_doctor';

-- La cuenta simi@farmacapital.mx no es la ficha del médico.
-- Si una corrida anterior le puso el nombre de Andrik, se restaura.
update public.usuarios
set nombre = 'Doctor Simi'
where lower(email) = 'simi@farmacapital.mx'
  and nombre = 'Andrik Rodrigo Pérez Chávez';

commit;

select id, nombre, cedula, institucion, turno, activo
from public.medicos
order by id;
