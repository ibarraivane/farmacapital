# Mapa del proyecto FarmaCapital

## Negocio

- **Marca:** FarmaCapital (antes/alias “Farmax” en docs viejos).
- **Sucursal:** Radiodifusora 100, Col. Chinampac de Juárez, Iztapalapa, CDMX, C.P. 09208.
- **Web / PWA:** https://www.farmacapital.mx — tienda cliente + panel admin/POS en el mismo SPA.
- **Canales:** mostrador (POS), tienda online (pickup + domicilio), bajo pedido (`/conseguir`), Rappi (precios/sync), consultorio/recetas, recargas y servicios.

## Stack

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Create React App (`react-scripts`), Lucide |
| Backend API | Vercel Serverless en `api/` (Node 24) |
| DB / Auth | Supabase (Postgres + Auth + Storage + Realtime) |
| Pagos | Mercado Pago (Checkout Pro, Point Smart 2); terminal BBVA en pickup; SPEI manual |
| Envíos | Uber Direct (lógica en `api/_lib`) |
| WhatsApp | Meta Cloud API |
| CFDI | SW Sapien |
| Deploy | Vercel → `main` |

## Rutas públicas (SPA)

| Ruta | Qué es |
|---|---|
| `/` y catálogo | Tienda cliente (`src/Tienda.jsx`, diseño v2 en `src/components/tienda/v2`) |
| `/conseguir` | Vitrina bajo pedido |
| `/admin…` | Panel: POS, Inventario, Recibir, Dashboard, Consultorio, etc. (`src/Admin.jsx`, `AdminDashboard.jsx`) |
| Deep links admin | `src/shared/adminRoutes.js` — p. ej. `/admin/punto-de-venta`, `/admin/recibir`, `/admin/inventario` |

## Carpetas que importan

```
farmacapital/
├── src/
│   ├── Tienda.jsx, Admin.jsx, InventarioHub.jsx, RecepcionModule.jsx
│   ├── components/     # POS, tienda, tickets, receta, MP, etc.
│   ├── lib/            # reglas de negocio en JS (margen, recepción, caducidad…)
│   ├── shared/         # rutas admin, helpers compartidos
│   └── index.css       # incluye .farmacapital-field-input (fondo blanco)
├── api/                # endpoints Vercel (pagos, WhatsApp, Rappi, logistics, AI…)
├── sql/                # patches Recibir / catálogo (SOLO_pegar_esto)
├── supabase/migrations/
├── public/catalogo-propia/   # packshots propios servidos en el dominio
├── docs/               # specs, paquetes Claude/ChatGPT, rediseño
├── scripts/            # generadores, checks, builds
└── .cursor/rules/      # reglas always-on (fuente → docs/paquete-chatgpt/reglas/)
```

## Datos clave (sin secretos)

- Proyecto Supabase (URL pública de ejemplo en `.env.example`): `qyabhoftqfmqwpqcsdrb.supabase.co`.
- Anon key / service role / tokens MP / WhatsApp: **solo en env de Vercel / `.env` local**, nunca en Knowledge de ChatGPT.
- Fotos de catálogo preferidas: `https://www.farmacapital.mx/catalogo-propia/<archivo>`.

## Cómo se publica un cambio

1. Rama `cursor/…` → commit → push → PR → merge a **`main`**.
2. Vercel despliega `main` → live en farmacapital.mx.
3. Si el cambio es un ticket Recibir: además hay que **pegar el SQL en Supabase SQL Editor → Run** y recargar Recibir.
4. Fotos nuevas en `public/catalogo-propia/`: el SQL de `imagen_url` suele ir **después** del deploy que publica el PNG/JPG.

## Tests útiles (cuando toques esas áreas)

- `src/lib/margenMarkup.test.js`, `src/lib/recepcionAlta.test.js`
- `src/lib/recepcionScan.test.js`, `src/lib/caducidad.test.js`
- `npm run test:metodos-pago`, `npm run test:promos-pos`
- `scripts/check-recibir-tablet.js` (en el build)
