import { C } from "./fichaTema";

/** Lista con fondo blanco. Si el valor guardado no está en las opciones, se conserva. */
export default function CampoLista({ value, onChange, opciones, placeholder = "Elige", disabled, ariaLabel, style }) {
  const actual = String(value ?? "");
  const known = opciones.some((o) => o.value === actual);
  return (
    <select
      className="farmacapital-field-input farmacapital-field-select"
      aria-label={ariaLabel}
      value={actual}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      style={{
        width: "100%",
        boxSizing: "border-box",
        minHeight: 44,
        padding: "0 10px",
        borderRadius: 8,
        border: `1px solid ${C.border}`,
        fontSize: 16,
        background: "#ffffff",
        color: C.text,
        WebkitTextFillColor: C.text,
        colorScheme: "light",
        fontFamily: "var(--fc-body)",
        ...style,
      }}
    >
      <option value="">{placeholder}</option>
      {!known && actual ? <option value={actual}>{actual}</option> : null}
      {opciones.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
