-- SOLO LECTURA. Medicamentos activos sin sustancia (ni principio activo ni denominación genérica).
-- Sin sustancia, la búsqueda por molécula ("paracetamol", "ibuprofeno") no los encuentra.
-- Lista blanca de categorías de medicamento: la versión con lista negra traía ~290 filas,
-- casi todas Botiquín / Otro / Dispositivo médico / Bebidas (no llevan sustancia). Con esta
-- quedan ~80, que son las que sí hay que completar con la ficha del proveedor.
-- Categorías duplicadas por acento o plural (Dermatología/Dermatologia) van las dos.
-- Pegar en Supabase SQL Editor; no modifica nada.
select id, sku, nombre, categoria
from productos
where activo
  and coalesce(bajo_pedido, false) = false
  and categoria in (
    'Medicamentos', 'Antibiótico', 'Analgésico', 'Antiinflamatorio', 'Respiratorio', 'Gastro',
    'Alergia', 'Hipertensión', 'Diabetes', 'Cardiovascular', 'Hormonales', 'Dermatología',
    'Dermatologia', 'Vitaminas', 'Hidratación', 'Herbolario'
  )
  and nullif(trim(principio_activo), '') is null
  and nullif(trim(denominacion_generica), '') is null
order by categoria, nombre;
