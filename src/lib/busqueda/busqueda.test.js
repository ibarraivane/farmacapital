import { normalizarCampo, normalizarConsulta, esTokenTipoSku, palabrasConPartes } from "./normalizar";
import { buildSearchIndex, getProductoIndexado } from "./indice";
import { buscarProductos } from "./buscar";
import {
  inventarioProductMatchesBusqueda,
  inventarioSearchRelevanceRank,
  normalizedTextFuzzyMatch,
  tiendaProductMatchesBusqueda,
  tiendaSearchRelevanceRank,
  catalogSearchSuggestions,
  correccionPalabrasBusqueda,
} from "../../utils/fuzzySearch";

const P = (id, o) => ({ id, activo: true, stock: 5, ...o });

const paracetamol500 = P(1, {
  nombre: "Paracetamol 500 mg",
  marca: "Genérico",
  principio_activo: "Paracetamol",
  presentacion: "20 tabletas",
  forma_farmaceutica: "Tabletas",
  concentracion: "500 mg",
  sku: "FC-00000001",
  codigo_barras: "7501000000011",
  categoria: "Medicamento",
});
const paracetamol250 = P(2, {
  nombre: "Paracetamol 250 mg",
  marca: "Genérico",
  principio_activo: "Paracetamol",
  presentacion: "20 tabletas",
  concentracion: "250 mg",
  sku: "FC-00000002",
  codigo_barras: "7501000000028",
  categoria: "Medicamento",
});
const paracetamol1500 = P(3, {
  nombre: "Paracetamol 1500 mg",
  marca: "Genérico",
  principio_activo: "Paracetamol",
  concentracion: "1500 mg",
  sku: "FC-00000003",
  categoria: "Medicamento",
});

describe("normalizarCampo / normalizarConsulta", () => {
  test("misma forma para dosis escritas distinto", () => {
    const formas = ["500 mg", "500mg", "500 MG", "500 MG.", "500 miligramos", "500 mgs"];
    const set = new Set(formas.map((f) => normalizarCampo(f)));
    expect([...set]).toEqual(["500mg"]);
    expect(normalizarCampo("1000 UI")).toBe(normalizarCampo("1000 iu"));
    expect(normalizarCampo("12,5 mg")).toBe("12.5mg");
    expect(normalizarCampo("2 Lt")).toBe(normalizarCampo("2 litros"));
    expect(normalizarCampo("30 cc")).toBe("30ml");
    expect(normalizarCampo("10 gr")).toBe("10g");
    expect(normalizarCampo("5 %")).toBe("5%");
  });

  test("medidas compuestas y diagonales", () => {
    expect(normalizarCampo("7 CM x 5 M")).toBe("7cm x 5m");
    expect(normalizarCampo("7cmx5m")).toBe("7cmx5m");
    expect(normalizarCampo("C / 24")).toBe("c/24");
    expect(normalizarCampo("500 mg / 5 ml")).toBe("500mg/5ml");
    expect(normalizarCampo("Ibuprofeno - 400 mg")).toBe("ibuprofeno 400mg");
    expect(normalizarCampo("Band-Aid")).toBe("band-aid");
  });

  test("abreviaturas se expanden igual en consulta y campo", () => {
    expect(normalizarCampo("Paracetamol 20 Tabs.")).toBe("paracetamol 20 tabletas");
    expect(normalizarCampo("caps")).toBe("capsulas");
    expect(normalizarCampo("Amoxicilina susp 250 mg/5 ml")).toBe("amoxicilina suspension 250mg/5ml");
    expect(normalizarConsulta("paracetamol 20 tab")).toBe(normalizarCampo("Paracetamol 20 Tabletas"));
  });

  test("no expande prefijos ambiguos", () => {
    expect(normalizarCampo("comp b")).toBe("comp b");
    expect(normalizarCampo("Cap")).toBe("capsulas");
  });

  test("idempotente", () => {
    const muestras = [
      "Paracetamol 500 MG Tabs.", "Vitamina D3 1,000 UI C/60 Caps", "7 cm x 5 m", "Amoxicilina susp 250mg/5ml",
      "Nivea Sun FPS 50+ 200 ml", "Dolo-Neurobion", "Cafeína/Paracetamol", "(A) Loxcel Adto Tab C/1",
    ];
    for (const m of muestras) {
      const n = normalizarCampo(m);
      expect(normalizarCampo(n)).toBe(n);
    }
  });

  test("alias opcionales (fase 2) se aplican por palabra", () => {
    const alias = new Map([["dolor", "analgesico"]]);
    expect(normalizarConsulta("Dolor de cabeza", { alias })).toBe("analgesico de cabeza");
  });

  test("palabrasConPartes", () => {
    expect(palabrasConPartes("paracetamol/cafeina band-aid")).toEqual([
      "paracetamol/cafeina", "paracetamol", "cafeina", "paracetamolcafeina",
      "band-aid", "band", "aid", "bandaid",
    ]);
  });

  test("esTokenTipoSku", () => {
    for (const t of ["fc-12345678", "fc-nd-00012345", "fc12345678", "ab-12345", "lote-4a7"]) {
      expect(esTokenTipoSku(t)).toBe(true);
    }
    for (const t of ["band-aid", "paracetamol", "500mg", "12345678", "toalla-sanitaria"]) {
      expect(esTokenTipoSku(t)).toBe(false);
    }
  });
});

