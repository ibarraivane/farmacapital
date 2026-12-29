import { useState, useEffect, useCallback } from "react";
import { ClipboardList, FileText, ListChecks, Pill, ShieldCheck, TriangleAlert } from "lucide-react";
import { C_LIGHT } from "./constants";
import { SegmentedNav } from "./components/SegmentedNav";
import { PageHero } from "./components/AdminChrome";
import { supabase } from "./supabase";
import { productMatchesSearchQuery } from "./utils/fuzzySearch";
import { fixLegacyFarmaxBrand } from "./utils/brandText";
import { showToast } from "./ui";
import { hoyISOMexico } from "./lib/fecha";
import { TEXTO_PNO } from "./lib/cofeprisProcedimientos";

const BRAND = { primary:"#0D1B2A", secondary:"#1E3ABA", gradient:"linear-gradient(135deg,#0D1B2A,#1E3ABA)" };

const fmtDate  = (s) => s ? new Date(s).toLocaleDateString("es-MX",{day:"2-digit",month:"short",year:"numeric"}) : "Sin fecha";
const mkInputStyle = (C) => ({ width:"100%", padding:"8px 11px", borderRadius:7, border:`1px solid ${C.border}`, background:C.bg, color:C.text, fontSize:12, outline:"none", boxSizing:"border-box" });
const mkBtnPrimary = (C) => ({ padding:"9px 18px", borderRadius:8, border:"none", cursor:"pointer", background:BRAND.gradient, color:"#fff", fontWeight:700, fontSize:12 });
const mkBtnSecondary = (C) => ({ padding:"8px 14px", borderRadius:8, cursor:"pointer", fontWeight:700, fontSize:12, border:`1px solid ${C.border}`, background:"transparent", color:C.textMid });
const mkBtnSmBlue  = (C) => ({ padding:"5px 12px", borderRadius:6, cursor:"pointer", background:C.blueDim, color:C.blue, fontWeight:700, fontSize:11, border:`1px solid ${C.blue}30` });

const ALERTAS_DEFAULT = [
  { nombre:"Aviso de funcionamiento COFEPRIS", descripcion:"Aviso de funcionamiento farmacia" },
  { nombre:"Licencia sanitaria", descripcion:"Licencia sanitaria del establecimiento" },
  { nombre:"Responsable sanitario - Q.F.B. Luis Ángel Palillero Ventura", descripcion:"Registrado en el aviso de funcionamiento" },
  { nombre:"Registro de marca FarmaCapital (IMPI)", descripcion:"IMPI - clase 44" },
  { nombre:"Alta SAT / RFC", descripcion:"Régimen fiscal activo" },
];

