import { $ } from "../../../utils";
import { tituloPublicoProducto } from "../../../utils/posProductDisplay";

function diaHoyMx() {
  try {
    return new Date().toLocaleDateString("es-MX", { weekday: "long", timeZone: "America/Mexico_City" });
  } catch {
    return "";
  }
}

/**
 * Franja "Promos de hoy" arriba del buscador. Solo aparece los días con promo.
 * Botones grandes: se ofrece a cada cliente y se agrega el paquete con un toque.
 */
export default function PosPromosHoy({ items, onAgregar, C, franjaRef }) {
  const lista = items || [];
  if (!lista.length) return null;
  const dia = diaHoyMx();
  return (
    <section
      ref={franjaRef}
      data-testid="pos-promos-hoy"
      aria-label="Promociones de hoy"
      style={{
        border: `1px solid ${C.green}`,
        background: C.greenDim,
        borderRadius: 12,
        padding: "10px 12px",
        marginBottom: 12,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <span style={{ fontSize: 15, fontWeight: 900, color: C.text }}>
          🏷️ Promos de hoy{dia ? ` · ${dia}` : ""}
        </span>
        <span style={{ fontSize: 12, fontWeight: 700, color: C.greenDark || C.green }}>Ofrécelas a cada cliente</span>
      </div>
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
        {lista.map((it) => {
          const nombre = it.producto?.nombre || tituloPublicoProducto(it.producto);
          const enCarritoComo = tituloPublicoProducto(it.producto);
          const mostrarComo = enCarritoComo && enCarritoComo.toLowerCase() !== String(nombre).toLowerCase();
          const texto = it.aplicada
            ? "✓ En el carrito"
            : it.sinStock
              ? "Sin piezas suficientes"
              : it.enCarrito > 0
                ? `+${it.faltan} para la promo`
                : `Agregar ${it.promo.piezas}`;
          const deshabilitado = it.aplicada || it.sinStock;
          return (
            <div
              key={it.productoId}
              style={{
                flex: "0 0 auto",
                width: 200,
                background: C.card,
                border: `1px solid ${C.border}`,
                borderRadius: 10,
                padding: "8px 10px",
                display: "flex",
                flexDirection: "column",
                gap: 3,
                opacity: it.sinStock ? 0.6 : 1,
              }}
            >
              <div style={{ fontSize: 14, fontWeight: 900, color: C.text, lineHeight: 1.2 }}>{nombre}</div>
              {mostrarComo ? (
                <div style={{ fontSize: 11, color: C.textMid, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  En carrito: {enCarritoComo}
                </div>
              ) : null}
              <div style={{ fontSize: 15, fontWeight: 900, color: C.greenDark || C.green }}>{it.promo.etiqueta}</div>
              <div style={{ fontSize: 12, color: C.textMid, marginBottom: 6 }}>
                {it.promo.piezas} por <b style={{ color: C.text }}>{$(it.promo.precioPaquete)}</b>
                {" · "}
                <span style={{ textDecoration: "line-through" }}>{$(it.promo.precioRegular)}</span>
              </div>
              <button
                type="button"
                disabled={deshabilitado}
                onClick={() => onAgregar(it)}
                style={{
                  marginTop: "auto",
                  minHeight: 38,
                  border: 0,
                  borderRadius: 8,
                  background: deshabilitado ? C.border : (C.greenDark || C.green),
                  color: deshabilitado ? C.textMid : "#fff",
                  fontWeight: 850,
                  fontSize: 13,
                  cursor: deshabilitado ? "default" : "pointer",
                  fontFamily: "inherit",
                }}
              >
                {texto}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