describe("unidades: consulta y campo hablan igual", () => {
  const catalogo = [paracetamol500, paracetamol250, paracetamol1500];
  test.each(["paracetamol 500mg", "paracetamol 500 mg", "Paracetamol 500 MG", "paracetamol 500 miligramos"])(
    "%s encuentra solo 500 mg",
    (q) => {
      const ids = buscarProductos(catalogo, q, { exacto: false }).map((p) => p.id);
      expect(ids).toContain(1);
      expect(ids).not.toContain(2);
      expect(ids).not.toContain(3);
    }
  );

  test("17cm no coincide con 7cm", () => {
    const a = P(10, { nombre: "Venda elastica", presentacion: "7 cm x 5 m" });
    const b = P(11, { nombre: "Venda elastica", presentacion: "17 cm x 5 m" });
    const ids = buscarProductos([a, b], "venda 7cm", { exacto: false }).map((p) => p.id);
    expect(ids).toEqual([10]);
  });

  test("vitamina D 1000 UI = 1000 iu", () => {
    const d3 = P(20, { nombre: "Vitamina D3", concentracion: "1,000 IU", presentacion: "60 caps" });
    expect(tiendaProductMatchesBusqueda(d3, "vitamina d3 1000 ui")).toBe(true);
    expect(tiendaProductMatchesBusqueda(d3, "d3 1000iu")).toBe(true);
    expect(tiendaProductMatchesBusqueda(d3, "d3 400 ui")).toBe(false);
  });

  test("tabs / tab. / tabletas son lo mismo", () => {
    const p = P(30, { nombre: "Loratadina 10 mg", presentacion: "C/20 Tabs" });
    expect(tiendaProductMatchesBusqueda(p, "loratadina 20 tabletas")).toBe(true);
    expect(tiendaProductMatchesBusqueda(p, "loratadina 20 tab")).toBe(true);
  });
});

describe("laboratorio", () => {
  const bayerMarca = P(40, { nombre: "Aspirina Protect", marca: "Bayer", laboratorio: "Bayer", tipo: "marca" });
  const soloLab = P(41, { nombre: "Ácido acetilsalicílico 100 mg", marca: "Genérico", laboratorio: "Bayer" });
  const otro = P(42, { nombre: "Paracetamol", marca: "Genérico", laboratorio: "Pisa" });

  test("buscar por laboratorio lo encuentra", () => {
    expect(tiendaProductMatchesBusqueda(soloLab, "bayer")).toBe(true);
    expect(inventarioProductMatchesBusqueda(soloLab, "bayer")).toBe(true);
    expect(tiendaProductMatchesBusqueda(otro, "bayer")).toBe(false);
  });

  test("laboratorio rinde un escalón menos que marca", () => {
    const rMarca = tiendaSearchRelevanceRank(bayerMarca, "bayer");
    const rLab = tiendaSearchRelevanceRank(soloLab, "bayer");
    expect(rLab).toBe(rMarca + 1);
    const ids = buscarProductos([soloLab, otro, bayerMarca], "bayer", { exacto: false }).map((p) => p.id);
    expect(ids).toEqual([40, 41]);
  });
});

