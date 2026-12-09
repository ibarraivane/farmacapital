# Promos de mostrador (miércoles)

Paquete `2026-12-08`. **Nada aplicado en producción** hasta correr el SQL en Supabase.

## Aplicar

1. Correr en Supabase SQL Editor: `sql/patch_promos_miercoles_20261208.sql`
2. Desplegar el frontend (POS + pestaña **Promos de mostrador** en Promociones).
3. Cargar promos desde Admin → Promociones → Promos de mostrador, o con insert directo:

```sql
insert into public.promos_pos_paquete (producto_id, tipo, piezas, valor, dia_semana, fecha_inicio, notas)
values
  (131, 'precio_fijo', 2, 55, 3, '2026-12-09', 'Cuaderno: Gelubrin 2 x $55'),
  (934, 'segunda_pct', 2, 50, 3, '2026-12-09', 'Cuaderno: Ketorolaco subl. 2da al 50% — confirmar producto');
-- Loperamida (cuando exista): (<id>, 'nxm', 2, 1, 3, '2026-12-09', 'Cuaderno: Loperamida 2x1')
```

Confirmar antes de cargar Ketorolaco (id 934 vs AMSA 30 mg id 3663). Loperamida aún no está en catálogo.

## Pruebas locales

```bash
node --test src/lib/promoPaquetePos.node.test.js
npm run build
```

## Compatibilidad

Si el SQL ya corre y el POS aún no tiene el cambio, se cobra a precio normal.
La tienda en línea no usa estas promos (`p_tipo = 'pos'` solamente).
