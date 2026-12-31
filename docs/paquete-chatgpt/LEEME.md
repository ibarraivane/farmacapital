# Paquete FarmaCapital → ChatGPT

**Para Iván.** Este paquete deja a ChatGPT al tanto del negocio, del código y de las reglas que Cursor ya sigue. No reemplaza a Cursor para programar en el repo: ChatGPT piensa, redacta, audita y propone; Cursor (o tú) implementan en GitHub.

Fecha del paquete: **2026-12-09** (America/Mexico_City) (America/Mexico_City). Rama fuente: `main` de `https://github.com/ibarraivane/farmacapital`.

## Qué incluye

| Archivo | Para qué |
|---|---|
| `00_INSTRUCCIONES_SISTEMA.txt` | Pégalo en **Instrucciones** del Project o del Custom GPT |
| `01_MAPA_PROYECTO.md` | Qué es FarmaCapital, stack, carpetas, deploy |
| `02_REGLAS_NEGOCIO.md` | Resumen de reglas críticas (margen, Recibir, fichas, tienda…) |
| `03_MODULOS_Y_FLUJOS.md` | POS, Inventario, Recibir, Tienda, Consultorio, pagos |
| `04_GITHUB_Y_CODIGO.md` | Cómo conectar el repo y dónde mirar el código |
| `05_PROMPT_INICIO.txt` | Primer mensaje para “despertar” el chat |
| `reglas/*.md` | Copia textual de `.cursor/rules/` (fuente de verdad operativa) |

ZIP listo para subir: regenerable con `node scripts/build-paquete-chatgpt.js` → sale en `/opt/cursor/artifacts/` o `docs/paquete-chatgpt/dist/`.

## Cómo armarlo en ChatGPT (5 minutos)

### Opción A — Project (recomendada)

1. ChatGPT → **Projects** → **New project** → nombre `FarmaCapital`.
2. En **Instructions**, pega el contenido completo de `00_INSTRUCCIONES_SISTEMA.txt`.
3. En **Add files** / Knowledge, sube:
   - `01_MAPA_PROYECTO.md`
   - `02_REGLAS_NEGOCIO.md`
   - `03_MODULOS_Y_FLUJOS.md`
   - `04_GITHUB_Y_CODIGO.md`
   - todos los `reglas/*.md`
4. Si tu plan tiene **conectores / GitHub**: conecta el repo `ibarraivane/farmacapital` y deja acceso de **lectura** a la carpeta raíz (o al repo completo). Detalle en `04_GITHUB_Y_CODIGO.md`.
5. Abre un chat del Project y pega `05_PROMPT_INICIO.txt`.

### Opción B — Custom GPT

1. Create a GPT → Configure.
2. Instructions = `00_INSTRUCCIONES_SISTEMA.txt`.
3. Knowledge = los mismos `.md` de arriba (o el ZIP descomprimido).
4. Actions: no hace falta para empezar. Si más adelante quieres Actions contra GitHub API, se arma aparte (token solo lectura).

### Opción C — Sin Project (chat suelto)

1. Sube el ZIP o los `.md` al chat.
2. Pega `00_INSTRUCCIONES_SISTEMA.txt` + `05_PROMPT_INICIO.txt` en el primer mensaje.
3. Cada hilo nuevo vuelve a necesitar el contexto (por eso preferimos Project).

## Qué ChatGPT SÍ y NO debe hacer

**Sí:** explicar flujos, redactar SQL de tickets, proponer textos/UI, auditar reglas, armar prompts para Cursor, revisar diffs que tú le pegues, comparar margen vs recargo, inventariar pendientes.

**No:** inventar secretos (`.env`), inventar caducidades, publicar precios de competencia como `productos.precio`, decir “ya está en Recibir” solo porque el PR se mergeó (falta Run en Supabase), ni asumir que puede pushear a GitHub.

## Mantenerlo al día

Cuando cambien reglas en `.cursor/rules/` o el mapa del repo:

```bash
node scripts/build-paquete-chatgpt.js
```

Eso regenera `reglas/`, refresca la fecha del LEEME si hace falta, y arma el ZIP. Vuelve a subir los archivos al Project (o solo los que cambiaron).

## Relación con otros paquetes

- `docs/rediseno/` = rediseño visual de la tienda (prototipo ChatGPT). **No** es este paquete.
- `docs/PAQUETE_CLAUDE_*.txt` = briefs de implementación para Claude/Cursor por tema.
- Este paquete = **memoria operativa general** para ChatGPT.
