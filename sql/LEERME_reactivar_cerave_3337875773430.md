# CeraVe Nadro 6093341904 — reactivar (ya corrido en prod 12-dic-2026)

## Qué pasó

El EAN `3337875773430` existía como `FC-75773430` con **`activo = false`**.  
`fc_buscar_producto_escaneo` no lo ve → Recibir: “Este producto NO está registrado”.

## Estado

Ya se reactivó y se enlazó el renglón del ticket Nadro `6093341904` en Supabase.  
Si vuelve el rojo: pegar  
https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_reactivar_cerave_3337875773430_SOLO_pegar_esto.sql  
→ Run → reescanear.