describe("ancla: tokens tipo SKU no son ancla de nombre", () => {
  const nivea = P(50, { nombre: "Crema Nivea", marca: "Nivea", sku: "AB-12345", codigo_barras: "4005900000000" });
  test("SKU con guion primero + nombre", () => {
    expect(tiendaProductMatchesBusqueda(nivea, "ab-12345 nivea")).toBe(true);
    expect(inventarioProductMatchesBusqueda(nivea, "ab-12345")).toBe(true);
  });
  test("FC-ND con nombre", () => {
    const p = P(51, { nombre: "Cepillo dental", marca: "Oral-B", sku: "FC-ND-00012345" });
    expect(inventarioProductMatchesBusqueda(p, "fc-nd-00012345 cepillo")).toBe(true);
    expect(inventarioProductMatchesBusqueda(p, "fc-nd-00012346")).toBe(false);
  });
  test("un SKU mal escrito no hace fuzzy contra nombres", () => {
    const p = P(52, { nombre: "Ab12345 especial", sku: "FC-99999999" });
    expect(inventarioProductMatchesBusqueda(p, "ab-12346")).toBe(false);
  });
});

describe("exacto antes que texto", () => {
  const a = P(60, { nombre: "Tegaderm 6 x 7 cm", codigo_barras: "4001895928765", sku: "FC-28765000" });
  const b = P(61, { nombre: "Tegaderm 4001895928765 compatible", sku: "FC-00000061" });
  const c = P(62, { nombre: "Otro", sku: "FC-62000000" });
  const lista = [b, c, a];

  test("EAN exacto muestra solo ese producto", () => {
    expect(buscarProductos(lista, "4001895928765").map((p) => p.id)).toEqual([60]);
  });
  test("SKU exacto muestra solo ese producto", () => {
    expect(buscarProductos(lista, "FC-62000000").map((p) => p.id)).toEqual([62]);
  });
  test("sin exacto cae al texto", () => {
    expect(buscarProductos(lista, "tegaderm").map((p) => p.id).sort()).toEqual([60, 61]);
  });
  test("soloActivos ignora exacto inactivo", () => {
    const inactivo = { ...a, activo: false };
    const r = buscarProductos([inactivo, b], "4001895928765", { soloActivos: true });
    expect(r.map((p) => p.id)).toEqual([61]);
  });
});

describe("fuzzy compara partes separadas por guion o diagonal", () => {
  test("typo contra parte tras diagonal", () => {
    expect(normalizedTextFuzzyMatch("cafeino", "paracetamol/cafeina")).toBe(true);
    expect(normalizedTextFuzzyMatch("cafeino", "paracetamol cafeina")).toBe(true);
  });
  test("typo contra parte tras guion", () => {
    expect(normalizedTextFuzzyMatch("vitamna", "colageno vitamina-c")).toBe(true);
  });
  test("no relaja la regla de loratadina/desloratadina", () => {
    expect(normalizedTextFuzzyMatch("loratadina", "desloratadina")).toBe(false);
  });
  test("producto con parte con typo aparece en búsqueda", () => {
    const p = P(70, { nombre: "Paracetamol/Cafeina Forte", marca: "Genérico" });
    expect(inventarioProductMatchesBusqueda(p, "cafeino")).toBe(true);
  });
});

describe("desempate por stock", () => {
  test("a igual rango, stock > 0 primero", () => {
    const sin = P(80, { nombre: "Suero oral", stock: 0 });
    const con = P(81, { nombre: "Suero oral", stock: 3 });
    const sin2 = P(82, { nombre: "Suero oral", stock: 0 });
    const ids = buscarProductos([sin, sin2, con], "suero oral", { exacto: false }).map((p) => p.id);
    expect(ids).toEqual([81, 80, 82]);
  });
  test("el stock no pasa por encima de un mejor rango", () => {
    const exactoSinStock = P(83, { nombre: "Crema", stock: 0 });
    const parcialConStock = P(84, { nombre: "Shampoo con crema", stock: 9 });
    const ids = buscarProductos([parcialConStock, exactoSinStock], "crema", { exacto: false }).map((p) => p.id);
    expect(ids).toEqual([83, 84]);
  });
  test("sugerencias también desempatan por stock", () => {
    const sin = P(85, { nombre: "Suero oral", stock: 0 });
    const con = P(86, { nombre: "Suero oral", stock: 3 });
    expect(catalogSearchSuggestions([sin, con], "suero oral").map((s) => s.id)).toEqual([86, 85]);
  });
});

