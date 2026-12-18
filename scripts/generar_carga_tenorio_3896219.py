#!/usr/bin/env python3
"""Factura Farmacéuticos Tenorio folio 3896219 (28-nov-2026) → cola Recibir.

Foto remisión. Costo = importe / cantidad. Lady Femm trae IVA en el renglón.
Nombres de mostrador (ficha). Lote de la factura. Caducidad null: MMAA caja.
Clindamicina EAN canónico 7501349020788 (el OCR a veces pone 750134002…).
"""
from __future__ import annotations

import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_SQL = ROOT / "sql" / "patch_tenorio_3896219_SOLO_pegar_esto.sql"
OUT_MD = ROOT / "sql" / "LEERME_tenorio_3896219_SOLO_pegar_esto.md"
FOTO = "https://www.farmacapital.mx/catalogo-propia"


def ceil_pvp(costo: float, tipo: str) -> int:
    return int(math.ceil(costo * (1.25 if tipo == "marca" else 1.6)))


def sku_de(ean: str) -> str:
    return "FC-" + ean[-8:]


def sql_str(v) -> str:
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def foto(name: str | None) -> str | None:
    if not name:
        return None
    return f"{FOTO}/{name}"


def P(
    ean: str,
    *,
    nombre: str,
    tipo: str = "generico",
    categoria: str = "Medicamentos",
    subcategoria: str | None = None,
    forma: str | None = None,
    marca: str | None = None,
    laboratorio: str | None = None,
    presentacion: str | None = None,
    principio: str | None = None,
    concentracion: str | None = None,
    receta: bool = False,
    ya: bool = False,
    sku: str | None = None,
    foto_file: str | None = None,
) -> dict:
    return {
        "ean": ean,
        "sku": sku or sku_de(ean),
        "nombre": nombre,
        "tipo": tipo,
        "categoria": categoria,
        "subcategoria": subcategoria,
        "forma": forma,
        "marca": marca,
        "laboratorio": laboratorio,
        "presentacion": presentacion,
        "principio": principio,
        "concentracion": concentracion,
        "receta": receta,
        "ya": ya,
        "foto": foto(foto_file),
    }


