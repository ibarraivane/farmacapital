# Fotos faltantes — 24 dic 2026

Hay 231 productos activos sin `imagen_url`. Este parche pone foto a 27 cuyo código de barras coincidió con un packshot real.

10 fotos ya estaban en `catalogo-propia/` y en farmacapital.mx; solo faltaba ligarlas. 17 son packshots nuevos.

Pegar `sql/patch_fotos_faltantes_20261224.sql` en el SQL Editor y dar Run. Solo llena `imagen_url` vacío.

Las 10 ya publicadas usan farmacapital.mx. Las 17 nuevas usan jsDelivr de este commit, porque en farmacapital.mx el archivo nuevo todavía no está y el sitio responde la página de inicio.

No incluye Vick Pyrena: el código `7506195102640` en otra tienda sale como té, y aquí el nombre es jarabe de manzana.
