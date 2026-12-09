# Nombres del inventario — cambios aplicados (8 dic 2026)

Continúa el diagnóstico de nombres de medicamentos (4 dic 2026).

## Estándar (decisión Iván, 4 dic)

Cantidad, empaque y dosis se quedan en el nombre:

`nombre comercial (o sustancia) + dosis + forma + C/N`

Ejemplos:

- `Esomeprazol 14 Tab 40 Mg` → `Esomeprazol 40 mg tabletas C/14`
- `Atorvastatina 40 mg Caja con 10 tabletas AMSA` → `Atorvastatina 40 mg tabletas C/10` (AMSA → campo laboratorio)

## Medicamentos (638 productos, aplicados 8 dic)

Respaldo: `respaldos.productos_nombres_20261204`  
Propuesta: `respaldos.propuesta_nombres_20261204`

- Laboratorio fuera del nombre (82) y campo vacío llenado (276)
- Paréntesis de sustancia quitados; 7 principios corregidos
- Abreviaturas completas, unidades (mg, mL, UI) y acentos
- 6 sustancias cortadas completadas
- Concentración (~60) y presentación (8) copiadas desde el nombre
- 52 nombres repetidos desambiguados con dosis o caja
- Correcciones: Clamoxin suspensión 500/125; Bencil/Benz Comp = penicilina compuesta; Trimebut/Simetic Sup = suspensión

## Resto del inventario (155 productos, 8 dic)

Se quita del nombre solo el fabricante de genéricos/curación. La marca comercial se queda (Advil, Clamoxin, Sedal, Huggies).

Respaldo: `respaldos.productos_nombres_20261208`  
Propuesta: `respaldos.propuesta_marcas_20261208`

Fabricantes quitados: Mercurio, Jaloma, Protec, Quirmex, SensiMedical, Dibar, Madrid, Kohn, Galia, Naturex, Miyako, Sumitex, Alfa Medical, Andrómaco, Degort's y labs (AMSA, Maver, Serral, Liomont, Loeffler, Collins, Jayor, Degasa).

La marca sigue en el campo `marca` (`busqueda_texto` la indexa).

## Reversa de un producto

```sql
update productos p
set nombre = r.nombre
from respaldos.productos_nombres_20261204 r
where r.id = p.id and p.id = <id>;
```

Para el lote del 8 dic usar `respaldos.productos_nombres_20261208` (nombre, marca, laboratorio).

## Código (este paquete Cursor)

| Pieza | Archivo |
|---|---|
| `nombreConMarca` (carrito / ticket / cotización / devoluciones) | `src/lib/nombreMostrador.js` |
| `validarNombreAlta` (punto 5) | `src/lib/nombreMostrador.js` + `InventarioModule.jsx` |
| Pruebas | `src/lib/nombreMostrador.test.js` |

## Pendiente

- Duplicados reales (decidir cuál queda activo):
  - Tukol-D jarabe adulto (`FC-40010712` / `FC-ND-40010712`)
  - Theraflu noche limón (`FC-5008473` / `FC-ND-65008473`)
  - Levonorgestrel/etinilestradiol Quifa (`EQ-QUI096` / `EQ-QUI127`)
  - Aspirina 500 mg C/40 3-pack (`FC-08499429` / `FC-08849949`)
- 81 nombres en MAYÚSCULAS de ticket y 48 con abreviaturas de proveedor (DESOD, SH, SPY) fuera de medicamentos
- Sugerencias «¿Quisiste decir?» en el buscador (paquete aparte)
