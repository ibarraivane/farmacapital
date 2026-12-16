# Tenorio 3920385 — racecadotrilo faltante

La caja que mandó Raquel es **Racecadotrilo 100 mg**, cápsulas, **Caja con 9 cápsulas**, Maver. El código impreso es **`7503045798480`**.

El folio **3920385** ya se recibió (13 renglones). No se reabre: Por autorizar oculta un ticket en borrador, y ahí siguen 12 renglones. Esta caja entra en la tarjeta **`3920385-FALT`**.

## Pegar ahora

1. Raw (tras merge a `main`): https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_tenorio_3920385_racecadotrilo_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → Supabase SQL Editor → **Run**
3. VERIFICACION:
   - `3920385` sigue `confirmada`, 13 renglones, 24 piezas, total 1944.32
   - `3920385-FALT` queda `borrador`, 1 renglón, 1 pieza, total 75.43, `sin_confirmar` 1
   - producto EAN `7503045798480`, stock 0, costo 75.43
4. Tablet: Recibir → recargar → tarjeta Tenorio **3920385-FALT** → pistola y MMAA de la caja

El merge a GitHub no crea la cola. Hace falta este Run.

No vuelvas a pegar `patch_tenorio_3920385_3923372_SOLO_pegar_esto.sql`: ese ticket ya está confirmado.

## Foto

Packshot pendiente. No hay foto limpia de esta caja Maver. Recibir no espera la foto.

Caducidad null: MMAA de la caja. El lote no se lee en las fotos. Sin bloques dollar-quote.
