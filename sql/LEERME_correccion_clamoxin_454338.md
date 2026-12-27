# Corrección Clamoxin y doble carga 454338

El stock se corrige con `sql/patch_correccion_clamoxin_454338_20261226.sql`.
El candado de Recibir es `sql/patch_recepcion_no_doble_carga_20261226.sql`.

Pegar cada archivo en Supabase → SQL Editor → Run. El merge a GitHub no mueve el inventario.

No recibir el ticket Cityfarma `S04714` (Clamoxin 12H C/10 × 10 y C/14 × 3) antes de la corrección: si no, las 10 cajas nuevas se suman encima de las 5 fantasma.
