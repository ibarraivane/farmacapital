# Pantalla del cliente (segundo monitor del mostrador)

Página: **https://www.farmacapital.mx/pantalla-cliente**

## Qué muestra
Siempre dividida en dos o tres partes:

- **Izquierda / arriba, grande:** en rotación, las imágenes y videos de la zona «🖥 Pantalla del cliente» (imágenes 9 s; videos completos y sin sonido) y las promos de mostrador del día. Si no hay banners de esa zona, usa los del carrusel de la tienda.
- **Abajo, el médico** (solo si `MOSTRAR_CONSULTORIO` en `src/lib/pantallaCliente.js` es `true`): nombre, especialidad, horario, precio de la consulta y su estado:
    - **Disponible ahora**: dentro del horario;
    - **Atendiendo a un paciente**: hay una consulta iniciada sin terminar;
    - **Fuera de horario**: dice cuándo regresa.

  Hoy está en `false` (médico renunció). Pon `true` para volver a mostrar franja, anuncio de consulta y procedimientos. El horario es el de la agenda (`src/utils/citasAgenda.js`): lun–vie 15:00–22:30 y sáb 8:00–15:00.
- **Derecha / cobro, el reflejo de la caja:**
  - sin venta: bienvenida e invitación a los puntos;
  - al escanear: cada producto, las promociones, el total y los puntos;
  - cuando la vendedora teclea el efectivo: **«Pagas con» y «Tu cambio»** en vivo, o «Faltan» si no alcanza;
  - al cobrar: «¡Gracias!» con total, lo que pagó y su cambio, durante 10 s.
  - en **Servicios / recarga**: compañía, **número de celular grande** para que el cliente lo confirme, monto y total. En el POS el número se bloquea a los 10 dígitos y hay que teclearlo otra vez; si no coincide, no se cobra. Cuando coinciden, la pantalla dice «Número confirmado». Al registrar, «¡Recarga lista!» con el mismo número. El teléfono de puntos sigue sin mostrarse.

Nunca muestra costos, márgenes, lotes, existencias, el teléfono de puntos ni cómo se le paga al médico. El número de la recarga sí se muestra: es el que el cliente acaba de dictar.

## Pantalla vertical (32", 1080×1920)
La página se dibuja **siempre en vertical** (1080×1920), aunque la ventana esté acostada; el diseño horizontal anterior solo con `?modo=horizontal`. Nunca usa los banners de la tienda: solo los de la zona «🖥 Pantalla del cliente». Diseño de los anuncios: paquete de ChatGPT del 14-dic-2026, con los datos reales del sistema.

**Dos modos**
- **Base (la normal):** la publicidad grande arriba y, pegados abajo:
  - «Miércoles de promos» (172 px), **todos los días**: el miércoles dice «Hoy»; los demás días, «Este miércoles 16 de diciembre» con los descuentos de esa semana.
  - «Tu compra» (420 px), solo mientras se cobra: últimas 4 líneas, cantidad × precio, importe, descuentos, total, forma de pago, «Pagas con» y «Tu cambio» o «Faltan».
  - «Tu recarga» (520 px), mientras se captura en POS → Servicios: compañía, número grande (`55 1234 5678`), monto y total. El número se pide dos veces en caja; la pantalla marca «Número confirmado» cuando coinciden.
  - El médico (240 px), solo con `MOSTRAR_CONSULTORIO`: estado, nombre, consulta y horario. Sin él, ese hueco lo ocupa el anuncio.
  Sin venta, la publicidad baja hasta la franja inferior (sin hueco).
- **Protector:** a los **2 minutos** sin escanear (y sin cuenta abierta), la publicidad pasa a **pantalla completa**. En cuanto escanean algo, regresa la base.
- **Gracias:** al cobrar, «¡Gracias por tu visita!» en verde durante **8 s**: arriba la palomita y el gracias; abajo, más chico, total, pagaste, cambio y ahorro. Puntos solo con cliente registrado con teléfono.

