import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../../supabase";
import { $ } from "../../utils";
import { Inp, showToast } from "../../ui";
import { evaluarAlergiaMedicamento } from "../../utils/alergiaAlerta";
import {
  MSG_CONTROLADO,
  agruparPorPrincipio,
  esControlado,
  etiquetaCaducidad,
  etiquetaPrincipio,
  fechaCaducidadCorta,
  hayAlternativaConExistencia,
  lineaConcentracionForma,
  seccionesAlternativas,
  sugerenciasPorCaducar,
  textoContenido,
} from "../../utils/recetaBuscador";
import { AMBAR, AMBAR_BG, C, INK, JADE, ROJO, ROJO_BG } from "./fichaTema";

function TarjetaPresentacion({ item, seleccionada, yaEnReceta, alergia, onSeleccionar, onElegir, principioEtiqueta = "" }) {
  const cad = etiquetaCaducidad(item);
  const controlado = esControlado(item);
  const sinContenido = !String(item.contenido || "").trim();
  const existencia = Number(item.existencia) || 0;
  const bloqueada = controlado || yaEnReceta;
  const roja = alergia.nivel === "roja";
  const precaucion = alergia.nivel === "precaucion";

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSeleccionar(item.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !bloqueada) onElegir(item, { alergiaConfirmada: false });
      }}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: 12,
        borderRadius: 10,
        background: "#ffffff",
        cursor: "pointer",
        border: `2px solid ${seleccionada ? INK : C.border}`,
        boxShadow: seleccionada ? `0 0 0 3px ${INK}22` : "none",
        opacity: existencia <= 0 && !seleccionada ? 0.82 : 1,
        minWidth: 0,
      }}
    >
      {principioEtiqueta && (
        <div
          style={{
            alignSelf: "flex-start",
            maxWidth: "100%",
            fontSize: 11,
            fontWeight: 800,
            color: INK,
            background: C.bg,
            border: `1px solid ${C.border}`,
            borderRadius: 6,
            padding: "2px 8px",
            overflowWrap: "anywhere",
          }}
        >
          {principioEtiqueta}
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", gap: 6, alignItems: "flex-start" }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: INK, minWidth: 0, overflowWrap: "anywhere" }}>
          {item.marca || item.nombre}
        </div>
      </div>
      {item.marca && item.nombre && item.nombre !== item.marca && (
        <div style={{ fontSize: 11, color: C.textMid, marginTop: -4, overflowWrap: "anywhere" }}>{item.nombre}</div>
      )}
      <div style={{ fontSize: 13, color: C.text, fontWeight: 600 }}>{lineaConcentracionForma(item) || "—"}</div>
      <div style={{ fontSize: 12, color: sinContenido ? AMBAR : C.textMid, fontWeight: sinContenido ? 700 : 500 }}>
        {textoContenido(item)}
      </div>
      <div
        style={{
          fontSize: 12,
          fontWeight: cad.tipo === "sin_fecha" ? 700 : 500,
          color: cad.tipo === "usar_primero" || cad.tipo === "sin_fecha" ? AMBAR : C.textMid,
        }}
      >
        {cad.tipo === "usar_primero" ? `Vence ${fechaCaducidadCorta(item.caducidad_proxima)}` : cad.texto}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: C.textMid }}>
        <span style={{ fontWeight: 700, color: existencia > 0 ? INK : ROJO }}>
          {existencia > 0 ? `Existencia ${existencia}` : "Sin existencia"}
        </span>
        <span style={{ fontWeight: 800, color: INK }}>{item.precio != null ? $(item.precio) : "—"}</span>
      </div>
      {(roja || precaucion) && (
        <div
          style={{
            fontSize: 11,
            lineHeight: 1.35,
            fontWeight: 700,
            padding: "6px 8px",
            borderRadius: 6,
            color: roja ? ROJO : AMBAR,
            background: roja ? ROJO_BG : AMBAR_BG,
            border: `1px solid ${roja ? ROJO : AMBAR}`,
          }}
        >
          {alergia.mensaje}
        </div>
      )}
      {controlado && <div style={{ fontSize: 11, color: ROJO, fontWeight: 700 }}>{MSG_CONTROLADO}</div>}
      <button
        type="button"
        disabled={bloqueada}
        onClick={(e) => {
          e.stopPropagation();
          onElegir(item, { alergiaConfirmada: roja });
        }}
        style={{
          marginTop: 2,
          minHeight: 44,
          borderRadius: 8,
          border: "none",
          cursor: bloqueada ? "not-allowed" : "pointer",
          fontWeight: 800,
          fontSize: 13,
          color: "#fff",
          background: bloqueada ? C.textDim : roja ? ROJO : JADE,
        }}
      >
        {yaEnReceta ? "Ya está en la receta" : controlado ? "Controlado" : roja ? "Recetar de todos modos" : "Elegir"}
      </button>
    </div>
  );
}

