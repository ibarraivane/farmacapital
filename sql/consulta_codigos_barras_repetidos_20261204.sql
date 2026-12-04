-- SOLO LECTURA. Códigos de barras repetidos o basura (todo ceros) en productos activos.
-- Un EAN repetido hace que el escaneo/búsqueda exacta devuelva el producto equivocado.
-- Pegar en Supabase SQL Editor; no modifica nada.
select codigo_barras, count(*) as veces, array_agg(id order by id) as ids
from productos
where activo
  and nullif(trim(codigo_barras), '') is not null
group by 1
having count(*) > 1 or codigo_barras ~ '^0+$'
order by 2 desc;