describe("rango: la palabra buscada en el nombre gana a la categoría", () => {
  test('"crema" pone primero los que se llaman crema', () => {
    const lista = [
      ...Array.from({ length: 30 }, (_, i) => P(100 + i, { nombre: `Shampoo ${i}`, categoria: "Cuidado personal", subcategoria: "Cremas y lociones" })),
      P(200, { nombre: "Crema hidratante Nivea", marca: "Nivea", categoria: "Cuidado personal" }),
      P(201, { nombre: "Crema dental Colgate", marca: "Colgate", categoria: "Higiene" }),
    ];
    const ids = buscarProductos(lista, "crema", { exacto: false }).map((p) => p.id);
    expect(ids.slice(0, 2).sort()).toEqual([200, 201]);
  });
});

describe("índice", () => {
  test("memoriza por identidad del arreglo y del producto", () => {
    const lista = [paracetamol500, paracetamol250];
    expect(buildSearchIndex(lista)).toBe(buildSearchIndex(lista));
    expect(getProductoIndexado(paracetamol500)).toBe(getProductoIndexado(paracetamol500));
  });
  test("se reconstruye si cambia un campo en sitio", () => {
    const p = P(300, { nombre: "Producto viejo" });
    const antes = getProductoIndexado(p);
    p.nombre = "Producto nuevo";
    const despues = getProductoIndexado(p);
    expect(despues).not.toBe(antes);
    expect(despues.norm.nombre).toBe("producto nuevo");
  });
  test("incluye laboratorio y tokens con partes", () => {
    const ix = getProductoIndexado(P(301, { nombre: "Cafeina/Paracetamol", laboratorio: "Pisa" }));
    expect(ix.norm.laboratorio).toBe("pisa");
    expect(ix.tokens.has("cafeina")).toBe(true);
    expect(ix.tokens.has("pisa")).toBe(true);
  });
});

