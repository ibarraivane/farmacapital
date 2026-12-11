#!/usr/bin/env python3
"""Factura Farmacéuticos Tenorio folio 3910767 (07-dic-2026) → cola Recibir.

Costo = importe / cantidad (sin IVA). IVA 16% solo en Bicarbonato Jaloma ($4.17).
Nombres de mostrador desde ficha (no el código del papel).
Lote de la factura. Caducidad null: MMAA de la caja. No inventar 0000.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from generar_carga_tickets_20260915 import (  # noqa: E402
    ceil_pvp,
    report,
    sku_de,
    write_carga_sql,
)
from generar_recepcion_borrador import write_ticket_csv  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "sql"
GEN_DIR = ROOT / "sql" / "generated"
OUT_LEERME = OUT_DIR / "LEERME_tenorio_3910767_SOLO_pegar_esto.md"
OUT_SOLO = OUT_DIR / "patch_tenorio_3910767_SOLO_pegar_esto.sql"
FOTO_BASE = "https://www.farmacapital.mx/catalogo-propia"

SUBTOTAL = 1146.29
IVA = 4.17
TOTAL_IMPRESO = 1150.46

# Cina ya en catálogo (FC-52200809). Tarmin FC-88915491. Italdermol FC-90911011 (bajo pedido).
LINEAS = [
    dict(
        ean="7502009745737",
        sku=None,
        nombre="Beneventol 100 mg/5 ml",
        snap="BENEVENTOL 100MG/5ML SUSP 50ML *MVE*",
        qty=2,
        importe=201.44,
        lote="263324",
        tipo="generico",
        categoria="Antibiótico",
        subcategoria=None,
        forma="Suspensión",
        marca="Beneventol",
        laboratorio="Maver",
        presentacion="Frasco 50 ml",
        principio="Cefixima",
        concentracion="100 mg/5 ml",
        receta=True,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7502225092486",
        sku="FC-52200809",
        nombre="Cina 750 mg",
        snap="CINA 750MG. TAB C/7 *LAN*",
        qty=2,
        importe=56.98,
        lote="L26D0098",
        tipo="generico",
        categoria="Antibiótico",
        subcategoria=None,
        forma="Tabletas",
        marca="Cina",
        laboratorio="Landsteiner",
        presentacion="Caja con 7 tabletas",
        principio="Levofloxacino",
        concentracion="750 mg",
        receta=True,
        ya=True,
        foto=f"{FOTO_BASE}/cina-levofloxacino-750mg-7tab.jpg",
        foto_file="catalogo-propia/cina-levofloxacino-750mg-7tab.jpg",
    ),
    dict(
        ean="7502009749490",
        sku=None,
        nombre="Clotrimazol / dexametasona",
        snap="CLOTRIMAZOL/DEXAMETASONA",
        qty=3,
        importe=127.14,
        lote="266691",
        tipo="generico",
        categoria="Dermocosmético",
        subcategoria=None,
        forma="Crema",
        marca=None,
        laboratorio="Maver",
        presentacion="Tubo 30 g",
        principio="Clotrimazol / dexametasona",
        concentracion="1 g / 0.04 g por 100 g",
        receta=True,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7506494600472",
        sku=None,
        nombre="Aba-Pen 20/400 mg",
        snap="ABA-PEN 20/400MG TAB C/10 *SHO*",
        qty=2,
        importe=69.12,
        lote="162066",
        tipo="generico",
        categoria="Analgésico",
        subcategoria="Antiespasmódico",
        forma="Tabletas",
        marca="Aba-Pen",
        laboratorio="Schoen",
        presentacion="Caja con 10 tabletas",
        principio="Butilbromuro de hioscina / ibuprofeno",
        concentracion="20 mg / 400 mg",
        receta=False,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7502009745485",
        sku=None,
        nombre="Ideliver Pro 30 mg",
        snap="IDELIVER PRO 30MG TAB LP C/7 *MVE*",
        qty=5,
        importe=147.95,
        lote="266051",
        tipo="generico",
        categoria="Otro",
        subcategoria="Sistema nervioso",
        forma="Tabletas de liberación prolongada",
        marca="Ideliver Pro",
        laboratorio="Maver",
        presentacion="Caja con 7 tabletas",
        principio="Duloxetina",
        concentracion="30 mg",
        receta=True,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7502001165298",
        sku=None,
        nombre="Exhantil suspensión",
        snap="EXHANTIL 3.7/4.0/0.5GR/100ML SUSP 320ML",
        qty=1,
        importe=36.66,
        lote="26102742",
        tipo="generico",
        categoria="Gastro",
        subcategoria="Antiácido",
        forma="Suspensión",
        marca="Exhantil",
        laboratorio="Química Son's",
        presentacion="Frasco 320 ml",
        principio="Hidróxido de aluminio / hidróxido de magnesio / dimeticona",
        concentracion="3.7 / 4.0 / 0.5 g por 100 ml",
        receta=False,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7502208891549",
        sku="FC-88915491",
        nombre="Tarmin 2 mg",
        snap="TARMIN 2MG. TAB. C/12 *BRU*",
        qty=20,
        importe=124.40,
        lote="6091374",
        tipo="generico",
        categoria="Gastro",
        subcategoria="Antidiarreico",
        forma="Tabletas",
        marca="Tarmin",
        laboratorio="Bruluagsa",
        presentacion="Caja con 12 tabletas",
        principio="Loperamida",
        concentracion="2 mg",
        receta=False,
        ya=True,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="759684902154",
        sku=None,
        nombre="Bicarbonato de sodio Jaloma",
        snap="BICARBONATO DE SODIO 200GR *JAL*",
        qty=2,
        importe=26.04,
        lote="0181225",
        tipo="marca",
        categoria="Cuidado personal",
        subcategoria=None,
        forma="Polvo",
        marca="Jaloma",
        laboratorio="Jaloma",
        presentacion="Empaque 200 g",
        principio="Bicarbonato de sodio",
        concentracion=None,
        receta=False,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7501109763078",
        sku=None,
        nombre="Hidrocortisona 1%",
        snap="HIDROCORTISONA 1% CREMA 60G *QYF*",
        qty=1,
        importe=66.34,
        lote="26H060",
        tipo="generico",
        categoria="Dermocosmético",
        subcategoria=None,
        forma="Crema",
        marca=None,
        laboratorio="Química y Farmacia",
        presentacion="Tubo 60 g",
        principio="Hidrocortisona",
        concentracion="1%",
        receta=False,
        ya=False,
        foto=None,
        foto_file=None,
    ),
    dict(
        ean="7501390911011",
        sku="FC-90911011",
        nombre="Italdermol",
        snap="ITALDERMOL 15/1GR CREMA 10GR *ITA*",
        qty=1,
        importe=290.22,
        lote="260432",
        tipo="marca",
        categoria="Dermocosmético",
        subcategoria="Cicatrizante",
        forma="Crema",
        marca="Italdermol",
        laboratorio="Italmex",
        presentacion="Tubo 10 g",
        principio="Extracto acuoso de Triticum vulgare / 2-fenoxietanol",
        concentracion="15 g / 1 g por 100 g",
        receta=False,
        ya=True,
        foto=None,
        foto_file=None,
    ),
]


def fila(d: dict) -> dict:
    pu = round(d["importe"] / d["qty"], 2)
    return {
        "ean": d["ean"],
        "sku": d["sku"] or sku_de(d["ean"]),
        "snap": d["snap"],
        "nombre": d["nombre"],
        "qty": d["qty"],
        "pu": pu,
        "sub": round(d["qty"] * pu, 2),
        "lote": d["lote"],
        "tipo": d["tipo"],
        "categoria": d["categoria"],
        "subcategoria": d["subcategoria"],
        "forma": d["forma"],
        "marca": d["marca"],
        "laboratorio": d["laboratorio"],
        "presentacion": d["presentacion"],
        "principio": d["principio"],
        "concentracion": d["concentracion"],
        "receta": d["receta"],
        "ya": d["ya"],
        "foto": d.get("foto"),
        "foto_file": d.get("foto_file"),
        "precio": ceil_pvp(pu, d["tipo"]),
        "match": "ya" if d["ya"] else "alta",
    }


TICKET = {
    "key": "tenorio_3910767",
    "sin_tabla_imagenes": True,
    "folio": "3910767",
    "proveedor": "Farmaceuticos Tenorio",
    "proveedor_ilike": "tenorio",
    "fecha": "2026-12-07",
    "total": SUBTOTAL,
    "notas": (
        "Factura Farmaceuticos Tenorio folio 3910767 · 07-dic-2026 16:15 · "
        "cliente 20077 Palillero Ventura · ref 2191966 · ruta Puebla · 1 caja · "
        "subtotal 1146.29 + IVA 4.17 (solo Bicarbonato Jaloma) = 1150.46 · "
        "cola Recibir, stock al confirmar pistola y MMAA"
    ),
    "tmp": "_fc_tn_3910767",
    "header": (
        "Farmaceuticos Tenorio · folio 3910767 · 2026-12-07 16:15\n"
        "-- Cliente 20077 Palillero Ventura Luis Angel. Ref 2191966. Ruta Puebla. 1 caja.\n"
        "-- Subtotal 1146.29 + IVA 4.17 (solo Bicarbonato) = 1150.46 impreso. Costo = importe / cantidad, sin IVA.\n"
        "-- Lote de la factura. Caducidad null: MMAA de la caja. No inventar 0000.\n"
        "-- Ya en catálogo según tickets previos: Cina Landsteiner, Tarmin, Italdermol.\n"
        "-- Altas: Beneventol susp, Clotrimazol/dexametasona Maver, Aba-Pen, Ideliver Pro 30, Exhantil, Bicarbonato Jaloma 200 g, Hidrocortisona 1% 60 g."
    ),
    "rows": [fila(d) for d in LINEAS],
}


def write_leerme(t: dict) -> None:
    rows = t["rows"]
    piezas = sum(r["qty"] for r in rows)
    altas = [r for r in rows if not r["ya"]]
    lines = [
        "# Tenorio folio 3910767 · 07-dic-2026 · $1,146.29 (+ IVA $4.17 = $1,150.46)",
        "",
        "Factura Farmacéuticos Tenorio (foto). Cliente **20077** Palillero Ventura. Ref **2191966**.",
        "",
        "## Veredicto",
        "",
        f"**Ticket nuevo.** {len(rows)} renglones, {piezas} piezas. "
        f"{len(altas)} altas, {len(rows) - len(altas)} ya en catálogo.",
        "",
        "| EAN | Ticket | SKU | Nombre mostrador | Qty | Costo | Match |",
        "|---|---|---|---|---|---|---|",
    ]
    for r in rows:
        lines.append(
            f"| `{r['ean']}` | {r['snap']} | `{r['sku']}` | {r['nombre']} | {r['qty']} | ${r['pu']:.2f} | {r['match']} |"
        )
    lines += [
        "",
        "### Notas",
        "",
        "1. Costo unitario = importe ÷ cantidad, sin IVA. IVA $4.17 solo en Bicarbonato Jaloma 200 g.",
        "   Sin inserts en `producto_imagenes` en la misma transacción (regla de Recibir). Las fotos van en un patch aparte tras el deploy.",
        "2. Lote de la factura leído de la foto. Caducidad **null** → MMAA de la caja. No `0000`.",
        "3. Cina (`7502225092486`) ya tenía SKU `FC-52200809`. Tarmin `FC-88915491`. Italdermol `FC-90911011`.",
        "4. Bicarbonato Jaloma EAN de 12 dígitos `759684902154` (igual familia que 100 g `759684901058`).",
        "5. Clotrimazol/dexametasona: el papel trunca la descripción; ficha Maver tubo 30 g.",
        "",
        "## Fotos pendientes",
        "",
        "Altas sin foto en el SQL (cargar tras confirmar packshot):",
        "",
    ]
    for r in altas:
        if not r["foto"]:
            lines.append(f"- {r['nombre']} (`{r['ean']}`)")
    lines += [
        "",
        "Cina ya tiene packshot en `catalogo-propia/cina-levofloxacino-750mg-7tab.jpg`.",
        "",
        "## Qué pegar en Supabase",
        "",
        "1. `sql/patch_tenorio_3910767_SOLO_pegar_esto.sql` (altas y cola Recibir borrador).",
        "",
        "CSV: `sql/generated/ticket_tenorio_3910767.csv`.",
        "",
        "Stock **0** hasta pistola + MMAA.",
        "",
        "Regenerar: `python3 scripts/generar_carga_tenorio_3910767.py`",
        "",
    ]
    OUT_LEERME.write_text("\n".join(lines), encoding="utf-8")


def write_solo(sql_path: Path) -> None:
    body = sql_path.read_text(encoding="utf-8")
    header = (
        "-- =============================================================================\n"
        "-- PEGAR TODO ESTE ARCHIVO en Supabase → SQL Editor → Run\n"
        "-- Tenorio folio 3910767 · 07-dic-2026 · $1,146.29 · 10 renglones / 39 pzas\n"
        "-- Merge a GitHub NO crea la tarjeta. Este Run sí.\n"
        "-- Sin bloques dollar-quote. Sin galería extra. Idempotente en borrador.\n"
        "-- Al final: VERIFICACION con folio 3910767 en borrador.\n"
        "-- Luego: tablet Recibir → recargar → tarjeta Tenorio 3910767.\n"
        "-- =============================================================================\n\n"
    )
    verificacion = (
        "\n-- VERIFICACION\n"
        "select\n"
        "  r.proveedor,\n"
        "  r.folio,\n"
        "  r.estado,\n"
        "  r.total_ticket,\n"
        "  count(i.*) as renglones,\n"
        "  coalesce(sum(i.cantidad), 0) as piezas,\n"
        "  count(*) filter (where not coalesce(i.confirmado, false)) as sin_confirmar\n"
        "from public.recepciones r\n"
        "left join public.recepcion_items i on i.recepcion_id = r.id\n"
        "where r.folio = '3910767'\n"
        "  and coalesce(r.proveedor, '') ilike '%tenorio%'\n"
        "group by r.id, r.proveedor, r.folio, r.estado, r.total_ticket;\n"
    )
    if "$$" in body:
        raise SystemExit("SQL con dollar-quote: no pegar en Editor")
    OUT_SOLO.write_text(header + body.rstrip() + "\n" + verificacion, encoding="utf-8")


def main() -> None:
    GEN_DIR.mkdir(parents=True, exist_ok=True)
    t = TICKET
    suma = round(sum(r["sub"] for r in t["rows"]), 2)
    if abs(suma - SUBTOTAL) > 0.02:
        raise SystemExit(f"suma renglones {suma} ≠ subtotal {SUBTOTAL}")
    if abs(SUBTOTAL + IVA - TOTAL_IMPRESO) > 0.02:
        raise SystemExit("subtotal + IVA ≠ total impreso")
    if ";" in t["notas"] or ";" in t["header"]:
        raise SystemExit("el ticket no puede llevar punto y coma en notas ni comentarios")

    csv_path = GEN_DIR / "ticket_tenorio_3910767.csv"
    write_ticket_csv(
        csv_path,
        folio=t["folio"],
        fecha=t["fecha"],
        proveedor=t["proveedor"],
        total=t["total"],
        rows=[
            {
                "ean": r["ean"],
                "nombre": r["snap"],
                "qty": r["qty"],
                "pu": r["pu"],
                "sub": r["sub"],
                "sku": r["sku"],
                "match": r["match"],
            }
            for r in t["rows"]
        ],
    )
    sql_path = write_carga_sql(t)
    write_solo(sql_path)
    write_leerme(t)
    print(f"{t['folio']}: {report(t['rows'], t['total'])}")
    print(f"  → {csv_path.relative_to(ROOT)}")
    print(f"  → {sql_path.relative_to(ROOT)}")
    print(f"  → {OUT_SOLO.relative_to(ROOT)}")
    print(f"  → {OUT_LEERME.relative_to(ROOT)}")
    for r in t["rows"]:
        print(
            f"  {r['sku']}  {r['ean']}  ×{r['qty']}  ${r['pu']:.2f} → ${r['precio']}  "
            f"{r['nombre']}  ({'ya' if r['ya'] else 'alta'})"
        )


if __name__ == "__main__":
    main()
