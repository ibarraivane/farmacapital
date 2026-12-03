#!/usr/bin/env python3
"""Factura Farmacéuticos Tenorio folio 3901106 (02-dic-2026) → cola Recibir.

Costo = importe / cantidad (sin IVA). El IVA 16% va solo en los dos renglones Systane.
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
OUT_LEERME = OUT_DIR / "LEERME_tenorio_3901106.md"

SUBTOTAL = 2577.68
IVA = 142.89
TOTAL_IMPRESO = 2720.57

LINEAS = [
    dict(
        ean="7502226291857",
        sku="FC-26291857",
        nombre="Doxiciclina Alpharma 100 mg",
        snap="DOXICICLINA 100MG TAB C/10 *ALP*",
        qty=5,
        importe=144.00,
        lote="2608472",
        tipo="generico",
        categoria="Antibiótico",
        subcategoria=None,
        forma="Tableta",
        marca="Alpharma",
        laboratorio="Alpharma",
        presentacion="Caja con 10 tabletas",
        principio="Doxiciclina",
        concentracion="100 mg",
        receta=True,
        ya=True,
    ),
    dict(
        ean="7502227870259",
        sku="FC-27870259",
        nombre="Roxidolin 100 mg",
        snap="ROXIDOLIN 100MG CAP C/10 *RAM*",
        qty=2,
        importe=45.92,
        lote="RRD236",
        tipo="generico",
        categoria="Antibiótico",
        subcategoria=None,
        forma="Cápsulas",
        marca="Roxidolin",
        laboratorio=None,
        presentacion="Caja con 10 cápsulas",
        principio="Doxiciclina",
        concentracion="100 mg",
        receta=True,
        ya=True,
    ),
    dict(
        ean="4104480706196",
        sku="FC-80706196",
        nombre="Panoto-S jarabe",
        snap="PANOTO-S 0.7GR/100ML JBE 200ML *SGF*",
        qty=1,
        importe=328.25,
        lote="26D118B",
        tipo="marca",
        categoria="Herbolario",
        subcategoria=None,
        forma="Jarabe",
        marca="Panoto-S",
        laboratorio="Siegfried Rhein",
        presentacion="Frasco con 200 ml",
        principio="Hedera helix (extracto seco)",
        concentracion="0.7 g/100 ml",
        receta=False,
        ya=False,
    ),
    dict(
        ean="7501109769063",
        sku="EQ-QUI139",
        nombre="Agecaps minoxidil hombre 5%",
        snap="AGECAPS HOMBRE 5% SOL 60ML *QYF*",
        qty=2,
        importe=199.62,
        lote="26C135",
        tipo="marca",
        categoria="Cuidado personal",
        subcategoria=None,
        forma="Solución",
        marca="Agecaps",
        laboratorio=None,
        presentacion="Frasco con 60 ml",
        principio="Minoxidil",
        concentracion="5%",
        receta=False,
        ya=True,
    ),
    dict(
        ean="7506353200287",
        sku="FC-53200287",
        nombre="Endoestat levetiracetam 10 g/100 ml",
        snap="ENDOESTAT 10GR/100ML SOLUC 300ML *NUC*",
        qty=1,
        importe=248.84,
        lote="J692036",
        tipo="marca",
        categoria="Otro",
        subcategoria="Neurológico",
        forma="Solución",
        marca="Endoestat",
        laboratorio="Nucitec",
        presentacion="Frasco con 300 ml",
        principio="Levetiracetam",
        concentracion="10 g/100 ml",
        receta=True,
        ya=False,
    ),
    dict(
        ean="7501563381160",
        sku="FC-63381160",
        nombre="Espironolactona 25 mg",
        snap="ESPIRONOLACTONA 25MG TAB C/30 *RND*",
        qty=5,
        importe=135.40,
        lote="32519",
        tipo="generico",
        categoria="Cardiovascular",
        subcategoria="Diurético",
        forma="Tabletas",
        marca=None,
        laboratorio="Randall",
        presentacion="Caja con 30 tabletas",
        principio="Espironolactona",
        concentracion="25 mg",
        receta=True,
        ya=False,
    ),
    dict(
        ean="7501298234601",
        sku="FC-98234601",
        nombre="Eutirox 100 mcg",
        snap="EUTIROX 100MCG TAB C/50 *MRK*",
        qty=1,
        importe=582.56,
        lote="M61089",
        tipo="marca",
        categoria="Hormonales",
        subcategoria="Tiroides",
        forma="Tabletas",
        marca="Eutirox",
        laboratorio="Merck",
        presentacion="Caja con 50 tabletas",
        principio="Levotiroxina sódica",
        concentracion="100 mcg",
        receta=True,
        ya=False,
    ),
    dict(
        ean="300651431681",
        sku="FC-51431681",
        nombre="Systane Ultra gotas",
        snap="SYSTANE ULTRA 1 GTS OFT 10ML *ALC*",
        qty=1,
        importe=403.75,
        lote="13CV1",
        tipo="marca",
        categoria="Cuidado personal",
        subcategoria="Oftálmico",
        forma="Gotas",
        marca="Systane",
        laboratorio="Alcon",
        presentacion="Frasco gotero con 10 ml",
        principio="Polietilenglicol 400 / propilenglicol",
        concentracion=None,
        receta=False,
        ya=False,
    ),
    dict(
        ean="300651429312",
        sku="FC-51429312",
        nombre="Systane gotas lubricantes 4/3/1.9",
        snap="SYSTANE 4/3-1.9MG GTS OFT CADP 12-2027",
        qty=2,
        importe=489.34,
        lote="1389H",
        tipo="marca",
        categoria="Cuidado personal",
        subcategoria="Oftálmico",
        forma="Gotas",
        marca="Systane",
        laboratorio="Alcon",
        presentacion="Frasco gotero",
        principio="Polietilenglicol 400 / propilenglicol / HP-guar",
        concentracion="4/3/1.9 mg/ml",
        receta=False,
        ya=True,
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
        "foto": None,
        "foto_file": None,
        "precio": ceil_pvp(pu, d["tipo"]),
        "match": "ya" if d["ya"] else "alta",
    }


TICKET = {
    "key": "tenorio_3901106",
    "sin_tabla_imagenes": True,
    "folio": "3901106",
    "proveedor": "Farmaceuticos Tenorio",
    "proveedor_ilike": "tenorio",
    "fecha": "2026-12-02",
    "total": SUBTOTAL,
    "notas": (
        "Factura Farmaceuticos Tenorio folio 3901106 · 02-dic-2026 09:01 · "
        "cliente 20077 Palillero Ventura · ref 2186227 · ruta Puebla · 1 caja · "
        "subtotal 2577.68 + IVA 142.89 (solo Systane) = 2720.57 · "
        "cola Recibir, stock al confirmar pistola y MMAA"
    ),
    "tmp": "_fc_tn_3901106",
    "header": (
        "Farmaceuticos Tenorio · folio 3901106 · 2026-12-02 09:01\n"
        "-- Cliente 20077 Palillero Ventura Luis Angel. Ref 2186227. Ruta Puebla. 1 caja.\n"
        "-- Subtotal 2577.68 + IVA 142.89 (solo Systane) = 2720.57 impreso. Costo = importe / cantidad, sin IVA.\n"
        "-- Lote de la factura. Caducidad null: MMAA de la caja. No inventar 0000.\n"
        "-- Ya en catálogo según tickets previos: Doxiciclina Alpharma, Roxidolin, Agecaps, Systane CADP 4/3/1.9.\n"
        "-- Altas: Panoto-S, Endoestat, Espironolactona Randall, Eutirox, Systane Ultra 10 ml."
    ),
    "rows": [fila(d) for d in LINEAS],
}


def write_leerme(t: dict) -> None:
    rows = t["rows"]
    piezas = sum(r["qty"] for r in rows)
    altas = [r for r in rows if not r["ya"]]
    lines = [
        "# Tenorio folio 3901106 · 02-dic-2026 · $2,577.68 (+ IVA $142.89 = $2,720.57)",
        "",
        "Factura Farmacéuticos Tenorio (foto). Cliente **20077** Palillero Ventura. Ref **2186227**.",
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
        "1. Costo unitario = importe ÷ cantidad, sin IVA. IVA $142.89 solo en los dos renglones Systane.",
        "   Sin inserts en `producto_imagenes` en la misma transacción (regla de Recibir). Las fotos van en un patch aparte tras el deploy.",
        "2. Lote de la factura leído de la foto. Caducidad **null** → MMAA de la caja. No `0000`.",
        "3. `300651429312` (Systane 4/3/1.9) ya existe con nombre **Systane Ultra** (alta del 09-nov). "
        "La ficha es Systane 4/3/1.9 mg/ml, no Ultra. El SQL no renombra productos existentes; revisar a mano.",
        "4. Roxidolin (`7502227870259`) y Doxiciclina Alpharma (`7502226291857`) ya tenían SKU en tickets previos (`FC-27870259`, `FC-26291857`). El SQL detecta el existente por EAN o SKU; no depende de la marca `ya`.",
        "5. Systane Ultra 10 ml (`300651431681`): 12 dígitos UPC, mismo formato que `300651429312`.",
        "",
        "## Fotos pendientes",
        "",
        "Altas sin foto en el SQL (cargar tras confirmar packshot):",
        "",
        "- Panoto-S jarabe 200 ml (`4104480706196`)",
        "- Endoestat 300 ml (`7506353200287`)",
        "- Espironolactona 25 mg C/30 Randall (`7501563381160`)",
        "- Eutirox 100 mcg C/50 (`7501298234601`)",
        "- Systane Ultra 10 ml (`300651431681`)",
        "",
        "Ya tenían ficha de catálogo con imagen: Doxiciclina, Roxidolin, Agecaps, Systane 4/3/1.9. Verificar en tienda.",
        "",
        "## Qué pegar en Supabase",
        "",
        "1. `sql/patch_carga_tenorio_3901106.sql` (altas y cola Recibir borrador).",
        "",
        "CSV: `sql/generated/ticket_tenorio_3901106.csv`.",
        "",
        "Stock **0** hasta pistola + MMAA.",
        "",
        "Regenerar: `python3 scripts/generar_carga_tenorio_3901106.py`",
        "",
    ]
    OUT_LEERME.write_text("\n".join(lines), encoding="utf-8")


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

    csv_path = GEN_DIR / "ticket_tenorio_3901106.csv"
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
    write_leerme(t)
    print(f"{t['folio']}: {report(t['rows'], t['total'])}")
    print(f"  → {csv_path.relative_to(ROOT)}")
    print(f"  → {sql_path.relative_to(ROOT)}")
    print(f"  → {OUT_LEERME.relative_to(ROOT)}")
    for r in t["rows"]:
        print(
            f"  {r['sku']}  {r['ean']}  ×{r['qty']}  ${r['pu']:.2f} → ${r['precio']}  "
            f"{r['nombre']}  ({'ya' if r['ya'] else 'alta'})"
        )


if __name__ == "__main__":
    main()
