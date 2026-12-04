-- SOLO LECTURA. Medicamentos activos sin sustancia (ni principio activo ni denominación genérica).
-- Sin sustancia, la búsqueda por molécula ("paracetamol", "ibuprofeno") no los encuentra.
-- Excluye categorías que no llevan sustancia y los de bajo pedido.
-- Pegar en Supabase SQL Editor; no modifica nada.
select id, sku, nombre, categoria
from productos
where activo
  and coalesce(bajo_pedido, false) = false
  and categoria not in ('Higiene', 'Cuidado personal', 'Bebés', 'Abarrotes', 'Impulso', 'Suplemento', 'Suplementos')
  and nullif(trim(principio_activo), '') is null
  and nullif(trim(denominacion_generica), '') is null
order by categoria, nombre;
