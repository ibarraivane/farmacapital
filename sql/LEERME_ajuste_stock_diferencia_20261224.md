# Ajuste de stock por diferencia

Archivo: `sql/patch_ajuste_stock_diferencia_20261224.sql`

Pegar en Supabase SQL Editor y Run. El merge a GitHub no cambia la función.

Después de correrlo, un conteo aprobado ya no pisa el stock con el número contado: suma `(contado − sistema al pedir)` al stock de ahora. Si el admin corrige el número, usa ese número.

Pruebas de la regla: `src/lib/ajusteStockDiferencia.test.js`.
