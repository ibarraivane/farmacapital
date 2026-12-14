import { useState } from "react";
import { C } from "./fichaTema";

const OTRO = "__otro__";

/** Lista con fondo blanco. Con «Otro», el médico escribe un valor que no está en la lista. */
export default function CampoLista({ value, onChange, opciones, placeholder = "Elige", disabled, ariaLabel, style, permiteOtro = false, placeholderOtro = "Escríbelo" }) {
  const actual = String(value ?? "");
  const known = !actual || opciones.some((o) => o.value === actual);
  const [esperandoOtro, setEsperandoOtro] = useState(false);
  const modoOtro = permiteOtro && (esperandoOtro || (!known && Boolean(actual)));

  const elegir = (v) => {
    if (v === OTRO) {
      setEsperandoOtro(true);
      onChange("");
      return;
    }
    setEsperandoOtro(false);
    onChange(v);
  };

  return (
    <div style={{ display: "grid", gap: 6, width: "100%" }}>
      <select
        className="farmacapital-field-input farmacapital-field-select"
        aria-label={ariaLabel}
        value={modoOtro ? OTRO : actual}
        disabled={disabled}
        onChange={(e) => elegir(e.target.value)}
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
        {!permiteOtro && !known && actual ? <option value={actual}>{actual}</option> : null}
        {opciones.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {permiteOtro ? <option value={OTRO}>Otro</option> : null}
      </select>
      {modoOtro ? (
        <input
          className="farmacapital-field-input"
          aria-label={ariaLabel ? `${ariaLabel}, otro` : "Otro"}
          value={known ? "" : actual}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={placeholderOtro}
          style={{
            width: "100%",
            boxSizing: "border-box",
            minHeight: 44,
            padding: "8px 10px",
            borderRadius: 8,
            border: `1px solid ${C.border}`,
            fontSize: 16,
            background: "#ffffff",
            color: C.text,
            WebkitTextFillColor: C.text,
            caretColor: C.text,
            colorScheme: "light",
            fontFamily: "var(--fc-body)",
          }}
        />
      ) : null}
    </div>
  );
}