/**
 * Buscador A: panel grande de dos columnas (grupos por principio activo · tarjetas de presentaciones).
 * Vive en su propio panel para que los resultados nunca muevan el resto de la ficha.
 */
export default function BuscadorMedicamentoPanel({
  open,
  onClose,
  alergias,
  idsEnReceta,
  consultaInicial = "",
  onResultados,
  onElegir,
  onEscribirAMano,
  porCaducar,
}) {
  const [q, setQ] = useState(consultaInicial);
  const [resultados, setResultados] = useState([]);
  const [porCaducarCargados, setPorCaducarCargados] = useState([]);
  const [buscando, setBuscando] = useState(false);
  const [grupoSel, setGrupoSel] = useState(null);
  const [forma, setForma] = useState("");
  const [itemSel, setItemSel] = useState(null);
  const [alternativas, setAlternativas] = useState(null);
  const inputWrap = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQ(consultaInicial);
    setResultados([]);
    setGrupoSel(null);
    setForma("");
    setItemSel(null);
    const t = setTimeout(() => inputWrap.current?.querySelector("input")?.focus(), 60);
    return () => clearTimeout(t);
  }, [open, consultaInicial]);

  useEffect(() => {
    if (!open || Array.isArray(porCaducar)) return undefined;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return undefined;
    let cancelado = false;
    supabase.rpc("empleado_listar_por_caducar_receta", {
      p_session_token: tok,
      p_dias: 90,
    }).then(({ data, error }) => {
      if (cancelado || error) return;
      setPorCaducarCargados(Array.isArray(data) ? data : []);
    });
    return () => { cancelado = true; };
  }, [open, porCaducar]);

  const listaCaducar = useMemo(
    () => sugerenciasPorCaducar(Array.isArray(porCaducar) ? porCaducar : porCaducarCargados),
    [porCaducar, porCaducarCargados],
  );

  useEffect(() => {
    if (!open) return undefined;
    const texto = q.trim();
    if (texto.length < 2) {
      setResultados([]);
      setBuscando(false);
      return undefined;
    }
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return undefined;
    let cancelado = false;
    setBuscando(true);
    const h = setTimeout(async () => {
      const { data, error } = await supabase.rpc("empleado_buscar_medicamento_receta", {
        p_session_token: tok,
        p_q: texto,
        p_limit: 30,
      });
      if (cancelado) return;
      if (error) {
        console.error("[buscador] medicamento:", error);
        showToast("No se pudo buscar en el inventario. Reintenta o escribe el medicamento a mano.", "warning");
        setResultados([]);
      } else {
        const arr = Array.isArray(data) ? data : [];
        setResultados(arr);
        onResultados?.(arr);
      }
      setBuscando(false);
    }, 250);
    return () => {
      cancelado = true;
      clearTimeout(h);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, open]);

  const grupos = useMemo(() => agruparPorPrincipio(resultados), [resultados]);

  useEffect(() => {
    if (!grupos.length) {
      setGrupoSel(null);
      return;
    }
    if (!grupos.some((g) => g.clave === grupoSel)) setGrupoSel(grupos[0].clave);
  }, [grupos, grupoSel]);

  const grupoActivo = grupos.find((g) => g.clave === grupoSel) || null;
  const itemsVisibles = useMemo(() => {
    if (!grupoActivo) return [];
    if (!forma) return grupoActivo.items;
    return grupoActivo.items.filter((it) => String(it.forma_farmaceutica || "").toLowerCase() === forma.toLowerCase());
  }, [grupoActivo, forma]);

  useEffect(() => {
    setForma("");
    setItemSel(null);
  }, [grupoSel]);

  // Alternativas del grupo elegido: combinados que lo contienen y otros principios de la misma clase.
  useEffect(() => {
    setAlternativas(null);
    if (!open || !grupoSel) return undefined;
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return undefined;
    let cancelado = false;
    const h = setTimeout(async () => {
      const { data, error } = await supabase.rpc("empleado_alternativas_medicamento_receta", {
        p_session_token: tok,
        p_grupo: grupoSel,
        p_limit: 12,
      });
      if (cancelado) return;
      if (error) {
        console.warn("[buscador] alternativas:", error);
        return;
      }
      setAlternativas(data && typeof data === "object" && !Array.isArray(data) ? data : null);
    }, 150);
    return () => {
      cancelado = true;
      clearTimeout(h);
    };
  }, [open, grupoSel]);

  const secciones = useMemo(
    () =>
      seccionesAlternativas(alternativas, {
        principio: grupoActivo?.principio || "",
        excluirIds: (grupoActivo?.items || []).map((it) => it.id),
      }),
    [alternativas, grupoActivo],
  );
  const avisoSinExistencia = grupoActivo ? hayAlternativaConExistencia(grupoActivo.items, secciones) : false;

  const sugeridaId = itemsVisibles[0]?.id ?? null;
  const seleccionId = itemSel != null && itemsVisibles.some((i) => i.id === itemSel) ? itemSel : sugeridaId;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onClose]);

  if (!open) return null;

  const enReceta = new Set((idsEnReceta || []).map(Number));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buscar medicamento"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2100,
        background: "rgba(0,21,52,0.55)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        style={{
          width: "min(1180px, 100%)",
          height: "min(760px, 92vh)",
          background: "#fff",
          borderRadius: 14,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(0,21,52,0.35)",
        }}
      >
        <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "12px 16px", background: INK }}>
          <div ref={inputWrap} style={{ flex: 1 }}>
            <Inp
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Busca por nombre, marca o principio (ej. naproxeno, venda, gasa)…"
              style={{ minHeight: 48, fontSize: 16 }}
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{ minHeight: 48, padding: "0 18px", borderRadius: 10, border: "1px solid #ffffff66", background: "transparent", color: "#fff", fontWeight: 700, cursor: "pointer" }}
          >
            Cerrar
          </button>
        </div>

        <div style={{ flex: 1, display: "grid", gridTemplateColumns: listaCaducar.length ? "240px minmax(0, 1fr)" : "minmax(0, 1fr)", minHeight: 0 }}>
          {listaCaducar.length > 0 && (
            <div
              data-testid="por-caducar"
              style={{
                borderRight: `1px solid ${C.border}`,
                background: "#fff",
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
              }}
            >
              <div style={{ padding: "10px 12px 6px", borderBottom: `1px solid ${C.border}` }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: AMBAR }}>Por caducar</div>
                <div style={{ fontSize: 11, color: C.textMid, marginTop: 2, lineHeight: 1.35 }}>
                  Próximos 3 meses. Si le queda al paciente, se puede recetar.
                </div>
              </div>
              <div style={{ flex: 1, overflowY: "auto" }}>
                {listaCaducar.map((it) => {
                  const alergia = evaluarAlergiaMedicamento(alergias, { nombre: it.nombre, principio_activo: it.principio_activo });
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        if (alergia.nivel === "roja" || esControlado(it)) {
                          setQ(it.etiqueta || it.nombre || "");
                          return;
                        }
                        onElegir?.(it, { alergiaConfirmada: false });
                      }}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        width: "100%",
                        textAlign: "left",
                        padding: "8px 12px",
                        border: "none",
                        borderBottom: `1px solid ${C.border}`,
                        background: "transparent",
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ fontSize: 12, fontWeight: 700, color: INK, overflowWrap: "anywhere" }}>{it.etiqueta}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: AMBAR, flexShrink: 0 }}>{it.mes}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: "320px minmax(0, 1fr)", minHeight: 0 }}>
          <div style={{ borderRight: `1px solid ${C.border}`, display: "flex", flexDirection: "column", minHeight: 0, background: C.bg }}>
            <div style={{ flex: 1, overflowY: "auto" }}>
              {q.trim().length < 2 && (
                <div style={{ padding: 16, fontSize: 13, color: C.textMid }}>Escribe al menos 2 letras. Se agrupan por principio cuando lo tienen; vendas y material quedan en «Materiales y sin principio».</div>
              )}
              {q.trim().length >= 2 && buscando && grupos.length === 0 && (
                <div style={{ padding: 16, fontSize: 13, color: C.textMid }}>Buscando…</div>
              )}
              {q.trim().length >= 2 && !buscando && grupos.length === 0 && (
                <div style={{ padding: 16, fontSize: 13, color: C.textMid }}>
                  No hay coincidencias en FarmaCapital. Prueba el genérico o escríbelo a mano.
                </div>
              )}
              {grupos.map((g) => {
                const activo = g.clave === grupoSel;
                return (
                  <button
                    key={g.clave || "otros"}
                    type="button"
                    onClick={() => setGrupoSel(g.clave)}
                    style={{
                      display: "block",
                      width: "100%",
                      textAlign: "left",
                      padding: "12px 14px",
                      minHeight: 56,
                      border: "none",
                      borderBottom: `1px solid ${C.border}`,
                      borderLeft: `4px solid ${activo ? JADE : "transparent"}`,
                      background: activo ? "#ffffff" : "transparent",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 800, color: INK }}>{g.principio}</div>
                    <div style={{ fontSize: 12, color: C.textMid, marginTop: 2 }}>
                      {g.presentaciones} {g.presentaciones === 1 ? "presentación" : "presentaciones"}
                      {g.vencenPronto > 0 && (
                        <span style={{ color: AMBAR, fontWeight: 700 }}>
                          {" "}
                          · {g.vencenPronto} {g.vencenPronto === 1 ? "vence" : "vencen"} pronto
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={onEscribirAMano}
              style={{
                minHeight: 52,
                border: "none",
                borderTop: `1px solid ${C.border}`,
                background: "#fff",
                color: INK,
                fontWeight: 700,
                fontSize: 13,
                cursor: "pointer",
                textAlign: "left",
                padding: "0 14px",
              }}
            >
              No está aquí · escribir a mano
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
            {grupoActivo ? (
              <>
                <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.border}` }}>
                  <div style={{ fontSize: 17, fontWeight: 800, color: INK }}>{grupoActivo.principio}</div>
                  {grupoActivo.sinPrincipioCatalogo && (
                    <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 8, background: C.bg, color: C.textMid, fontSize: 12, fontWeight: 600, lineHeight: 1.35, border: `1px solid ${C.border}` }}>
                      Aquí van vendas, gasas y productos sin principio activo: se pueden recetar igual. El principio no es obligatorio. Si es un medicamento y quieres agruparlo mejor, captura el principio en Inventario.
                    </div>
                  )}
                  {grupoActivo.formas.length > 1 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      {["", ...grupoActivo.formas].map((f) => {
                        const on = forma === f;
                        return (
                          <button
                            key={f || "todas"}
                            type="button"
                            onClick={() => setForma(f)}
                            style={{
                              minHeight: 36,
                              padding: "0 14px",
                              borderRadius: 18,
                              border: `1px solid ${on ? INK : C.border}`,
                              background: on ? INK : "#fff",
                              color: on ? "#fff" : C.textMid,
                              fontWeight: 700,
                              fontSize: 12,
                              cursor: "pointer",
                            }}
                          >
                            {f || "Todas"}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
                  {avisoSinExistencia && (
                    <div
                      data-testid="aviso-sin-existencia"
                      style={{
                        marginBottom: 12,
                        padding: "8px 10px",
                        borderRadius: 8,
                        background: AMBAR_BG,
                        border: `1px solid ${AMBAR}`,
                        color: AMBAR,
                        fontSize: 12,
                        fontWeight: 700,
                      }}
                    >
                      No hay existencia de {grupoActivo.principio}. Abajo hay otras opciones con existencia.
                    </div>
                  )}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12, alignItems: "start" }}>
                    {itemsVisibles.map((it) => (
                      <TarjetaPresentacion
                        key={it.id}
                        item={it}
                        seleccionada={it.id === seleccionId}
                        yaEnReceta={enReceta.has(Number(it.id))}
                        alergia={evaluarAlergiaMedicamento(alergias, { nombre: it.nombre, principio_activo: it.principio_activo })}
                        onSeleccionar={setItemSel}
                        onElegir={onElegir}
                      />
                    ))}
                  </div>
                  {sugeridaId != null && (
                    <p style={{ fontSize: 11, color: C.textMid, marginTop: 12 }}>
                      La primera tarjeta es solo una sugerencia (lo que vence antes y hay en existencia). La elección siempre es del médico.
                    </p>
                  )}
                  {secciones.map((s) => (
                    <section
                      key={s.tipo}
                      data-testid={`alternativas-${s.tipo}`}
                      style={{ marginTop: 20, paddingTop: 14, borderTop: `1px solid ${C.border}` }}
                    >
                      <div style={{ fontSize: 15, fontWeight: 800, color: INK }}>
                        {s.titulo}
                        {s.clase && <span style={{ fontWeight: 600, color: C.textMid }}> · {s.clase}</span>}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          marginTop: 2,
                          marginBottom: 10,
                          color: s.tipo === "misma_clase" ? AMBAR : C.textMid,
                          fontWeight: s.tipo === "misma_clase" ? 700 : 500,
                        }}
                      >
                        {s.nota}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12, alignItems: "start" }}>
                        {s.items.map((it) => (
                          <TarjetaPresentacion
                            key={`${s.tipo}-${it.id}`}
                            item={it}
                            principioEtiqueta={etiquetaPrincipio(it)}
                            seleccionada={itemSel === it.id}
                            yaEnReceta={enReceta.has(Number(it.id))}
                            alergia={evaluarAlergiaMedicamento(alergias, { nombre: it.nombre, principio_activo: it.principio_activo })}
                            onSeleccionar={setItemSel}
                            onElegir={onElegir}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </>
            ) : (
              <div style={{ margin: "auto", color: C.textMid, fontSize: 14, padding: 24, textAlign: "center" }}>
                Elige un grupo de la izquierda para ver las presentaciones.
              </div>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
