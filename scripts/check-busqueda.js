#!/usr/bin/env node
"use strict";

/**
 * Batería de la búsqueda unificada contra el RPC real (Postgres/Supabase).
 *
 *   BUSQUEDA_DATABASE_URL=postgres://… \
 *   BUSQUEDA_TOKEN_ADMIN=<uuid sesión admin> BUSQUEDA_TOKEN_EMPLEADO=<uuid sesión empleado> \
 *     node scripts/check-busqueda.js
 *
 * Pensado para un BRANCH de Supabase (nunca producción): corre dentro de una
 * transacción, apaga los demás productos y hace ROLLBACK al final.
 *
 *   --scaffold   Postgres vacío local: crea un esqueleto mínimo (productos,
 *                usuarios, tokens fijos), aplica sql/patch_busqueda_unificada_*.sql
 *                y usa los tokens de ese esqueleto. No usar en Supabase.
 *   --perf       Además mide 2,400 productos sintéticos (promedio < 30 ms por RPC).
 *   --require    Falla si no hay base configurada (por defecto avisa y sale en 0,
 *                para no romper CI sin Postgres).
 *
 * Sin BUSQUEDA_DATABASE_URL y sin --scaffold no hace nada.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const args = new Set(process.argv.slice(2));
const URL = process.env.BUSQUEDA_DATABASE_URL || process.env.DATABASE_URL || "";

const TOKEN_ADMIN_SCAFFOLD = "00000000-0000-0000-0000-000000000001";
const TOKEN_EMPLEADO_SCAFFOLD = "00000000-0000-0000-0000-000000000002";

if (!URL) {
  const msg = "check-busqueda: sin BUSQUEDA_DATABASE_URL (usa un branch de Supabase o un Postgres local con --scaffold).";
  if (args.has("--require")) {
    console.error(msg);
    process.exit(1);
  }
  console.log(`${msg} Omitido.`);
  process.exit(0);
}

const { Client } = require("pg");

const fallos = [];
let pruebas = 0;

function ok(cond, msg) {
  pruebas += 1;
  if (!cond) fallos.push(msg);
}

function archivoMejoras() {
  const dir = path.join(root, "sql");
  const f = fs
    .readdirSync(dir)
    .filter((n) => /^patch_busqueda_mejoras_\d{8}\.sql$/.test(n))
    .sort()
    .pop();
  return f ? path.join(dir, f) : null;
}

function archivoParche() {
  const dir = path.join(root, "sql");
  const f = fs
    .readdirSync(dir)
    .filter((n) => /^patch_busqueda_unificada_\d{8}\.sql$/.test(n))
    .sort()
    .pop();
  if (!f) throw new Error("No hay sql/patch_busqueda_unificada_YYYYMMDD.sql");
  return path.join(dir, f);
}

const P = (clave, o) => ({
  clave,
  sku: clave,
  activo: true,
  stock: 5,
  precio: 100,
  categoria: "Medicamento",
  ...o,
});

const PRODUCTOS = [
  P("T-BUS-001", { nombre: "Paracetamol 500 mg", marca: "Genérico", principio_activo: "Paracetamol", concentracion: "500 mg", presentacion: "20 tabletas", forma_farmaceutica: "Tabletas", codigo_barras: "7501000000011" }),
  P("T-BUS-002", { nombre: "Paracetamol 250 mg", marca: "Genérico", principio_activo: "Paracetamol", concentracion: "250 mg", presentacion: "20 tabletas", forma_farmaceutica: "Tabletas", codigo_barras: "7501000000028" }),
  P("T-BUS-003", { nombre: "Paracetamol 650 mg", marca: "Tempra", principio_activo: "Paracetamol", concentracion: "650 mg", presentacion: "10 tabletas", forma_farmaceutica: "Tabletas", stock: 0, codigo_barras: "7501000000035" }),
  P("T-BUS-004", { nombre: "Ibuprofeno 400 mg", marca: "Genérico", principio_activo: "Ibuprofeno", concentracion: "400 mg", presentacion: "10 tabletas", codigo_barras: "7501000000042" }),
  P("T-BUS-005", { nombre: "Ketorolaco 15 mg", marca: "Genérico", principio_activo: "Ketorolaco", concentracion: "15 mg", presentacion: "10 tabletas", codigo_barras: "7501000000059" }),
  P("T-BUS-006", { nombre: "Vitamina D3 1,000 UI", marca: "Natural Plus", categoria: "Suplemento", presentacion: "60 cápsulas", codigo_barras: "7501000000066" }),
  P("T-BUS-007", { nombre: "Vitamina C 1 g", marca: "Redoxon", categoria: "Suplemento", presentacion: "10 tabletas efervescentes", laboratorio: "Bayer", codigo_barras: "7501000000073" }),
  P("T-BUS-008", { nombre: "Aspirina Protect", marca: "Bayer", laboratorio: "Bayer OTC", principio_activo: "Ácido acetilsalicílico", concentracion: "100 mg", codigo_barras: "7501000000080" }),
  P("T-BUS-009", { nombre: "Alcohol Etílico", marca: "Genérico", laboratorio: "Bayer", categoria: "Higiene", presentacion: "250 ml", codigo_barras: "7501000000097" }),
  P("T-BUS-010", { nombre: "Loratadina 10 mg", marca: "Genérico", principio_activo: "Loratadina", concentracion: "10 mg", presentacion: "10 tabletas", codigo_barras: "7501000000103" }),
  P("T-BUS-011", { nombre: "Desloratadina 5 mg", marca: "Genérico", principio_activo: "Desloratadina", concentracion: "5 mg", presentacion: "10 tabletas", codigo_barras: "7501000000110" }),
  P("T-BUS-012", { nombre: "Crema Hidratante Corporal", marca: "Nivea", categoria: "Cuidado personal", forma_farmaceutica: "Crema", codigo_barras: "7501000000127" }),
  P("T-BUS-013", { nombre: "Shampoo Anticaspa", marca: "Head", categoria: "Cuidado personal", forma_farmaceutica: "Crema", codigo_barras: "7501000000134" }),
  P("T-BUS-014", { nombre: "Gasa Estéril 7 cm x 5 m", marca: "Genérico", categoria: "Curación", codigo_barras: "7501000000141" }),
  P("T-BUS-015", { nombre: "Venda Elástica 17 cm x 5 m", marca: "Genérico", categoria: "Curación", codigo_barras: "7501000000158" }),
  P("T-BUS-016", { nombre: "Suero Oral Electrolit", marca: "Electrolit", categoria: "Bebida", presentacion: "625 ml", codigo_barras: "7501000000165" }),
  P("T-BUS-017", { nombre: "Dexametasona", marca: "Genérico", principio_activo: "Dexametasona", concentracion: "8 mg/2 ml", forma_farmaceutica: "Solución inyectable", codigo_barras: "7501000000172" }),
  P("T-BUS-018", { nombre: "Tablet Pastillero", marca: "Genérico", categoria: "Accesorios", sku: "FC-ND-00012345", codigo_barras: "7501000000189" }),
  P("T-BUS-019", { nombre: "Anthelios UV Air FPS 50+", marca: "La Roche-Posay", categoria: "Dermatología", presentacion: "40 ml", codigo_barras: "3337875917810" }),
  P("T-BUS-021", { nombre: "Antiflu-Des", marca: "Genomma", categoria: "Respiratorio", presentacion: "12 tabletas", codigo_barras: "7501000000202" }),
  P("T-BUS-022", { nombre: "Citalopram 20 mg", marca: "Genérico", principio_activo: "Citalopram", concentracion: "20 mg", presentacion: "14 tabletas", codigo_barras: "7501000000219" }),
  P("T-BUS-023", { nombre: "Esomeprazol 40 mg", marca: "Genérico", principio_activo: "Esomeprazol", concentracion: "40 mg", presentacion: "14 tabletas", codigo_barras: "7501000000226" }),
  P("T-BUS-024", { nombre: "Crema Manzanilla Ricitos de Oro", marca: "Ricitos de Oro", categoria: "Cuidado bebé", codigo_barras: "7501000000233" }),
  P("T-BUS-025", { nombre: "Jarabe para la Tos Infantil", marca: "Genérico", categoria: "Respiratorio", presentacion: "120 ml", codigo_barras: "7501000000240" }),
  P("T-BUS-026", { nombre: "Nebulizador XL-3", marca: "Genérico", categoria: "Dispositivo médico", codigo_barras: "7501000000257" }),
  P("T-BUS-027", { nombre: "Postday", marca: "Genérico", principio_activo: "Levonorgestrel", concentracion: "1.5 mg", presentacion: "1 tableta", codigo_barras: "7501000000264" }),
  P("T-BUS-028", { nombre: "Agua Oxigenada", marca: "Genérico", categoria: "Botiquín", presentacion: "480 ml", codigo_barras: "7501000000271" }),
  P("T-BUS-029", { nombre: "Peróxido de Hidrógeno 3 %", marca: "Genérico", categoria: "Botiquín", presentacion: "120 ml", codigo_barras: "7501000000288" }),
  P("T-BUS-030", { nombre: "Merthiolate Solución", marca: "Genérico", categoria: "Botiquín", presentacion: "30 ml", codigo_barras: "7501000000295" }),
  P("T-BUS-031", { nombre: "Butilhioscina 10 mg", marca: "Genérico", principio_activo: "Butilhioscina", concentracion: "10 mg", presentacion: "10 grageas", codigo_barras: "7501000000301" }),
  P("T-BUS-020", { nombre: "Cepillo Dental", marca: "Colgate", categoria: "Higiene", activo: false, codigo_barras: "7501000000196" }),
];

async function sembrar(c) {
  const ids = {};
  for (const p of PRODUCTOS) {
    const r = await c.query(
      `insert into public.productos
         (nombre, sku, codigo_barras, marca, categoria, precio, stock, activo,
          laboratorio, principio_activo, concentracion, presentacion, forma_farmaceutica)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
      [p.nombre, p.sku, p.codigo_barras, p.marca, p.categoria, p.precio, p.stock, p.activo,
        p.laboratorio || null, p.principio_activo || null, p.concentracion || null,
        p.presentacion || null, p.forma_farmaceutica || null]
    );
    ids[p.clave] = Number(r.rows[0].id);
  }
  return ids;
}

async function buscar(c, token, q, limite = 20) {
  const r = await c.query("select public.buscar_productos($1::uuid, $2, $3, 'check') as r", [token, q, limite]);
  return r.rows[0].r || [];
}

const nombres = (rows) => rows.map((x) => x.nombre);

async function bateria(c, tok, ids) {
  const T = tok.empleado;
  const id = (sku) => ids[sku];
  const hay = (rows, sku) => rows.some((x) => Number(x.id) === id(sku));
  const primero = (rows) => (rows[0] ? Number(rows[0].id) : null);

  // Dosis
  for (const q of ["paracetamol 500mg", "paracetamol 500 mg", "PARACETAMOL 500 MG."]) {
    const r = await buscar(c, T, q);
    ok(hay(r, "T-BUS-001"), `«${q}» debe traer Paracetamol 500 mg`);
    ok(!hay(r, "T-BUS-002"), `«${q}» no debe traer 250 mg`);
    ok(!hay(r, "T-BUS-003"), `«${q}» no debe traer 650 mg`);
    ok(primero(r) === id("T-BUS-001"), `«${q}» debe poner primero el 500 mg`);
  }
  {
    const r = await buscar(c, T, "ketorolaco 5 mg");
    ok(!hay(r, "T-BUS-005"), "5 mg no coincide con 15 mg");
  }
  {
    const r = await buscar(c, T, "gasa 7 cm");
    ok(hay(r, "T-BUS-014"), "gasa 7 cm trae la de 7 cm");
    const r2 = await buscar(c, T, "venda 7 cm");
    ok(!hay(r2, "T-BUS-015"), "7 cm no coincide con 17 cm");
  }
  {
    const r = await buscar(c, T, "vit d3 1000 ui");
    ok(hay(r, "T-BUS-006"), "vit d3 1000 ui = Vitamina D3 1,000 UI");
    const r2 = await buscar(c, T, "d3 400 ui");
    ok(!hay(r2, "T-BUS-006"), "400 UI no coincide con 1,000 UI");
  }

  // Abreviaturas / typos
  ok(hay(await buscar(c, T, "loratadina 10 mg tabs"), "T-BUS-010"), "tabs = tabletas");
  ok(hay(await buscar(c, T, "paracetmol"), "T-BUS-001"), "typo paracetmol encuentra paracetamol");
  for (const [q, sku, que] of [
    ["antflu", "T-BUS-021", "falta una letra en un nombre con guion"],
    ["anitflu", "T-BUS-021", "letras cruzadas en un nombre con guion"],
    ["citaolpram", "T-BUS-022", "letras cruzadas en la sustancia"],
    ["esomeprzol 40mg", "T-BUS-023", "falta letra + dosis pegada"],
    ["esomperazol", "T-BUS-023", "letras cruzadas"],
    ["ibuprofno 400", "T-BUS-004", "falta letra + dosis"],
  ]) {
    ok(hay(await buscar(c, T, q), sku), `typo «${q}» (${que})`);
  }
  ok(!hay(await buscar(c, T, "esomeprzol 20mg"), "T-BUS-023"), "el typo no relaja la dosis (20 mg no es 40 mg)");
  ok(hay(await buscar(c, T, "ibuprofeno 400"), "T-BUS-004"), "número suelto 400 coincide con 400 mg");

  // Marca, laboratorio y rango
  {
    const r = await buscar(c, T, "bayer");
    ok(hay(r, "T-BUS-008") && hay(r, "T-BUS-009") && hay(r, "T-BUS-007"), "bayer trae marca y laboratorio");
    const pos = (sku) => r.findIndex((x) => Number(x.id) === id(sku));
    ok(pos("T-BUS-008") < pos("T-BUS-009"), "marca Bayer antes que laboratorio Bayer");
  }
  {
    const r = await buscar(c, T, "crema");
    ok(hay(r, "T-BUS-012"), "crema trae el producto que se llama crema");
    ok(hay(r, "T-BUS-013"), "crema trae lo que es crema por forma");
    ok(primero(r) === id("T-BUS-012"), "crema: el nombre gana a la forma farmacéutica");
  }

  // Exacto antes que texto
  {
    const r = await buscar(c, T, "7501000000011");
    ok(r.length === 1 && primero(r) === id("T-BUS-001"), "EAN exacto devuelve solo ese producto");
    const r2 = await buscar(c, T, "07501000000011");
    ok(r2.length === 1 && primero(r2) === id("T-BUS-001"), "EAN con cero inicial también");
    const r3 = await buscar(c, T, "FC-ND-00012345");
    ok(r3.length === 1 && primero(r3) === id("T-BUS-018"), "SKU exacto devuelve solo ese producto");
    const r4 = await buscar(c, T, "fc-nd-00012345");
    ok(r4.length === 1 && primero(r4) === id("T-BUS-018"), "SKU exacto sin importar mayúsculas");
    const r5 = await buscar(c, T, "tablet");
    ok(hay(r5, "T-BUS-018"), "una palabra parcial cae al texto");
  }

  // Loratadina / desloratadina (misma regla que el front: contienen la palabra)
  {
    const r = await buscar(c, T, "loratadina");
    ok(hay(r, "T-BUS-010"), "loratadina trae loratadina");
    ok(primero(r) === id("T-BUS-010"), "loratadina: la molécula exacta va antes que desloratadina");
  }

  // Stock a igual rango
  {
    const r = await buscar(c, T, "paracetamol");
    const pos = (sku) => r.findIndex((x) => Number(x.id) === id(sku));
    ok(pos("T-BUS-001") >= 0 && pos("T-BUS-003") >= 0, "paracetamol trae sinstock y con stock");
    ok(pos("T-BUS-003") > pos("T-BUS-002"), "sin stock va después de los que tienen, a igual rango");
  }

  // Inactivos fuera
  ok(!hay(await buscar(c, T, "cepillo dental"), "T-BUS-020"), "un producto inactivo no aparece");

  // Alias
  ok(hay(await buscar(c, T, "acetaminofen 500mg"), "T-BUS-001"), "acetaminofen (sinónimo) trae paracetamol");
  ok(hay(await buscar(c, T, "bitamina c"), "T-BUS-007"), "errata bitamina → vitamina");
  ok(hay(await buscar(c, T, "sro"), "T-BUS-016"), "abreviatura sro → suero");

  // Contratos de las RPC existentes
  {
    const r = await c.query("select public.empleado_buscar_productos_venta($1::uuid, 'paracetamol', 12) as r", [tok.empleado]);
    const fila = r.rows[0].r[0] || {};
    ok(JSON.stringify(Object.keys(fila).sort()) === JSON.stringify(["codigo_barras", "id", "nombre", "precio", "sku", "stock"]),
      `empleado_buscar_productos_venta: forma de salida distinta (${Object.keys(fila).join(",")})`);
    ok(Number.isInteger(Number(fila.precio)), "empleado_buscar_productos_venta: precio redondeado a entero");
    const a = await c.query("select public.admin_buscar_productos_cotizacion($1::uuid, 'paracetamol', 8) as r", [tok.admin]);
    const fa = a.rows[0].r[0] || {};
    ok(JSON.stringify(Object.keys(fa).sort()) === JSON.stringify(["codigo_barras", "id", "imagen_url", "marca", "nombre", "precio", "presentacion", "sku", "stock"]),
      `admin_buscar_productos_cotizacion: forma de salida distinta (${Object.keys(fa).join(",")})`);
  }

  // Sin resultado
  {
    const q = "zzxqv inexistente";
    const r = await buscar(c, T, q);
    ok(r.length === 0, "consulta sin coincidencias devuelve []");
    const l = await c.query("select count(*)::int as n from public.busquedas_sin_resultado where termino_norm = $1", [q]);
    ok(l.rows[0].n === 1, "la búsqueda sin resultado queda registrada una vez");
    await buscar(c, T, q);
    const l2 = await c.query("select count(*)::int as n from public.busquedas_sin_resultado where termino_norm = $1", [q]);
    ok(l2.rows[0].n === 1, "la repetición inmediata no duplica el registro");
  }
  ok((await buscar(c, T, "a")).length === 0, "menos de 2 caracteres devuelve []");

  // Tope de 30
  {
    for (let i = 0; i < 40; i += 1) {
      await c.query(
        "insert into public.productos (nombre, sku, codigo_barras, marca, categoria, precio, stock, activo) values ($1,$2,$3,'Masa','Medicamento',1,1,true)",
        [`Relleno Masivo ${i}`, `T-BUS-M${i}`, `7502${String(i).padStart(9, "0")}`]
      );
    }
    ok((await buscar(c, T, "relleno masivo", 100)).length === 30, "el tope es 30 aunque pidan 100");
  }
}

async function seguridad(c, tok) {
  const falla = async (sql, params, msg) => {
    await c.query("savepoint s");
    let fallo = false;
    try {
      await c.query(sql, params);
    } catch {
      fallo = true;
    }
    await c.query("rollback to savepoint s");
    ok(fallo, msg);
  };
  await falla("select public.buscar_productos('11111111-1111-1111-1111-111111111111'::uuid, 'paracetamol')", [], "token inválido no busca");
  await falla("select public.admin_buscar_productos_cotizacion($1::uuid, 'paracetamol', 8)", [tok.empleado], "un empleado no usa la búsqueda de cotizaciones");
  await falla("select public.admin_guardar_busqueda_alias($1::uuid, null, 'xx', 'yy', 'sinonimo', true)", [tok.empleado], "un empleado no escribe sinónimos");
  await falla("select public.admin_eliminar_busqueda_alias($1::uuid, 1)", [tok.empleado], "un empleado no borra sinónimos");
  await falla("select public.admin_listar_busquedas_sin_resultado($1::uuid)", [tok.empleado], "un empleado no lee las búsquedas sin resultado");
  const r = await c.query("select public.empleado_listar_busqueda_alias($1::uuid) as r", [tok.empleado]);
  ok(Array.isArray(r.rows[0].r) && r.rows[0].r.length > 0, "el empleado sí lee los sinónimos");
}

async function aliasAdmin(c, tok, ids) {
  const g = await c.query(
    "select public.admin_guardar_busqueda_alias($1::uuid, null, 'Cajita', 'pastillero', 'sinonimo', true) as r",
    [tok.admin]
  );
  const alias = g.rows[0].r;
  ok(alias.termino === "cajita" && alias.apunta_a === "pastillero", "el admin guarda el alias normalizado");
  const r = await buscar(c, tok.empleado, "cajita");
  ok(r.some((x) => Number(x.id) === ids["T-BUS-018"]), "el alias nuevo se usa en la búsqueda");
  await c.query("select public.admin_guardar_busqueda_alias($1::uuid, $2, 'cajita', 'pastillero', 'sinonimo', false)", [tok.admin, alias.id]);
  const r2 = await buscar(c, tok.empleado, "cajita");
  ok(!r2.some((x) => Number(x.id) === ids["T-BUS-018"]), "un alias inactivo no se usa");
  const e = await c.query("select public.admin_eliminar_busqueda_alias($1::uuid, $2) as r", [tok.admin, alias.id]);
  ok(e.rows[0].r.eliminados === 1, "el admin borra el alias");
  const l = await c.query("select public.admin_listar_busquedas_sin_resultado($1::uuid, 30, 10) as r", [tok.admin]);
  ok(Array.isArray(l.rows[0].r), "el admin lista las búsquedas sin resultado");
}

async function mejoras(c, tok, ids) {
  const T = tok.empleado;
  const hay = (rows, sku) => rows.some((x) => Number(x.id) === ids[sku]);

  // 3.5 palabras cortas al inicio de palabra
  const tos = await buscar(c, T, "tos");
  ok(hay(tos, "T-BUS-025"), "3.5: «tos» trae el jarabe para la tos");
  ok(!hay(tos, "T-BUS-024"), "3.5: «tos» no trae «Ricitos de Oro»");
  ok(hay(await buscar(c, T, "jarabe tos"), "T-BUS-025"), "3.5: «jarabe tos» sigue encontrando el jarabe");

  // 3.7 códigos con guion
  for (const q of ["xl3", "xl-3", "XL-3", "nebulizador xl3"]) {
    ok(hay(await buscar(c, T, q), "T-BUS-026"), `3.7: «${q}» encuentra «Nebulizador XL-3»`);
  }
  const txt = (await c.query("select busqueda_texto from public.productos where id = $1", [ids["T-BUS-026"]])).rows[0].busqueda_texto;
  ok(txt.split(" | ").length === 9 && txt.split(" | ")[8].includes("nebulizador xl3"), "3.7: busqueda_texto lleva la parte 9 sin guiones");
  const txt2 = (await c.query("select busqueda_texto from public.productos where id = $1", [ids["T-BUS-001"]])).rows[0].busqueda_texto;
  ok(txt2.split(" | ").length === 8, "3.7: sin guion no hay parte 9");

  // 3.6 semilla de una palabra
  ok(hay(await buscar(c, T, "buscapina"), "T-BUS-031"), "3.6: buscapina → butilhioscina");
  ok(hay(await buscar(c, T, "mertiolate"), "T-BUS-030"), "3.6: mertiolate (errata) → merthiolate");
  ok(hay(await buscar(c, T, "postday"), "T-BUS-027"), "3.6: postday encuentra el producto");

  // 3.6 frases: sinónimo = la frase tal cual O sus equivalentes
  const agua = await buscar(c, T, "agua oxigenada");
  ok(hay(agua, "T-BUS-028") && hay(agua, "T-BUS-029"), "3.6: «agua oxigenada» trae el producto con ese nombre y el peróxido");
  const pastilla = await buscar(c, T, "pastilla del día siguiente");
  ok(hay(pastilla, "T-BUS-027"), "3.6: «pastilla del día siguiente» → levonorgestrel");
  ok(pastilla.length === 1, "3.6: la frase no arrastra productos que solo dicen «pastilla»");

  // 3.6 admin: frases, errata de frase y límites
  const g = (await c.query(
    "select public.admin_guardar_busqueda_alias($1::uuid, null, 'Tabletero  Semanal', 'pastillero', 'sinonimo', true) as r",
    [tok.admin]
  )).rows[0].r;
  ok(g.termino === "tabletero semanal", "3.6: el admin guarda una frase normalizada");
  ok(hay(await buscar(c, T, "tabletero semanal"), "T-BUS-018"), "3.6: la frase nueva se usa en la búsqueda");
  await c.query("select public.admin_guardar_busqueda_alias($1::uuid, $2, 'tabletero semanal', 'pastillero', 'sinonimo', false)", [tok.admin, g.id]);
  ok(!hay(await buscar(c, T, "tabletero semanal"), "T-BUS-018"), "3.6: la frase inactiva no se usa");
  await c.query("select public.admin_eliminar_busqueda_alias($1::uuid, $2)", [tok.admin, g.id]);

  const er = (await c.query(
    "select public.admin_guardar_busqueda_alias($1::uuid, null, 'pastilla de emergencia', 'levonorgestrel', 'errata', true) as r",
    [tok.admin]
  )).rows[0].r;
  ok(hay(await buscar(c, T, "pastilla de emergencia"), "T-BUS-027"), "3.6: errata de frase reemplaza la frase entera");
  await c.query("select public.admin_eliminar_busqueda_alias($1::uuid, $2)", [tok.admin, er.id]);

  await c.query("savepoint largo");
  let fallo = false;
  try {
    await c.query("select public.admin_guardar_busqueda_alias($1::uuid, null, 'a b c d e f g', 'x', 'sinonimo', true)", [tok.admin]);
  } catch {
    fallo = true;
  }
  await c.query("rollback to savepoint largo");
  ok(fallo, "3.6: un término de más de 6 palabras se rechaza");
}

async function lecturasCatalogo(c, tok, ids) {
  await c.query("insert into public.lotes (producto_id, numero_lote, fecha_caducidad, cantidad_actual) values ($1, 'L1', '2030-01-01', 3)", [ids["T-BUS-001"]]);
  await c.query("update public.productos set costo = 12.5 where id = $1", [ids["T-BUS-001"]]);
  const completo = (await c.query("select public.empleado_listar_productos_con_lotes_pos($1::uuid) as r", [tok.empleado])).rows[0].r;
  const fila = completo.find((x) => Number(x.id) === ids["T-BUS-001"]);
  ok(Boolean(fila), "con_lotes_pos devuelve el producto");
  ok(fila && !("busqueda_texto" in fila), "con_lotes_pos no manda busqueda_texto al front");
  ok(fila && !("costo" in fila), "con_lotes_pos sigue sin mandar costo");
  ok(fila && Array.isArray(fila.lotes) && fila.lotes.length === 1, "con_lotes_pos sigue trayendo los lotes");
  const delta = (await c.query("select public.empleado_listar_productos_pos_delta($1::uuid, now() - interval '1 day') as r", [tok.empleado])).rows[0].r;
  const fd = (delta.productos || []).find((x) => Number(x.id) === ids["T-BUS-001"]);
  ok(Boolean(fd), "pos_delta devuelve el producto");
  ok(fd && !("busqueda_texto" in fd) && !("costo" in fd), "pos_delta sin busqueda_texto ni costo");
  const staff = (await c.query("select public.empleado_listar_productos_staff($1::uuid, true, null, 0, 1000) as r", [tok.empleado])).rows[0].r;
  const fs1 = staff.find((x) => Number(x.id) === ids["T-BUS-001"]);
  ok(Boolean(fs1), "staff devuelve el producto");
  ok(fs1 && !("busqueda_texto" in fs1), "staff sin busqueda_texto");
  ok(fs1 && "costo" in fs1, "staff conserva el resto de columnas (costo)");
  const staffPag = (await c.query("select public.empleado_listar_productos_staff($1::uuid, true, null, 0, 2) as r", [tok.empleado])).rows[0].r;
  ok(staffPag.length === 2, "staff respeta p_limit");
}

async function rollbackSeguro(c, tok) {
  const sql = fs.readFileSync(archivoParche(), "utf8");
  const i = sql.indexOf("-- ROLLBACK");
  ok(i > 0, "el parche trae su bloque de rollback");
  if (i < 0) return;
  const bloque = sql
    .slice(i)
    .split("\n")
    .filter((l) => l.startsWith("-- "))
    .map((l) => l.slice(3))
    .filter((l) => !/^(begin|commit);$/.test(l.trim()))
    .join("\n");
  const cuerpo = bloque.slice(bloque.indexOf("create or replace function public.empleado_buscar_productos_venta"));
  await c.query("savepoint rb");
  try {
    await c.query(cuerpo);
    const venta = async (q) =>
      (await c.query("select public.empleado_buscar_productos_venta($1::uuid, $2, 12) as r", [tok.empleado, q])).rows[0].r;
    ok((await venta("zzzz")).length === 0, "rollback: una búsqueda sin coincidencias no devuelve el catálogo (guarda de dígitos)");
    ok((await venta("paracetamol")).length > 0, "rollback: la búsqueda por nombre sigue funcionando");
    const cot = (await c.query("select public.admin_buscar_productos_cotizacion($1::uuid, 'zzzz', 8) as r", [tok.admin])).rows[0].r;
    ok(cot.length === 0, "rollback: cotización tampoco devuelve el catálogo sin coincidencias");
  } finally {
    await c.query("rollback to savepoint rb");
  }
}

async function paridadNormalizacion(c) {
  const fixture = JSON.parse(fs.readFileSync(path.join(root, "src/lib/busqueda/paridad.fixture.json"), "utf8"));
  let malos = 0;
  for (const [entrada, esperado] of fixture) {
    const r = await c.query("select public.fc_norm_busqueda($1) as n", [entrada]);
    if (r.rows[0].n !== esperado) {
      malos += 1;
      fallos.push(`fc_norm_busqueda(${JSON.stringify(entrada)}) = ${JSON.stringify(r.rows[0].n)}, el front da ${JSON.stringify(esperado)}`);
    }
  }
  pruebas += fixture.length;
  return malos;
}

async function rendimiento(c, tok) {
  await c.query(
    `insert into public.productos (nombre, sku, codigo_barras, marca, categoria, precio, stock, activo, principio_activo, concentracion, presentacion)
     select
       (array['Paracetamol','Ibuprofeno','Loratadina','Omeprazol','Amoxicilina','Naproxeno','Diclofenaco','Ambroxol','Metformina','Losartan'])[1 + (g % 10)]
         || ' ' || (array['100 mg','250 mg','400 mg','500 mg','600 mg','850 mg','1 g','10 mg'])[1 + ((g + g / 10) % 8)] || ' Marca' || g,
       'T-PERF-' || g, '7503' || lpad(g::text, 9, '0'),
       (array['Genérico','Bayer','Pisa','Sanofi','Liomont','Kener'])[1 + (g % 6)],
       'Medicamento', 20 + (g % 90), g % 7, true,
       (array['Paracetamol','Ibuprofeno','Loratadina','Omeprazol','Amoxicilina','Naproxeno','Diclofenaco','Ambroxol','Metformina','Losartan'])[1 + (g % 10)],
       (array['100 mg','250 mg','400 mg','500 mg','600 mg','850 mg','1 g','10 mg'])[1 + ((g + g / 10) % 8)],
       (g % 30 + 10)::text || ' tabletas'
     from generate_series(1, 2400) g`
  );
  await c.query("analyze public.productos");
  const consultas = ["paracetamol 500mg", "crema", "ibuprofeno", "paracetmol", "vit c", "bayer", "loratadina 10 mg tabs", "amoxicilina susp", "naproxeno 250", "shampoo"];
  await buscar(c, tok, "zzz");
  const t0 = process.hrtime.bigint();
  for (const q of consultas) await buscar(c, tok, q);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / consultas.length;
  console.log(`  rendimiento: ${ms.toFixed(1)} ms por RPC (2,400 productos, ida y vuelta incluida)`);
  ok(ms <= 30, `promedio ${ms.toFixed(1)} ms > 30 ms`);
}

// PostgREST abre una transacción de SOLO LECTURA para las funciones STABLE/IMMUTABLE.
// fn_validar_token_empleado renueva la sesión con un UPDATE, así que cualquier función
// que la llame (vía fn_require_*) debe ser VOLATILE. Un SELECT directo no lo detecta.
async function comoPostgrest(tok) {
  const c2 = new Client({ connectionString: URL });
  await c2.connect();
  try {
    const stables = await c2.query(
      `select p.oid::regprocedure::text as f
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.provolatile in ('s', 'i')
          and p.prosrc ~ 'fn_require_(empleado|admin)|fn_validar_token_empleado'`
    );
    ok(
      stables.rows.length === 0,
      `funciones STABLE/IMMUTABLE que validan sesión (PostgREST: 405 en solo lectura): ${stables.rows.map((r) => r.f).join(", ")}`
    );
    const llamadas = [
      ["empleado_listar_busqueda_alias", "select public.empleado_listar_busqueda_alias($1::uuid)", [tok.empleado]],
      ["admin_listar_busqueda_alias", "select public.admin_listar_busqueda_alias($1::uuid)", [tok.admin]],
      ["admin_listar_busquedas_sin_resultado", "select public.admin_listar_busquedas_sin_resultado($1::uuid, 30, 40)", [tok.admin]],
    ];
    for (const [nombre, sql, params] of llamadas) {
      await c2.query("begin");
      try {
        await c2.query(sql, params);
        ok(true, nombre);
      } catch (e) {
        ok(false, `${nombre} falla: ${e.message}`);
      }
      await c2.query("rollback");
    }
  } finally {
    await c2.end();
  }
}

async function main() {
  const c = new Client({ connectionString: URL });
  await c.connect();
  const scaffold = args.has("--scaffold");
  try {
    if (scaffold) {
      await c.query(fs.readFileSync(path.join(__dirname, "busqueda", "scaffold_local.sql"), "utf8"));
      await c.query(fs.readFileSync(archivoParche(), "utf8"));
      const m = archivoMejoras();
      if (m) await c.query(fs.readFileSync(m, "utf8"));
    }
    const tok = {
      admin: process.env.BUSQUEDA_TOKEN_ADMIN || (scaffold ? TOKEN_ADMIN_SCAFFOLD : ""),
      empleado: process.env.BUSQUEDA_TOKEN_EMPLEADO || (scaffold ? TOKEN_EMPLEADO_SCAFFOLD : ""),
    };
    if (!tok.admin || !tok.empleado) {
      throw new Error("Faltan BUSQUEDA_TOKEN_ADMIN y BUSQUEDA_TOKEN_EMPLEADO (sesiones activas del branch).");
    }

    await c.query("begin");
    if (!scaffold) {
      await c.query("update public.productos set activo = false where activo is distinct from false");
    }
    const ids = await sembrar(c);

    await paridadNormalizacion(c);
    await bateria(c, tok, ids);
    await seguridad(c, tok);
    await aliasAdmin(c, tok, ids);
    const hayMejoras = (await c.query(
      "select coalesce(obj_description('public.fc_producto_busqueda_texto(public.productos)'::regprocedure, 'pg_proc'), '') like '%mejoras 20261204%' as m"
    )).rows[0].m;
    if (hayMejoras) await mejoras(c, tok, ids);
    else console.log("  (sin patch_busqueda_mejoras aplicado: se omiten las verificaciones 3.5-3.7)");
    await lecturasCatalogo(c, tok, ids);
    await rollbackSeguro(c, tok);
    if (args.has("--perf")) await rendimiento(c, tok.empleado);
    await c.query("rollback");
    await comoPostgrest(tok);
  } finally {
    await c.end();
  }

  if (fallos.length) {
    console.error(`check-busqueda: ${fallos.length} fallo(s) de ${pruebas}`);
    for (const f of fallos) console.error(`  ✗ ${f}`);
    process.exit(1);
  }
  console.log(`check-busqueda: ${pruebas} verificaciones OK`);
}

main().catch((e) => {
  console.error("check-busqueda:", e.message);
  process.exit(1);
});