const diasRestantes = (fecha) => {
  if (!fecha) return null;
  return Math.ceil((new Date(fecha) - new Date()) / (1000*60*60*24));
};
const semaforoCol = (dias, C) => {
  if (dias===null) return C.textDim;
  if (dias<0)  return C.red;
  if (dias<30) return C.red;
  if (dias<60) return C.amber;
  return C.green;
};
const getRangoFecha = (f) => {
  const h=new Date(),y=h.getFullYear(),m=h.getMonth(),d=h.getDate();
  if (f==="hoy")    return { desde:new Date(y,m,d,0,0,0).toISOString(),  hasta:new Date(y,m,d,23,59,59).toISOString() };
  if (f==="semana") { const l=new Date(h);l.setDate(d-h.getDay());l.setHours(0,0,0);return{desde:l.toISOString(),hasta:h.toISOString()}; }
  if (f==="mes")    return { desde:new Date(y,m,1).toISOString(), hasta:h.toISOString() };
  return null;
};
const exportarCSV = (rows, cols, filename) => {
  const csv=[cols.map(c=>c.label),...rows.map(r=>cols.map(c=>`"${(r[c.key]||"").toString().replace(/"/g,'""')}`))].map(r=>r.join(",")).join("\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
  a.download=filename; a.click();
};

function AlertasLegales() {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnSmBlue = mkBtnSmBlue(C);
  const [alertas,   setAlertas]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [editId,    setEditId]    = useState(null);
  const [editFecha, setEditFecha] = useState("");
  const [saving,    setSaving]    = useState(false);

  const fetchAlertas = useCallback(async () => {
    setLoading(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) {
      setAlertas([]);
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.rpc("admin_listar_alertas_legales", {
      p_session_token: tok,
    });
    let rows = Array.isArray(data) ? data : [];
    if (!error) {
      if (rows.some((r) => /\bfarmax\b/i.test(r.nombre || ""))) {
        await supabase.rpc("admin_corregir_marca_alertas_legales", { p_session_token: tok });
        const { data: dFix } = await supabase.rpc("admin_listar_alertas_legales", { p_session_token: tok });
        rows = Array.isArray(dFix) ? dFix : rows;
      }
      if (rows.length === 0) {
        await supabase.rpc("admin_seed_alertas_legales", {
          p_session_token: tok,
          p_items: ALERTAS_DEFAULT,
        });
        const { data: d2 } = await supabase.rpc("admin_listar_alertas_legales", {
          p_session_token: tok,
        });
        rows = Array.isArray(d2) ? d2 : [];
      }
      setAlertas(rows);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAlertas(); }, [fetchAlertas]);

  const actualizarFecha = async (id) => {
    if (!editFecha) return;
    setSaving(true);
    try {
      const tok = sessionStorage.getItem("farmacapital_session_token");
      await supabase.rpc("admin_actualizar_alerta_legal", {
        p_session_token:     tok,
        p_id:                id,
        p_fecha_vencimiento: editFecha,
      });
      setEditId(null); setEditFecha(""); fetchAlertas();
    } catch (e) {
      showToast(e?.message || "Se cayó la conexión. Intenta de nuevo.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div style={{color:C.textMid,textAlign:"center",padding:40}}>Cargando…</div>;

  return (
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,300px),1fr))",gap:16}}>
      {alertas.map(a=>{
        const dias=diasRestantes(a.fecha_vencimiento);
        const col=semaforoCol(dias, C, C);
        const isEdit=editId===a.id;
        return (
          <div key={a.id} style={{background:C.card,border:`1px solid ${dias!==null&&dias<30?col+"60":C.border}`,borderRadius:12,padding:20,position:"relative"}}>
            <div style={{position:"absolute",top:16,right:16,width:14,height:14,borderRadius:"50%",background:col,boxShadow:`0 0 8px ${col}80`}}/>
            <div style={{color:C.text,fontWeight:800,fontSize:13,marginBottom:4,paddingRight:24}}>{fixLegacyFarmaxBrand(a.nombre)}</div>
            {a.descripcion&&<div style={{color:C.textMid,fontSize:11,marginBottom:12}}>{fixLegacyFarmaxBrand(a.descripcion)}</div>}
            <div style={{display:"flex",gap:16,marginBottom:12}}>
              <div>
                <div style={{color:C.textDim,fontSize:10,fontWeight:700}}>VENCIMIENTO</div>
                <div style={{color:C.text,fontWeight:700,fontSize:12}}>{fmtDate(a.fecha_vencimiento)}</div>
              </div>
              <div>
                <div style={{color:C.textDim,fontSize:10,fontWeight:700}}>DÍAS</div>
                <div style={{color:col,fontWeight:800,fontSize:12}}>
                  {dias===null?"Sin fecha":dias<0?"⚠ Vencido":dias===0?"Hoy":dias+" días"}
                </div>
              </div>
            </div>
            {!isEdit
              ? <button onClick={()=>{setEditId(a.id);setEditFecha(a.fecha_vencimiento||"");}} style={btnSmBlue}>📅 Actualizar fecha</button>
              : <div style={{display:"flex",gap:8,alignItems:"center"}}>
                  <input type="date" value={editFecha} onChange={e=>setEditFecha(e.target.value)} style={{...inputStyle,flex:1}}/>
                  <button onClick={()=>actualizarFecha(a.id)} disabled={saving} style={{...btnPrimary,padding:"7px 14px"}}>{saving?"…":"✓"}</button>
                  <button onClick={()=>setEditId(null)} style={{...btnSecondary,padding:"7px 12px"}}>✕</button>
                </div>
            }
          </div>
        );
      })}
    </div>
  );
}

const fmtDiaHora = (s) => s
  ? new Date(s).toLocaleString("es-MX", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" })
  : "—";
/** Fechas sin hora (YYYY-MM-DD): se arman a mano para que no se recorran un día. */
const fmtDia = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
};
const folioVenta = (id) => id ? `VTA-${String(id).padStart(8,"0")}` : "—";

const TEXTOS_VENTAS = {
  antibiotico: {
    archivo: "antibioticos",
    aviso: "Todas las ventas de antibióticos, tomadas de la caja, incluidas cremas y gotas. La lista se arma por sustancia activa; el responsable sanitario confirma los casos dudosos.",
    vacio: "Sin ventas de antibióticos en este periodo",
  },
  controlado: {
    archivo: "controlados",
    aviso: "Solo productos marcados como controlados. Para venderlos se necesita Licencia Sanitaria.",
    vacio: "Sin ventas de controlados en este periodo",
  },
};

function Dato({ label, children, C }) {
  return (
    <div style={{minWidth:0}}>
      <div style={{color:C.textMid,fontSize:10,fontWeight:700}}>{label}</div>
      <div style={{color:C.text,fontSize:12,overflowWrap:"anywhere"}}>{children || "—"}</div>
    </div>
  );
}

/** Ventas reales de antibióticos o controlados, con la receta registrada si la hay. */
function VentasReguladas({ tipo }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const btnSecondary = mkBtnSecondary(C);
  const textos = TEXTOS_VENTAS[tipo];
  const [ventas, setVentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [filtroFecha, setFiltroFecha] = useState("todos");
  const [soloFaltan, setSoloFaltan] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data, error: err } = await supabase.rpc("admin_cofepris_ventas", {
        p_session_token: sessionStorage.getItem("farmacapital_session_token"),
        p_tipo: tipo,
        p_limite: 2000,
      });
      if (err) throw err;
      setVentas(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || "No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }, [tipo]);

  useEffect(() => { cargar(); }, [cargar]);

  const rango = getRangoFecha(filtroFecha);
  const enPeriodo = ventas.filter((v) => {
    if (!rango) return true;
    const t = new Date(v.created_at).getTime();
    return t >= new Date(rango.desde).getTime() && t <= new Date(rango.hasta).getTime();
  });
  const faltan = enPeriodo.filter((v) => !v.con_receta).length;
  const filtradas = enPeriodo.filter((v) =>
    (!soloFaltan || !v.con_receta) &&
    (!busqueda.trim() || productMatchesSearchQuery(v, busqueda, [(x) => x.medicamento, (x) => x.paciente]))
  );

  const exportar = () => exportarCSV(
    filtradas.map((v) => ({
      ...v,
      fecha_venta: fmtDiaHora(v.created_at),
      folio: folioVenta(v.pedido_id),
      adquisicion: fmtDia(v.fecha_adquisicion),
      cad: fmtDia(v.caducidad),
      estado: v.con_receta ? "Con receta" : "Sin receta registrada",
    })),
    [
      {key:"fecha_venta",label:"Fecha de venta"},{key:"folio",label:"Venta"},
      {key:"medicamento",label:"Medicamento"},{key:"presentacion",label:"Presentación"},
      {key:"cantidad",label:"Cantidad"},{key:"lote",label:"Lote"},{key:"cad",label:"Caducidad"},
      {key:"adquisicion",label:"Fecha de adquisición"},{key:"estado",label:"Receta"},
      {key:"receta",label:"Folio de receta"},{key:"medico",label:"Médico"},
      {key:"cedula_medico",label:"Cédula"},{key:"paciente",label:"Paciente"},
    ],
    `${textos.archivo}_${hoyISOMexico()}.csv`
  );

  if (loading) return <div style={{color:C.textMid,textAlign:"center",padding:40}}>Cargando…</div>;
  if (error) return (
    <div role="alert" style={{color:C.red,textAlign:"center",padding:40,fontSize:13}}>
      {error} <button onClick={cargar} style={{...btnSecondary,marginLeft:8}}>Reintentar</button>
    </div>
  );

  return (
    <div>
      <div style={{color:C.textMid,fontSize:12,lineHeight:1.45,marginBottom:14}}>{textos.aviso}</div>
      <div style={{display:"flex",gap:12,marginBottom:14,flexWrap:"wrap"}}>
        {[["Ventas",enPeriodo.length,C.text],["Con receta",enPeriodo.length-faltan,C.green],["Sin receta registrada",faltan,faltan?C.red:C.text]].map(([l,n,col])=>(
          <div key={l} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 14px",flex:"1 1 90px"}}>
            <div style={{color:col,fontWeight:800,fontSize:20}}>{n}</div>
            <div style={{color:C.textMid,fontSize:11}}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{display:"flex",gap:10,marginBottom:14,flexWrap:"wrap",alignItems:"center"}}>
        <input aria-label="Buscar medicamento o paciente" className="farmacapital-field-input" placeholder="Medicamento o paciente…" value={busqueda} onChange={e=>setBusqueda(e.target.value)} style={{...inputStyle,background:"#ffffff",colorScheme:"light",maxWidth:220}}/>
        <select aria-label="Periodo" className="farmacapital-field-input farmacapital-field-select" value={filtroFecha} onChange={e=>setFiltroFecha(e.target.value)} style={{...inputStyle,background:"#ffffff",colorScheme:"light",maxWidth:160}}>
          <option value="todos">Todo el tiempo</option>
          <option value="hoy">Hoy</option>
          <option value="semana">Esta semana</option>
          <option value="mes">Este mes</option>
        </select>
        <label style={{display:"flex",gap:8,alignItems:"center",color:C.text,fontSize:12,minHeight:36}}>
          <input type="checkbox" checked={soloFaltan} onChange={e=>setSoloFaltan(e.target.checked)}/> Solo sin receta
        </label>
        <button onClick={exportar} disabled={!filtradas.length} style={{...btnSecondary,marginLeft:"auto"}}>Exportar CSV</button>
      </div>
      {filtradas.length===0
        ? <div style={{color:C.textMid,textAlign:"center",padding:32,fontSize:13}}>{busqueda||soloFaltan?"Sin resultados":textos.vacio}</div>
        : <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(min(100%,320px),1fr))",gap:12}}>
            {filtradas.map((v)=>(
              <article key={v.id} style={{background:"#ffffff",border:`1px solid ${C.border}`,borderRadius:12,padding:14}}>
                <div style={{display:"flex",justifyContent:"space-between",gap:10,alignItems:"flex-start",marginBottom:10}}>
                  <strong style={{color:C.text,fontSize:14,overflowWrap:"anywhere"}}>{v.medicamento}</strong>
                  <span style={{flexShrink:0,fontSize:10,fontWeight:700,color:v.con_receta?C.green:C.red,border:`1px solid ${v.con_receta?C.green:C.red}`,borderRadius:20,padding:"2px 8px"}}>
                    {v.con_receta?"Con receta":"Sin receta"}
                  </span>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"8px 12px"}}>
                  <Dato C={C} label="Fecha de venta">{fmtDiaHora(v.created_at)}</Dato>
                  <Dato C={C} label="Venta">{folioVenta(v.pedido_id)}</Dato>
                  <Dato C={C} label="Cantidad">{v.cantidad}</Dato>
                  <Dato C={C} label="Lote">{v.lote}</Dato>
                  <Dato C={C} label="Caducidad">{fmtDia(v.caducidad)}</Dato>
                  <Dato C={C} label="Adquisición">{fmtDia(v.fecha_adquisicion)}</Dato>
                  {v.con_receta && <>
                    <Dato C={C} label="Médico">{v.medico}</Dato>
                    <Dato C={C} label="Cédula">{v.cedula_medico}</Dato>
                    <Dato C={C} label="Paciente">{v.paciente}</Dato>
                    <Dato C={C} label="Folio de receta">{v.receta}</Dato>
                  </>}
                </div>
              </article>
            ))}
          </div>}
    </div>
  );
}

/** Lista de pendientes para cumplir: la ruta de trámites o los procedimientos. */
function Pendientes({ procedimientos = false }) {
  const C = C_LIGHT;
  const btnSecondary = mkBtnSecondary(C);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data, error: err } = await supabase.rpc("admin_cofepris_pendientes", {
        p_session_token: sessionStorage.getItem("farmacapital_session_token"),
      });
      if (err) throw err;
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e?.message || "No se pudo cargar la lista.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const marcar = async (item) => {
    setGuardando(item.id);
    try {
      const { error: err } = await supabase.rpc("admin_cofepris_marcar_pendiente", {
        p_session_token: sessionStorage.getItem("farmacapital_session_token"),
        p_id: item.id,
        p_hecho: !item.hecho,
      });
      if (err) throw err;
      setItems((prev) => prev.map((x) => x.id === item.id
        ? { ...x, hecho: !item.hecho, hecho_at: item.hecho ? null : new Date().toISOString() }
        : x));
    } catch (e) {
      showToast(e?.message || "No se guardó. Intenta de nuevo.", "error");
    } finally {
      setGuardando(null);
    }
  };

  if (loading) return <div style={{color:C.textMid,textAlign:"center",padding:40}}>Cargando…</div>;
  if (error) return (
    <div role="alert" style={{color:C.red,textAlign:"center",padding:40,fontSize:13}}>
      {error} <button onClick={cargar} style={{...btnSecondary,marginLeft:8}}>Reintentar</button>
    </div>
  );

  const visibles = items.filter((x) => Boolean(TEXTO_PNO[x.titulo]) === procedimientos);
  const grupos = [...new Set(visibles.map((x) => x.grupo))];
  const hechos = visibles.filter((x) => x.hecho).length;

  return (
    <div style={{maxWidth:760}}>
      <div style={{color:C.textMid,fontSize:12,lineHeight:1.45,marginBottom:10}}>
        {procedimientos
          ? "Borradores. Marca cada uno solo cuando el responsable sanitario lo haya revisado y firmado. RS significa responsable sanitario."
          : "Lo que falta para estar en regla y poder vender controlados."}
      </div>
      <div style={{color:C.text,fontSize:13,fontWeight:700,marginBottom:16}}>
        {hechos} de {visibles.length} {procedimientos?"firmados":"listos"}
      </div>
      {grupos.map((g)=>(
        <section key={g} style={{marginBottom:20}}>
          {!procedimientos && <h2 style={{color:C.text,fontSize:14,fontWeight:800,margin:"0 0 8px"}}>{g}</h2>}
          <div style={{background:"#ffffff",border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
            {visibles.filter((x)=>x.grupo===g).map((x,i)=>(
              <div key={x.id} style={{padding:"12px 14px",borderTop:i?`1px solid ${C.border}`:"none"}}>
                <label style={{display:"flex",gap:12,alignItems:"flex-start",cursor:"pointer"}}>
                  <input type="checkbox" checked={x.hecho} disabled={guardando===x.id} onChange={()=>marcar(x)} style={{width:20,height:20,flexShrink:0,margin:0}}/>
                  <span style={{fontSize:13,lineHeight:1.45,color:x.hecho?C.textMid:C.text}}>
                    {x.titulo}
                    {x.hecho&&x.hecho_at&&<span style={{display:"block",fontSize:11,color:C.green}}>{procedimientos?"Firmado":"Listo"} el {fmtDate(x.hecho_at)}</span>}
                  </span>
                </label>
                {TEXTO_PNO[x.titulo]&&(
                  <details style={{margin:"8px 0 0 32px"}}>
                    <summary style={{color:C.blue,fontSize:12,fontWeight:700,cursor:"pointer",padding:"4px 0"}}>Ver procedimiento</summary>
                    <div style={{whiteSpace:"pre-line",color:C.text,fontSize:13,lineHeight:1.55,paddingTop:6}}>{TEXTO_PNO[x.titulo]}</div>
                  </details>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function COFEPRISModule() {
  const C = C_LIGHT;
  const [tab, setTab] = useState("pendientes");
  return (
    <div style={{padding:24,background:C.bg,minHeight:"100dvh",fontFamily:"var(--fc-body)"}}>
      <div style={{marginBottom:20}}>
        <PageHero Icon={ShieldCheck}>COFEPRIS</PageHero>
      </div>
      <div style={{ marginBottom: 24 }}>
        <SegmentedNav
          size="md"
          activation="auto"
          ariaLabel="Secciones de COFEPRIS"
          value={tab}
          onChange={setTab}
          items={[
            { id: "pendientes", label: "Pendientes", Icon: ListChecks },
            { id: "alertas", label: "Documentos", Icon: TriangleAlert },
            { id: "procedimientos", label: "Procedimientos", Icon: FileText },
            { id: "antibioticos", label: "Antibióticos", Icon: ClipboardList },
            { id: "controlados", label: "Controlados", Icon: Pill },
          ]}
        />
      </div>
      {tab==="pendientes"     && <Pendientes key="ruta"/>}
      {tab==="alertas"        && <AlertasLegales/>}
      {tab==="procedimientos" && <Pendientes key="pno" procedimientos/>}
      {tab==="antibioticos"   && <VentasReguladas key="antibiotico" tipo="antibiotico"/>}
      {tab==="controlados"    && <VentasReguladas key="controlado" tipo="controlado"/>}
    </div>
  );
}
