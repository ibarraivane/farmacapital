-- FarmaCapital: registra en Flujo de caja la transferencia del 03-dic-2026 (Mifel, $800 MXN).
-- Idempotente: no inserta si ya existe un gasto con el folio 56610705.
-- Categoría "mantenimiento" es una propuesta; se puede corregir en Finanzas.

begin;

insert into public.gastos (
  fecha, categoria, subcategoria, concepto, monto, origen,
  es_recurrente, proveedor, metodo_pago, deducible, afecta_pl, notas
)
select
  date '2026-12-03',
  'mantenimiento',
  null,
  'Transferencia a Israel Pérez Jiménez (Isra Persianas)',
  800.00,
  'manual',
  false,
  'Israel Pérez Jiménez (Isra Persianas)',
  'transferencia',
  true,
  true,
  'Folio 56610705. Ref 031226. Clave de rastreo 20261203400420000MIFB000190198. Captura desde comprobante Mifel 03/12/2026 04:20 h.'
where not exists (
  select 1 from public.gastos
  where notas like '%Folio 56610705%'
    and eliminado_at is null
);

select id, fecha, categoria, concepto, monto, proveedor, metodo_pago, afecta_pl, notas
from public.gastos
where notas like '%Folio 56610705%';

commit;