CAT: dict[str, dict] = {
    "7501349020788": P(
        "7501349020788",
        nombre="Clindamicina 300 mg",
        tipo="generico",
        subcategoria="Antibiótico",
        forma="Cápsulas",
        marca="AMSA",
        laboratorio="AMSA",
        presentacion="Caja con 16 cápsulas",
        principio="Clindamicina",
        concentracion="300 mg",
        receta=True,
        ya=True,
        sku="FC-CF18C740",
    ),
    "7506331302002": P(
        "7506331302002",
        nombre="Relozibin 1 g",
        tipo="marca",
        subcategoria="Antibiótico",
        forma="Solución inyectable",
        marca="Relozibin",
        laboratorio="Aurovida",
        presentacion="Caja con 1 frasco ámpula",
        principio="Ertapenem",
        concentracion="1 g",
        receta=True,
        ya=True,
        sku="FC-31302002",
    ),
    "7501471888393": P(
        "7501471888393",
        nombre="Tiarotec 5 mg",
        tipo="marca",
        subcategoria="Endocrino",
        forma="Tabletas",
        marca="Tiarotec",
        laboratorio="Tecnofarma",
        presentacion="Caja con 20 tabletas",
        principio="Tiamazol",
        concentracion="5 mg",
        receta=True,
        ya=True,
        sku="EQ-TEC0550",
        foto_file="tiarotec-5mg-c20-7501471888393.jpg",
    ),
    "7502009747144": P(
        "7502009747144",
        nombre="Lady Femm parche térmico",
        tipo="marca",
        categoria="Cuidado personal",
        subcategoria="Femenino",
        forma="Parche",
        marca="Lady Femm",
        laboratorio="Maver",
        presentacion="Caja con 1 parche",
        receta=False,
        ya=True,
        sku="FMX-300936",
    ),
    "7502009746239": P(
        "7502009746239",
        nombre="Erispan compuesto 5/0.25 mg",
        tipo="marca",
        forma="Tabletas",
        marca="Erispan",
        laboratorio="Maver",
        presentacion="Caja con 10 tabletas",
        principio="Betametasona / dexclorofeniramina",
        concentracion="5 mg / 0.25 mg",
        receta=True,
        ya=True,
        sku="EQ-MAV295",
    ),
    "7502009740435": P(
        "7502009740435",
        nombre="Laritol 10 mg",
        tipo="marca",
        subcategoria="Alergia",
        forma="Tabletas",
        marca="Laritol",
        laboratorio="Maver",
        presentacion="Caja con 10 tabletas",
        principio="Loratadina",
        concentracion="10 mg",
        receta=False,
        ya=True,
        sku="FC-09740435",
    ),
    "7502009742828": P(
        "7502009742828",
        nombre="Laritol 10 mg",
        tipo="marca",
        subcategoria="Alergia",
        forma="Tabletas",
        marca="Laritol",
        laboratorio="Maver",
        presentacion="Caja con 20 tabletas",
        principio="Loratadina",
        concentracion="10 mg",
        receta=False,
        ya=True,
        sku="EQ-MAV25B",
        foto_file="laritol-10mg-c20-7502009742828.jpg",
    ),
    "7506494600403": P(
        "7506494600403",
        nombre="Senósidos A-B 8.6 mg",
        tipo="generico",
        subcategoria="Gastro",
        forma="Tabletas",
        marca="Schoen",
        laboratorio="Schoen",
        presentacion="Caja con 20 tabletas",
        principio="Senósidos A-B",
        concentracion="8.6 mg",
        receta=False,
        ya=False,
    ),
    "7502009747021": P(
        "7502009747021",
        nombre="Lonvitol",
        tipo="marca",
        subcategoria="Respiratorio",
        forma="Solución para nebulizar",
        marca="Lonvitol",
        laboratorio="Maver",
        presentacion="Caja con 10 ampolletas 2.5 ml",
        principio="Ipratropio / salbutamol",
        concentracion="0.5 mg / 2.5 mg / 2.5 ml",
        receta=True,
        ya=True,
        sku="EQ-MAV331",
    ),
    "7501249605634": P(
        "7501249605634",
        nombre="Postday 0.75 mg",
        tipo="marca",
        categoria="Salud sexual",
        forma="Comprimidos",
        marca="Postday",
        laboratorio="IFA Celtics",
        presentacion="Caja con 2 comprimidos",
        principio="Levonorgestrel",
        concentracion="0.75 mg",
        receta=False,
        ya=True,
        sku="FC-49605634",
    ),
    "7501249606778": P(
        "7501249606778",
        nombre="Postday 1.5 mg",
        tipo="marca",
        categoria="Salud sexual",
        forma="Comprimido",
        marca="Postday",
        laboratorio="IFA Celtics",
        presentacion="Caja con 1 comprimido",
        principio="Levonorgestrel",
        concentracion="1.5 mg",
        receta=False,
        ya=True,
        sku="EQ-IFA001",
    ),
    "7503027446279": P(
        "7503027446279",
        nombre="Gelubrin 600 mg",
        tipo="generico",
        categoria="Antiinflamatorio",
        forma="Cápsulas",
        marca="Gelubrin",
        laboratorio="Progela",
        presentacion="Caja con 10 cápsulas",
        principio="Ibuprofeno",
        concentracion="600 mg",
        receta=False,
        ya=True,
        sku="FC-5C8C9C11",
        foto_file="gelubrin-600-7503027446279.jpg",
    ),
    "7503008344785": P(
        "7503008344785",
        nombre="Gelubrin 400 mg",
        tipo="generico",
        categoria="Analgésico",
        forma="Cápsulas",
        marca="Gelubrin",
        laboratorio="Progela",
        presentacion="Caja con 10 cápsulas",
        principio="Ibuprofeno",
        concentracion="400 mg",
        receta=False,
        ya=True,
        sku="EQ-PGE033",
    ),
}


def row(ean: str, snap: str, qty: int, importe: float, lote: str) -> dict:
    f = CAT[ean]
    costo = round(importe / qty, 2)
    return {
        **f,
        "snap": snap[:60],
        "qty": qty,
        "pu": costo,
        "precio": ceil_pvp(costo, f["tipo"]),
        "lote": lote,
        "sub": round(importe, 2),
    }


ROWS = [
    row("7501349020788", "CLINDAMICINA 300MG CAP C/16 *ANT*", 3, 88.56, "U260079"),
    row("7506331302002", "RELOZIBIN 1GR SOLUC INY C/1 *AUR*", 1, 555.50, "2E26073B"),
    row("7501471888393", "TIAROTEC 5MG TAB C/20 *TEC*", 4, 144.72, "442385"),
    row("7502009747144", "LADY FEMM PARCHE TERMICO C/1 *MVE*", 2, 31.16, "202603"),
    row("7502009746239", "ERISPAN COMPUESTO 5.0/0.25MG TAB C/10", 5, 43.25, "262985"),
    row("7502009740435", "LARITOL 10MG TAB C/10 *MVE*", 10, 61.80, "265176"),
    row("7502009742828", "LARITOL 10MG TAB C/20 *MVE*", 5, 40.75, "264246"),
    row("7506494600403", "SENOSIDOS A-B 8.6MG TAB C/20 *SHO*", 20, 147.60, "247086"),
    row("7502009747021", "LONVITOL 0.5/2.5MG/2.5ML AMPOLLETA C/10", 4, 275.48, "265515"),
    row("7501249605634", "POST DAY 0.75MG COMP C/2 *IFA*", 20, 938.20, "2605706"),
    row("7501249606778", "POST DAY 1.5MG COMP C/1 *IFA*", 10, 610.30, "2609261"),
    row("7503027446279", "GELUBRIN 600MG CAP C/10 *PRO*", 20, 402.40, "U0592"),
    row("7503008344785", "GELUBRIN 400MG CAP C/10 *PRO*", 20, 273.80, "U0809"),
]

