/** Cédula de Andrik Rodrigo Pérez Chávez. La firma registrada va con este médico, no con la cuenta que inició sesión. */
export const CEDULA_FIRMA_REGISTRADA = "12902081";
export const NOMBRE_MEDICO_FIRMA = "Andrik Rodrigo Pérez Chávez";

export function cedulaMedico(medico) {
  return String(medico?.cedula || medico?.cedula_profesional || "").replace(/\D/g, "");
}

export function medicoTieneFirmaRegistrada(medico) {
  return cedulaMedico(medico) === CEDULA_FIRMA_REGISTRADA;
}

/** En el perfil de la doctora la receta y los documentos salen a nombre de Andrik. No elige a otro médico. */
export function perfilDoctora(usuario) {
  return usuario?.rol === "doctora";
}

export function medicoDePerfilDoctor(medicos) {
  const lista = Array.isArray(medicos) ? medicos : [];
  return lista.find((m) => cedulaMedico(m) === CEDULA_FIRMA_REGISTRADA) || null;
}

export function idMedicoParaCuenta(medicos, usuario, actual) {
  if (!perfilDoctora(usuario)) return actual == null ? "" : String(actual);
  const propio = medicoDePerfilDoctor(medicos);
  return propio ? String(propio.id) : "";
}
