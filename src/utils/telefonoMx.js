/** Teléfonos MX: se guardan con 52 + 10 dígitos pero en pantalla/receta se ven como «55 1234 5678». */

export function digitosTelefono(raw) {
  return String(raw ?? "").replace(/\D/g, "");
}

/** Últimos 10 dígitos (misma regla que fn_digits_mx en SQL). */
export function ultimos10(raw) {
  const d = digitosTelefono(raw);
  return d.length > 10 ? d.slice(-10) : d;
}

export function formatTelefonoMx(raw) {
  const d = ultimos10(raw);
  if (d.length !== 10) return String(raw ?? "").trim();
  return `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}`;
}