FOLIO = "3896219"
PROVEEDOR = "Farmaceuticos Tenorio"
FECHA = "2026-11-28"
TOTAL = 3618.51
TMP = "_fc_tn_3896219"
ILIKE = "%tenorio%"
NOTAS = (
    "Factura Farmaceuticos Tenorio folio 3896219 · 28-nov-2026 15:25 · "
    "cliente 20077 Palillero Ventura · ref 2183323 · ruta Puebla · 1 caja · "
    "subtotal $3,613.52 + IVA $4.99 (Lady Femm) = $3,618.51 · "
    "costo = importe/cantidad · lote de fábrica; MMAA de la caja · cola Recibir"
)


def render() -> str:
    vals = []
    for i, r in enumerate(ROWS, start=1):
        vals.append(
            "  ({linea}, {ean}, {sku}, {nombre}, {snap}, {qty}, {costo}, {precio}, "
            "{tipo}, {cat}, {sub}, {forma}, {marca}, {lab}, {pres}, {pa}, {conc}, "
            "{receta}, {ya}, {img}, {lote})".format(
                linea=i,
                ean=sql_str(r["ean"]),
                sku=sql_str(r["sku"]),
                nombre=sql_str(r["nombre"]),
                snap=sql_str(r["snap"]),
                qty=int(r["qty"]),
                costo=f"{r['pu']:.2f}",
                precio=int(r["precio"]),
                tipo=sql_str(r["tipo"]),
                cat=sql_str(r["categoria"]),
                sub=sql_str(r["subcategoria"]),
                forma=sql_str(r["forma"]),
                marca=sql_str(r["marca"]),
                lab=sql_str(r["laboratorio"]),
                pres=sql_str(r["presentacion"]),
                pa=sql_str(r["principio"]),
                conc=sql_str(r["concentracion"]),
                receta=sql_str(r["receta"]),
                ya=sql_str(r["ya"]),
                img=sql_str(r["foto"]),
                lote=sql_str(r.get("lote")),
            )
        )
    n_alta = sum(1 for r in ROWS if not r["ya"])
    n_ya = sum(1 for r in ROWS if r["ya"])
    piezas = sum(r["qty"] for r in ROWS)
    return f"""-- =============================================================================
-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run
-- Tenorio folio 3896219 · 28-nov-2026 · ${TOTAL:,.2f} · {len(ROWS)} renglones / {piezas} pzas
-- Merge a GitHub NO crea la tarjeta. Este Run sí.
-- Sin bloques dollar-quote. Sin galería extra. Idempotente en borrador.
-- Caducidad null: MMAA de la caja. No inventar 0000.
-- =============================================================================

-- Farmaceuticos Tenorio · folio {FOLIO} · {FECHA} · total ${TOTAL:,.2f}
-- {n_alta} alta(s) stock 0. {n_ya} ya estaban: solo costo / ficha vacia, no PVP.
-- Clindamicina EAN 7501349020788. Lote de fábrica sí. Caducidad NO.
-- Nombres de ficha, no del ticket. SIN dollar-quote.

begin;

create temp table {TMP} (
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

insert into {TMP} (
  linea, ean, sku, nombre, snap, qty, costo, precio, tipo, categoria,
  subcategoria, forma, marca, laboratorio, presentacion, principio_activo,
  concentracion, receta, ya, imagen, lote
) values
{",\n".join(vals)};

insert into public.productos (
  nombre, sku, codigo_barras, categoria, subcategoria, tipo, descripcion,
  costo, precio, stock, stock_minimo, activo, requiere_receta,
  marca, presentacion, forma_farmaceutica, principio_activo, concentracion,
  laboratorio, imagen_url, imagen_mobile_url
)
select
  t.nombre,
  case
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
  end,
  t.ean,
  t.categoria,
  t.subcategoria,
  t.tipo,
  'Alta Tenorio {FOLIO} · {FECHA} · listo para pistola',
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
from (
  select distinct on (coalesce(ean, sku)) *
  from {TMP}
  order by coalesce(ean, sku), linea
) t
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
      case
        when not exists (
          select 1 from public.productos x where x.sku = t.sku
        ) then t.sku
        when t.ean is not null and not exists (
          select 1 from public.productos x
          where x.sku = ('FC-ND-' || right(t.ean, 8))
        ) then 'FC-ND-' || right(t.ean, 8)
        when t.ean is not null then
          'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.ean, 8)
        else 'FC-T' || lpad(t.linea::text, 2, '0') || '-' || right(t.sku, 8)
      end
    )
  );

update public.productos p
set
  costo = t.costo,
  precio = case
    when coalesce(p.precio, 0) <= 0 then t.precio
    else p.precio
  end
from (
  select distinct on (coalesce(ean, sku)) *
  from {TMP}
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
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
)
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
  imagen_url = coalesce(nullif(trim(p.imagen_url), ''), t.imagen),
  imagen_mobile_url = coalesce(nullif(trim(p.imagen_mobile_url), ''), t.imagen),
  codigo_barras = coalesce(nullif(p.codigo_barras, ''), t.ean)
from (
  select distinct on (coalesce(ean, sku)) *
  from {TMP}
  order by coalesce(ean, sku), linea
) t
where p.id = coalesce(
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
);

insert into public.recepciones (proveedor, folio, fecha, total_ticket, estado, notas)
select
  {sql_str(PROVEEDOR)},
  {sql_str(FOLIO)},
  {sql_str(FECHA)},
  {TOTAL:.2f},
  'borrador',
  {sql_str(NOTAS)}
where not exists (
  select 1 from public.recepciones
  where folio = {sql_str(FOLIO)}
    and coalesce(proveedor, '') ilike {sql_str(ILIKE)}
);

update public.recepciones
set
  total_ticket = {TOTAL:.2f},
  fecha = {sql_str(FECHA)},
  proveedor = {sql_str(PROVEEDOR)},
  notas = {sql_str(NOTAS)},
  updated_at = now()
where folio = {sql_str(FOLIO)}
  and coalesce(proveedor, '') ilike {sql_str(ILIKE)}
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = {sql_str(FOLIO)}
  and coalesce(r.proveedor, '') ilike {sql_str(ILIKE)}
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
from {TMP} t
join public.recepciones r
  on r.folio = {sql_str(FOLIO)}
 and coalesce(r.proveedor, '') ilike {sql_str(ILIKE)}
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
where r.folio = {sql_str(FOLIO)}
  and coalesce(r.proveedor, '') ilike {sql_str(ILIKE)}
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;

-- VERIFICACION
select
  r.proveedor,
  r.folio,
  r.estado,
  r.total_ticket,
  count(i.*) as renglones,
  coalesce(sum(i.cantidad), 0) as piezas,
  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar
from public.recepciones r
left join public.recepcion_items i on i.recepcion_id = r.id
where r.folio = {sql_str(FOLIO)}
  and coalesce(r.proveedor, '') ilike {sql_str(ILIKE)}
group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;
"""