**Rotación de anuncios** (16–18 s cada uno, animados):
1. Consulta médica (solo con `MOSTRAR_CONSULTORIO`): precio, médico, horario. **Nunca «Sin cita».**
2. Recargas de celular: las compañías de `CATALOGO_SERVICIOS` (Telcel, Movistar, AT&T, Unefon), «Sin cargo extra».
3. Transporte público: Tarjeta de Movilidad Integrada CDMX (Metro, Metrobús, Tren Ligero, Cablebús).
4. Pago de servicios: luz (CFE), teléfono (Telmex), internet y TV (Izzi, Totalplay), TV de paga (Sky), agua y gas.
5. Procedimientos (solo con `MOSTRAR_CONSULTORIO`): precios de `pantalla_servicios_publicos()`, «entre otros».
6. Después, los videos e imágenes de Admin → Banners → zona «🖥 Pantalla del cliente».

**Música:** apagada. La bandera `MUSICA_PANTALLA` en `src/lib/pantallaCliente.js` está en `false` (19-dic-2026). Con eso tampoco suena la campanita del «gracias». `?musica=1` la enciende solo en esa ventana. Para dejarla prendida otra vez, pon `MUSICA_PANTALLA = true`; entonces `?musica=0` la apaga. Los archivos siguen en `public/pantalla/`: `farmacapital_brand_bed.mp3` en bucle, volumen 16 % sin venta, 5.5 % cobrando y 8 % en el «gracias». Sin locución.

**Demostración:** `?demo=1` recorre base sin venta → protector (a los 8 s) → cobrando → gracias con una venta de ejemplo, sin el POS (para revisar el diseño). `?demo=recarga` muestra una recarga Telcel con el número `55 1234 5678` para revisar que el cliente pueda confirmarlo.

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
"C:\Program Files\Google\Chrome\Application\chrome.exe" --app=https://www.farmacapital.mx/pantalla-cliente --start-fullscreen --autoplay-policy=no-user-gesture-required
```

Chrome recuerda en qué monitor quedó la ventana. `--autoplay-policy=no-user-gesture-required` solo hace falta si la música está encendida: deja que suene sin tocar la pantalla; sin esa opción empieza al primer clic. No usar `--user-data-dir` ni una ventana de incógnito: la pantalla tiene que estar en el mismo perfil de Chrome que el POS, o no recibe la venta.

## Cambiar lo que se ve
Admin → **Banners** → «+ Nuevo banner» → Zona: **🖥 Pantalla del cliente (mostrador)**.
- Imagen: 1920 × 1080 (horizontal).
- Video: subir el mp4 a Storage (bucket `banners`) y pegar el enlace en el campo de video. La imagen sirve de portada.
- Orden, activo y vigencia (desde / hasta) funcionan igual que en la tienda. La pantalla revisa los cambios cada 10 minutos.
- Las promos del día salen solas de **Promociones → Promos de mostrador**.

## Navidad (desde 15-dic-2026)
- Se activa sola del 1 de diciembre al 6 de enero (fecha de México). Forzar: `?tema=navidad` o `?tema=normal`.
- Qué cambia: nieve sobre los anuncios, serie de foquitos entre los anuncios y la parte de abajo, pieza «¡Felices fiestas!» (árbol hecho con las cruces de la marca) al inicio de la rotación, y el gracias con nieve y «felices fiestas».
- Música de temporada: `public/pantalla/farmacapital_navidad_tarareo.mp3` (3:10, en bucle). Hoy no suena: `MUSICA_PANTALLA` está en `false`. Popurrí tarareado de villancicos de dominio público (Jingle Bells, Deck the Halls, We Wish You a Merry Christmas, Noche de paz), sintetizado con `scripts/pantalla/tarareo_navidad.py` (numpy/scipy, sin muestras de terceros). Misma sonoridad que la música normal (-15 LUFS).