describe("rendimiento con 2,400 productos sintéticos", () => {
  const MOLECULAS = [
    "Paracetamol", "Ibuprofeno", "Loratadina", "Omeprazol", "Amoxicilina", "Naproxeno", "Diclofenaco", "Ambroxol",
    "Metformina", "Losartan", "Captopril", "Ranitidina", "Cetirizina", "Salbutamol", "Vitamina C", "Vitamina D3",
    "Complejo B", "Acido folico", "Clonazepam", "Ketorolaco", "Dexametasona", "Betametasona", "Clotrimazol", "Nistatina",
    "Crema hidratante", "Crema dental", "Shampoo", "Jabon liquido", "Bloqueador solar", "Pañal adulto",
  ];
  const DOSIS = ["100 mg", "250 mg", "400 mg", "500 mg", "600 mg", "850 mg", "1 g", "10 mg", "5 mg/5 ml", "1000 UI"];
  const FORMAS = ["Tabletas", "Capsulas", "Suspension", "Gel", "Crema", "Solucion", "Jarabe", "Ampolletas"];
  const MARCAS = ["Genérico", "Bayer", "Pisa", "Sanofi", "Genomma", "Liomont", "Kener", "Nivea", "Colgate", "Similares"];
  const LABS = ["Bayer", "Pisa", "Sanofi", "Genomma Lab", "Liomont", "Kener", "Collins", "Ultra", "Armstrong", "Silanes"];

  // Marcas inventadas casi únicas por producto: sin esto los campos se repiten
  // y la prueba subestima el costo real de un catálogo (nombres casi únicos).
  const SILABAS = ["ta", "ve", "mi", "ro", "lan", "dex", "fe", "co", "pra", "xi", "nor", "bi", "sal", "tu", "gen", "ka"];
  const marcaInventada = (i) => {
    let n = i + 17;
    let w = "";
    for (let k = 0; k < 3; k += 1) {
      w += SILABAS[n % SILABAS.length];
      n = Math.floor(n / SILABAS.length);
    }
    return w.charAt(0).toUpperCase() + w.slice(1);
  };

  const productos = [];
  for (let i = 0; i < 2400; i += 1) {
    const mol = MOLECULAS[i % MOLECULAS.length];
    const dosis = DOSIS[(i + Math.floor(i / MOLECULAS.length)) % DOSIS.length];
    const forma = FORMAS[(i * 3) % FORMAS.length];
    const ean = String(7501000000000 + i * 13);
    productos.push({
      id: i + 1,
      activo: true,
      nombre: `${mol} ${dosis} ${marcaInventada(i)}`,
      marca: MARCAS[(i * 5) % MARCAS.length],
      laboratorio: LABS[(i * 11) % LABS.length],
      principio_activo: mol.split(" ")[0],
      concentracion: dosis,
      presentacion: `${10 + (i % 4) * 10} ${forma.toLowerCase()}`,
      forma_farmaceutica: forma,
      categoria: i % 3 === 0 ? "Medicamento" : "Cuidado personal",
      subcategoria: i % 5 === 0 ? "Cremas y lociones" : "General",
      sku: `FC-${ean.slice(-8)}`,
      codigo_barras: ean,
      stock: i % 4 === 0 ? 0 : (i % 17) + 1,
      tipo: i % 6 === 0 ? "marca" : "generico",
      descripcion: `${mol} ${dosis} ${forma} lote ${i}`,
    });
  }

  const CONSULTAS = [
    "paracetamol 500mg",
    "paracetamol 500 mg",
    "crema",
    "ibuprofeno",
    "paracetmol",
    "vit c",
    "bayer",
    "loratadina 10 mg tabs",
    "amoxicilina susp",
    "naproxeno 250",
    "shampoo",
    "ab-12345 crema",
  ];

  /**
   * Promedio por búsqueda con el índice ya armado (la app lo arma una vez al
   * cargar el catálogo) y consultas NUNCA vistas: cada tecla nueva paga el
   * cómputo completo. Un par de consultas de calentamiento sacan el JIT del
   * medio sin precalentar las consultas medidas.
   */
  const medirMs = (modo) => {
    for (const q of ["zzz", "aspirina forte", "xylocaina 2%"]) buscarProductos(productos, q, { modo, exacto: false });
    const t0 = performance.now();
    for (const q of CONSULTAS) buscarProductos(productos, q, { modo, exacto: false });
    return (performance.now() - t0) / CONSULTAS.length;
  };

  test("tienda/POS: promedio por búsqueda ≤ 30 ms", () => {
    buildSearchIndex(productos);
    const ms = medirMs("tienda");
    // eslint-disable-next-line no-console
    console.log(`[busqueda] tienda/POS promedio: ${ms.toFixed(2)} ms (2,400 productos)`);
    expect(ms).toBeLessThanOrEqual(30);
  });

  test("inventario: promedio por búsqueda ≤ 30 ms", () => {
    const ms = medirMs("inventario");
    // eslint-disable-next-line no-console
    console.log(`[busqueda] inventario promedio: ${ms.toFixed(2)} ms (2,400 productos)`);
    expect(ms).toBeLessThanOrEqual(30);
  });

  test("búsqueda con exacto (EAN) sobre 2,400 es instantánea", () => {
    const ean = productos[1234].codigo_barras;
    buscarProductos(productos, ean);
    const t0 = performance.now();
    for (let i = 0; i < 20; i += 1) buscarProductos(productos, ean);
    const ms = (performance.now() - t0) / 20;
    expect(buscarProductos(productos, ean).map((p) => p.id)).toEqual([1235]);
    expect(ms).toBeLessThanOrEqual(30);
  });

  test("resultados coherentes: paracetamol 500mg solo trae 500 mg", () => {
    const r = buscarProductos(productos, "paracetamol 500mg", { exacto: false });
    expect(r.length).toBeGreaterThan(0);
    for (const p of r) {
      expect(normalizarCampo(`${p.nombre} ${p.concentracion}`)).toMatch(/paracetamol|500mg/);
    }
    const rangos = r.map((p) => tiendaSearchRelevanceRank(p, "paracetamol 500mg"));
    expect([...rangos].sort((a, b) => a - b)).toEqual(rangos);
  });

  test("inventario ordena por rango", () => {
    const r = buscarProductos(productos, "bayer", { modo: "inventario", exacto: false });
    const rangos = r.map((p) => inventarioSearchRelevanceRank(p, "bayer"));
    expect([...rangos].sort((a, b) => a - b)).toEqual(rangos);
  });
});

