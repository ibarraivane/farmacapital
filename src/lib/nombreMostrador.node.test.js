const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  partirNombreMostrador,
  aplicarFichaMostrador,
  fichaTieneIdentidad,
  nombreConMarca,
  validarNombreAlta,
} = require("./nombreMostrador");

describe("partirNombreMostrador", () => {
  it("la dosis se queda en el nombre: 400 mg y 600 mg no colapsan", () => {
    const a = partirNombreMostrador("Ibuprofeno 400 mg 20 tabletas");
    const b = partirNombreMostrador("Ibuprofeno 600 mg 10 tabletas");
    assert.equal(a.nombre, "Ibuprofeno 400 mg");
    assert.equal(b.nombre, "Ibuprofeno 600 mg");
    assert.notEqual(a.nombre, b.nombre);
    assert.match(a.presentacion, /20/i);
    assert.match(b.presentacion, /10/i);
    assert.equal(a.concentracion, "400 mg");
    assert.equal(a.forma, "Tabletas");
  });
});

describe("nombreConMarca", () => {
  it("antepone marca si no está en el nombre", () => {
    assert.equal(
      nombreConMarca({ nombre: "Acetona chico", marca: "Jaloma" }),
      "Jaloma · Acetona chico"
    );
  });

  it("no duplica si la marca ya está en el nombre", () => {
    assert.equal(
      nombreConMarca({ nombre: "Advil ibuprofeno 200 mg C/12", marca: "Advil" }),
      "Advil ibuprofeno 200 mg C/12"
    );
  });

  it("marca vacía deja el nombre", () => {
    assert.equal(nombreConMarca({ nombre: "Óxido de Zinc", marca: "" }), "Óxido de Zinc");
    assert.equal(nombreConMarca({ nombre: "Óxido de Zinc", marca: null }), "Óxido de Zinc");
  });
});

describe("validarNombreAlta", () => {
  it("exige marca o principio activo", () => {
    const r = validarNombreAlta({ nombre: "Acetona mediano" });
    assert.equal(r.ok, false);
    assert.match(r.errors.marca, /marca|principio/i);
  });

  it("bloquea fabricante en el nombre", () => {
    const r = validarNombreAlta({
      nombre: "Acetona Jaloma mediano",
      marca: "Jaloma",
    });
    assert.equal(r.ok, false);
    assert.match(r.errors.nombre, /Jaloma|fabricante/i);
  });

  it("acepta estándar nombre + dosis + forma + C/N", () => {
    const r = validarNombreAlta({
      nombre: "Esomeprazol 40 mg tabletas C/14",
      principio_activo: "Esomeprazol",
    });
    assert.equal(r.ok, true);
    assert.deepEqual(r.errors, {});
  });

  it("avisa MAYÚSCULAS y abreviaturas sin bloquear", () => {
    const r = validarNombreAlta({
      nombre: "DESOD AXE SPY 150 ML",
      marca: "Axe",
    });
    assert.equal(r.ok, true);
    assert.ok(r.warnings.some((w) => /MAYÚSCULAS/i.test(w)));
    assert.ok(r.warnings.some((w) => /DESOD|SPY|Abreviatura/i.test(w)));
  });
});

describe("fichaTieneIdentidad", () => {
  it("marca o principio, no solo el nombre", () => {
    assert.equal(fichaTieneIdentidad({ nombre: "Ibuprofeno 400 mg" }), false);
    assert.equal(fichaTieneIdentidad({ nombre: "Ibuprofeno 400 mg", marca: "Genérico" }), true);
    assert.equal(
      fichaTieneIdentidad({ nombre: "Ibuprofeno 400 mg", principio_activo: "Ibuprofeno" }),
      true
    );
  });
});

describe("aplicarFichaMostrador", () => {
  it("saca la marca del título si ya está en la columna marca", () => {
    const ficha = aplicarFichaMostrador({
      nombre: "La Roche-Posay Anthelios UV Air FPS 50+ Protector Solar Ligero 40 ml",
      marca: "La Roche-Posay",
      presentacion: null,
    });
    assert.match(ficha.nombre, /^Anthelios UV Air/i);
    assert.doesNotMatch(ficha.nombre, /La Roche-Posay/i);
    assert.equal(ficha.marca, "La Roche-Posay");
    assert.equal(ficha.presentacion, "40 ml");
  });
});
