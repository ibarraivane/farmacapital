# Módulos y flujos

## Tienda (cliente)

- Entrada: `src/Tienda.jsx` + `src/components/tienda/` (v2: `tienda/v2`).
- Catálogo, ficha, carrito, checkout pickup/domicilio, login social, `/conseguir` (bajo pedido).
- Checkout: domicilio prepaga con Mercado Pago; pickup suele confirmar sin MP y cobrar en tienda (terminal BBVA) — ver `docs/PAQUETE_CLAUDE_METODOS_PAGO.txt`.
- Envío: Uber Direct vía `api/_lib` + paneles en componentes de envío.

## Panel admin / PWA

Shell: `src/Admin.jsx` / `AdminDashboard.jsx`. Rutas: `src/shared/adminRoutes.js`.

| Módulo (slug) | Archivo / hub típico | Uso |
|---|---|---|
| Punto de venta | componentes POS + ventas | Caja, escaneo, pedidos online, consultas |
| Inventario | `InventarioHub.jsx`, `InventarioModule.jsx` | Catálogo, stock, precios, vitrina |
| Recibir | `RecepcionModule.jsx` | Cola de tickets, pistola, MMAA |
| Ventas / dashboard | `DashboardModule.jsx` | KPIs, transacciones |
| Pedidos online | cola en POS | Pickup / domicilio |
| Lo que buscan | `PedidosMostradorModule.jsx` | Pedidos de mostrador |
| Cotizaciones | `CotizacionesModule.jsx` | Cotizar especializado |
| Consultorio / recetas / expedientes | módulos + `components/receta` | Doctora, firma, bajar a farmacia |
| Corte de caja | `CorteCajaModule.jsx` | Arqueo |
| Promociones | `PromocionesModule.jsx` + promos POS | Paquetes por día (ej. miércoles) |
| Rappi | `RappiPreciosPanel.jsx`, `RappiSyncPanel.jsx` | Pisos y sync |
| RRHH / COFEPRIS / Facturación | módulos homónimos | Operación interna |

## Flujo Recibir (el más crítico operativo)

1. Ticket PDF/CSV → se arma SQL `sql/patch_…_SOLO_pegar_esto.sql`.
2. PR → merge `main`.
3. Iván/ops: pegar SQL en Supabase → **Run**.
4. Aparece tarjeta en Recibir; pistola confirma EANs + MMAA de caja.
5. EANs desconocidos → alta automática (regla alta-si-no-existe) y re-enlace.
6. Confirmación mueve stock; caducidad solo si viene de la caja.

## Flujo alta de producto

1. EAN → ficha proveedor (`src/lib/fichaProveedor.js` / Nadro).
2. Partir nombre (`nombreMostrador.js`).
3. Precio sugerido con recargo genérico/patente.
4. Foto → `catalogo-propia/` si hace falta.
5. Insert idempotente; stock 0 hasta recepción.

## Pagos (resumen)

- **Domicilio online:** Mercado Pago Preference + webhook; cola con pago aprobado.
- **Pickup:** pedido confirmado pendiente de cobro; terminal BBVA en piso (`BBVATerminalModal.jsx`); no duplicar venta al cobrar.
- **Point Smart 2 / MP en mostrador:** `api/payments`, `MercadoPagoModal.jsx`.
- **SPEI:** CLABE pública vía env; modal SPEI.
- Detalle cerrado: `docs/PAQUETE_CLAUDE_METODOS_PAGO.txt`.

## Consultorio → caja

- Expediente / receta / procedimientos en admin doctora.
- “Bajar a farmacia” avisa vendedores; surtir anexa procedimientos al cobro POS.
- Impresión de receta: `src/utils/recetaPrint.js` (dirección Chinampac).

## APIs Vercel (`api/`)

- `payments/` — MP preferences, webhooks, Point.
- `logistics/` — Uber Direct / envío.
- `notifications/` — WhatsApp Meta.
- `ai/` — asistente (claves solo servidor).
- `auth/`, `cfdi/`, `admin/`, inventario PDF, health, backup.

## SQL

- Cientos de patches en `sql/` (tickets, catálogo, fixes).
- Migraciones formales en `supabase/migrations/`.
- Patrón tickets recientes: temp table + begin/commit + select VERIFICACION.
