# Pantalla del cliente (segundo monitor del mostrador)

Página: **https://www.farmacapital.mx/pantalla-cliente**

## Qué muestra
Siempre dividida en tres partes:

- **Izquierda, grande:** en rotación, las imágenes y videos de la zona «🖥 Pantalla del cliente» (imágenes 9 s; videos completos y sin sonido) y las promos de mostrador del día. Si no hay banners de esa zona, usa los del carrusel de la tienda.
- **Abajo a la izquierda, el médico:** nombre, especialidad, cédula, horario, precio de la consulta y su estado:
  - **Disponible ahora**: dentro del horario;
  - **Atendiendo a un paciente**: hay una consulta iniciada sin terminar;
  - **Fuera de horario**: dice cuándo regresa.

  El horario es el mismo de la agenda (`src/utils/citasAgenda.js`): lunes a viernes de 15:00 a 22:30 y sábado de 8:00 a 15:00.
- **Derecha, el reflejo de la caja:**
  - sin venta: bienvenida e invitación a los puntos;
  - al escanear: cada producto, las promociones, el total y los puntos;
  - cuando la vendedora teclea el efectivo: **«Pagas con» y «Tu cambio»** en vivo, o «Faltan» si no alcanza;
  - al cobrar: «¡Gracias!» con total, lo que pagó y su cambio, durante 10 s.

Nunca muestra costos, márgenes, lotes, existencias, teléfonos ni cómo se le paga al médico.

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
