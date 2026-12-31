#!/usr/bin/env python3
"""Tickets 01-dic-2026 → altas + cola Recibir.

3 pedidos:
  City Mark 000105 · Equilibrio 453690 · Farma Mayoreo V01000006733

Nombres de mostrador (ficha, no código de ticket). Caducidad null (MMAA de la caja).
Equilibrio: lote de fábrica sí; caducidad del papel NO.
Farma Mayoreo: P.U. con IVA (suma = total). City Mark: P.U. sin IVA.
SIN producto_imagenes. SIN dollar-quote.
"""
from __future__ import annotations

import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_SQL = ROOT / "sql" / "patch_recibir_tickets_0112_SOLO_pegar_esto.sql"
OUT_MD = ROOT / "sql" / "LEERME_recibir_tickets_0112_SOLO_pegar_esto.md"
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
    path = ROOT / "public" / "catalogo-propia" / name
    if path.exists() and path.stat().st_size >= 4000:
        return f"{FOTO}/{name}"
    return f"{FOTO}/{name}"


def P(
    ean: str | None,
    *,
    nombre: str,
    tipo: str = "marca",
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
    if ean:
        sku_final = sku or sku_de(ean)
    else:
        sku_final = sku or "FC-MISSING"
    return {
        "ean": ean,
        "sku": sku_final,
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
    # City Mark
    "7506192511643": P(
        "7506192511643",
        nombre="Nutribela sérum argán",
        categoria="Cuidado del cabello",
        forma="Tratamiento",
        marca="Nutribela",
        presentacion="Tarro 300 g",
        ya=False,
    ),
    "7506192509206": P(
        "7506192509206",
        nombre="Nutribela 10 Restauración",
        categoria="Cuidado del cabello",
        forma="Crema",
        marca="Nutribela",
        presentacion="Tarro 300 g",
        ya=False,
    ),
    "7509552903348": P(
        "7509552903348",
        nombre="Elvive Colorvive",
        categoria="Cuidado del cabello",
        forma="Mascarilla",
        marca="Elvive",
        laboratorio="L'Oréal",
        presentacion="Tarro 300 g",
        ya=False,
    ),
    "7509552981674": P(
        "7509552981674",
        nombre="Elvive Glycolic Gloss",
        categoria="Cuidado del cabello",
        forma="Mascarilla",
        marca="Elvive",
        laboratorio="L'Oréal",
        presentacion="Tarro 300 g",
        ya=False,
    ),
    "7501007533896": P(
        "7501007533896",
        nombre="Cotonetes Johnson's Flexibles",
        categoria="Cuidado personal",
        forma="Hisopos",
        marca="Johnson's",
        laboratorio="Kenvue",
        presentacion="Bolsa con 150",
        ya=True,
        sku="FC-07533896",
    ),
    "759684271168": P(
        "759684271168",
        nombre="Kiuts cotonetes",
        categoria="Cuidado personal",
        forma="Hisopos",
        marca="Kiuts",
        laboratorio="Jaloma",
        presentacion="Bolsa con 200 piezas",
        ya=False,
        foto_file="kiuts-200-759684271168.jpg",
    ),
    "759684272011": P(
        "759684272011",
        nombre="Kiuts biodegradables",
        categoria="Cuidado personal",
        forma="Hisopos",
        marca="Kiuts",
        laboratorio="Jaloma",
        presentacion="Tarro con 100 piezas",
        ya=False,
        foto_file="kiuts-biodegradable-100-759684272011.jpg",
    ),
    # Equilibrio
    "7502009742828": P(
        "7502009742828",
        nombre="Laritol 10 mg",
        tipo="marca",
        categoria="Medicamentos",
        subcategoria="Alergia",
        forma="Tabletas",
        marca="Laritol",
        laboratorio="Maver",
        presentacion="Caja con 20 tabletas",
        principio="Loratadina",
        concentracion="10 mg",
        receta=False,
        ya=False,
        sku="EQ-MAV25B",
        foto_file="laritol-10mg-c20-7502009742828.jpg",
    ),
    "7502226293158": P(
        "7502226293158",
        nombre="Rosuvastatina 20 mg",
        tipo="generico",
        categoria="Medicamentos",
        subcategoria="Cardiovascular",
        forma="Tabletas",
        marca="Alpharma",
        laboratorio="Alpharma",
        presentacion="Caja con 15 tabletas",
        principio="Rosuvastatina",
        concentracion="20 mg",
        receta=True,
        ya=True,
        sku="EQ-ALP0675",
        foto_file="rosuvastatina-alpharma-20mg-15tab.jpg",
    ),
    "7501471888393": P(
        "7501471888393",
        nombre="Tiarotec 5 mg",
        tipo="marca",
        categoria="Medicamentos",
        subcategoria="Endocrino",
        forma="Tabletas",
        marca="Tiarotec",
        laboratorio="Tecnofarma",
        presentacion="Caja con 20 tabletas",
        principio="Tiamazol",
        concentracion="5 mg",
        receta=True,
        ya=False,
        sku="EQ-TEC0550",
        foto_file="tiarotec-5mg-c20-7501471888393.jpg",
    ),
    # Farma Mayoreo
    "7501073086159": P(
        "7501073086159",
        nombre="BD Plastipak 3 ml 21×32 verde",
        categoria="Material de curación",
        forma="Jeringa",
        marca="BD Plastipak",
        laboratorio="Becton Dickinson",
        presentacion="Bolsa con 5 piezas",
        ya=False,
    ),
    "070942507240": P(
        "070942507240",
        nombre="GUM cera ortodoncia menta",
        categoria="Cuidado personal",
        subcategoria="Higiene bucal",
        forma="Cera",
        marca="GUM",
        laboratorio="Sunstar",
        presentacion="1 pieza",
        ya=True,
        sku="FC-42507240",
        foto_file="gum-cera-ortodoncia-menta-070942507240.jpg",
    ),
    "7501073086166": P(
        "7501073086166",
        nombre="BD Plastipak 3 ml 22×32 negra",
        categoria="Material de curación",
        forma="Jeringa",
        marca="BD Plastipak",
        laboratorio="Becton Dickinson",
        presentacion="Bolsa con 5 piezas",
        ya=False,
    ),
    "7501019031144": P(
        "7501019031144",
        nombre="Saba Amore Regular sin alas",
        categoria="Higiene femenina",
        forma="Toallas sanitarias",
        marca="Saba",
        laboratorio="Essity",
        presentacion="Caja con 8 piezas",
        ya=True,
        sku="FC-19031144",
    ),
    "7506346604726": P(
        "7506346604726",
        nombre="Vaso copro 100 ml",
        categoria="Material de curación",
        forma="Recipiente",
        marca="Protec",
        presentacion="1 pieza 100 ml",
        ya=False,
    ),
    "7501019030345": P(
        "7501019030345",
        nombre="Saba Confort Manzanilla Regular sin alas",
        categoria="Higiene femenina",
        forma="Toallas sanitarias",
        marca="Saba",
        laboratorio="Essity",
        presentacion="Paquete con 10 piezas",
        ya=True,
        sku="FC-19030345",
        foto_file="saba-confort-manzanilla-sin-alas-10-7501019030345.jpg",
    ),
}


def row(ean: str, snap: str, qty: int, pu: float, lote: str | None = None) -> dict:
    f = CAT[ean]
    costo = round(pu, 2)
    return {
        **f,
        "snap": snap[:60],
        "qty": qty,
        "pu": costo,
        "precio": ceil_pvp(costo, f["tipo"]),
        "lote": lote,
        "sub": round(qty * pu, 2),
    }


TICKETS = [
    {
        "tmp": "_fc_cm_000105",
        "folio": "000105",
        "proveedor": "City Mark",
        "proveedor_ilike": "city mark",
        "fecha": "2026-12-01",
        "total": 320.79,
        "check_sum": 276.54,
        "notas": (
            "City Mark · Orden CAJA 03-000105 · 01-dic-2026 11:05 · Cajera 3 · "
            "PUBLICO EN GENERAL · efectivo $320.79 · P.U. sin IVA (subtotal $276.54 + "
            "impuestos $44.25) · 7 renglones / 10 pzas · cola Recibir; MMAA de la caja"
        ),
        "header": (
            "City Mark · folio 000105 · 2026-12-01 · total $320.79 · "
            "7 renglones / 10 pzas · P.U. sin IVA"
        ),
        "rows": [
            row("7506192511643", "TRAT CAP NUTRIBELA SER ARGAN 300GN", 1, 35.72),
            row("7506192509206", "CRA NUTRIBELA RESTAU TARRO 300G", 1, 36.07),
            row("7509552903348", "TRA MASC ELVIVE C-VIVE CAB TEN 300 G", 1, 46.84),
            row("7509552981674", "MASC ELVIVE GLYCOLIC CRISTAL 300GN", 1, 46.84),
            row("7501007533896", "APLIC ALG J Y J FLEXI BSA C/150", 2, 26.83),
            row("759684271168", "JALOMA KIUTS BOLSA 200 PZS COTONETE", 1, 20.49),
            row("759684272011", "JALOMA KIUTS BIODEGRADABLE 100 PZS COTONETE", 3, 12.31),
        ],
    },
    {
        "tmp": "_fc_eq_453690",
        "folio": "453690",
        "proveedor": "Equilibrio",
        "proveedor_ilike": "equilibrio",
        "fecha": "2026-12-01",
        "total": 448.30,
        "notas": (
            "Equilibrio · ticket 453690 · cliente 307513 Luis Angel Palillero · "
            "01-dic-2026 10:53 · Iztapalapa 2 · pedido online · $448.30 · "
            "19 pzas · lote de fábrica en renglón; MMAA de la caja · cola Recibir"
        ),
        "header": (
            "Equilibrio · folio 453690 · 2026-12-01 · total $448.30 · "
            "3 renglones / 19 pzas"
        ),
        "rows": [
            row(
                "7502009742828",
                "MAV25B LARITOL 20 TAB 10 MG",
                10,
                8.11,
                "263979",
            ),
            row(
                "7502226293158",
                "ALP0675 ROSUVASTATINA 15 TAB 20 MG",
                4,
                43.80,
                "2609122",
            ),
            row(
                "7501471888393",
                "TEC0550 TIAROTEC 20 TAB 5 MG",
                5,
                38.40,
                "441133",
            ),
        ],
    },
    {
        "tmp": "_fc_fm_6733",
        "folio": "V01000006733",
        "proveedor": "Farma Mayoreo",
        "proveedor_ilike": "farma mayoreo",
        "fecha": "2026-12-01",
        "total": 453.51,
        "notas": (
            "Farma Mayoreo · ID Venta V01000006733 · 01-dic-2026 11:15 · "
            "Daniel Agustin Rendon · cajero Yesenia · caja 1 · efectivo · "
            "PUBLICO GENERAL · P.U. con IVA (suma = total $453.51) · "
            "lote de fabrica; caducidad NO · cola Recibir"
        ),
        "header": (
            "Farma Mayoreo · folio V01000006733 · 2026-12-01 · total $453.51 · "
            "6 renglones / 21 pzas"
        ),
        "rows": [
            row(
                "7501073086159",
                "JERINGA 3 ML 21 X 32 BD PLASTIPAK VERDE CON 5 PIEZAS",
                1,
                21.98,
            ),
            row(
                "070942507240",
                "CERA PARA ORTODONCIA GUM MENTA",
                6,
                51.05,
            ),
            row(
                "7501073086166",
                "JERINGA 3 ML 22 X 32 BD PLASTIPAK NEGRA CON 5 PIEZAS",
                1,
                21.98,
            ),
            row(
                "7501019031144",
                "TOALLAS FEMENINAS SABA AMORE REGULAS SIN ALAS 8 PIEZAS",
                3,
                10.43,
            ),
            row("7506346604726", "VASO COPRO 100ML", 8, 4.50),
            row(
                "7501019030345",
                "SABA CONFORT MANZANILLA REG S/ALAS C/10",
                2,
                17.98,
            ),
        ],
    },
]


def render_ticket(t: dict) -> str:
    rows = t["rows"]
    tmp = t["tmp"]
    folio = t["folio"]
    vals = []
    for i, r in enumerate(rows, start=1):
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
    n_alta = sum(1 for r in rows if not r["ya"])
    n_ya = sum(1 for r in rows if r["ya"])
    ilike = sql_str("%" + t["proveedor_ilike"] + "%")
    return f"""
-- ========== {t['proveedor']} {folio} ==========
-- {t['header']}
-- {n_alta} alta(s) stock 0. {n_ya} ya estaban: solo costo / ficha vacia, no PVP.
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
  'Alta {t["proveedor"]} {folio} · {t["fecha"]} · listo para pistola',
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
  from {tmp}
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
  from {tmp}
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
  from {tmp}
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
  {sql_str(t["proveedor"])},
  {sql_str(folio)},
  {sql_str(t["fecha"])},
  {t["total"]:.2f},
  'borrador',
  {sql_str(t["notas"])}
where not exists (
  select 1 from public.recepciones
  where folio = {sql_str(folio)}
    and coalesce(proveedor, '') ilike {ilike}
);

update public.recepciones
set
  total_ticket = {t["total"]:.2f},
  fecha = {sql_str(t["fecha"])},
  proveedor = {sql_str(t["proveedor"])},
  notas = {sql_str(t["notas"])},
  updated_at = now()
where folio = {sql_str(folio)}
  and coalesce(proveedor, '') ilike {ilike}
  and estado = 'borrador';

delete from public.recepcion_items i
using public.recepciones r
where i.recepcion_id = r.id
  and r.folio = {sql_str(folio)}
  and coalesce(r.proveedor, '') ilike {ilike}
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
  on r.folio = {sql_str(folio)}
 and coalesce(r.proveedor, '') ilike {ilike}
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
where r.folio = {sql_str(folio)}
  and coalesce(r.proveedor, '') ilike {ilike}
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket;

commit;
"""


def main() -> None:
    for t in TICKETS:
        s = round(sum(r["sub"] for r in t["rows"]), 2)
        expected = t.get("check_sum", t["total"])
        if abs(s - expected) > 0.05:
            raise SystemExit(f"{t['folio']}: sum {s} != {expected}")
        piezas = sum(r["qty"] for r in t["rows"])
        print(f"{t['folio']}: {len(t['rows'])} rows · {piezas} pzas · sum {s} · total {t['total']}")

    parts = [
        "-- =============================================================================",
        "-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run",
        "-- Tickets 01-dic-2026 → cola Recibir (borrador).",
        "-- City Mark 000105 · Equilibrio 453690 · Farma Mayoreo V01000006733",
        "-- Merge a GitHub NO los crea. Sin dollar-quote. Sin producto_imagenes.",
        "-- Caducidad null: MMAA de la caja. No inventar 0000.",
        "-- Cada ticket es begin/commit independiente.",
        "-- =============================================================================",
        "",
        "rollback;",
        "",
    ]
    for t in TICKETS:
        parts.append(render_ticket(t))

    ver_ors = "\n or ".join(
        f"(r.folio = {sql_str(t['folio'])} and coalesce(r.proveedor, '') ilike {sql_str('%' + t['proveedor_ilike'] + '%')})"
        for t in TICKETS
    )
    parts.append(
        f"""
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
    {ver_ors}
)
group by r.id, r.folio, r.proveedor, r.estado, r.total_ticket
order by r.folio;
"""
    )
    sql = "\n".join(parts)
    if "$$" in sql:
        raise SystemExit("ERROR: $$")
    OUT_SQL.write_text(sql, encoding="utf-8")

    table = "\n".join(
        f"| {t['proveedor']} | **{t['folio']}** | ${t['total']:,.2f} | {sum(r['qty'] for r in t['rows'])} | {len(t['rows'])} |"
        for t in TICKETS
    )
    OUT_MD.write_text(
        f"""# Tickets 01-dic-2026 → Recibir

El merge a GitHub **no** crea la cola. Pegar **todo** el SQL en Supabase → SQL Editor → Run.

## Tickets

| Proveedor | Folio | Total | Pzas | Renglones |
|---|---|---|---|---|
{table}

## Pasos

1. Raw: https://raw.githubusercontent.com/ibarraivane/farmacapital/main/sql/patch_recibir_tickets_0112_SOLO_pegar_esto.sql
2. Selecciona TODO → copiar → pegar → **Run**
3. VERIFICACION FINAL: `000105`, `453690`, `V01000006733` en `borrador`
4. Tablet Recibir → recargar

## Notas

1. **City Mark 000105:** P.U. sin IVA (subtotal $276.54 + impuestos $44.25 = $320.79). Fotos pendientes Nutribela / Elvive / jeringas BD / vaso copro.
2. **Equilibrio 453690:** claves MAV25B / ALP0675 / TEC0550 → EAN ficha. Lote de fábrica sí; caducidad del papel NO. Rosuvastatina ya `EQ-ALP0675` + EAN `7502226293158`.
3. **Farma Mayoreo V01000006733:** EAN GUM con 0 inicial `070942507240` (el térmico corta el 0). P.U. con IVA.
4. **Stock:** 0 hasta pistola + MMAA de la caja.
""",
        encoding="utf-8",
    )
    print(f"→ {OUT_SQL.relative_to(ROOT)} ({OUT_SQL.stat().st_size} bytes)")
    print(f"→ {OUT_MD.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
