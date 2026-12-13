import { CEDULA_FIRMA_REGISTRADA, NOMBRE_MEDICO_FIRMA, medicoDePerfilDoctor } from "../../utils/firmaMedico";

/**
 * En el perfil de la doctora el médico es Andrik y no hay lista.
 * Admin y gerente siguen eligiendo.
 */
export default function SelectorMedico({ fijo, medicos, value, onChange, style }) {
  const base = {
    width: "100%",
    boxSizing: "border-box",
    minHeight: 44,
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #e2e8f0",
    fontSize: 16,
    background: "#ffffff",
    color: "#0f172a",
    WebkitTextFillColor: "#0f172a",
    colorScheme: "light",
    ...style,
  };

  if (fijo) {
    const propio = medicoDePerfilDoctor(medicos);
    const nombre = propio?.nombre || NOMBRE_MEDICO_FIRMA;
    const cedula = propio?.cedula || CEDULA_FIRMA_REGISTRADA;
    return (
      <div data-testid="medico-fijo" style={{ ...base, display: "flex", alignItems: "center", fontWeight: 700 }}>
        {nombre} · Céd. {cedula}
      </div>
    );
  }

  return (
    <select
      className="farmacapital-field-input farmacapital-field-select"
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      style={base}
    >
      <option value="">Selecciona médico</option>
      {(medicos || []).map((m) => (
        <option key={m.id} value={String(m.id)}>
          {m.nombre} {m.cedula ? `· Céd. ${m.cedula}` : "· SIN CÉDULA"}
        </option>
      ))}
    </select>
  );
}
