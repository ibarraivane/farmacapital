import { useCallback, useEffect, useMemo, useState } from "react";
import { C_LIGHT as C } from "../../constants";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";
import { $ as fmt, getSessionToken } from "../../utils";
import { buildReferenciasPorProducto } from "../../lib/preciosReferencia";
import {
  alertasRenglon,
  cambiosParaAutorizar,
  costoAnterior,
  cuadreTicket,
  edicionInicial,
  isoACaducidad,
  margenesRenglon,
  pendientesSinAlertas,
  precioSugerido,
  validarEdicion,
} from "../../lib/recepcionAutorizar";

function hoyMx() {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function horaCorta(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

const pct = (v) => (v == null ? "—" : `${Math.round(v)}%`);
const colorTono = (tono) => (tono === "debajo_costo" ? C.red : tono === "debajo_piso" ? C.amber : C.green);

const inputBase = {
  height: 30,
  boxSizing: "border-box",
  border: `1px solid ${C.border}`,
  borderRadius: 7,
  padding: "0 6px",
  fontSize: 13,
  fontFamily: "inherit",
  color: C.text,
  background: C.card,
  textAlign: "right",
};

const th = { textAlign: "left", fontSize: 11, fontWeight: 800, color: C.textMid, padding: "6px 6px", borderBottom: `1px solid ${C.border}`, whiteSpace: "nowrap" };
const td = { padding: "6px 6px", borderBottom: `1px solid ${C.border}`, fontSize: 13, color: C.text, whiteSpace: "nowrap", verticalAlign: "middle" };

/** Un renglón = una línea. Cantidad, caducidad, costo y precio final se editan aquí mismo. */
function Renglon({ item, edit, onEdit, refs, hoy, ocupado, onAutorizar, onRechazar }) {
  const pendiente = item.revision_estado === "pendiente";
  const alertas = pendiente ? alertasRenglon(item, edit, hoy) : [];
  const { antes, nuevo, tono, costoNuevo } = margenesRenglon(item, edit);
  const sug = pendiente ? precioSugerido(item, costoNuevo, refs) : null;
  const precioNum = Number(edit.precio);
  const ant = costoAnterior(item);
  const bloqueado = item.pendiente_alta || !item.producto_id;
  const set = (k) => (e) => onEdit(item.id, { ...edit, [k]: e.target.value });
  const marca = (tipo) => {
    const a = alertas.find((x) => x.tipo === tipo);
    if (!a) return {};
    return a.nivel === "alto" ? { borderColor: C.red, background: C.redDim } : { borderColor: C.amber, background: C.amberDim };
  };

  if (!pendiente) {
    const ok = item.revision_estado === "autorizado";
    return (
      <tr style={{ background: ok ? C.greenDim : C.redDim }}>
        <td style={{ ...td, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis" }} title={item.nombre}>{item.nombre}</td>
        <td style={td} />
        <td style={{ ...td, textAlign: "right" }}>{item.cantidad}</td>
        <td style={td}>{isoACaducidad(item.fecha_caducidad)}</td>
        <td style={{ ...td, textAlign: "right" }}>{fmt(item.costo)}</td>
        <td style={td} colSpan={4}>
          <span style={{ fontWeight: 800, color: ok ? C.greenDark || C.green : C.red }}>
            {ok ? "✓ Autorizado" : "✕ Rechazado"}
          </span>
          <span style={{ color: C.textMid, fontSize: 12 }}>
            {" · "}{item.revisado_por || ""} {horaCorta(item.revisado_at)}
            {ok && item.precio_publicado != null ? ` · precio ${fmt(item.precio_publicado)}` : ""}
            {!ok && item.revision_motivo ? ` · ${item.revision_motivo}` : ""}
          </span>
        </td>
      </tr>
    );
  }

  return (
    <tr style={{ opacity: ocupado ? 0.6 : 1 }}>
      <td style={{ ...td, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis" }} title={item.nombre}>
        <span style={{ fontWeight: 700 }}>{item.nombre}</span>
        {item.en_inventario ? (
          <span title="Este renglón ya había entrado al inventario: corregir ajusta su lote" style={{ marginLeft: 6, fontSize: 10, fontWeight: 800, color: C.blue, background: C.blueDim, borderRadius: 5, padding: "1px 5px" }}>YA ENTRÓ</span>
        ) : null}
      </td>
      <td style={td}>
        {alertas.length ? (
          <span style={{ display: "inline-flex", gap: 4 }}>
            {alertas.map((a) => (
              <span key={a.tipo + a.texto} style={{ fontSize: 11, fontWeight: 800, borderRadius: 6, padding: "2px 6px", color: a.nivel === "alto" ? C.red : "#92400e", background: a.nivel === "alto" ? C.redDim : C.amberDim }}>
                {a.texto}
              </span>
            ))}
          </span>
        ) : (
          <span style={{ fontSize: 12, color: C.textDim }}>—</span>
        )}
      </td>
      <td style={{ ...td, textAlign: "right" }}>
        <input aria-label="Cantidad" value={edit.cantidad} onChange={set("cantidad")} inputMode="numeric" style={{ ...inputBase, width: 52, ...marca("cantidad") }} disabled={bloqueado} />
      </td>
      <td style={td}>
        <input aria-label="Caducidad MM/AAAA" value={edit.caducidad} onChange={set("caducidad")} placeholder="MM/AAAA" style={{ ...inputBase, width: 78, textAlign: "left", ...marca("caducidad") }} disabled={bloqueado} />
      </td>
      <td style={{ ...td, textAlign: "right" }}>
        <input aria-label="Costo" value={edit.costo} onChange={set("costo")} inputMode="decimal" style={{ ...inputBase, width: 66, ...marca("costo") }} disabled={bloqueado} />
      </td>
      <td style={{ ...td, textAlign: "right", color: C.textMid }}>{ant ? fmt(ant) : "—"}</td>
      <td style={{ ...td, textAlign: "right" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          {sug && sug !== precioNum ? (
            <button
              type="button"
              title="Usar el precio sugerido"
              onClick={() => onEdit(item.id, { ...edit, precio: String(sug) })}
              style={{ border: 0, background: "transparent", color: C.blue, fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 0 }}
            >
              sug. {fmt(sug)}
            </button>
          ) : null}
          <input aria-label="Precio final" value={edit.precio} onChange={set("precio")} inputMode="decimal" style={{ ...inputBase, width: 62, fontWeight: 800, ...marca("margen") }} disabled={bloqueado} />
        </span>
      </td>
      <td style={{ ...td, textAlign: "right" }}>
        <span style={{ color: C.textMid }}>{pct(antes)}</span>
        <span style={{ color: C.textMid }}> → </span>
        <b style={{ color: colorTono(tono) }}>{pct(nuevo)}</b>
      </td>
      <td style={{ ...td, textAlign: "right" }}>
        <button
          type="button"
          disabled={ocupado || bloqueado}
          onClick={() => onAutorizar(item)}
          style={{ height: 30, padding: "0 10px", border: 0, borderRadius: 7, background: bloqueado ? C.border : C.greenDark || C.green, color: "#fff", fontWeight: 800, fontSize: 12, cursor: bloqueado ? "default" : "pointer", fontFamily: "inherit" }}
        >
          ✓ Autorizar
        </button>
        <button
          type="button"
          aria-label="Rechazar"
          title="Rechazar"
          disabled={ocupado}
          onClick={() => onRechazar(item)}
          style={{ height: 30, width: 30, marginLeft: 4, border: `1px solid ${C.border}`, borderRadius: 7, background: C.card, color: C.red, fontWeight: 900, cursor: "pointer", fontFamily: "inherit" }}
        >
          ✕
        </button>
      </td>
    </tr>
  );
}

export default function PorAutorizarPanel({ onConteo }) {
  const [tickets, setTickets] = useState(null);
  const [refs, setRefs] = useState({});
  const [ediciones, setEdiciones] = useState({});
  const [ocupados, setOcupados] = useState({});
  const hoy = useMemo(() => hoyMx(), []);

  const cargar = useCallback(async () => {
    const tok = getSessionToken();
    const { data, error } = await supabase.rpc("admin_recepcion_por_autorizar", { p_session_token: tok });
    if (error) {
      showToast(/does not exist|schema cache/i.test(error.message || "")
        ? "Falta correr sql/patch_recibir_por_autorizar_20261210.sql en Supabase."
        : `No se pudo cargar: ${error.message}`, "error");
      setTickets([]);
      return;
    }
    const lista = Array.isArray(data) ? data : [];
    setTickets(lista);
    setEdiciones((prev) => {
      const next = { ...prev };
      for (const t of lista) for (const i of t.items || []) if (!next[i.id]) next[i.id] = edicionInicial(i);
      return next;
    });
    const ids = [...new Set(lista.flatMap((t) => (t.items || []).map((i) => i.producto_id)).filter(Boolean))];
    if (ids.length) {
      try {
        // Referencias de mercado para el precio sugerido. Si fallan, solo no hay sugerido.
        const { data: rows } = await supabase.from("producto_precios_referencia_actual").select("*").in("producto_id", ids);
        setRefs(buildReferenciasPorProducto(rows || []));
      } catch {
        setRefs({});
      }
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const pendientesTotal = useMemo(
    () => (tickets || []).reduce((a, t) => a + (t.items || []).filter((i) => i.revision_estado === "pendiente").length, 0),
    [tickets],
  );
  useEffect(() => { if (typeof onConteo === "function" && tickets) onConteo(pendientesTotal); }, [pendientesTotal, tickets, onConteo]);

  const marcarLocal = (itemId, cambios) => {
    setTickets((prev) => (prev || []).map((t) => ({
      ...t,
      items: (t.items || []).map((i) => (i.id === itemId ? { ...i, ...cambios } : i)),
    })));
  };

  const onEdit = (id, edit) => setEdiciones((prev) => ({ ...prev, [id]: edit }));

  const autorizar = async (item, { silencioso = false } = {}) => {
    const edit = ediciones[item.id] || edicionInicial(item);
    const err = validarEdicion(edit);
    if (err) { showToast(`${item.nombre}: ${err}`, "warning"); return false; }
    const cambios = cambiosParaAutorizar(item, edit);
    setOcupados((o) => ({ ...o, [item.id]: true }));
    const { data, error } = await supabase.rpc("admin_recepcion_autorizar_item", {
      p_session_token: getSessionToken(),
      p_item_id: item.id,
      p_cambios: cambios,
    });
    setOcupados((o) => ({ ...o, [item.id]: false }));
    if (error) { showToast(`${item.nombre}: ${error.message}`, "error"); return false; }
    marcarLocal(item.id, {
      revision_estado: "autorizado",
      revisado_at: new Date().toISOString(),
      revisado_por: "Tú",
      cantidad: cambios.cantidad ?? item.cantidad,
      fecha_caducidad: cambios.fecha_caducidad ?? item.fecha_caducidad,
      costo: cambios.costo ?? item.costo,
      precio_publicado: data?.precio ?? cambios.precio ?? item.producto?.precio,
    });
    if (!silencioso) showToast(`${item.nombre}: autorizado`, "success");
    return true;
  };

  const rechazar = async (item) => {
    const motivo = window.prompt(`Rechazar "${item.nombre}". ¿Por qué? (lo ve la vendedora)`);
    if (motivo == null) return;
    if (!motivo.trim()) { showToast("Escribe el motivo del rechazo", "warning"); return; }
    setOcupados((o) => ({ ...o, [item.id]: true }));
    const { data, error } = await supabase.rpc("admin_recepcion_rechazar_item", {
      p_session_token: getSessionToken(),
      p_item_id: item.id,
      p_motivo: motivo.trim(),
    });
    setOcupados((o) => ({ ...o, [item.id]: false }));
    if (error) { showToast(`${item.nombre}: ${error.message}`, "error"); return; }
    marcarLocal(item.id, { revision_estado: "rechazado", revision_motivo: motivo.trim(), revisado_at: new Date().toISOString(), revisado_por: "Tú" });
    const retiradas = Number(data?.piezas_retiradas) || 0;
    const vendidas = Number(data?.ya_vendidas) || 0;
    showToast(
      retiradas || vendidas
        ? `Rechazado. Se retiraron ${retiradas} pza${retiradas === 1 ? "" : "s"} del inventario${vendidas ? ` (${vendidas} ya se habían vendido)` : ""}.`
        : "Rechazado.",
      vendidas ? "warning" : "success",
    );
  };

  const autorizarSinAlertas = async (ticket) => {
    const lista = pendientesSinAlertas(ticket, ediciones, hoy);
    if (!lista.length) return;
    if (!window.confirm(`¿Autorizar ${lista.length} renglón${lista.length === 1 ? "" : "es"} sin alertas de ${ticket.proveedor || "este ticket"}?`)) return;
    let ok = 0;
    for (const it of lista) if (await autorizar(it, { silencioso: true })) ok += 1;
    showToast(`${ok} autorizado${ok === 1 ? "" : "s"}`, ok === lista.length ? "success" : "warning");
  };

  if (tickets == null) return <div style={{ padding: 20, color: C.textMid }}>Cargando lo que falta autorizar…</div>;
  const conPendientes = tickets.filter((t) => (t.items || []).some((i) => i.revision_estado === "pendiente"));
  const resueltos = tickets.filter((t) => !(t.items || []).some((i) => i.revision_estado === "pendiente"));
  if (!tickets.length || (!conPendientes.length && !resueltos.length)) {
    return (
      <div style={{ padding: "28px 16px", textAlign: "center", color: C.textMid }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Todo autorizado</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>Cuando cierren un ticket en Recibir, aparece aquí para revisarlo antes de que entre al inventario.</div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ fontSize: 13, color: C.textMid }}>
        Lo que capturan en Recibir entra a Inventario y POS hasta que lo autorizas. Corrige aquí mismo cantidad, caducidad, costo o precio final.
        Margen: <b>antes</b> (precio actual con la compra anterior) → <b>nuevo</b> (precio final con este costo).
      </div>
      {[...conPendientes, ...resueltos].map((t) => {
        const cuadre = cuadreTicket(t);
        const sinAlertas = pendientesSinAlertas(t, ediciones, hoy).length;
        const pend = (t.items || []).filter((i) => i.revision_estado === "pendiente").length;
        return (
          <section key={t.id} data-testid="ticket-por-autorizar" style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: "12px 14px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start", marginBottom: 8 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 900, color: C.text }}>
                  {t.proveedor || "Sin proveedor"}{t.folio ? ` · Folio ${t.folio}` : ""}
                </div>
                <div style={{ fontSize: 12, color: C.textMid }}>
                  Capturó {t.capturo || "—"} · {horaCorta(t.creado_at)} · {pend ? `${pend} por autorizar` : "listo"}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: 12, color: C.textMid }}>
                  {cuadre.total != null ? `Ticket ${fmt(cuadre.total)} · ` : ""}capturado {fmt(cuadre.suma)}
                </div>
                {cuadre.diferencia != null ? (
                  <div style={{ fontSize: 12, fontWeight: 800, color: cuadre.descuadre ? C.red : C.greenDark || C.green }}>
                    Diferencia {cuadre.diferencia > 0 ? "+" : ""}{fmt(cuadre.diferencia)}
                  </div>
                ) : null}
              </div>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={th}>Producto</th>
                    <th style={th}>Revisar</th>
                    <th style={{ ...th, textAlign: "right" }}>Cant.</th>
                    <th style={th}>Caduca</th>
                    <th style={{ ...th, textAlign: "right" }}>Costo</th>
                    <th style={{ ...th, textAlign: "right" }}>Compra ant.</th>
                    <th style={{ ...th, textAlign: "right" }}>Precio final</th>
                    <th style={{ ...th, textAlign: "right" }}>Margen antes → nuevo</th>
                    <th style={th} />
                  </tr>
                </thead>
                <tbody>
                  {(t.items || []).map((i) => (
                    <Renglon
                      key={i.id}
                      item={i}
                      edit={ediciones[i.id] || edicionInicial(i)}
                      onEdit={onEdit}
                      refs={refs[i.producto_id] || {}}
                      hoy={hoy}
                      ocupado={!!ocupados[i.id]}
                      onAutorizar={autorizar}
                      onRechazar={rechazar}
                    />
                  ))}
                </tbody>
              </table>
            </div>
            {sinAlertas > 0 ? (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
                <button
                  type="button"
                  onClick={() => autorizarSinAlertas(t)}
                  style={{ height: 34, padding: "0 14px", border: `1px solid ${C.greenDark || C.green}`, borderRadius: 8, background: C.card, color: C.greenDark || C.green, fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}
                >
                  Autorizar {sinAlertas} sin alertas
                </button>
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
