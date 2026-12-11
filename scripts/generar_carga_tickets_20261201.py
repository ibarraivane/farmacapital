#!/usr/bin/env python3
"""Tickets 01-dic-2026 → cola Recibir.

2 pedidos:
  IFC F8 Tienda 136511 (Mayoreo + Menudeo) · Cityfarma Iztapalapa S345921

Nombres de mostrador. Caducidad null (MMAA de la caja).
SIN producto_imagenes. SIN dollar-quote.
"""
from __future__ import annotations

import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_SQL = ROOT / "sql" / "patch_recibir_tickets_0112_SOLO_pegar_esto.sql"
OUT_MD = ROOT / "sql" / "LEERME_recibir_tickets_0112_SOLO_pegar_esto.md"


def ceil_pvp(costo: float, tipo: str) -> int:
    return int(math.ceil(round(costo * (1.25 if tipo == "marca" else 1.6), 6)))


def sql_str(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def L(linea, ean, sku, nombre, snap, qty, pu, subtotal, tipo, categoria, *,
      subcategoria=None, forma=None, marca=None, laboratorio=None,
      presentacion=None, principio=None, concentracion=None,
      receta=False, ya=False, imagen=None, lote=None):
    assert round(qty * pu, 2) == round(subtotal, 2), (snap, qty, pu, subtotal)
    return {
        "linea": linea, "ean": ean, "sku": sku, "nombre": nombre, "snap": snap,
        "qty": qty, "costo": pu, "precio": ceil_pvp(pu, tipo), "tipo": tipo,
        "categoria": categoria, "subcategoria": subcategoria, "forma": forma,
        "marca": marca, "laboratorio": laboratorio, "presentacion": presentacion,
        "principio": principio, "concentracion": concentracion,
        "receta": receta, "ya": ya, "imagen": imagen, "lote": lote,
    }


IFC_LINEAS = [
    L(1, None, "FC-IFC-82084", "Brocha para tinte con peine de cola",
      "BROCHA TINTE C/PEINE DE COLITA SK2220 82084", 10, 5.50, 55.00,
      "marca", "Cuidado personal", subcategoria="Cabello", forma="Brocha",
      ya=True),
    L(2, None, "FC-IFC-83064", "Mercurio aceite de aguacate C/25",
      "MERCURIO ACEITE AGUACATE C/25 780523 83064", 5, 8.50, 42.50,
      "generico", "Cuidado personal", forma="Aceite", marca="Mercurio",
      presentacion="C/25"),
]

CITYFARMA_LINEAS = [
    L(1, "7501108763468", "FC-08763468", "Advil Fast 200 mg C/20",
      "ADVIL FAST 200MG C20", 2, 39.47, 78.94, "marca", "Medicamentos",
      forma="Capsulas", marca="Advil", presentacion="Caja con 20 capsulas",
      principio="Ibuprofeno", concentracion="200 mg", ya=True),
    L(2, "7501349021570", "FC-49021570", "Amoxicilina 500 mg C/10",
      "AMOXICILINA 500MG C", 10, 19.94, 199.40, "generico", "Medicamentos",
      forma="Capsulas", principio="Amoxicilina", concentracion="500 mg",
      receta=True, ya=True),
    L(3, "714706910487", "FC-06910487", "Bicoestol pastillas eucalipto C/16",
      "BICGESTOL EUCALIPTO", 3, 26.21, 78.63, "marca", "Medicamentos",
      forma="Pastillas", marca="Broncolin", ya=True),
    L(4, "7502009743627", "FC-09743627", "Cefalexina suspension 250 mg/5 ml",
      "CEFALEXINA SUSP 250M", 2, 21.46, 42.92, "generico", "Medicamentos",
      forma="Suspension", marca="Cefalexina", laboratorio="Maver",
      presentacion="Frasco 100 ml", principio="Cefalexina",
      concentracion="250 mg/5 ml", receta=True, ya=True),
    L(5, "7501533702962", "FC-33702962", "Celebitan betametasona 8 mg/2 ml",
      "CELEBITAN SOL INY 8", 2, 16.80, 33.60, "marca", "Medicamentos",
      forma="Solucion inyectable", marca="Celebitan", laboratorio="Bruluart",
      presentacion="Caja con 1 ampolleta de 2 ml y jeringa",
      principio="Betametasona", concentracion="8 mg/2 ml", receta=True),
    L(6, "7502009740140", "FC-09740140", "Clamoxin S 600 mg/42.9 mg/5 ml",
      "CLAMOXIN SUSP 600 42", 4, 47.41, 189.64, "generico", "Medicamentos",
      forma="Suspension", marca="Clamoxin S", laboratorio="Maver",
      presentacion="Frasco con 50 ml",
      principio="Amoxicilina / acido clavulanico",
      concentracion="600 mg / 42.9 mg por 5 ml", receta=True),
    L(7, "7501349020788", "FC-CF18C740", "Clindamicina 300 mg capsulas",
      "CLINDAMICINA CAP 300", 2, 29.05, 58.10, "generico", "Medicamentos",
      forma="Capsulas", principio="Clindamicina", concentracion="300 mg",
      receta=True, ya=True),
    L(8, "785120755459", "FC-20755459", "Crostox 10 mg C/30",
      "CROSTOX 10MG C30 TAB RO", 2, 56.41, 112.82, "generico", "Medicamentos",
      forma="Tabletas", marca="Crostox", laboratorio="Mavi",
      presentacion="Caja con 30 tabletas", principio="Rosuvastatina",
      concentracion="10 mg", receta=True),
    L(9, "785120755466", "EQ-MAI163", "Crostox 20 mg C/30",
      "CROSTOX 20MG C30TAB", 2, 75.29, 150.58, "generico", "Medicamentos",
      forma="Tabletas", marca="Crostox", laboratorio="Mavi",
      presentacion="Caja con 30 tabletas", principio="Rosuvastatina",
      concentracion="20 mg", receta=True, ya=True),
    L(10, "7501287620507", "FC-87620507", "Dynastat parecoxib 40 mg",
      "DYNASTAT INY 40MG C", 3, 430.11, 1290.33, "marca", "Medicamentos",
      forma="Polvo para solucion inyectable", marca="Dynastat",
      laboratorio="Pfizer",
      presentacion="Caja con 2 frascos ampula y 2 ampolletas de diluyente 2 ml",
      principio="Parecoxib", concentracion="40 mg", receta=True),
    L(11, "7502214980541", "FC-14980541", "Preservativos Prudence exhibidor",
      "EXHIB PREVO PRUDENCE", 1, 296.08, 296.08, "marca", "Higiene",
      marca="Prudence", presentacion="Exhibidor"),
    L(12, "7501075717013", "EQ-NOV157", "Glunovag 500 mg C/60",
      "GLUNOVAG 500 MG C60", 2, 19.48, 38.96, "generico", "Medicamentos",
      forma="Tabletas", marca="Glunovag", concentracion="500 mg",
      presentacion="Caja con 60 tabletas", receta=True, ya=True),
    L(13, "7502225094275", "FC-25094275", "Hipebe 0.4 mg C/20",
      "HIPEBE O 4MG CAP C20", 10, 33.71, 337.10, "marca", "Medicamentos",
      forma="Capsulas de liberacion prolongada", marca="Hipebe",
      laboratorio="Landsteiner",
      presentacion="Caja con 20 capsulas", principio="Tamsulosina",
      concentracion="0.4 mg", receta=True),
    L(14, "7502211780229", "EQ-LOE013", "Keraffler jarabe 20 mg/100 ml",
      "KERAFFLER 20MG/100ML", 2, 13.68, 27.36, "generico", "Medicamentos",
      forma="Jarabe", marca="Keraffler", laboratorio="Loeffler",
      presentacion="Frasco 100 ml", principio="Ketotifeno",
      concentracion="20 mg/100 ml", ya=True),
    L(15, "7502009740435", "FC-09740435", "Laritol loratadina 10 mg C/10",
      "LARITOL 10MG C 10 TA", 5, 7.15, 35.75, "marca", "Medicamentos",
      forma="Tabletas", marca="Laritol", laboratorio="Maver",
      presentacion="Caja con 10 tabletas", principio="Loratadina",
      concentracion="10 mg", ya=True),
]

CITYFARMA_TOTAL = round(sum(x["qty"] * x["costo"] for x in CITYFARMA_LINEAS), 2)
IFC_TOTAL = round(sum(x["qty"] * x["costo"] for x in IFC_LINEAS), 2)
assert IFC_TOTAL == 97.50, IFC_TOTAL

TICKETS = [
    {
        "key": "ifc_136511",
        "titulo": "IFC F8 Tienda 136511",
        "tmp": "_fc_ifc_136511",
        "proveedor": "IFC F8 Tienda",
        "folio": "136511",
        "fecha": "2026-12-01",
        "total": IFC_TOTAL,
        "notas": "IFC F8 Tienda · folio 136511 · 01-dic-2026 11:24 · cliente Luis · MAYOREO+MENUDEO · total $97.50 · cola Recibir; MMAA de la caja",
        "alta_nota": "Alta IFC F8 Tienda 136511 · 2026-12-01 · listo para pistola",
        "lineas": IFC_LINEAS,
        "match_proveedor": "%ifc%",
    },
    {
        "key": "cityfarma_s345921",
        "titulo": "Cityfarma Iztapalapa S345921",
        "tmp": "_fc_cf_s345921",
        "proveedor": "Cityfarma Iztapalapa",
        "folio": "S345921",
        "fecha": "2026-12-01",
        "total": CITYFARMA_TOTAL,
        "notas": f"Cityfarma Iztapalapa · orden S345921 · 01-dic-2026 10:45 · Eduardo Nicanor · cliente Luis Angel Palillero Ventura · total ${CITYFARMA_TOTAL:,.2f} (suma de renglones; el papel no trae total) · cola Recibir; MMAA de la caja",
        "alta_nota": "Alta Cityfarma Iztapalapa S345921 · 2026-12-01 · listo para pistola",
        "lineas": CITYFARMA_LINEAS,
        "match_proveedor": "%cityfarma%",
    },
]


def bloque_ticket(t: dict) -> str:
    tmp = t["tmp"]
    folio = t["folio"]
    prov = t["proveedor"]
    match_prov = t["match_proveedor"]
    lineas = t["lineas"]
    total = t["total"]
    fecha = t["fecha"]
    notas = t["notas"]
    alta_nota = t["alta_nota"]

    filas = []
    for x in lineas:
        cols = [
            x["linea"], x["ean"], x["sku"], x["nombre"], x["snap"], x["qty"],
            x["costo"], x["precio"], x["tipo"], x["categoria"], x["subcategoria"],
            x["forma"], x["marca"], x["laboratorio"], x["presentacion"],
            x["principio"], x["concentracion"], x["receta"], x["ya"], x["imagen"],
            x["lote"],
        ]
        filas.append("  (" + ", ".join(sql_str(c) for c in cols) + ")")
    values = ",\n".join(filas)

    dedup = f"""(
  select distinct on (coalesce(ean, sku)) *
  from {tmp}
  order by coalesce(ean, sku), linea
) t"""

    lookup_pid = f"""coalesce(
  case when t.ean is not null then public.fc_buscar_producto_escaneo(t.ean) end,
  public.fc_buscar_producto_escaneo(t.sku),
  (
    select p2.id from public.productos p2
    where t.ean is not null
      and nullif(btrim(p2.codigo_barras), '') = t.ean
    order by p2.id
    limit 1
  ),
  (
    select p2.id from public.productos p2
    where p2.sku = t.sku
    order by p2.id
    limit 1
  )
)"""

    sku_final = f"""case
    when not exists (
      select 1 from public.productos p where p.sku = t.sku
    ) then t.sku
    when t.ean is not null and not exists (
      select 1 from public.productos p
      where p.sku = ('FC-ND-' || right(t.ean, 8))
    ) then 'FC-ND-' || right(t.ean, 8)
    when t.ean is not null then
      'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
    else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.sku, 8)
  end"""

    return f"""-- ========== {t['titulo']} ==========
-- {prov} · folio {folio} · {fecha} · total ${total:,.2f} · {len(lineas)} renglones
-- Nombres de ficha, no del ticket. SIN dollar-quote. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.

begin;

create temp table {tmp} (
  linea integer primary key,
  ean text,
  sku text not null,
  nombre text not null,
  snap text not null,
  qty integer not null,
  costo numeric(12,2) not null,
  precio numeric(12,2) not null,
  tipo text not null,
  categoria text not null,
  subcategoria text,
  forma text,
  marca text,
  laboratorio text,
  presentacion text,
  principio_activo text,
  concentracion text,
  receta boolean not null,
  ya boolean not null,
  imagen text,
  lote text
) on commit drop;

insert into {tmp} (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
{values};

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  {sku_final},
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  '{alta_nota}',
  t.costo,
  t.precio,
  0,
  1,
  true,
  t.receta,
  t.marca,
  t.presentacion,
  t.forma,
  t.principio_activo,
  t.concentracion,
  t.laboratorio,
  t.imagen,
  t.imagen
from {dedup}
where (t.ean is null or not exists (
    select 1 from public.productos p
    where nullif(btrim(p.codigo_barras), '') = t.ean
  ))
  and not exists (
    select 1 from public.productos p
    where p.sku = t.sku
      and (
        t.ean is null
        or nullif(btrim(p.codigo_barras), '') is null
        or nullif(btrim(p.codigo_barras), '') = t.ean
      )
  )
  and not exists (
    select 1 from public.productos p
    where p.sku = (
      {sku_final.replace(chr(10) + '    ', chr(10) + '      ')}
    )
  );

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from {dedup}
where p.id = {lookup_pid}
  and (
    p.costo is distinct from t.costo
    or coalesce(p.precio, 0) <= 0
  );

update public.productos p
set
  nombre = case
    when length(trim(coalesce(p.nombre, ''))) < 8 then t.nombre
    else p.nombre
  end,
  marca = coalesce(nullif(trim(p.marca), ''), t.marca),
  presentacion = coalesce(nullif(trim(p.presentacion), ''), t.presentacion),
  principio_activo = coalesce(nullif(trim(p.principio_activo), ''), t.principio_activo),
  concentracion = coalesce(nullif(trim(p.concentracion), ''), t.concentracion),
  laboratorio = coalesce(nullif(trim(p.laboratorio), ''), t.laboratorio),
  subcategoria = coalesce(nullif(trim(p.subcategoria), ''), t.subcategoria),
  forma_farmaceutica = coalesce(nullif(trim(p.forma_farmaceutica), ''), t.forma),
  codigo_barras = coalesce(nullif(p.codigo_barras, ''), t.ean)
from {dedup}
where p.id = {lookup_pid};

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  '{prov}',
  '{folio}',
  '{fecha}',
  {total},
  'borrador',
  '{notas}'
where not exists (
  select 1 from public.recepciones
  where folio = '{folio}'
    and coalesce(proveedor, '') ilike '{match_prov}'
);

update public.recepciones
set
  total_ticket = {total},
  fecha = '{fecha}',
  proveedor = '{prov}',
  notas = '{notas}',
  updated_at = now()
where folio = '{folio}'
  and coalesce(proveedor, '') ilike '{match_prov}'
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = '{folio}'
  and coalesce(r.proveedor, '') ilike '{match_prov}'
  and r.estado = 'borrador';

insert into public.recepcion_items (
  recepcion_id, producto_id, codigo_escaneado, nombre_snapshot,
  cantidad, fecha_caducidad, numero_lote, costo_estimado, pendiente_alta,
  origen, confirmado, lote_distinto, lote_id
)
select
  r.id,
  v.pid,
  coalesce(nullif(btrim(t.ean), ''), t.sku),
  t.snap,
  t.qty,
  null,
  t.lote,
  t.costo,
  (v.pid is null),
  'pdf',
  false,
  false,
  null
from {tmp} t
join public.recepciones r
  on r.folio = '{folio}'
 and coalesce(r.proveedor, '') ilike '{match_prov}'
 and r.estado = 'borrador'
left join lateral (
  select coalesce(
    case when nullif(btrim(t.ean), '') is not null
      then public.fc_buscar_producto_escaneo(nullif(btrim(t.ean), ''))
      else null end,
    public.fc_buscar_producto_escaneo(t.sku),
    (
      select p2.id from public.productos p2
      where nullif(btrim(t.ean), '') is not null
        and nullif(btrim(p2.codigo_barras), '') = nullif(btrim(t.ean), '')
      order by p2.id
      limit 1
    ),
    (
      select p2.id from public.productos p2
      where p2.sku = t.sku
      order by p2.id
      limit 1
    )
  ) as pid
) v on true
order by t.linea;

select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar,
  bool_or(i.pendiente_alta) as tiene_pendiente_alta
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = '{folio}'
  and coalesce(r.proveedor, '') ilike '{match_prov}'
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;
"""


def main() -> None:
    partes = [
        "-- Tickets Recibir 01-dic-2026 · IFC F8 Tienda 136511 · Cityfarma Iztapalapa S345921",
        "-- Merge a GitHub NO los crea. Sin dollar-quote. Sin producto_imagenes.",
        "-- Caducidad null: MMAA de la caja. No inventar 0000.",
        "-- Cada ticket es begin/commit independiente.",
        "-- =============================================================================",
        "",
        "rollback;",
        "",
    ]
    for t in TICKETS:
        partes.append(bloque_ticket(t))
    partes.append(
        """
-- ========== VERIFICACION FINAL ==========
select
  r.folio,
  r.proveedor,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  sum(i.cantidad) as piezas,
  count(*) filter (where i.confirmado is not true) as sin_confirmar
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where (
    (r.folio = '136511' and coalesce(r.proveedor, '') ilike '%ifc%')
 or (r.folio = 'S345921' and coalesce(r.proveedor, '') ilike '%cityfarma%')
)
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;
"""
    )
    OUT_SQL.write_text("\n".join(partes), encoding="utf-8")

    md = f"""# Recibir: IFC F8 136511 y Cityfarma S345921 (01-dic-2026)

Pegar **todo** `sql/patch_recibir_tickets_0112_SOLO_pegar_esto.sql` en Supabase → SQL Editor → Run.

| Proveedor | Folio | Renglones | Total |
|---|---|---|---|
| IFC F8 Tienda | **136511** | {len(IFC_LINEAS)} | ${IFC_TOTAL:,.2f} |
| Cityfarma Iztapalapa | **S345921** | {len(CITYFARMA_LINEAS)} | ${CITYFARMA_TOTAL:,.2f} (suma de renglones; el papel no trae total) |

Después: recargar Recibir y confirmar que salen los dos tickets en borrador.

## Revisar antes de confirmar

- Cityfarma: el ticket impreso trae EAN distintos a los de la ficha web para **Clamoxin S** (`7502009740140` en el ticket; la ficha dice `7502009745140`) y **Celebitan** (`7501533702962` en el ticket; la ficha dice `7501537102982`). Se usó el EAN del ticket. Si la caja trae otro código, corregir `codigo_barras` del producto.
- Cityfarma: **Prudence exhibidor** (`007502214980541`) no tiene ficha pública; se guardó como `7502214980541`, presentación «Exhibidor». Confirmar contenido y EAN con la caja.
- Cityfarma: **Hipebe 0.4 mg** se marcó como receta. Confirmar con la caja.
- IFC: **Mercurio aceite de aguacate** no tiene EAN; SKU `FC-IFC-83064`. El catálogo ya tiene «Mercurio Aceite Coco 800523 83064» con el mismo código de tienda; confirmar que es otro producto.
- IFC: brocha `FC-IFC-82084` ya existía desde el ticket 123443; solo se actualiza costo.
- Caducidad y lote quedan vacíos: se capturan al escanear con MMAA de la caja.
"""
    OUT_MD.write_text(md, encoding="utf-8")
    print(f"ok: {OUT_SQL.name} ({OUT_SQL.stat().st_size} bytes), IFC={IFC_TOTAL}, CF={CITYFARMA_TOTAL}")


if __name__ == "__main__":
    main()
