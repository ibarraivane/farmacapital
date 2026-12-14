# Pantalla del cliente (segundo monitor del mostrador)

Página: **https://www.farmacapital.mx/pantalla-cliente**

## Qué muestra
- **Sin venta:** a pantalla completa, en bucle, los banners de la zona «🖥 Pantalla del cliente» (imágenes 9 s, videos completos y sin sonido). Después, las promos de mostrador del día y la consulta médica con su precio. Si no hay banners de esa zona, usa los del carrusel de la tienda.
- **Mientras se cobra:** la promoción a la izquierda y «Tu compra» a la derecha: productos, promociones, total y puntos.
- **Al cobrar:** «¡Gracias!», total, lo que pagó y su cambio, durante 10 s.

Nunca muestra costos, márgenes, lotes ni existencias.

## Cómo funciona
- El POS y la pantalla son **dos ventanas del mismo Chrome**, en la misma computadora y con la misma cuenta de Chrome. Se comunican dentro de la computadora (`BroadcastChannel`), así que la venta se sigue viendo aunque se caiga el internet.
- La pantalla **no pide iniciar sesión**.
- Si se abre o se recarga a media venta, se pone al día sola.

## Instalación (una sola vez)
1. Conectar el segundo monitor y, en Windows, elegir **Extender estas pantallas** (Win + P → Extender).
2. En el POS, botón **🖥 Pantalla cliente**. Si Chrome bloquea la ventana, permitir ventanas emergentes para farmacapital.mx.
3. Arrastrar esa ventana al segundo monitor y hacer **doble clic** (o el botón «Pantalla completa»). El puntero se oculta solo.

### Que se abra sola al prender la computadora (opcional)
Crear un acceso directo en la carpeta de inicio (`Win + R` → `shell:startup`) con este destino:

```
"C:\Program Files\Google\Chrome\Application\chrome.exe" --app=https://www.farmacapital.mx/pantalla-cliente --start-fullscreen
```

Chrome recuerda en qué monitor quedó la ventana. No usar `--user-data-dir` ni una ventana de incógnito: la pantalla tiene que estar en el mismo perfil de Chrome que el POS, o no recibe la venta.

## Cambiar lo que se ve
Admin → **Banners** → «+ Nuevo banner» → Zona: **🖥 Pantalla del cliente (mostrador)**.
- Imagen: 1920 × 1080 (horizontal).
- Video: subir el mp4 a Storage (bucket `banners`) y pegar el enlace en el campo de video. La imagen sirve de portada.
- Orden, activo y vigencia (desde / hasta) funcionan igual que en la tienda. La pantalla revisa los cambios cada 10 minutos.
- Las promos del día salen solas de **Promociones → Promos de mostrador**.