describe("códigos de marca con guion (3.7)", () => {
  const catalogo = [
    P(1, { nombre: "Nebulizador XL-3", marca: "Genérico", sku: "FC-00000001", codigo_barras: "7501000000011" }),
    P(2, { nombre: "Glucómetro XL3 Plus", marca: "Genérico", sku: "FC-00000002", codigo_barras: "7501000000028" }),
    P(3, { nombre: "Jabón Ricitos de Oro", marca: "Genérico", sku: "FC-00000003", codigo_barras: "7501000000035" }),
  ];

  test.each(["xl3", "xl-3", "XL-3", "nebulizador xl3"])("«%s» encuentra XL-3", (q) => {
    expect(buscarProductos(catalogo, q).map((p) => p.id)).toContain(1);
  });

  test("xl3 y XL-3 se encuentran entre sí sin traer lo ajeno", () => {
    expect(buscarProductos(catalogo, "xl3").map((p) => p.id).sort()).toEqual([1, 2]);
    expect(buscarProductos(catalogo, "xl-3").map((p) => p.id).sort()).toEqual([1, 2]);
  });
});

describe("complejo B no se confunde con Oral-B Complete", () => {
  const catalogo = [
    P(1, {
      nombre: "Bedoyecta Capsulas C/30",
      marca: "Grossman",
      principio_activo: "Complejo B + Acido folico",
      presentacion: "C/30 capsulas",
    }),
    P(2, {
      nombre: "B500 Complejo B + Vitamina C Plus",
      marca: "Alpha Nutrition",
      presentacion: "60 capsulas",
    }),
    P(3, {
      nombre: "Oral-B cepillo dental Complet mediano 2x1",
      marca: "Oral-B",
      presentacion: "2 cepillos",
    }),
    P(4, {
      nombre: "Oral-B Complete 4 en 1 enjuague 250 ml",
      marca: "Oral-B",
      presentacion: "250 ml",
    }),
    P(5, {
      nombre: "Paracetamol 500 mg",
      marca: "Generico",
      principio_activo: "Paracetamol",
    }),
  ];

  test("«complejo B» encuentra el complejo y no el cepillo ni el enjuague", () => {
    const ids = buscarProductos(catalogo, "complejo B", { exacto: false }).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining([1, 2]));
    expect(ids).not.toContain(3);
    expect(ids).not.toContain(4);
  });

  test("«complejo» y el prefijo «complej» no traen Complet", () => {
    expect(buscarProductos(catalogo, "complejo", { exacto: false }).map((p) => p.id).sort()).toEqual([1, 2]);
    expect(buscarProductos(catalogo, "complej", { exacto: false }).map((p) => p.id).sort()).toEqual([1, 2]);
  });

  test("«oral b» y «complet» siguen encontrando Oral-B", () => {
    expect(buscarProductos(catalogo, "oral b", { exacto: false }).map((p) => p.id).sort()).toEqual([3, 4]);
    expect(buscarProductos(catalogo, "complet", { exacto: false }).map((p) => p.id)).toContain(3);
  });

  test("una errata que no es palabra del catálogo se sigue corrigiendo", () => {
    expect(buscarProductos(catalogo, "paracetmol", { exacto: false }).map((p) => p.id)).toEqual([5]);
  });
});

