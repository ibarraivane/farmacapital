import { useState } from "react";
import { $ } from "../../utils";
import { Btn, Tag } from "../../ui";
import { C, INK, ROJO } from "./fichaTema";

/**
 * Procedimientos de la consulta: chips para agregar, cargos con precio y resumen de insumos
 * (los insumos van incluidos en el precio; «Ajustar» abre el detalle).
 */
export default function ProcedimientosBlock({
  cargos,
  procsList,
  prodList,
  puedeEditar,
  agregandoProc,
  insumoSel,
  setInsumoSel,
  onAgregarProc,
  onQuitarProc,
  onAjustarInsumo,
  onAgregarInsumo,
  soloSeleccionar = false,
}) {
  const [abiertos, setAbiertos] = useState({});
  const procs = cargos.filter((g) => g.tipo === "procedimiento");
  const yaEnConsulta = new Set(procs.map((g) => Number(g.procedimiento_id)).filter((id) => Number.isFinite(id) && id > 0));
  const paraAgregar = (procsList || []).filter((p) => p.activo !== false && !yaEnConsulta.has(Number(p.id)));

  return (
    <div>
      {puedeEditar && (
        <div style={{ color: C.textMid, fontSize: 12, lineHeight: 1.45, marginBottom: 10 }}>
          {soloSeleccionar
            ? "Elige el que se hizo en esta consulta. El precio ya está definido: se suma al cobro y en caja lo cobran junto con la receta. No se edita el catálogo desde aquí."
            : <>Al agregar un procedimiento queda <strong>por cobrar en mostrador</strong>. Los insumos van <strong>incluidos en el precio</strong> y se descuentan del inventario al terminar la consulta.</>}
        </div>
      )}
      {puedeEditar && paraAgregar.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {paraAgregar.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={agregandoProc}
              onClick={() => onAgregarProc(p)}
              style={{
                minHeight: 40,
                padding: "0 14px",
                borderRadius: 20,
                border: `1px solid ${C.border}`,
                background: "#ffffff",
                color: INK,
                fontSize: 12,
                fontWeight: 700,
                cursor: agregandoProc ? "wait" : "pointer",
              }}
            >
              + {p.nombre} · {$(p.precio)}
            </button>
          ))}
        </div>
      )}
      {puedeEditar && paraAgregar.length === 0 && procs.length === 0 && (
        <div style={{ color: C.textMid, fontSize: 12, marginBottom: 10 }}>
          No hay procedimientos activos. El administrador los da de alta en Consultorio.
        </div>
      )}
      <div style={{ display: "grid", gap: 8 }}>
        {procs.map((g) => {
          const pendiente = g.estado === "pendiente";
          const insumos = g.insumos || [];
          const abierto = Boolean(abiertos[g.id]);
          return (
            <div key={g.id} style={{ padding: 10, border: `1px solid ${C.border}`, borderRadius: 10, background: "#fff" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: INK }}>
                  {g.nombre} · {$(g.precio)}
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <Tag col={pendiente ? C.amber : C.green} sm>
                    {pendiente ? "Por cobrar en mostrador" : "Cobrado"}
                  </Tag>
                  {puedeEditar && pendiente && (
                    <button
                      type="button"
                      onClick={() => onQuitarProc(g)}
                      style={{ border: "none", background: "transparent", color: ROJO, cursor: "pointer", fontSize: 12, fontWeight: 700, minHeight: 36 }}
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </div>
              {insumos.length > 0 && !soloSeleccionar && (
                <div style={{ marginTop: 4, fontSize: 12, color: C.textMid, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span>
                    {insumos.length} {insumos.length === 1 ? "insumo incluido" : "insumos incluidos"}:{" "}
                    {insumos
                      .map((i) => `${i.nombre} ×${i.cantidad}`)
                      .slice(0, 3)
                      .join(", ")}
                    {insumos.length > 3 ? "…" : ""}
                  </span>
                  {puedeEditar && pendiente && (
                    <button
                      type="button"
                      onClick={() => setAbiertos((m) => ({ ...m, [g.id]: !abierto }))}
                      style={{ border: "none", background: "transparent", color: INK, fontWeight: 800, fontSize: 12, textDecoration: "underline", cursor: "pointer", minHeight: 32 }}
                    >
                      {abierto ? "Cerrar" : "Ajustar"}
                    </button>
                  )}
                </div>
              )}
              {!soloSeleccionar && g.costo_insumos != null && Number(g.costo_insumos) > 0 && (
                <div style={{ fontSize: 11, color: C.textMid, marginTop: 2 }}>
                  Costo real de insumos {$(g.costo_insumos)}
                  {g.parte_medico != null && !pendiente ? ` · tu parte ${$(g.parte_medico)}` : ""}
                </div>
              )}
              {!soloSeleccionar && abierto && (
                <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
                  {insumos.map((i) => (
                    <div key={i.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12, color: C.text }}>
                      <span>
                        {i.nombre} ×{i.cantidad}
                        {i.descontado ? <span style={{ color: C.greenDark }}> · descontado</span> : null}
                      </span>
                      {!i.descontado && (
                        <span style={{ display: "flex", gap: 6 }}>
                          <button type="button" aria-label="Quitar uno" onClick={() => onAjustarInsumo(i, Number(i.cantidad) - 1)} style={{ minWidth: 44, minHeight: 36, borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", cursor: "pointer", fontSize: 16 }}>
                            −
                          </button>
                          <button type="button" aria-label="Agregar uno" onClick={() => onAjustarInsumo(i, Number(i.cantidad) + 1)} style={{ minWidth: 44, minHeight: 36, borderRadius: 8, border: `1px solid ${C.border}`, background: "#fff", cursor: "pointer", fontSize: 16 }}>
                            +
                          </button>
                        </span>
                      )}
                    </div>
                  ))}
                  {prodList?.length > 0 && (
                    <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                      <select
                        className="farmacapital-field-input farmacapital-field-select"
                        value={insumoSel[g.id] || ""}
                        onChange={(e) => setInsumoSel((m) => ({ ...m, [g.id]: e.target.value }))}
                        style={{
                          flex: 1,
                          minHeight: 44,
                          padding: "0 8px",
                          borderRadius: 8,
                          border: `1px solid ${C.border}`,
                          fontSize: 13,
                          background: "#ffffff",
                          color: C.text,
                          WebkitTextFillColor: C.text,
                          colorScheme: "light",
                        }}
                      >
                        <option value="">+ Insumo extra (gasas, jeringas…)</option>
                        {prodList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                          </option>
                        ))}
                      </select>
                      <Btn ol col={C.blue} onClick={() => onAgregarInsumo(g)} dis={!insumoSel[g.id]}>
                        Agregar
                      </Btn>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {procs.length === 0 && <div style={{ color: C.textMid, fontSize: 12, fontStyle: "italic" }}>Sin procedimientos en esta consulta.</div>}
      </div>
    </div>
  );
}
