import { Box, Btn, Tag } from "../../ui";
import { C_LIGHT, BRAND } from "../../constants";
import { $ } from "../../utils";
import { formatTelefonoMx } from "../../utils/telefonoMx";
import { lineasRecetaParaMostrador } from "../../utils/recetaDisponibilidad";
import { procedimientosPendientesDeReceta } from "../../lib/surtirRecetaCargos";

const C = C_LIGHT;

function nombrePacienteCola(rx) {
  return String(rx?.paciente_nombre || "").trim() || "Paciente sin nombre";
}

function telefonoPacienteCola(rx) {
  const raw = String(rx?.paciente_telefono || "").trim();
  if (!raw) return "";
  return formatTelefonoMx(raw) || raw;
}

/**
 * Cola de recetas del consultorio en mostrador: imprimir carta en Brother y surtir.
 * El nombre del paciente va primero para cruzarlo cuando baja. `citasCargos` muestra procedimientos.
 */
export default function RecetaColaMostrador({
  recetas = [],
  citasCargos = [],
  onImprimir,
  onResolver,
  resolviendoId,
  imprimiendoId,
  compact = false,
  onVerTodas,
  busqueda = "",
}) {
  if (!recetas.length && compact && citasCargos.length > 0) {
    return (
      <Box
        style={{
          padding: "12px 14px",
          marginBottom: 14,
          border: `1px solid ${C.amber}55`,
          background: C.amberDim || "#fff7e6",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ minWidth: 0, flex: "1 1 200px" }}>
            <div style={{ color: C.text, fontWeight: 800, fontSize: 13 }}>
              {citasCargos.length === 1
                ? "1 paciente debe un procedimiento"
                : `${citasCargos.length} pacientes deben un procedimiento`}
            </div>
            <div style={{ color: C.textMid, fontSize: 11, marginTop: 3, lineHeight: 1.4 }}>
              No hay receta en cola. Ábrelo en Consultas para cobrar el adeudo.
            </div>
          </div>
          <Btn sm col={BRAND.primary} onClick={onVerTodas}>
            Ver pacientes
          </Btn>
        </div>
      </Box>
    );
  }

  if (!recetas.length && compact) return null;

  if (!recetas.length) {
    const buscando = String(busqueda || "").trim().length > 0;
    return (
      <Box
        style={{
          padding: 16,
          marginBottom: 16,
          border: `1px solid ${C.green}40`,
          background: C.greenDim,
        }}
      >
        <div style={{ color: C.text, fontWeight: 800, fontSize: 14, marginBottom: 4 }}>
          Pacientes del consultorio (recetas)
        </div>
        <div style={{ color: C.textMid, fontSize: 12, lineHeight: 1.45 }} data-testid="cola-vacia">
          {buscando
            ? "Nadie con ese nombre en la cola de recetas."
            : "Todavía no hay recetas por imprimir. Cuando el médico baje al paciente, el nombre aparece aquí para imprimir en Brother. Si solo debe un procedimiento, el adeudo sale abajo."}
        </div>
      </Box>
    );
  }

  const pendientesPrint = recetas.filter((r) => r.estado !== "impresa").length;
  const conProc = recetas.filter((r) => procedimientosPendientesDeReceta(citasCargos, r).cargos.length > 0).length;

  if (compact) {
    const nombres = recetas.slice(0, 3).map(nombrePacienteCola);
    const extra = recetas.length > 3 ? ` y ${recetas.length - 3} más` : "";
    return (
      <Box
        style={{
          padding: "12px 14px",
          marginBottom: 14,
          border: `1px solid ${C.green}45`,
          background: C.greenDim,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <div style={{ minWidth: 0, flex: "1 1 200px" }}>
            <div style={{ color: C.text, fontWeight: 800, fontSize: 13 }}>
              {recetas.length === 1
                ? "1 paciente del consultorio"
                : `${recetas.length} pacientes del consultorio`}
              {pendientesPrint ? ` · ${pendientesPrint} por imprimir` : " · listos para surtir"}
              {conProc ? ` · ${conProc} con procedimiento` : ""}
            </div>
            <div style={{ color: C.text, fontWeight: 700, fontSize: 14, marginTop: 4, lineHeight: 1.35 }} data-testid="cola-nombres-compact">
              {nombres.join(" · ")}
              {extra}
            </div>
            <div style={{ color: C.textMid, fontSize: 11, marginTop: 3, lineHeight: 1.4 }}>
              Pregunta el nombre y ábrelo en Consultas: di si se surtió, si no, o quítala.
            </div>
          </div>
          <Btn sm col={BRAND.primary} onClick={onVerTodas}>
            Ver pacientes
          </Btn>
        </div>
      </Box>
    );
  }

  return (
    <Box
      style={{
        padding: 16,
        marginBottom: 16,
        border: `1px solid ${C.green}40`,
        background: C.greenDim,
      }}
    >
      <div style={{ color: C.text, fontWeight: 800, fontSize: 14, marginBottom: 4 }}>
        Pacientes del consultorio (recetas)
      </div>
      <div style={{ color: C.textMid, fontSize: 12, marginBottom: 12, lineHeight: 1.45 }}>
        Cuando baje alguien del 2.º piso, <strong>pregunta su nombre</strong>.
        Imprime si hace falta y responde <strong>¿se surtió aquí?</strong> Sí la pasa al ticket.
        No la quita porque no la compró aquí. Quitar la saca de esta lista; la receta no se borra.
      </div>
      {recetas.map((rxRow) => {
        const lineas = lineasRecetaParaMostrador(rxRow.medicamentos);
        const impresa = rxRow.estado === "impresa";
        const { cargos: procs, total: totalProc } = procedimientosPendientesDeReceta(citasCargos, rxRow);
        const nombre = nombrePacienteCola(rxRow);
        const telFmt = telefonoPacienteCola(rxRow);
        return (
          <div
            key={rxRow.id}
            data-testid={`cola-paciente-${rxRow.id}`}
            style={{
              padding: "14px 0",
              borderTop: `1px solid ${C.border}`,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "flex-start" }}>
              <div style={{ minWidth: 0, flex: "1 1 220px" }}>
                <div
                  data-testid={`cola-nombre-${rxRow.id}`}
                  style={{ fontWeight: 900, color: C.text, fontSize: 18, lineHeight: 1.2, overflowWrap: "anywhere" }}
                >
                  {nombre}
                </div>
                <div style={{ fontSize: 13, color: C.textMid, marginTop: 4, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  {telFmt ? (
                    <span data-testid={`cola-tel-${rxRow.id}`} style={{ fontWeight: 700, color: C.text }}>
                      {telFmt}
                    </span>
                  ) : (
                    <span style={{ color: C.textDim }}>Sin teléfono</span>
                  )}
                  {rxRow.folio ? <span>· {rxRow.folio}</span> : null}
                  {rxRow.medico_nombre ? <span>· {rxRow.medico_nombre}</span> : null}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8, alignItems: "center" }}>
                  <Tag col={impresa ? C.blue : C.amber} sm>
                    {impresa ? "Ya impresa · no imprimir otra" : "Por imprimir en Brother"}
                  </Tag>
                  {procs.length > 0 && (
                    <span data-testid={`proc-tag-${rxRow.id}`}>
                      <Tag col={C.amber} sm>
                        + {$(totalProc)} procedimiento{procs.length === 1 ? "" : "s"}
                      </Tag>
                    </span>
                  )}
                </div>
                <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 6 }}>
                  {lineas.map((ln) => (
                    <div key={ln.key} style={{ fontSize: 12, color: C.text, lineHeight: 1.4 }}>
                      <strong>
                        {ln.nombre}
                        {ln.cantidad > 1 ? ` ×${ln.cantidad}` : ""}
                      </strong>
                      {ln.libre ? (
                        <span style={{ color: C.textMid, fontWeight: 600 }}> · no lo vendemos (línea libre)</span>
                      ) : null}
                      {ln.posologia ? (
                        <div style={{ color: C.textMid, fontSize: 11 }}>{ln.posologia}</div>
                      ) : null}
                    </div>
                  ))}
                  {!lineas.length ? (
                    <div style={{ fontSize: 11, color: C.textDim, fontStyle: "italic" }}>Sin renglones</div>
                  ) : null}
                  {procs.length > 0 && (
                    <div
                      data-testid={`proc-lista-${rxRow.id}`}
                      style={{
                        marginTop: 4,
                        padding: "8px 10px",
                        borderRadius: 8,
                        background: C.amberDim || "#fff7e6",
                        border: `1px solid ${C.amber}40`,
                        fontSize: 12,
                        color: C.text,
                        lineHeight: 1.45,
                      }}
                    >
                      <div style={{ fontWeight: 800, color: C.amber, marginBottom: 4 }}>
                        Por cobrar del consultorio · {$(totalProc)}
                      </div>
                      {procs.map((g) => (
                        <div key={g.id}>
                          + {g.nombre} {$(g.precio)}
                        </div>
                      ))}
                      <div style={{ marginTop: 4, color: C.textMid, fontSize: 11 }}>
                        Si dices Sí, se agregan al ticket junto con los medicamentos. Si dices No o Quitar, este adeudo sigue.
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: C.text }}>¿Se surtió aquí?</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Btn
                    sm
                    col={C.green}
                    dis={resolviendoId === rxRow.id}
                    onClick={() => onResolver?.(rxRow, "surtida")}
                  >
                    Sí
                  </Btn>
                  <Btn
                    sm
                    ol
                    col={C.textMid}
                    dis={resolviendoId === rxRow.id}
                    onClick={() => onResolver?.(rxRow, "no_surtida")}
                  >
                    No
                  </Btn>
                  <Btn
                    sm
                    ol
                    col={C.red}
                    dis={resolviendoId === rxRow.id}
                    onClick={() => onResolver?.(rxRow, "quitada")}
                  >
                    Quitar
                  </Btn>
                  <Btn
                    sm
                    ol
                    col={BRAND.primary}
                    dis={imprimiendoId === rxRow.id}
                    onClick={() => onImprimir?.(rxRow)}
                  >
                    {impresa ? "Reimprimir (copia)" : "Imprimir en Brother"}
                  </Btn>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </Box>
  );
}