describe("diyodohidroxiquinoleína: la otra grafía de la receta", () => {
  const lambliquin = P(964, {
    nombre: "Lambliquin 400/200 mg tabletas C/30",
    marca: "Novag",
    principio_activo: "Diyodohidroxiquinoleína / Metronidazol",
    denominacion_generica: "Diyodohidroxiquinoleína / Metronidazol",
    stock: 1,
  });
  const stomffler = P(1790, {
    nombre: "Stomffler Plus suspensión 120 mL",
    marca: "Stomffler Plus",
    principio_activo: "Metronidazol / Diyodohidroxiquinoleína",
    stock: 2,
  });
  const hidroxin = P(884, {
    nombre: "Hidroxin",
    marca: "Armstrong",
    principio_activo: "Hidroxizina 10 mg",
    stock: 1,
  });
  const catalogo = [lambliquin, stomffler, hidroxin];

  test.each([
    "diyodohidroxiquinoleina",
    "dihidroxiyodoquinolina",
    "Dihidroxiyodoquinolina",
    "dihidroxiyodoquinoleina",
    "diyodohidroxiquinolina",
    "iodoquinol",
    "dihidroxi",
  ])("«%s» encuentra Lambliquin y Stomffler, no Hidroxin", (q) => {
    const ids = buscarProductos(catalogo, q, { exacto: false }).map((p) => p.id).sort((a, b) => a - b);
    expect(ids).toEqual([964, 1790]);
    expect(inventarioProductMatchesBusqueda(lambliquin, q)).toBe(true);
    expect(inventarioProductMatchesBusqueda(hidroxin, q)).toBe(false);
  });

  test("«dihidroxi» no se corrige a hidroxin", () => {
    expect(correccionPalabrasBusqueda(catalogo, "dihidroxi")).toBeNull();
  });

  test("lambliquin y diyodo siguen encontrando la caja", () => {
    expect(buscarProductos(catalogo, "lambliquin", { exacto: false }).map((p) => p.id)).toEqual([964]);
    expect(buscarProductos(catalogo, "diyodo", { exacto: false }).map((p) => p.id).sort((a, b) => a - b)).toEqual([964, 1790]);
  });
});

