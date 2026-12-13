/** Cédula de Andrik Rodrigo Pérez Chávez. La firma registrada va con este médico, no con la cuenta que inició sesión. */
export const CEDULA_FIRMA_REGISTRADA = "12902081";

export function cedulaMedico(medico) {
  return String(medico?.cedula || medico?.cedula_profesional || "").replace(/\D/g, "");
}

export function medicoTieneFirmaRegistrada(medico) {
  return cedulaMedico(medico) === CEDULA_FIRMA_REGISTRADA;
}
