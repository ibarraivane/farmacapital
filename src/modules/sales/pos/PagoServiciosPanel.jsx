import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../../../supabase";
import { C_LIGHT, BRAND } from "../../../constants";
import { $ } from "../../../utils";
import { Box, Btn, Inp, Tag, showToast } from "../../../ui";
import { CATALOGO_SERVICIOS, CLAVE_SERVICIOS_RECARGOS, catalogoServiciosConRecargos, compensacionMpDe, compensacionMpDeFila, draftRecargosDe, esMismoDiaMexico, labelMetodoServicio, parseSaldoConfig, partesPagoServicio, recargoEsValido, recargosReciboParaGuardar, resumenPagosServicioDia, serviciosReciboDe, utilidadServicio } from "../../../lib/pagoServicio";
import { leerConfigServicios } from "../../../lib/configServiciosApi";
import { desgloseMixto, mensajeErrorMixto } from "../../../utils/pagoMixto";
import { rolEsAdmin } from "../../../utils/permissions";
import { printServicioTicket } from "../../../utils/servicioTicket";
import { digitosRecargaCelular, esRecargaCelular, snapshotServicio, snapshotServicioTerminado, telefonosRecargaCoinciden } from "../../../lib/pantallaCliente";

const parseMonto = (s) => {
  const n = parseFloat(String(s || "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};

export async function rpcRegistrarPagoServicio(payload) {
  const tok = sessionStorage.getItem("farmacapital_session_token");
  if (!tok) throw new Error("Sesión expirada");

  try {
    const resp = await fetch("/api/inventarioProcesarPdf?type=pago-servicio", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-session-token": tok },
      body: JSON.stringify({
        session_token: tok,
        action: "registrar",
        proveedor: payload.proveedor,
        categoria: payload.categoria,
        referencia: payload.referencia || null,
        monto_servicio: payload.montoServicio,
        comision: payload.comision,
        metodo_pago: payload.metodoPago,
        liquidado_point: !!payload.liquidadoPoint,
        notas: payload.notas || null,
        cliente_id: payload.clienteId || null,
        ...(payload.metodoPago === "mixto"
          ? { monto_efectivo: payload.montoEfectivo, monto_tarjeta: payload.montoTarjeta }
          : {}),
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.ok && data.row) {
      return {
        success: true,
        id: data.row.id,
        folio: data.row.folio,
        total_cobrado: data.row.total_cobrado,
        comision: data.row.comision,
        compensacion_mp: data.row.compensacion_mp,
      };
    }
    if (data?.error && data.error !== "requiere_admin" && data.error !== "nada_que_guardar") {
      throw new Error(data.error);
    }
  } catch (e) {
    if (e?.message && e.message !== "Failed to fetch") throw e;
  }

  const { data, error } = await supabase.rpc("registrar_pago_servicio_pos", {
    p_session_token: tok,
    p_proveedor: payload.proveedor,
    p_categoria: payload.categoria,
    p_referencia: payload.referencia || null,
    p_monto_servicio: payload.montoServicio,
    p_comision: payload.comision,
    p_metodo_pago: payload.metodoPago,
    p_liquidado_point: !!payload.liquidadoPoint,
    p_notas: payload.notas || null,
    p_cliente_id: payload.clienteId || null,
    ...(payload.metodoPago === "mixto"
      ? { p_monto_efectivo: payload.montoEfectivo, p_monto_tarjeta: payload.montoTarjeta }
      : {}),
  });
  if (error) throw error;
  if (!data?.success) throw new Error(data?.error || "No se pudo registrar");
  return data;
}

export default function PagoServiciosPanel({ onCobrarPoint, onCobrarBbva, onPantalla, isNarrow, refreshToken = 0, usuario = null, config = null, atendio = "" }) {
  const C = C_LIGHT;
  const [selId, setSelId] = useState("telcel");
  const [referencia, setReferencia] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  const [numeroBloqueado, setNumeroBloqueado] = useState(false);
  const [montoStr, setMontoStr] = useState("");
  const [notas, setNotas] = useState("");
  const [liquidado, setLiquidado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [metodoSel, setMetodoSel] = useState("efectivo");
  const [mixtoEfectivoStr, setMixtoEfectivoStr] = useState("");
  const [historial, setHistorial] = useState([]);
  const [loadHist, setLoadHist] = useState(false);
  const [saldoMp, setSaldoMp] = useState(() => parseSaldoConfig([]));
  const [saldoStr, setSaldoStr] = useState("");
  const [minimoStr, setMinimoStr] = useState("500");
  const [salvandoSaldo, setSalvandoSaldo] = useState(false);
  const [catalogo, setCatalogo] = useState(CATALOGO_SERVICIOS);
  const [recargoDraft, setRecargoDraft] = useState(() => draftRecargosDe(CATALOGO_SERVICIOS));
  const [salvandoRecargos, setSalvandoRecargos] = useState(false);
  const [recargosMsg, setRecargosMsg] = useState(null);
  const esAdmin = rolEsAdmin(usuario?.rol);

  const servicio = useMemo(
    () => catalogo.find((s) => s.id === selId) || catalogo[0] || CATALOGO_SERVICIOS[0],
    [catalogo, selId]
  );

  const monto = parseMonto(montoStr);
  const comision = Number(servicio.comision) || 0;
  const total = Number.isFinite(monto) && Number.isFinite(comision) ? Math.round((monto + comision) * 100) / 100 : 0;
  const compensacionMp = Number.isFinite(monto) ? compensacionMpDe(monto) : 0;
  const utilidad = Number.isFinite(comision) ? utilidadServicio({ comision, compensacionMp }) : 0;
  const mixtoParts = metodoSel === "mixto" && total > 0 ? desgloseMixto(total, mixtoEfectivoStr) : null;
  const pideDobleNumero = esRecargaCelular(servicio);
  const numeroConfirmado = !pideDobleNumero || telefonosRecargaCoinciden(referencia, confirmacion);
  const confirmacionEscrita = digitosRecargaCelular(confirmacion).length > 0;
  const numerosNoCoinciden = pideDobleNumero && confirmacionEscrita && digitosRecargaCelular(confirmacion).length >= 10 && !numeroConfirmado;

  const fetchSaldoMp = useCallback(async () => {
    try {
      const data = await leerConfigServicios();
      const st = parseSaldoConfig(data);
      setSaldoMp(st);
      setSaldoStr(st.configurado ? String(st.saldo) : "");
      setMinimoStr(String(st.minimo));
      const next = catalogoServiciosConRecargos(data);
      setCatalogo(next);
      setRecargoDraft(draftRecargosDe(next));
      return next;
    } catch (e) {
      console.error(e);
      return null;
    }
  }, []);

  const fetchHistorial = useCallback(async () => {
    setLoadHist(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const { data, error } = tok
        ? await supabase.rpc("empleado_listar_pagos_servicio_dia", { p_session_token: tok, p_limite: 25 })
        : { data: [], error: null };
      if (error) throw error;
      setHistorial(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
    setLoadHist(false);
  }, []);

  const limpiarForm = () => {
    setReferencia("");
    setConfirmacion("");
    setNumeroBloqueado(false);
    setMontoStr("");
    setNotas("");
    setLiquidado(false);
    setMetodoSel("efectivo");
    setMixtoEfectivoStr("");
  };

  const corregirNumero = () => {
    setNumeroBloqueado(false);
    setConfirmacion("");
  };

  const alCambiarNumero = (valor) => {
    setReferencia(valor);
    setConfirmacion("");
    if (pideDobleNumero && digitosRecargaCelular(valor).length === 10) setNumeroBloqueado(true);
    else setNumeroBloqueado(false);
  };

  useEffect(() => {
    fetchHistorial();
    fetchSaldoMp();
  }, [fetchHistorial, fetchSaldoMp]);

  useEffect(() => {
    if (refreshToken > 0) {
      limpiarForm();
      fetchHistorial();
      fetchSaldoMp();
    }
  }, [refreshToken, fetchHistorial, fetchSaldoMp]);

  // Pantalla del cliente: el número y el monto, en vivo, para que confirme antes de cobrar.
  useEffect(() => {
    if (typeof onPantalla !== "function") return;
    onPantalla(snapshotServicio({
      servicio,
      referencia,
      monto: Number.isFinite(monto) ? monto : 0,
      comision,
      total,
      metodo: metodoSel,
      confirmado: pideDobleNumero ? numeroConfirmado : true,
    }));
  }, [onPantalla, servicio, referencia, monto, comision, total, metodoSel, pideDobleNumero, numeroConfirmado]);

  const historialHoy = useMemo(
    () => historial.filter((row) => !row.created_at || esMismoDiaMexico(row.created_at)),
    [historial]
  );

  const resumenDia = useMemo(() => resumenPagosServicioDia(historialHoy), [historialHoy]);

  const validarForm = () => {
    if (pideDobleNumero) {
      if (digitosRecargaCelular(referencia).length !== 10) {
        showToast("Pide el número de celular a 10 dígitos", "error");
        return false;
      }
      if (!telefonosRecargaCoinciden(referencia, confirmacion)) {
        showToast(
          confirmacionEscrita
            ? "Los números no coinciden. Pídelo otra vez y escríbelo de nuevo."
            : "Pide el número una segunda vez y escríbelo para confirmar.",
          "error",
        );
        return false;
      }
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      showToast("Ingresa el monto del servicio o recarga", "error");
      return false;
    }
    if (!recargoEsValido(comision, servicio.categoria)) {
      showToast(
        servicio.categoria === "recarga"
          ? "Las recargas no llevan recargo. Solo el monto de tiempo aire."
          : `El recargo de ${servicio.proveedor} va automático ($${servicio.comision}).`,
        "error",
      );
      return false;
    }
    if (!liquidado) {
      showToast("Marca que ya pagaste la recarga (saldo Mercado Pago o Smart Launcher)", "error");
      return false;
    }
    return true;
  };

  const buildPayload = (metodoPago, montosMixto = null) => ({
    proveedor: servicio.proveedor,
    categoria: servicio.categoria,
    referencia: referencia.trim(),
    montoServicio: monto,
    comision,
    metodoPago,
    liquidadoPoint: liquidado,
    notas: notas.trim() || null,
    total,
    ...(metodoPago === "mixto" && montosMixto
      ? { montoEfectivo: montosMixto.efectivo, montoTarjeta: montosMixto.tarjeta }
      : {}),
  });

  const registrar = async (metodoPago, montosMixto = null) => {
    if (!validarForm()) return;
    if (metodoPago === "mixto") {
      const parts = montosMixto?.ok ? montosMixto : desgloseMixto(total, mixtoEfectivoStr);
      if (!parts?.ok) {
        showToast(mensajeErrorMixto(parts?.reason, total, $), "error");
        return;
      }
      montosMixto = parts;
    }
    setGuardando(true);
    try {
      const payload = buildPayload(metodoPago, montosMixto);
      const data = await rpcRegistrarPagoServicio(payload);
      const como = metodoPago === "mixto" && montosMixto
        ? `Mixto · Ef ${$(montosMixto.efectivo)} + Tarjeta ${$(montosMixto.tarjeta)}`
        : labelMetodoServicio(metodoPago);
      showToast(`Servicio registrado · ${data.folio} · ${$(data.total_cobrado)} · ${como}`, "success");
      printServicioTicket({
        ...payload,
        folio: data.folio,
        total: data.total_cobrado,
        comision: data.comision ?? payload.comision,
        metodoPago,
        montoEfectivo: payload.montoEfectivo,
        montoTarjeta: payload.montoTarjeta,
      }, config);
      if (typeof onPantalla === "function") {
        onPantalla(snapshotServicioTerminado({
          ...payload,
          folio: data.folio,
          total: data.total_cobrado,
          comision: data.comision ?? payload.comision,
          metodoPago,
        }, { atendio }));
      }
      limpiarForm();
      fetchHistorial();
      fetchSaldoMp();
    } catch (e) {
      showToast(e?.message || "Error al registrar", "error");
    }
    setGuardando(false);
  };

  const cobrarEfectivo = () => registrar("efectivo");

  const cobrarTarjeta = () => registrar("tarjeta");

  const cobrarMixto = () => registrar("mixto", mixtoParts);

  const cobrarTarjetaPoint = () => {
    if (!validarForm()) return;
    const folio = `SRV-${Date.now().toString().slice(-8)}`;
    if (metodoSel === "mixto") {
      if (!mixtoParts?.ok) {
        showToast(mensajeErrorMixto(mixtoParts?.reason, total, $), "error");
        return;
      }
      onCobrarPoint?.({
        ...buildPayload("mixto", mixtoParts),
        folio,
        // Point solo cobra la pata tarjeta; el registro guarda el mixto completo.
        totalPoint: mixtoParts.tarjeta,
      });
      return;
    }
    onCobrarPoint?.({ ...buildPayload("tarjeta"), folio });
  };

  const cobrarTarjetaBbva = () => {
    if (!validarForm()) return;
    const folio = `SRV-${Date.now().toString().slice(-8)}`;
    if (metodoSel === "mixto") {
      if (!mixtoParts?.ok) {
        showToast(mensajeErrorMixto(mixtoParts?.reason, total, $), "error");
        return;
      }
      onCobrarBbva?.({
        ...buildPayload("mixto", mixtoParts),
        folio,
        // La terminal BBVA solo cobra la pata tarjeta; el registro guarda el mixto completo.
        totalBbva: mixtoParts.tarjeta,
        canalTarjeta: "bbva",
      });
      return;
    }
    onCobrarBbva?.({ ...buildPayload("tarjeta"), folio, canalTarjeta: "bbva" });
  };

  const guardarSaldoAdmin = async () => {
    const saldo = parseMonto(saldoStr);
    const minimo = parseMonto(minimoStr);
    if (!Number.isFinite(saldo) || saldo < 0) {
      showToast("Pon el saldo que ves en la app de Mercado Pago", "error");
      return;
    }
    if (!Number.isFinite(minimo) || minimo < 0) {
      showToast("Mínimo inválido", "error");
      return;
    }
    setSalvandoSaldo(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const { data, error } = await supabase.rpc("admin_set_saldo_recargas", {
        p_session_token: tok,
        p_saldo: saldo,
        p_minimo: minimo,
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "No se pudo guardar");
      showToast(`Saldo de recargas: ${$(saldo)} · aviso desde ${$(minimo)}`, "success");
      fetchSaldoMp();
    } catch (e) {
      showToast(e?.message || "No se pudo guardar el saldo", "error");
    }
    setSalvandoSaldo(false);
  };

  const guardarRecargosAdmin = async () => {
    setRecargosMsg(null);
    const parsed = recargosReciboParaGuardar(recargoDraft, CATALOGO_SERVICIOS);
    if (!parsed.ok) {
      setRecargosMsg({ tipo: "error", texto: parsed.error });
      showToast(parsed.error, "error");
      return;
    }
    setSalvandoRecargos(true);
    const fallos = [];
    let guardado = false;
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (!tok) throw new Error("Sesión expirada. Cierra sesión y vuelve a entrar.");

      try {
        const resp = await fetch("/api/inventarioProcesarPdf?type=pago-servicio", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-session-token": tok },
          body: JSON.stringify({
            session_token: tok,
            action: "set_recargos",
            recargos: parsed.recargos,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (resp.ok && data?.ok) {
          guardado = true;
        } else {
          fallos.push(`servidor: ${data?.error || `HTTP ${resp.status}`}`);
        }
      } catch (e) {
        fallos.push(`servidor: ${e?.message || "sin conexión"}`);
      }

      if (!guardado) {
        try {
          const rpcAdmin = await supabase.rpc("admin_set_servicios_recargos", {
            p_session_token: tok,
            p_recargos: parsed.recargos,
          });
          if (!rpcAdmin.error && rpcAdmin.data?.success) {
            guardado = true;
          } else {
            fallos.push(`rpc admin: ${rpcAdmin.error?.message || rpcAdmin.data?.error || "sin respuesta"}`);
          }
        } catch (e) {
          fallos.push(`rpc admin: ${e?.message || "error"}`);
        }
      }

      if (!guardado) {
        const { data, error } = await supabase.rpc("empleado_upsert_configuracion", {
          p_session_token: tok,
          p_clave: CLAVE_SERVICIOS_RECARGOS,
          p_valor: parsed.json,
        });
        if (error) {
          fallos.push(`rpc empleado: ${error.message}`);
        } else if (data?.success !== true) {
          fallos.push(`rpc empleado: ${data?.error || "no se pudo guardar"}`);
        } else {
          guardado = true;
        }
      }

      if (!guardado) {
        throw new Error(`No se guardó (${fallos.join(" · ")})`);
      }

      const leido = await fetchSaldoMp();
      const distinto = leido
        ? serviciosReciboDe(leido).filter((s) => Math.abs(Number(s.comision) - parsed.recargos[s.id]) > 0.001)
        : [];
      if (!leido || distinto.length) {
        setCatalogo((prev) => prev.map((s) => (parsed.recargos[s.id] != null ? { ...s, comision: parsed.recargos[s.id] } : s)));
        setRecargoDraft(Object.fromEntries(Object.entries(parsed.recargos).map(([id, n]) => [id, String(n)])));
        const texto = leido
          ? `El servidor dijo que guardó, pero al releer sigue con otro monto (${distinto.map((s) => s.proveedor).join(", ")}). Avisa a soporte.`
          : "Se guardó, pero no pude releer la configuración para confirmarlo. Recarga la página y revisa.";
        setRecargosMsg({ tipo: "warning", texto });
        showToast(texto, "warning");
      } else {
        const texto = "Recargos de recibos guardados. El siguiente cobro ya los usa.";
        setRecargosMsg({ tipo: "success", texto });
        showToast(texto, "success");
      }
    } catch (e) {
      const texto = e?.message || "No se pudieron guardar los recargos";
      setRecargosMsg({ tipo: "error", texto });
      showToast(texto, "error");
    }
    setSalvandoRecargos(false);
  };

  const leerSaldoMercadoPago = async () => {
    setSalvandoSaldo(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const resp = await fetch("/api/payments/mp/balance", { headers: { "x-session-token": tok || "" } });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.ok || data.available_balance == null) {
        throw new Error(data?.message || "Mercado Pago no deja leer el saldo. Ponlo a mano desde la app.");
      }
      setSaldoStr(String(data.available_balance));
      showToast(`Saldo MP: ${$(data.available_balance)}. Revisa y guarda.`, "info");
    } catch (e) {
      showToast(e?.message || "No se pudo leer Mercado Pago", "error");
    }
    setSalvandoSaldo(false);
  };

  return (
    <div>
      {saldoMp.bajo && (
        <div style={{ background: C.red ? `${C.red}14` : "#fef2f2", border: `1px solid ${C.red || "#dc2626"}40`, borderRadius: 10, padding: "12px 16px", marginBottom: 12 }}>
          <div style={{ color: C.red || "#dc2626", fontSize: 13, fontWeight: 800 }}>Saldo de recargas bajo</div>
          <div style={{ color: C.text, fontSize: 12, marginTop: 4, lineHeight: 1.45 }}>
            Quedan {$(saldoMp.saldo)} en el control de FarmaCapital (mínimo {$(saldoMp.minimo)}). Mercado Pago no avisa: hay que fondear la cuenta o las recargas se apagan.
          </div>
        </div>
      )}
      {esAdmin && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>
          <div style={{ color: C.text, fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Saldo MP para recargas (solo admin)</div>
          <div style={{ color: C.textDim, fontSize: 11, lineHeight: 1.45, marginBottom: 10 }}>
            MP no manda alerta de saldo bajo. Aquí lo tratamos como inventario: pegas lo que ves en la app, y cada recarga lo va descontando. Aviso cuando baje del mínimo.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isNarrow ? "1fr" : "1fr 1fr", gap: 10, marginBottom: 10 }}>
            <div>
              <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>Saldo actual</div>
              <Inp value={saldoStr} onChange={(e) => setSaldoStr(e.target.value)} placeholder="Lo que ves en MP" style={{ width: "100%", boxSizing: "border-box" }} />
            </div>
            <div>
              <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>Avisar si baja de</div>
              <Inp value={minimoStr} onChange={(e) => setMinimoStr(e.target.value)} placeholder="500" style={{ width: "100%", boxSizing: "border-box" }} />
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Btn col={BRAND.secondary} onClick={guardarSaldoAdmin} dis={salvandoSaldo}>Guardar saldo</Btn>
            <Btn ol col={C.textMid} onClick={leerSaldoMercadoPago} dis={salvandoSaldo}>Leer de Mercado Pago</Btn>
          </div>
          {saldoMp.configurado && !saldoMp.bajo && (
            <div style={{ color: C.textDim, fontSize: 11, marginTop: 8 }}>Control actual: {$(saldoMp.saldo)} · aviso en {$(saldoMp.minimo)}</div>
          )}
        </div>
      )}
      {esAdmin && (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>
          <div style={{ color: C.text, fontWeight: 800, fontSize: 13, marginBottom: 6 }}>Recargos de recibos (solo admin)</div>
          <div style={{ color: C.textDim, fontSize: 11, lineHeight: 1.45, marginBottom: 10 }}>
            Esto es lo que se le suma al cliente en CFE, Izzi, Sky, etc. Las recargas de tiempo aire siguen sin recargo. El cambio aplica al siguiente cobro; los tickets ya hechos no se tocan.
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isNarrow ? "1fr 1fr" : "repeat(4, minmax(0, 1fr))", gap: 10, marginBottom: 10 }}>
            {serviciosReciboDe(CATALOGO_SERVICIOS).map((s) => (
              <label key={s.id} style={{ display: "block", minWidth: 0 }}>
                <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>{s.emoji} {s.proveedor}</div>
                <Inp
                  value={recargoDraft[s.id] ?? String(s.comision)}
                  onChange={(e) => setRecargoDraft((prev) => ({ ...prev, [s.id]: e.target.value }))}
                  placeholder={String(s.comision)}
                  style={{ width: "100%", boxSizing: "border-box" }}
                />
              </label>
            ))}
          </div>
          <Btn col={BRAND.secondary} onClick={guardarRecargosAdmin} dis={salvandoRecargos}>{salvandoRecargos ? "Guardando…" : "Guardar recargos"}</Btn>
          {recargosMsg && (
            <div
              role="status"
              style={{
                marginTop: 10,
                fontSize: 12,
                fontWeight: 700,
                lineHeight: 1.45,
                color: recargosMsg.tipo === "success" ? (C.green || "#15803d") : recargosMsg.tipo === "warning" ? (C.amber || "#b45309") : (C.red || "#dc2626"),
              }}
            >
              {recargosMsg.tipo === "success" ? "✅ " : recargosMsg.tipo === "warning" ? "⚠️ " : "❌ "}
              {recargosMsg.texto}
            </div>
          )}
        </div>
      )}
      <div style={{ background: C.blueDim, border: `1px solid ${C.blue}30`, borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>
        <div style={{ color: C.blue, fontSize: 13, fontWeight: 700, lineHeight: 1.5 }}>
          {servicio.categoria === "recarga" ? (
            <><strong>Recargas.</strong> Primero el tiempo aire en la Point. Aquí anotas el monto: <strong>sin recargo</strong>. Cobra en <strong>efectivo</strong>, <strong>tarjeta</strong> o <strong>mixto</strong>: cada parte se cuenta aparte en el corte.</>
          ) : (
            <><strong>Pago de recibos.</strong> Primero el pago en la Point. Aquí pones el monto: el recargo ({$(servicio.comision)}) se suma solo. Cobra en <strong>efectivo</strong>, <strong>tarjeta</strong> o <strong>mixto</strong>.</>
          )}
        </div>
        <div style={{ color: C.textMid, fontSize: 11, marginTop: 8, lineHeight: 1.45 }}>
          {servicio.categoria === "recarga"
            ? "Efectivo entra al cajón. Tarjeta entra al corte de tarjeta, no al efectivo esperado. En mixto, cada pata va a su cubeta. Mercado Pago te acredita aparte el 1% en su app (Actividad)."
            : "El recargo va con el método que eligió el cliente. En mixto, efectivo y tarjeta se parten en el corte. Mercado Pago te acredita aparte el 1% en su app (Actividad)."}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        {[
          ["Operaciones hoy", resumenDia.ops, C.blue],
          ["Cobrado hoy", $(resumenDia.total), C.green],
          ["Utilidad hoy", $(resumenDia.utilidad), C.amber],
        ].map(([lbl, val, col]) => (
          <div key={lbl} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, padding: "10px 16px", minWidth: 120 }}>
            <div style={{ color: col, fontWeight: 900, fontSize: isNarrow ? 18 : 22 }}>{val}</div>
            <div style={{ color: C.textMid, fontSize: 11 }}>{lbl}</div>
          </div>
        ))}
      </div>
      {resumenDia.ops > 0 && (
        <div style={{ color: C.textDim, fontSize: 11, marginTop: -8, marginBottom: 16, lineHeight: 1.4 }}>
          Hoy: efectivo {$(resumenDia.efectivo)} · tarjeta {$(resumenDia.tarjeta)}. Utilidad = recargo {$(resumenDia.comision)} + compensación MP {$(resumenDia.compensacionMp)}. El 1% no está en el cajón.
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: isNarrow ? "1fr" : "1fr 1fr", gap: 16, alignItems: "start" }}>
        <Box style={{ padding: isNarrow ? 14 : 18 }}>
          <div style={{ color: C.text, fontWeight: 800, fontSize: 14, marginBottom: 12 }}>Nuevo pago de servicio</div>

          <div style={{ color: C.textMid, fontSize: 11, fontWeight: 700, marginBottom: 6 }}>SERVICIO</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
            {catalogo.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSelId(s.id);
                  setConfirmacion("");
                  setNumeroBloqueado(false);
                }}
                style={{
                  padding: "6px 10px",
                  borderRadius: 8,
                  cursor: "pointer",
                  fontSize: 11,
                  fontWeight: 700,
                  border: `1px solid ${selId === s.id ? BRAND.secondary : C.border}`,
                  background: selId === s.id ? `${BRAND.secondary}18` : C.bg,
                  color: selId === s.id ? BRAND.secondary : C.textMid,
                }}
              >
                {s.emoji} {s.proveedor}{s.comision > 0 ? ` +${$(s.comision)}` : " sin recargo"}
              </button>
            ))}
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>
              {pideDobleNumero ? "Teléfono (primera vez)" : "Referencia / teléfono / número de servicio"}
            </div>
            <Inp
              value={pideDobleNumero && numeroBloqueado ? "••••••••••" : referencia}
              onChange={(e) => alCambiarNumero(e.target.value)}
              placeholder="Ej. 5512345678, número de servicio CFE..."
              readOnly={pideDobleNumero && numeroBloqueado}
              inputMode={pideDobleNumero ? "numeric" : undefined}
              autoComplete="off"
              style={{ width: "100%", boxSizing: "border-box", background: pideDobleNumero && numeroBloqueado ? "#f1f5f9" : "#ffffff" }}
            />
            <div style={{ color: C.textDim, fontSize: 11, marginTop: 4, lineHeight: 1.4 }}>
              {pideDobleNumero
                ? "Al completar 10 dígitos el número se bloquea y se oculta. El cliente lo ve en su pantalla; hay que pedírselo otra vez. Si no coincide, no se cobra."
                : "El cliente ve este número en la pantalla del mostrador para confirmarlo."}
            </div>
            {pideDobleNumero && numeroBloqueado ? (
              <button type="button" onClick={corregirNumero} style={{ marginTop: 6, border: "none", background: "none", color: BRAND.secondary, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}>
                Corregir número
              </button>
            ) : null}
          </div>

          {pideDobleNumero && numeroBloqueado ? (
            <div style={{ marginBottom: 12 }}>
              <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>Confirma el teléfono (segunda vez) *</div>
              <Inp
                value={confirmacion}
                onChange={(e) => setConfirmacion(e.target.value)}
                onPaste={(e) => e.preventDefault()}
                placeholder="Escríbelo otra vez"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                invalid={numerosNoCoinciden}
                style={{ width: "100%", boxSizing: "border-box" }}
              />
              <div style={{ marginTop: 4, fontSize: 11, fontWeight: 700, lineHeight: 1.4, color: numeroConfirmado ? (C.green || "#15803d") : numerosNoCoinciden ? (C.red || "#dc2626") : C.textDim }}>
                {numeroConfirmado
                  ? "Los números coinciden."
                  : numerosNoCoinciden
                    ? "No coinciden. Pide el número otra vez."
                    : "No se puede pegar: hay que teclearlo de nuevo."}
              </div>
            </div>
          ) : null}

          <div style={{ marginBottom: 12 }}>
            <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>Monto de la recarga *</div>
            <Inp value={montoStr} onChange={(e) => setMontoStr(e.target.value)} placeholder="100" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>

          <div style={{ background: C.bg, borderRadius: 8, padding: "10px 12px", marginBottom: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ color: C.textMid, fontSize: 12 }}>Recarga</span>
              <span style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>{Number.isFinite(monto) && monto > 0 ? $(monto) : "—"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ color: C.textMid, fontSize: 12 }}>
                {servicio.categoria === "recarga" ? "Recargo farmacia" : `Recargo ${servicio.proveedor} (automático)`}
              </span>
              <span style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>{comision > 0 ? `+${$(comision)}` : "Sin recargo"}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ color: C.textMid, fontSize: 12 }}>Total a cobrar</span>
              <span style={{ color: C.green, fontWeight: 900, fontSize: 20 }}>{$(total)}</span>
            </div>
            {Number.isFinite(monto) && monto > 0 && (
              <div style={{ color: C.textDim, fontSize: 11, marginTop: 8, lineHeight: 1.45 }}>
                El cliente deja {$(total)}. Mercado Pago te acredita aparte {$(compensacionMp)} (1%) en su app. Utilidad {$(utilidad)}.
              </div>
            )}
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>Notas (opcional)</div>
            <Inp value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Ej. recarga $100 Telcel" style={{ width: "100%", boxSizing: "border-box" }} />
          </div>

          <label style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer", marginBottom: 16, padding: "10px 12px", borderRadius: 8, border: `1px solid ${liquidado ? C.green : C.border}`, background: liquidado ? C.greenDim : C.bg }}>
            <input type="checkbox" checked={liquidado} onChange={(e) => setLiquidado(e.target.checked)} style={{ marginTop: 3 }} />
            <span style={{ color: C.text, fontSize: 12, lineHeight: 1.45 }}>
              Confirmo que <strong>ya pagué</strong> esta recarga / servicio (saldo de Mercado Pago o Smart Launcher → {servicio.proveedor}).
            </span>
          </label>

          <div style={{ color: C.textMid, fontSize: 11, fontWeight: 700, marginBottom: 6 }}>CÓMO PAGÓ EL CLIENTE</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: metodoSel === "mixto" ? 10 : 0 }}>
            {[
              ["efectivo", "💵 Efectivo", C.green],
              ["tarjeta", "💳 Tarjeta", C.blue],
              ["mixto", "💵💳 Mixto", BRAND.secondary],
            ].map(([v, l, col]) => (
              <button
                key={v}
                type="button"
                onClick={() => { setMetodoSel(v); if (v !== "mixto") setMixtoEfectivoStr(""); }}
                style={{
                  padding: "8px 14px",
                  borderRadius: 20,
                  border: `1px solid ${metodoSel === v ? col : C.border}`,
                  background: metodoSel === v ? `${col}18` : "#fff",
                  color: metodoSel === v ? col : C.textMid,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {l}
              </button>
            ))}
          </div>
          {metodoSel === "mixto" && (
            <div style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 12px", marginBottom: 12 }}>
              <div style={{ color: C.textDim, fontSize: 10, letterSpacing: 1.2, textTransform: "uppercase", marginBottom: 8 }}>Pago mixto</div>
              <div style={{ color: C.textMid, fontSize: 11, marginBottom: 4 }}>¿Cuánto va en efectivo?</div>
              <Inp
                value={mixtoEfectivoStr}
                onChange={(e) => setMixtoEfectivoStr(e.target.value)}
                placeholder={total > 0 ? `Ej. ${(total / 2).toFixed(2)}` : "0.00"}
                style={{ width: "100%", boxSizing: "border-box", marginBottom: 8 }}
              />
              {mixtoParts?.ok ? (
                <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                  <span style={{ color: C.textMid, fontSize: 12 }}>En efectivo <strong style={{ color: C.text }}>{$(mixtoParts.efectivo)}</strong></span>
                  <span style={{ color: C.textMid, fontSize: 12 }}>En tarjeta <strong style={{ color: C.blue }}>{$(mixtoParts.tarjeta)}</strong></span>
                </div>
              ) : mixtoEfectivoStr.trim() !== "" ? (
                <div style={{ color: C.red, fontSize: 11, fontWeight: 700 }}>{mensajeErrorMixto(mixtoParts?.reason, total, $)}</div>
              ) : (
                <div style={{ color: C.textDim, fontSize: 11 }}>Indica la parte en efectivo. El resto se cobra en la terminal BBVA.</div>
              )}
            </div>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {metodoSel === "efectivo" && (
              <Btn col={C.green} onClick={cobrarEfectivo} dis={guardando || !numeroConfirmado}>
                Registrar efectivo
              </Btn>
            )}
            {metodoSel === "tarjeta" && (
              <Btn col={C.blue} onClick={cobrarTarjeta} dis={guardando || !numeroConfirmado}>
                Registrar tarjeta
              </Btn>
            )}
            {metodoSel === "mixto" && (
              <Btn col={BRAND.secondary} onClick={cobrarMixto} dis={guardando || !mixtoParts?.ok || !numeroConfirmado}>
                Registrar mixto
              </Btn>
            )}
            {typeof onCobrarBbva === "function" && (metodoSel === "tarjeta" || metodoSel === "mixto") && (
              <Btn col="#1a237e" onClick={cobrarTarjetaBbva} dis={guardando || !numeroConfirmado || (metodoSel === "mixto" && !mixtoParts?.ok)}>
                {metodoSel === "mixto" && mixtoParts?.ok
                  ? `Cobrar ${$(mixtoParts.tarjeta)} en terminal BBVA`
                  : "Cobrar en terminal BBVA"}
              </Btn>
            )}
            {typeof onCobrarPoint === "function" && (metodoSel === "tarjeta" || metodoSel === "mixto") && (
              <Btn ol col={BRAND.secondary} onClick={cobrarTarjetaPoint} dis={guardando || !numeroConfirmado || (metodoSel === "mixto" && !mixtoParts?.ok)}>
                {metodoSel === "mixto" && mixtoParts?.ok
                  ? `Cobrar tarjeta ${$(mixtoParts.tarjeta)} en Point`
                  : "Cobrar en Point"}
              </Btn>
            )}
          </div>
          <div style={{ color: C.textDim, fontSize: 11, marginTop: 8, lineHeight: 1.4 }}>
            Efectivo suma al cajón. La parte de tarjeta (terminal BBVA o Point) suma al corte de tarjeta. Mixto parte cada monto: el efectivo al cajón y el resto a la terminal.
          </div>
        </Box>

        <Box style={{ padding: isNarrow ? 14 : 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ color: C.text, fontWeight: 800, fontSize: 14 }}>Operaciones de hoy</div>
            <Btn sm ol col={C.textMid} onClick={fetchHistorial} dis={loadHist}>
              ↻
            </Btn>
          </div>
          {!historialHoy.length ? (
            <div style={{ color: C.textMid, padding: 20, textAlign: "center", fontSize: 12 }}>Sin operaciones hoy</div>
          ) : (
            historialHoy.map((row) => (
              <div key={row.id} style={{ borderBottom: `1px solid ${C.border}`, padding: "10px 0" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ color: C.text, fontWeight: 700, fontSize: 13 }}>{row.proveedor}</div>
                    <div style={{ color: C.textDim, fontSize: 10 }}>{row.folio}{row.referencia ? ` · ${row.referencia}` : ""}</div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ color: C.green, fontWeight: 800 }}>{$(row.total_cobrado)}</div>
                    <div style={{ color: C.textDim, fontSize: 10 }}>
                      recargo {$(row.comision)} · MP {$(compensacionMpDeFila(row))}
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  <Tag col={row.metodo_pago === "tarjeta" ? C.blue : row.metodo_pago === "mixto" ? BRAND.secondary : C.amber} sm>
                    {row.metodo_pago === "mixto"
                      ? `Mixto · Ef ${$(partesPagoServicio(row).efectivo)} + Tar ${$(partesPagoServicio(row).tarjeta)}`
                      : labelMetodoServicio(row.metodo_pago)}
                  </Tag>
                  {row.liquidado_point && <Tag col={C.green} sm>Liquidado Point</Tag>}
                  <Btn sm ol col={C.textMid} onClick={() => printServicioTicket(row, config)}>
                    Imprimir
                  </Btn>
                </div>
              </div>
            ))
          )}
        </Box>
      </div>
    </div>
  );
}
