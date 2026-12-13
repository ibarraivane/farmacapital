import { useRef } from "react";

export default function FirmaPad({ value, onChange, disabled, registrada = false }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const mostrarImagen = Boolean(value);

  const pos = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const r = canvas.getBoundingClientRect();
    const t = e.touches?.[0];
    const x = (t ? t.clientX : e.clientX) - r.left;
    const y = (t ? t.clientY : e.clientY) - r.top;
    return { x: x * (canvas.width / r.width), y: y * (canvas.height / r.height) };
  };

  const start = (e) => {
    if (disabled) return;
    drawing.current = true;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const move = (e) => {
    if (!drawing.current || disabled) return;
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#0f172a";
    ctx.lineTo(x, y);
    ctx.stroke();
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const data = canvasRef.current?.toDataURL("image/png");
    if (data) onChange?.(data);
  };

  return (
    <div>
      {mostrarImagen ? (
        <img
          src={value}
          alt={registrada ? "Firma registrada del médico" : "Firma capturada"}
          data-testid="firma-vista"
          style={{
            display: "block",
            width: "100%",
            maxWidth: 320,
            height: 90,
            objectFit: "contain",
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: 8,
          }}
        />
      ) : (
      <canvas
        ref={canvasRef}
        width={320}
        height={90}
        onMouseDown={start}
        onMouseMove={move}
        onMouseUp={end}
        onMouseLeave={end}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
        style={{
          width: "100%",
          maxWidth: 320,
          height: 90,
          border: "1px solid #e2e8f0",
          borderRadius: 8,
          background: "#fff",
          touchAction: "none",
          cursor: disabled ? "not-allowed" : "crosshair",
        }}
      />
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          const ctx = canvasRef.current?.getContext("2d");
          if (ctx && canvasRef.current) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
          onChange?.("");
        }}
        style={{ marginTop: 6, fontSize: 11, border: "none", background: "transparent", color: "#64748b", cursor: "pointer" }}
      >
        Borrar firma
      </button>
      {registrada && mostrarImagen ? (
        <span style={{ fontSize: 11, color: "#16a34a", marginLeft: 8 }}>Firma registrada. Sale en la receta.</span>
      ) : value ? (
        <span style={{ fontSize: 10, color: "#16a34a", marginLeft: 8 }}>Firma capturada</span>
      ) : null}
    </div>
  );
}