def main() -> None:
    s = round(sum(r["sub"] for r in ROWS), 2)
    if abs(s - 3613.52) > 0.05:
        raise SystemExit(f"subtotal {s} != 3613.52")
    piezas = sum(r["qty"] for r in ROWS)
    print(f"{FOLIO}: {len(ROWS)} rows · {piezas} pzas · sub {s} · total {TOTAL}")
    sql = render()
    if "$$" in sql:
        raise SystemExit("ERROR: $$")
    OUT_SQL.write_text(sql, encoding="utf-8")
    table = "\n".join(
        f"| `{r['ean']}` | {r['snap'][:40]} | `{r['sku']}` | {r['nombre']} | {r['qty']} | ${r['pu']:.2f} | {r['lote']} |"
        for r in ROWS
    )
    OUT_MD.write_text(
        f"""# Tenorio folio 3896219 · 28-nov-2026 · $3,618.51

El merge a GitHub **no** crea la cola. Pegar **todo** el SQL en Supabase → SQL Editor → Run.

## Pegar ahora

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_tenorio_3896219_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → pegar → **Run**
3. VERIFICACION: folio `3896219`, estado `borrador`, {piezas} piezas
4. Tablet Recibir → recargar → tarjeta **Tenorio · 3896219**

## Renglones

| EAN | Ticket | SKU | Mostrador | Qty | Costo | Lote |
|---|---|---|---|---|---|---|
{table}

## Notas

1. Costo = importe / cantidad. Subtotal $3,613.52 + IVA $4.99 (Lady Femm) = **$3,618.51**.
2. Clindamicina EAN **7501349020788** (no 750134002…).
3. Lote de fábrica sí; caducidad del papel NO (MMAA de la caja).
4. Alta nueva: Senósidos A-B Schoen `7506494600403`. Foto pendiente.
""",
        encoding="utf-8",
    )
    print(f"→ {OUT_SQL.relative_to(ROOT)} ({OUT_SQL.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
