# GitHub y acceso al código

## Repo

- **URL:** https://github.com/ibarraivane/farmacapital  
- **Producción:** rama `main`  
- **Sitio:** deploy Vercel desde `main` → https://www.farmacapital.mx  

La “carpeta principal” del proyecto es la raíz del repo (no un monorepo). Lo que ves en GitHub es lo mismo que corre (más env secrets en Vercel/Supabase).

## Cómo darle el repo a ChatGPT

### 1) Conector GitHub (si tu plan lo muestra)

En un **Project** de ChatGPT:

1. Abre el Project FarmaCapital → **…** / Settings / Connectors (el nombre exacto cambia según plan: Plus, Pro, Team, Enterprise).
2. Conecta **GitHub** con la cuenta que tiene acceso a `ibarraivane/farmacapital`.
3. Autoriza el repo (lectura basta).
4. En el chat: “Lee `src/lib/margenMarkup.js` en main” o “busca RecepcionModule”.

Si no aparece el conector: tu plan/región aún no lo tiene → usa la opción 2 o 3.

### 2) Knowledge con este paquete + Raw bajo demanda

1. Sube los `.md` de este paquete (ya traen mapa y reglas).
2. Cuando necesites un archivo fresco, pega el **Raw** de main, por ejemplo:

```
https://raw.githubusercontent.com/ibarraivane/farmacapital/main/src/lib/margenMarkup.js
```

Patrón:

```
https://raw.githubusercontent.com/ibarraivane/farmacapital/main/<ruta/archivo>
```

También sirve el diff de un PR: pégale el texto del PR o `https://github.com/ibarraivane/farmacapital/pull/<N>.diff`.

### 3) ZIP del árbol (snapshot)

Para una sesión profunda sin conector:

```bash
# desde un clone local (sin .git, sin node_modules, sin .env)
git archive --format=zip -o farmacapital-main-src.zip main \
  src api sql/LEERME* docs/paquete-chatgpt .cursor/rules package.json vercel.json
```

Sube ese ZIP al Project (respeta el límite de tamaño de ChatGPT; no metas `public/catalogo-propia` ni `node_modules`).

## Dónde mirar según la pregunta

| Tema | Empieza aquí |
|---|---|
| Margen / recargo | `src/lib/margenMarkup.js`, `reglas/margen-vs-markup.md` |
| Recibir / pistola | `src/RecepcionModule.jsx`, `src/lib/recepcionScan.js`, `src/lib/caducidad.js` |
| Alta recepción | `src/lib/recepcionAlta.js`, `reglas/alta-si-no-existe.md` |
| Ficha proveedor | `src/lib/fichaProveedor.js`, `reglas/carga-ticket-ficha-proveedor.md` |
| Nombre mostrador | `src/lib/nombreMostrador.js` |
| Tienda / v2 | `src/Tienda.jsx`, `src/components/tienda/v2/` |
| Bajo pedido | `src/lib/bajoPedido.js`, `src/components/tienda/VitrinaConseguir.jsx` |
| Métodos de pago | `docs/PAQUETE_CLAUDE_METODOS_PAGO.txt`, `src/config/`, `api/payments/` |
| Rutas admin | `src/shared/adminRoutes.js` |
| Inputs claros | `src/index.css` (`.farmacapital-field-input`), `reglas/inputs-fondo-blanco.md` |
| Tickets SQL | `sql/patch_*_SOLO_pegar_esto.sql`, `reglas/tickets-recibir-sql-completo.md` |
| Promos POS | `docs/PROMOS_POS_MIERCOLES.md`, `src/lib/promoPaquetePos*` |

## Límites honestos

- ChatGPT **no pushea** al repo. Para commits/PRs usa Cursor o la app de GitHub.
- El Knowledge del Project **no se actualiza solo** cuando cambia `main`. Re-sube el paquete o usa el conector/Raw.
- Nunca subas `.env`, service role, ni dumps con datos de pacientes al Project.
- `estructura.txt` del repo es un árbol viejo de otra máquina; no lo uses como mapa actual (usa `01_MAPA_PROYECTO.md`).

## Prompt corto si ya conectaste GitHub

> Usa el repo `ibarraivane/farmacapital` en `main` como fuente de verdad del código. Las reglas de negocio están en Knowledge (`reglas/`). Antes de proponer un cambio, abre el archivo real. No inventes paths.