describe("contexto de mostrador y corrector", () => {
  const catalogo = [
    P(1, { nombre: "Treda antidiarreico C/20", marca: "Senosiain", principio_activo: "Neomicina + Caolin + Pectina", subcategoria: "Antidiarreico" }),
    P(2, { nombre: "Lubriderm Humectación Diaria piel normal 200 ml", marca: "Lubriderm", subcategoria: "Piel" }),
    P(3, { nombre: "Tempra 500 mg", marca: "Tempra", principio_activo: "Paracetamol", subcategoria: "Antipiretico" }),
    P(4, { nombre: "Metamucil Natural", marca: "Metamucil", principio_activo: "Fibra soluble", subcategoria: "Fibra" }),
    P(5, { nombre: "Leche en polvo NAN Optimal Pro 1", marca: "NAN", categoria: "Bebés" }),
    P(6, { nombre: "Escudo Antibacterial Frescura", marca: "Escudo", principio_activo: "Surfactantes / formula corporal" }),
    P(7, { nombre: "Paracetamol 500 mg", marca: "Genérico", principio_activo: "Paracetamol" }),
    P(8, { nombre: "Dolo-Neurobion tabletas", marca: "Dolo", principio_activo: "Diclofenaco" }),
    P(9, { nombre: "Omeprazol 20 mg", marca: "Genérico", principio_activo: "Omeprazol", subcategoria: "Protector gastrico" }),
    P(10, { nombre: "Wegovy pluma + 4 agujas", marca: "Wegovy", principio_activo: "Semaglutida" }),
  ];

  test("diarrea pone el antidiarreico antes que la crema diaria", () => {
    const ids = buscarProductos(catalogo, "diarrea", { exacto: false }).map((p) => p.id);
    expect(ids[0]).toBe(1);
    expect(ids).not.toContain(2);
    expect(correccionPalabrasBusqueda(catalogo, "diarrea")).toBeNull();
  });

  test("fiebre no se confunde con fibra", () => {
    const ids = buscarProductos(catalogo, "fiebre", { exacto: false }).map((p) => p.id);
    expect(ids).toContain(3);
    expect(ids).not.toContain(4);
  });

  test("formula de mostrador pone la leche infantil y no el jabón", () => {
    const ids = buscarProductos(catalogo, "formula", { exacto: false }).map((p) => p.id);
    expect(ids).toContain(5);
    expect(ids).not.toContain(6);
  });

  test("agruras no sugiere agujas ni pone Wegovy primero", () => {
    const ids = buscarProductos(catalogo, "agruras", { exacto: false }).map((p) => p.id);
    expect(ids).toContain(9);
    expect(ids).not.toContain(10);
    expect(correccionPalabrasBusqueda(catalogo, "agruras")).toBeNull();
  });

  test("dolor de cabeza no se corrige a dolo", () => {
    expect(correccionPalabrasBusqueda(catalogo, "dolor de cabeza")).toBeNull();
  });

  test("un typo de medicamento sí se corrige", () => {
    expect(correccionPalabrasBusqueda(catalogo, "paracetmol")?.corregida).toBe("paracetamol");
    expect(buscarProductos(catalogo, "omeprasol", { exacto: false }).map((p) => p.id)).toContain(9);
  });

  test("letras cambiadas de lugar siguen encontrando la marca", () => {
    const cefagen = P(11, { nombre: "Cefagen 250 mg", marca: "Cefagen", principio_activo: "Cefalexina" });
    expect(buscarProductos([cefagen], "ceafgen", { exacto: false }).map((p) => p.id)).toEqual([11]);
    expect(correccionPalabrasBusqueda([cefagen], "ceafgen")?.corregida).toBe("cefagen");
  });

  test("paracetmol ordena el paracetamol solo antes que el antigripal", () => {
    const ids = buscarProductos(catalogo, "paracetmol", { exacto: false }).map((p) => p.id);
    expect(ids[0]).toBe(7);
  });

  test("vitamina c no entra por la C de C/30", () => {
    const redoxon = P(12, { nombre: "Redoxon 1 g", marca: "Redoxon", principio_activo: "Vitamina C" });
    const vite = P(13, { nombre: "Vitamina E Progela 850 mg C/30", marca: "Progela", principio_activo: "Vitamina E" });
    const ids = buscarProductos([redoxon, vite], "vitamina c", { exacto: false }).map((p) => p.id);
    expect(ids).toEqual([12]);
    const ponds = P(18, { nombre: "Pond's gel limpiador facial", marca: "Pond's", principio_activo: "Vitamina C", categoria: "Cuidado personal" });
    const orden = buscarProductos([ponds, redoxon], "vitamina c", { exacto: false }).map((p) => p.id);
    expect(orden[0]).toBe(12);
  });

  test("complejo B pone la vitamina antes que el combo con diclofenaco", () => {
    const dolo = P(14, { nombre: "Dolo-Neurobion tabletas", principio_activo: "Diclofenaco / Complejo B" });
    const bedo = P(15, { nombre: "Bedoyecta cápsulas", principio_activo: "Complejo B + Acido folico" });
    const ids = buscarProductos([dolo, bedo], "complejo b", { exacto: false }).map((p) => p.id);
    expect(ids[0]).toBe(15);
  });

  test("azitromcina no trae eritromicina", () => {
    const azi = P(16, { nombre: "Azitromicina 500 mg", principio_activo: "Azitromicina" });
    const eri = P(17, { nombre: "Eritromicina 500 mg", principio_activo: "Eritromicina" });
    const ids = buscarProductos([azi, eri], "azitromcina", { exacto: false }).map((p) => p.id);
    expect(ids).toContain(16);
    expect(ids).not.toContain(17);
  });
});

describe("palabras cortas al inicio de palabra (3.5)", () => {
  const catalogo = [
    P(1, { nombre: "Jarabe para la Tos Infantil", marca: "Genérico", sku: "FC-00000001", codigo_barras: "7501000000011" }),
    P(2, { nombre: "Jabón Ricitos de Oro", marca: "Genérico", sku: "FC-00000002", codigo_barras: "7501000000028" }),
  ];
  test("«tos» no está dentro de «ricitos»", () => {
    expect(buscarProductos(catalogo, "tos").map((p) => p.id)).toEqual([1]);
  });
});
