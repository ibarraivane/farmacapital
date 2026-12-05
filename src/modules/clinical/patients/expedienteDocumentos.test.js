import {
  validarArchivoDocumento,
  rutaStorageDocumento,
  tituloDesdeArchivo,
  formatearBytes,
  esImagenMime,
  esPdfMime,
  MAX_BYTES_DOCUMENTO,
} from "./expedienteDocumentos";

test("valida PDF e imagen; rechaza tipos raros y tamaño", () => {
  expect(validarArchivoDocumento({ name: "a.pdf", type: "application/pdf", size: 1000 }).ok).toBe(true);
  expect(validarArchivoDocumento({ name: "a.jpg", type: "image/jpeg", size: 1000 }).ok).toBe(true);
  expect(validarArchivoDocumento({ name: "a.exe", type: "application/octet-stream", size: 10 }).ok).toBe(false);
  expect(validarArchivoDocumento({ name: "a.pdf", type: "application/pdf", size: MAX_BYTES_DOCUMENTO + 1 }).ok).toBe(false);
});

test("ruta de storage incluye cliente y nombre seguro", () => {
  const path = rutaStorageDocumento(42, "Química 05/12.pdf");
  expect(path.startsWith("42/")).toBe(true);
  expect(path).toMatch(/Quimica/);
  expect(path).not.toMatch(/\s/);
});

test("helpers de título, bytes y mime", () => {
  expect(tituloDesdeArchivo("lab_sangre.pdf")).toBe("lab sangre");
  expect(formatearBytes(2048)).toMatch(/KB/);
  expect(esImagenMime("image/png")).toBe(true);
  expect(esPdfMime("application/pdf")).toBe(true);
});
