// Badges contextuales del sidebar: cuenta pendientes por módulo.
// Una sola llamada agrupa todas las queries en paralelo; se refresca cada 60s
// y también on-demand cuando el usuario cambia de módulo (para que el badge
// baje al instante cuando resuelve algo).
import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../supabase";
import { countPedidosTiendaPendientesHead } from "../utils/pedidosTiendaWeb";
import { addDaysISO, hoyISOMexico } from "../lib/fecha";
import { EVENTO_RECIBIR_ACTUALIZADO, contarTicketsRecibirPendientes } from "../lib/recibirBadge";

const REFRESH_MS = 60 * 1000;

// `incluirRecibir`: el perfil ve el módulo Recibir. Si no (p. ej. doctora), no se consulta.
export default function useSidebarBadges(currentPage, { incluirRecibir = false } = {}) {
  const [counts, setCounts] = useState({});
  const [critical, setCritical] = useState({});
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);
  const recibirRef = useRef(Boolean(incluirRecibir));
  recibirRef.current = Boolean(incluirRecibir);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const hoyISO = hoyISOMexico();
    const limite30 = addDaysISO(hoyISO, 30);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const cofeprisRpc = tok
        ? supabase.rpc("admin_alertas_cofepris_ventana", {
            p_session_token: tok,
            p_limite: limite30,
            p_hoy: hoyISO,
          })
        : Promise.resolve({ data: null, error: null });

      const cortesRpc = tok
        ? supabase.rpc("empleado_contar_cortes_con_diferencia", { p_session_token: tok })
        : Promise.resolve({ data: 0, error: null });

      const stockRpc = tok
        ? supabase.rpc("empleado_contar_productos_bajo_stock", { p_session_token: tok })
        : Promise.resolve({ data: 0, error: null });

      const ajustesRpc = tok
        ? supabase.rpc("admin_contar_ajustes_stock", { p_session_token: tok })
        : Promise.resolve({ data: 0, error: null });

      const mostradorRpc = tok
        ? supabase.rpc("empleado_contar_solicitudes_mostrador_abiertas", { p_session_token: tok })
        : Promise.resolve({ data: 0, error: null });

      // Mismo RPC que lista la cola dentro de Recibir: cualquier perfil con sesión.
      const recibirRpc = tok && recibirRef.current
        ? supabase.rpc("recepcion_listar_abiertas", { p_session_token: tok })
        : Promise.resolve({ data: [], error: null });

      const [
        stockRes,
        ajustesRes,
        cortesRes,
        mostradorRes,
        recibirRes,
        { count: onlinePend, error: errOnline },
        { data: cofeprisVentana, error: errCof },
      ] = await Promise.all([
        stockRpc,
        ajustesRpc,
        cortesRpc,
        mostradorRpc,
        recibirRpc,
        countPedidosTiendaPendientesHead(supabase, tok),
        cofeprisRpc,
      ]);
      const bajoStock = Number(stockRes?.data);
      const errBajo = stockRes?.error;
      const ajustesPend = ajustesRes?.error ? 0 : Number(ajustesRes?.data) || 0;
      const cortesDif = Number(cortesRes?.data);
      const errCortes = cortesRes?.error;
      const mostradorAbiertas = Number(mostradorRes?.data);
      const errMostrador = mostradorRes?.error;
      if (errBajo) console.warn("[Badges] bajo stock:", errBajo.message);
      if (errCortes) console.warn("[Badges] cortes con diferencia:", errCortes.message);
      if (errMostrador) console.warn("[Badges] lo que buscan:", errMostrador.message);
      const errRecibir = recibirRes?.error;
      if (errRecibir) console.warn("[Badges] recibir:", errRecibir.message);
      if (errOnline) console.warn("[Badges] pedidos online:", errOnline.message);
      if (errCof) console.warn("[Badges] alertas cofepris:", errCof.message);

      const cofeprisCount = Number(cofeprisVentana?.total_ventana) || 0;
      const cofeprisVencidas = Number(cofeprisVentana?.vencidas) || 0;

      // El badge de inv consolidó Reabasto y Lotes PEPS en tabs. Solo mostramos
      // el crítico (bajo stock) en el sidebar — por caducar sigue visible en la
      // tab Lotes y en "Lo que necesitas hacer hoy" del dashboard.
      const pend = onlinePend ?? 0;
      const recibirPend = errRecibir ? 0 : contarTicketsRecibirPendientes(recibirRes?.data);
      const nextCounts = {
        pos:  pend,
        ped_online: pend,
        ped_mostrador: Number.isFinite(mostradorAbiertas) ? mostradorAbiertas : 0,
        recibir: recibirPend,
        inv:  (Number.isFinite(bajoStock) ? bajoStock : 0) + ajustesPend,
        caja: Number.isFinite(cortesDif) ? cortesDif : 0,
        cof:  cofeprisCount,
      };
      const nextCritical = {
        pos: pend > 0,
        ped_online: pend > 0,
        ped_mostrador: (Number.isFinite(mostradorAbiertas) ? mostradorAbiertas : 0) > 0,
        recibir: recibirPend > 0,
        inv:  (Number.isFinite(bajoStock) ? bajoStock : 0) > 0 || ajustesPend > 0,
        caja: (Number.isFinite(cortesDif) ? cortesDif : 0) > 0,
        cof:  cofeprisVencidas > 0,
      };
      setCounts(nextCounts);
      setCritical(nextCritical);
    } catch (e) {
      console.warn("[Badges] fetchAll error:", e?.message || e);
    } finally {
      setLoading(false);
    }
  }, []);

  // Primer fetch + refresco periódico.
  useEffect(() => {
    fetchAll();
    timerRef.current = setInterval(fetchAll, REFRESH_MS);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [fetchAll]);

  // Recibir avisa cuando recarga su lista; al volver a la pestaña (tablet que
  // se queda abierta) también se relee, para que un ticket nuevo salga sin esperar.
  useEffect(() => {
    const alAvisar = () => { fetchAll(); };
    const alVolver = () => { if (document.visibilityState === "visible") fetchAll(); };
    window.addEventListener(EVENTO_RECIBIR_ACTUALIZADO, alAvisar);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.removeEventListener(EVENTO_RECIBIR_ACTUALIZADO, alAvisar);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [fetchAll]);

  // Si el permiso de Recibir cambia (login / perfil), releer ya.
  const recibirPrevRef = useRef(Boolean(incluirRecibir));
  useEffect(() => {
    if (recibirPrevRef.current === Boolean(incluirRecibir)) return;
    recibirPrevRef.current = Boolean(incluirRecibir);
    fetchAll();
  }, [incluirRecibir, fetchAll]);

  // Al cambiar de módulo, refrescar con un pequeño delay (permite que la escritura
  // del módulo anterior concluya antes de releer).
  useEffect(() => {
    if (currentPage === undefined) return;
    const t = setTimeout(fetchAll, 600);
    return () => clearTimeout(t);
  }, [currentPage, fetchAll]);

  return { counts, critical, loading, refresh: fetchAll };
}
