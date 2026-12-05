/** Helpers de anexos clínicos del expediente. */

export const BUCKET_EXPEDIENTE = "expediente-clinico";

export const TIPOS_DOCUMENTO = [
  { id: "analisis", etiqueta: "Análisis clínico" },
  { id: "imagen", etiqueta: "Imagen / estudio" },
  { id: "otro", etiqueta: "Otro" },
];

export const MIMES_PERMITIDOS = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
];

export const MAX_BYTES_DOCUMENTO = 12 * 1024 * 1024;

export function etiquetaTipoDocumento(tipo) {
  return TIPOS_DOCUMENTO.find((t) => t.id === tipo)?.etiqueta || "Documento";
}

export function esImagenMime(mime) {
  return String(mime || "").startsWith("image/");
}

export function esPdfMime(mime, nombre = "") {
  return String(mime || "") === "application/pdf" || /\.pdf$/i.test(String(nombre || ""));
}

export function formatearBytes(n) {
  const b = Number(n) || 0;
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export function validarArchivoDocumento(file) {
  if (!file) return { ok: false, error: "Selecciona un archivo." };
  const mime = file.type || (/\.pdf$/i.test(file.name) ? "application/pdf" : "");
  if (!MIMES_PERMITIDOS.includes(mime) && !/\.pdf$/i.test(file.name)) {
    return { ok: false, error: "Solo PDF o imágenes (JPG, PNG, WebP)." };
  }
  if (file.size > MAX_BYTES_DOCUMENTO) {
    return { ok: false, error: `El archivo pesa demasiado (máx. ${MAX_BYTES_DOCUMENTO / (1024 * 1024)} MB).` };
  }
  return { ok: true, mime: mime || "application/octet-stream" };
}

export function nombreSeguroArchivo(nombre) {
  const base = String(nombre || "documento")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return base || "documento";
}

export function rutaStorageDocumento(clienteId, fileName) {
  const safe = nombreSeguroArchivo(fileName);
  const stamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 8);
  return `${Number(clienteId)}/${stamp}-${rand}-${safe}`;
}

export function tituloDesdeArchivo(fileName) {
  return String(fileName || "")
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim()
    .slice(0, 120);
}
