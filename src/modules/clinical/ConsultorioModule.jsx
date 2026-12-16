import { useState, useEffect, useCallback } from "react";
import { HeartPulse, Hourglass, Hospital, Phone, Stethoscope, Syringe, UserRound, Wallet } from "lucide-react";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { C_LIGHT } from "../../constants";
import { SegmentedNav } from "../../components/SegmentedNav";
import { PageHero, RefreshButton } from "../../components/AdminChrome";
import { GRID_STACK_2COL } from "../../constants/layout";
import { supabase } from "../../supabase";
import { showToast } from "../../ui";
import { fetchProductosConsumiblesConsultorio } from "../../utils/consumiblesConsultorio";
import { filasPlantilla } from "../../lib/insumosConsultorio";
import { citaPagoOk, citaEstaPagada, labelEstadoPagoCita, CONSULTA_PRECIO_DEFAULT } from "../../utils/consultaConstants";
import OnboardingTour from "../../components/OnboardingTour";
import { CitaFichaModal } from "./CitaFichaDoctora";
import { addMonthsYm, hoyISOMexico } from "../../lib/fecha";
import { resumenCorteMensual } from "../../utils/corteMedico";
import { formatTelefonoMx } from "../../utils/telefonoMx";

const BRAND = { primary:"#0D1B2A", secondary:"#1E3ABA", gradient:"linear-gradient(135deg,#0D1B2A,#1E3ABA)" };

const fmt     = (n) => `$${parseFloat(n||0).toFixed(2)}`;
const fmtDate = (s) => s ? new Date(s).toLocaleDateString("es-MX",{day:"2-digit",month:"short",year:"numeric"}) : "—";
const horaVista = (h) => {
  const s = String(h ?? "").trim();
  if (!s) return "—";
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return s;
  return `${String(parseInt(m[1], 10)).padStart(2, "0")}:${m[2]}`;
};

const mkInputStyle = (C) => ({ width:"100%", padding:"8px 11px", borderRadius:7, border:`1px solid ${C.border}`, background:"#ffffff", color:C.text, WebkitTextFillColor:C.text, caretColor:C.text, colorScheme:"light", fontSize:12, outline:"none", boxSizing:"border-box" });
const mkLabelStyle = (C) => ({ color:C.textMid, fontSize:10, fontWeight:700, marginBottom:3, display:"block", letterSpacing:.4 });
const mkBtnPrimary = (C) => ({ padding:"9px 18px", borderRadius:8, border:"none", cursor:"pointer", background:BRAND.gradient, color:"#fff", fontWeight:700, fontSize:12 });
const mkBtnSecondary = (C) => ({ padding:"8px 15px", borderRadius:8, cursor:"pointer", fontWeight:700, fontSize:12, border:`1px solid ${C.border}`, background:"transparent", color:C.textMid });
const mkBtnOutline = (C) => ({ padding:"8px 15px", borderRadius:8, cursor:"pointer", fontWeight:700, fontSize:12, border:`1px solid ${C.blue}`, background:"transparent", color:C.blue });
const mkBtnGreen = (C) => ({ padding:"9px 18px", borderRadius:8, border:"none", cursor:"pointer", background:C.green, color:"#fff", fontWeight:700, fontSize:12 });
const mkBtnSmBlue = (C) => ({ padding:"4px 10px", borderRadius:6, cursor:"pointer", background:C.blueDim, color:C.blue, fontWeight:700, fontSize:11, border:`1px solid ${C.blue}30` });
const mkBtnSmGreen = (C) => ({ padding:"4px 10px", borderRadius:6, cursor:"pointer", background:C.greenDim, color:C.green, fontWeight:700, fontSize:11, border:`1px solid ${C.green}30` });
const mkBtnSmRed = (C) => ({ padding:"4px 10px", borderRadius:6, cursor:"pointer", background:C.redDim, color:C.red, fontWeight:700, fontSize:11, border:`1px solid ${C.red}30` });

// Solo para sembrar una base vacía; los precios reales viven en procedimientos_medicos
// (y se sincronizan solos con los servicios SERV-* del POS). Valores al 16-dic-2026.
const DEFAULT_PROCEDIMIENTOS = [
  {nombre:"Toma de presión",precio:30},{nombre:"Glucometría",precio:50},
  {nombre:"Inyección IM",precio:40},{nombre:"Inyección IV",precio:200},
  {nombre:"Nebulización",precio:100},{nombre:"Curación simple",precio:150},
  {nombre:"Curación compleja",precio:350},{nombre:"Sutura simple (1-3 pts)",precio:500},
  {nombre:"Sutura compleja (4+ pts)",precio:750},{nombre:"Retiro de puntos",precio:90},
  {nombre:"Vendaje",precio:120},{nombre:"Lavado de oído",precio:150},
  {nombre:"Prueba de embarazo",precio:60},{nombre:"Certificado médico",precio:100},
  {nombre:"Oximetría",precio:30},{nombre:"Resumen clínico",precio:150},
];

function parsePlantilla(raw) {
  return filasPlantilla(raw);
}

function ProcedimientoModal({initial, onClose, onSaved }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const empty = { nombre:"", precio:"", descripcion:"", activo:true };
  const [form, setForm] = useState(initial||empty);
  const [plantilla, setPlantilla] = useState(() => parsePlantilla(initial?.plantilla_consumibles));
  const [prods, setProds] = useState([]);
  const [nombresInsumo, setNombresInsumo] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  useEffect(() => {
    let vivo = true;
    (async () => {
      let lista = (await fetchProductosConsumiblesConsultorio(supabase)) || [];
      // Insumos ya guardados en la plantilla que no son de las categorías de consumibles:
      // se buscan por id para mostrar su nombre (y no "Producto #id").
      const ids = new Set(lista.map((x) => Number(x.id)));
      const faltan = parsePlantilla(initial?.plantilla_consumibles)
        .map((x) => x.producto_id)
        .filter((id) => id && !ids.has(id));
      if (faltan.length) {
        const { data } = await supabase
          .from("productos")
          .select("id,nombre,stock,precio,categoria")
          .in("id", faltan);
        if (data?.length) {
          lista = [...lista, ...data].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), "es"));
        }
      }
      if (vivo) setProds(lista);
      const tok = sessionStorage.getItem("farmacapital_session_token");
      if (tok) {
        const { data } = await supabase.rpc("consultorio_listar_insumos", { p_session_token: tok });
        if (vivo && Array.isArray(data?.insumos)) {
          const map = {};
          for (const row of data.insumos) map[row.id] = row.nombre;
          setNombresInsumo(map);
        }
      }
    })();
    return () => { vivo = false; };
  }, [initial]);
  const nombreProd = (id) => prods.find((x) => Number(x.id) === Number(id))?.nombre || `Producto #${id}`;
  const nombreFila = (it) => it.insumo_id
    ? (nombresInsumo[it.insumo_id] || `Insumo del consultorio #${it.insumo_id}`)
    : nombreProd(it.producto_id);
  const handleSave = async () => {
    if (!form.nombre.trim()||!form.precio) { showToast("Nombre y precio son requeridos.", "warning"); return; }
    setSaving(true);
    try {
      const payload = { nombre:form.nombre.trim(), precio:parseFloat(form.precio), descripcion:(form.descripcion||"").trim()||null, activo:form.activo };
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const { data: resp, error: err } = await supabase.rpc("admin_upsert_procedimiento_medico", {
        p_session_token: tok,
        p_id:            form.id || null,
        p_payload:       payload,
      });
      if (err) { showToast("Error al guardar: "+err.message, "error"); return; }
      const procId = form.id || resp?.id;
      if (procId) {
        const { error: errP } = await supabase.rpc("admin_guardar_plantilla_procedimiento", {
          p_session_token: tok,
          p_id:            procId,
          p_plantilla:     plantilla,
        });
        if (errP) { showToast("Se guardó el procedimiento pero no sus insumos: "+errP.message, "error"); return; }
      }
      onSaved();
    } catch (e) {
      showToast(e?.message || "Se cayó la conexión. Intenta de nuevo.", "error");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div style={{position:"fixed",inset:0,background:"#00000088",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:C.card,border:`1px solid ${C.borderHi}`,borderRadius:14,width:"min(520px,95vw)",maxHeight:"92vh",overflowY:"auto",padding:24,boxShadow:"0 20px 60px #00000088"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
          <h3 style={{margin:0,color:C.text,fontSize:15,fontWeight:800}}>{form.id?"✏️ Editar":"➕ Nuevo"} procedimiento</h3>
          <button onClick={onClose} style={{background:"none",border:"none",color:C.textMid,fontSize:18,cursor:"pointer"}}>✕</button>
        </div>
        <div style={{marginBottom:12}}><label style={labelStyle}>NOMBRE *</label><input className="farmacapital-field-input" value={form.nombre} onChange={e=>set("nombre",e.target.value)} style={inputStyle}/></div>
        <div style={{marginBottom:12}}><label style={labelStyle}>PRECIO AL PÚBLICO *</label><input className="farmacapital-field-input" type="number" value={form.precio} onChange={e=>set("precio",e.target.value)} style={inputStyle}/></div>
        <div style={{marginBottom:12}}><label style={labelStyle}>DESCRIPCIÓN</label><input className="farmacapital-field-input" value={form.descripcion||""} onChange={e=>set("descripcion",e.target.value)} style={inputStyle}/></div>
        <div style={{marginBottom:12}}>
          <label style={labelStyle}>INSUMOS QUE SE DESCUENTAN (incluidos en el precio)</label>
          <div style={{fontSize:10,color:C.textDim,marginBottom:6,lineHeight:1.4}}>Plantilla por defecto al agregar este procedimiento a una consulta. Nunca se cobran aparte: su costo real baja la ganancia que se reparte.</div>
          {plantilla.map((it, i) => (
            <div key={`${it.insumo_id || "p"}-${it.producto_id || "i"}-${i}`} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
              <span style={{flex:1,fontSize:12,color:C.text}}>{nombreFila(it)}</span>
              <input className="farmacapital-field-input" type="number" min="1" value={it.cantidad} onChange={e=>setPlantilla(pl=>pl.map((x,j)=>j===i?{...x,cantidad:Math.max(1,parseInt(e.target.value,10)||1)}:x))} style={{...inputStyle,width:64,textAlign:"center"}}/>
              <button onClick={()=>setPlantilla(pl=>pl.filter((_,j)=>j!==i))} style={mkBtnSmRed(C)}>×</button>
            </div>
          ))}
          <select className="farmacapital-field-input farmacapital-field-select" value="" onChange={e=>{ const id=parseInt(e.target.value,10); if(id && !plantilla.some(x=>x.producto_id===id)) setPlantilla(pl=>[...pl,{producto_id:id,cantidad:1}]); }} style={{...inputStyle,colorScheme:"light"}}>
            <option value="">+ Agregar insumo…</option>
            {prods.map((b)=><option key={b.id} value={b.id}>{b.nombre}</option>)}
          </select>
        </div>
        <div style={{marginBottom:16,display:"flex",alignItems:"center",gap:8}}>
          <input type="checkbox" id="proc_activo" checked={form.activo} onChange={e=>set("activo",e.target.checked)} style={{width:14,height:14}}/>
          <label htmlFor="proc_activo" style={{...labelStyle,margin:0,cursor:"pointer"}}>Activo</label>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
          <button style={btnSecondary} onClick={onClose}>Cancelar</button>
          <button style={btnPrimary} onClick={handleSave} disabled={saving}>{saving?"Guardando…":"💾 Guardar"}</button>
        </div>
      </div>
    </div>
  );
}

function MedicoModal({ initial, onClose, onSaved }) {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const empty = { nombre:"", especialidad:"Medicina General", cedula:"", institucion:"", turno:"", modelo_pago:"porcentaje", monto_fijo:"", porcentaje:"70", porcentaje_procedimientos:"50", activo:true };
  const [form, setForm] = useState(initial||empty);
  const [saving, setSaving] = useState(false);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const handleSave = async () => {
    if (!form.nombre.trim()) { showToast("El nombre del médico es requerido.", "warning"); return; }
    setSaving(true);
    try {
      const payload = { nombre:form.nombre.trim(), especialidad:form.especialidad||"Medicina General", cedula:form.cedula.trim()||null, institucion:form.institucion?.trim()||null, turno:form.turno.trim()||null, modelo_pago:form.modelo_pago, monto_fijo:parseFloat(form.monto_fijo)||0, porcentaje:parseFloat(form.porcentaje)||70, porcentaje_procedimientos:form.porcentaje_procedimientos===""||form.porcentaje_procedimientos==null?50:parseFloat(form.porcentaje_procedimientos), salario_mensual:parseFloat(form.salario_mensual)||0, fecha_ingreso:form.fecha_ingreso?String(form.fecha_ingreso).slice(0,10):null, activo:form.activo };
      const tok = sessionStorage.getItem("farmacapital_session_token");
      const { error: err } = await supabase.rpc("admin_upsert_medico", {
        p_session_token: tok,
        p_id:            form.id || null,
        p_payload:       payload,
      });
      if (err) { alert("Error: "+err.message); return; }
      onSaved();
    } catch (e) {
      showToast(e?.message || "Se cayó la conexión. Intenta de nuevo.", "error");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div style={{position:"fixed",inset:0,background:"#00000088",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center"}}>
      <div style={{background:C.card,border:`1px solid ${C.borderHi}`,borderRadius:14,width:"min(520px,95vw)",padding:24,boxShadow:"0 20px 60px #00000088"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18}}>
          <h3 style={{margin:0,color:C.text,fontSize:15,fontWeight:800}}>{form.id?"✏️ Editar":"➕ Nuevo"} médico</h3>
          <button onClick={onClose} style={{background:"none",border:"none",color:C.textMid,fontSize:18,cursor:"pointer"}}>✕</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:GRID_STACK_2COL,gap:"0 16px"}}>
          <div style={{marginBottom:12}}><label style={labelStyle}>NOMBRE *</label><input value={form.nombre} onChange={e=>set("nombre",e.target.value)} style={inputStyle}/></div>
          <div style={{marginBottom:12}}><label style={labelStyle}>ESPECIALIDAD</label><input value={form.especialidad} onChange={e=>set("especialidad",e.target.value)} style={inputStyle}/></div>
          <div style={{marginBottom:12}}><label style={labelStyle}>CÉDULA PROFESIONAL *</label><input value={form.cedula} onChange={e=>set("cedula",e.target.value)} style={inputStyle} placeholder="Obligatoria para emitir receta"/></div>
          <div style={{marginBottom:12}}><label style={labelStyle}>INSTITUCIÓN (título)</label><input value={form.institucion||""} onChange={e=>set("institucion",e.target.value)} placeholder="Universidad que expidió el título" style={inputStyle}/></div>
          <div style={{marginBottom:12}}><label style={labelStyle}>TURNO</label><input value={form.turno} onChange={e=>set("turno",e.target.value)} placeholder="Lun–vie 15:00–22:30 · Sáb 08:00–15:00" style={inputStyle}/></div>
          <div style={{marginBottom:12}}>
            <label style={labelStyle}>MODELO DE PAGO</label>
            <select value={form.modelo_pago} onChange={e=>set("modelo_pago",e.target.value)} style={inputStyle}>
              <option value="salario">Salario (la consulta es 100% de la farmacia)</option>
              <option value="porcentaje">Porcentaje por consulta</option>
              <option value="fijo">Monto fijo por consulta</option>
            </select>
          </div>
          <div style={{marginBottom:12}}>
            {form.modelo_pago==="salario"
              ? <><label style={labelStyle}>SALARIO DE UN MES COMPLETO (MXN)</label><input className="farmacapital-field-input" type="number" min="0" step="1" value={form.salario_mensual ?? ""} onChange={e=>set("salario_mensual",e.target.value)} style={inputStyle}/><div style={{fontSize:10,color:C.textDim,marginTop:3}}>Es cuando pasa todos sus lunes a sábado. Si un festivo cae en su horario, ese mes el corte no usa la cifra completa. La farmacia sí abre.</div><div style={{marginTop:10}}><label style={labelStyle}>FECHA DE INGRESO</label><input className="farmacapital-field-input" type="date" value={form.fecha_ingreso ? String(form.fecha_ingreso).slice(0,10) : ""} onChange={e=>set("fecha_ingreso",e.target.value)} style={inputStyle}/><div style={{fontSize:10,color:C.textDim,marginTop:3}}>En el mes en que entra, el corte solo cuenta sus días desde esta fecha.</div></div></>
              : form.modelo_pago==="fijo"
              ? <><label style={labelStyle}>MONTO FIJO POR CONSULTA (MXN)</label><input type="number" value={form.monto_fijo} onChange={e=>set("monto_fijo",e.target.value)} style={inputStyle}/></>
              : <><label style={labelStyle}>PORCENTAJE DE LA CONSULTA (%)</label><input type="number" value={form.porcentaje} onChange={e=>set("porcentaje",e.target.value)} style={inputStyle}/></>
            }
          </div>
          <div style={{marginBottom:12}}>
            <label style={labelStyle}>% DE LA GANANCIA DE PROCEDIMIENTOS</label>
            <input type="number" min="0" max="100" value={form.porcentaje_procedimientos ?? ""} onChange={e=>set("porcentaje_procedimientos",e.target.value)} style={inputStyle}/>
            <div style={{fontSize:10,color:C.textDim,marginTop:3}}>(precio − costo real de insumos) × este %. Default 50.</div>
          </div>
        </div>
        <div style={{marginBottom:16,display:"flex",alignItems:"center",gap:8}}>
          <input type="checkbox" id="med_activo" checked={form.activo} onChange={e=>set("activo",e.target.checked)} style={{width:14,height:14}}/>
          <label htmlFor="med_activo" style={{...labelStyle,margin:0,cursor:"pointer"}}>Médico activo</label>
        </div>
        <div style={{display:"flex",justifyContent:"flex-end",gap:10}}>
          <button style={btnSecondary} onClick={onClose}>Cancelar</button>
          <button style={btnPrimary} onClick={handleSave} disabled={saving}>{saving?"Guardando…":"💾 Guardar"}</button>
        </div>
      </div>
    </div>
  );
}

function ListaEspera({ onLlamoPaciente, onAbrirFicha }) {
  const C = C_LIGHT;
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnOutline = mkBtnOutline(C);
  const btnGreen = mkBtnGreen(C);
  const [citas,   setCitas]   = useState([]);
  const [loading, setLoading] = useState(true);

  const [historialMap, setHistorialMap] = useState({});

  const fetchCitas = useCallback(async () => {
    const hoy = hoyISOMexico();
    // crear_cita / tienda guardan estado "agendada"; al cobrar en POS solo cambia pago_estado (no a "confirmada").
    // Sin incluir "agendada" las citas pagadas desaparecían de esta lista.
    const { data, error } = await supabase
      .from("citas")
      .select("*")
      .eq("fecha", hoy)
      .in("estado", ["agendada", "confirmada", "en_consulta", "completada", "pagada"])
      .order("hora");
    if (error) {
      console.error("[Consultorio] citas hoy:", error);
      setCitas([]);
    } else {
      const list = data || [];
      setCitas(list);
      // L1: Cargar historial de cada paciente
      const tels = [...new Set(list.map((c) => c.telefono).filter(Boolean))];
      const map = {};
      await Promise.all(
        tels.map(async (tel) => {
          const { data: hist } = await supabase
            .from("citas")
            .select("fecha,diagnostico")
            .eq("telefono", tel)
            .eq("estado", "completada")
            .order("fecha", { ascending: false })
            .limit(5);
          if (hist && hist.length) map[tel] = { count: hist.length, ultima: hist[0].fecha, dx: hist[0].diagnostico };
        })
      );
      setHistorialMap(map);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchCitas();
    const iv = setInterval(fetchCitas, 30000);
    return () => clearInterval(iv);
  }, [fetchCitas]);

  const cambiarEstado = async (id, nuevoEstado) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) { alert("Sesión expirada."); return; }
    const { error } = await supabase.rpc("actualizar_estado_cita", {
      p_session_token: tok, p_cita_id: id, p_estado: nuevoEstado,
    });
    if (error) {
      alert("Error: "+error.message);
      return;
    }
    if (nuevoEstado === "en_consulta") {
      // Igual que la Agenda médica: guarda la hora de inicio (cronómetro y duración del corte).
      const { error: upErr } = await supabase
        .from("citas")
        .update({ confirmada_inicio_at: new Date().toISOString() })
        .eq("id", id)
        .is("confirmada_inicio_at", null);
      if (upErr) console.warn("[Consultorio] confirmada_inicio_at:", upErr);
      if (onAbrirFicha) {
        onAbrirFicha(id);
        return;
      }
      onLlamoPaciente?.();
    }
    fetchCitas();
  };

  const esperando =
    citas.filter((c) => c.estado === "confirmada" || (c.estado === "agendada" && citaPagoOk(c))).length;
  const sinPago =
    citas.filter((c) => (c.estado === "agendada" || c.estado === "confirmada") && !citaPagoOk(c)).length;
  const enConsulta  = citas.filter(c=>c.estado==="en_consulta").length;
  const completadas = citas.filter(c=>c.estado==="completada").length;

  const badgeListaEspera = (c) => {
    const pago = labelEstadoPagoCita(c);
    if (c.estado === "en_consulta") return { bg:C.blueDim, col:C.blue, txt:"En consulta", pago };
    if (c.estado === "completada") return { bg:C.greenDim, col:C.green, txt:"Completada", pago };
    if (c.estado === "pagada") return { bg:"#dcfce7", col:"#16a34a", txt:"Pagada", pago };
    if (c.estado === "confirmada")
      return { bg:C.amberDim, col:C.amber, txt: citaPagoOk(c) ? "Esperando" : "Sin pago", pago };
    if (c.estado === "agendada" && citaPagoOk(c)) return { bg:C.amberDim, col:C.amber, txt:"Listo (pagó en caja)", pago };
    if (c.estado === "agendada")
      return { bg:C.amberDim, col:C.amber, txt:"Agendada", pago };
    return { bg:C.border, col:C.textMid, txt:c.estado || "—", pago };
  };

  return (
    <div>
      <div data-tour="cons-kpis" style={{display:"flex",gap:12,marginBottom:20,flexWrap:"wrap"}}>
        {[["Esperando (pagadas)",esperando,C.amber],["Pendiente de pago",sinPago,"#d97706"],["En consulta",enConsulta,C.blue],["Completadas",completadas,C.green],["Pagadas (cobro)",citas.filter((c) => citaEstaPagada(c)).length,"#16a34a"]].map(([lbl,val,col])=>(
          <div key={lbl} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 18px",minWidth:130}}>
            <div style={{color:col,fontWeight:800,fontSize:22}}>{val}</div>
            <div style={{color:C.textMid,fontSize:11}}>{lbl}</div>
          </div>
        ))}
        <RefreshButton onClick={fetchCitas} style={{ marginLeft: "auto", alignSelf: "center" }} />
      </div>
      {loading ? <div style={{color:C.textMid,textAlign:"center",padding:40}}>Cargando…</div> : (
        <div data-tour="cons-lista" style={{overflowX:"auto",borderRadius:12,border:`1px solid ${C.border}`}}>
          <table className="fc-tabla-cards" style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
            <thead>
              <tr style={{background:C.card}}>
                {["Hora","Nombre","Teléfono","Motivo","Estado","Pago","Acciones"].map(h=>(
                  <th key={h} style={{padding:"10px 14px",textAlign:"left",color:C.textMid,fontWeight:700,borderBottom:`1px solid ${C.border}`,whiteSpace:"nowrap"}}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {citas.length===0&&<tr><td colSpan={7} style={{textAlign:"center",padding:40,color:C.textMid}}>Sin citas para hoy</td></tr>}
              {citas.map((c,i)=>{
                const s = badgeListaEspera(c);
                return (
                  <tr key={c.id||i} style={{background:i%2===0?"transparent":C.card+"60"}}>
                    <td data-label="Hora" data-primary style={{padding:"10px 14px",color:C.text,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{horaVista(c.hora)}</td>
                    <td data-label="Nombre" data-wide style={{padding:"10px 14px",color:C.text,fontWeight:600,borderBottom:`1px solid ${C.border}`}}>
                      {c.nombre||c.paciente||"—"}
                      {historialMap[c.telefono]&&<span style={{marginLeft:6,fontSize:9,background:C.blueDim,color:C.blue,borderRadius:4,padding:"1px 5px",fontWeight:700}}>{historialMap[c.telefono].count} visita{historialMap[c.telefono].count>1?"s":""}</span>}
                    </td>
                    <td data-label="Teléfono" style={{padding:"10px 14px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{formatTelefonoMx(c.telefono)||"—"}</td>
                    <td data-label="Motivo" data-wide style={{padding:"10px 14px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{c.motivo||"—"}</td>
                    <td data-label="Estado" style={{padding:"10px 14px",borderBottom:`1px solid ${C.border}`}}>
                      <span style={{padding:"3px 10px",borderRadius:20,fontSize:10,fontWeight:700,background:s.bg,color:s.col}}>{s.txt}</span>
                    </td>
                    <td data-label="Pago" style={{padding:"10px 14px",borderBottom:`1px solid ${C.border}`}}>
                      <span style={{padding:"3px 10px",borderRadius:20,fontSize:10,fontWeight:700,background:`${s.pago.col}18`,color:s.pago.col}}>{s.pago.label}</span>
                    </td>
                    <td data-label="Acciones" data-actions style={{padding:"10px 14px",borderBottom:`1px solid ${C.border}`,whiteSpace:"nowrap"}}>
                      {(c.estado === "confirmada" || (c.estado === "agendada" && citaPagoOk(c))) && (
                        <button onClick={()=>{
                          const resumen = historialMap[c.telefono];
                          if(resumen) {
                            const msg = `Paciente: ${c.nombre}\nVisitas previas: ${resumen.count}\nÚltima: ${resumen.ultima}\nÚltimo diagnóstico: ${resumen.dx||"—"}`;
                            if(!window.confirm(`📋 Historial previo:\n\n${msg}\n\n¿Llamar al paciente?`)) return;
                          }
                          cambiarEstado(c.id,"en_consulta");
                        }} style={{...mkBtnSmBlue(C),marginRight:6,fontWeight:800,display:"inline-flex",alignItems:"center",gap:5}}>
                          <Phone size={12} strokeWidth={2.1} aria-hidden />
                          Llamar
                        </button>
                      )}
                      {c.estado==="en_consulta"&&<button onClick={()=>(onAbrirFicha ? onAbrirFicha(c.id) : onLlamoPaciente?.())} style={mkBtnSmGreen(C)} title="La consulta se termina dentro de la ficha, con diagnóstico">Abrir ficha</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EnConsulta({ usuario, onAbrirFicha }) {
  const C = C_LIGHT;
  const btnPrimary = mkBtnPrimary(C);
  const [citaActual, setCitaActual] = useState(null);
  const [procedimientos, setProcedimientos] = useState([]);
  const [botiquin, setBotiquin] = useState([]);
  const [loading, setLoading] = useState(true);
  const [abierta, setAbierta] = useState(false);

  const fetchActual = useCallback(async () => {
    setLoading(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    let cita = null;
    if (tok) {
      const { data: row } = await supabase.rpc("empleado_obtener_cita_en_consulta_hoy", {
        p_session_token: tok,
        p_fecha: hoyISOMexico(),
      });
      cita = row && typeof row === "object" ? row : null;
      if (cita) {
        const [{ data: procs }, bot] = await Promise.all([
          supabase.rpc("empleado_listar_procedimientos_medicos", { p_session_token: tok, p_solo_activos: true }),
          fetchProductosConsumiblesConsultorio(supabase),
        ]);
        setProcedimientos(Array.isArray(procs) ? procs : []);
        setBotiquin(bot || []);
      }
    }
    setCitaActual(cita);
    setLoading(false);
  }, []);

  useEffect(() => { fetchActual(); }, [fetchActual]);

  if (loading) return <div style={{color:C.textMid,textAlign:"center",padding:60}}>Cargando…</div>;
  if (!citaActual) return (
    <div style={{textAlign:"center",padding:60}}>
      <Hospital size={44} strokeWidth={1.6} color={C.textDim} aria-hidden style={{ marginBottom: 16 }} />
      <div style={{color:C.text,fontWeight:700,fontSize:16,marginBottom:8}}>Nadie en sala todavía</div>
      <div style={{color:C.textMid,fontSize:13,maxWidth:420,margin:"0 auto",lineHeight:1.5}}>
        En <strong>Lista de espera</strong> pulsa <strong>Llamar</strong> en un paciente pagado; entonces se abre su ficha a pantalla completa. Ahí documentas diagnóstico, receta y procedimientos (que quedan por cobrar en mostrador), y con <strong>Terminar consulta</strong> cierras.
      </div>
      <RefreshButton onClick={fetchActual} style={{ marginTop: 16 }} />
    </div>
  );

  return (
    <div style={{ textAlign: "center", padding: 40 }}>
      <Stethoscope size={40} strokeWidth={1.6} color={C.blue} aria-hidden style={{ marginBottom: 12 }} />
      <div style={{ color: C.text, fontWeight: 800, fontSize: 17 }}>{citaActual.nombre || "Paciente en sala"}</div>
      <div style={{ color: C.textMid, fontSize: 12, margin: "6px 0 16px" }}>
        {citaActual.motivo || "Consulta general"} · {horaVista(citaActual.hora)}
      </div>
      <button style={btnPrimary} onClick={() => (onAbrirFicha ? onAbrirFicha(citaActual.id) : setAbierta(true))}>Abrir ficha de consulta</button>
      <CitaFichaModal
        cita={citaActual}
        open={abierta}
        onClose={() => { setAbierta(false); fetchActual(); }}
        usuario={usuario}
        prodList={botiquin}
        procsList={procedimientos}
        onSaved={fetchActual}
      />
    </div>
  );
}

function Procedimientos({ readOnly }) {
  const C = C_LIGHT;
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnOutline = mkBtnOutline(C);
  const btnGreen = mkBtnGreen(C);
  const [procs,   setProcs]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal,   setModal]   = useState(null);

  const fetchProcs = useCallback(async () => {
    setLoading(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { data, error } = tok
      ? await supabase.rpc("empleado_listar_procedimientos_medicos", {
          p_session_token: tok,
          p_solo_activos: false,
        })
      : { data: [], error: null };
    const rows = Array.isArray(data) ? data : [];
    if (!error) {
      if (rows.length === 0) {
        if (readOnly) {
          setProcs([]);
        } else if (tok) {
          await supabase.rpc("admin_seed_procedimientos_medicos", {
            p_session_token: tok,
            p_items:         DEFAULT_PROCEDIMIENTOS,
          });
          const { data: d2 } = await supabase.rpc("empleado_listar_procedimientos_medicos", {
            p_session_token: tok,
            p_solo_activos: false,
          });
          setProcs(Array.isArray(d2) ? d2 : []);
        } else setProcs([]);
      } else setProcs(rows);
    }
    setLoading(false);
  }, [readOnly]);

  useEffect(() => { fetchProcs(); }, [fetchProcs]);

  const [precioConsulta, setPrecioConsulta] = useState(String(CONSULTA_PRECIO_DEFAULT));
  const [guardandoConsulta, setGuardandoConsulta] = useState(false);
  useEffect(() => {
    if (readOnly) return;
    supabase.from("configuracion").select("valor").eq("clave", "precio_consulta").maybeSingle()
      .then(({ data }) => {
        if (data?.valor != null && String(data.valor).trim() !== "") setPrecioConsulta(String(data.valor));
      });
  }, [readOnly]);

  const guardarPrecioConsulta = async () => {
    const n = parseFloat(precioConsulta);
    if (!Number.isFinite(n) || n < 0) {
      showToast("Escribe un precio de consulta válido.", "warning");
      return;
    }
    setGuardandoConsulta(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { data, error } = await supabase.rpc("empleado_upsert_configuracion", {
      p_session_token: tok,
      p_clave: "precio_consulta",
      p_valor: String(n),
    });
    setGuardandoConsulta(false);
    if (error || data?.success === false) {
      showToast("No se pudo guardar el precio de la consulta.", "error");
      return;
    }
    setPrecioConsulta(String(n));
    showToast("Precio de la consulta guardado. Caja cobra este monto.", "success");
  };

  const toggleActivo = async (p) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    await supabase.rpc("admin_toggle_procedimiento_medico", {
      p_session_token: tok, p_id: p.id, p_activo: !p.activo,
    });
    fetchProcs();
  };

  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{color:C.textMid,fontSize:12,lineHeight:1.4,maxWidth:520}}>
          {procs.length} procedimientos. Este precio es el que se cobra en caja.
        </div>
        {!readOnly && <button style={btnPrimary} onClick={()=>setModal({})}>➕ Nuevo procedimiento</button>}
      </div>
      {!readOnly && (
        <div style={{display:"flex",alignItems:"flex-end",gap:10,flexWrap:"wrap",marginBottom:16,padding:"12px 14px",borderRadius:12,border:`1px solid ${C.border}`,background:C.card}}>
          <div>
            <label style={mkLabelStyle(C)}>PRECIO DE LA CONSULTA</label>
            <input
              className="farmacapital-field-input"
              type="number"
              min="0"
              step="1"
              value={precioConsulta}
              onChange={(e) => setPrecioConsulta(e.target.value)}
              style={{...mkInputStyle(C), width:140}}
            />
          </div>
          <button type="button" style={btnPrimary} disabled={guardandoConsulta} onClick={guardarPrecioConsulta}>
            {guardandoConsulta ? "Guardando…" : "Guardar consulta"}
          </button>
          <span style={{color:C.textMid,fontSize:11,lineHeight:1.4,maxWidth:360}}>
            Lo cobra caja al pasar la consulta. Los procedimientos de abajo se cobran aparte.
          </span>
        </div>
      )}
      {loading ? <div style={{color:C.textMid,textAlign:"center",padding:40}}>Cargando…</div> : (
        <div style={{overflowX:"auto",borderRadius:12,border:`1px solid ${C.border}`}}>
          <table className="fc-tabla-cards" style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
            <thead>
              <tr style={{background:C.card}}>
                {(readOnly
                  ? ["Nombre", "Precio", "Descripción", "Estado"]
                  : ["Nombre", "Precio", "Descripción", "Estado", "Acciones"]
                ).map((h) => (
                  <th key={h} style={{ padding: "10px 14px", textAlign: "left", color: C.textMid, fontWeight: 700, borderBottom: `1px solid ${C.border}` }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {procs.map((p,i)=>(
                <tr key={p.id||i} style={{background:i%2===0?"transparent":C.card+"60",opacity:p.activo?1:.5}}>
                  <td data-label="Nombre" data-primary style={{padding:"9px 14px",color:C.text,fontWeight:600,borderBottom:`1px solid ${C.border}`}}>{p.nombre}</td>
                  <td data-label="Precio" style={{padding:"9px 14px",color:C.green,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{fmt(p.precio)}</td>
                  <td data-label="Descripción" data-wide style={{padding:"9px 14px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{p.descripcion||"—"}</td>
                  <td data-label="Estado" style={{padding:"9px 14px",borderBottom:`1px solid ${C.border}`}}>
                    <span style={{padding:"2px 8px",borderRadius:20,fontSize:10,fontWeight:700,background:p.activo?C.greenDim:C.redDim,color:p.activo?C.green:C.red}}>{p.activo?"Activo":"Inactivo"}</span>
                  </td>
                  {!readOnly && (
                  <td data-label="Acciones" data-actions style={{padding:"9px 14px",borderBottom:`1px solid ${C.border}`,whiteSpace:"nowrap"}}>
                    <button onClick={()=>setModal(p)} style={{...mkBtnSmBlue(C),marginRight:6}}>✏️ Editar</button>
                    <button onClick={()=>toggleActivo(p)} style={p.activo?mkBtnSmRed(C):mkBtnSmGreen(C)}>{p.activo?"Desactivar":"Reactivar"}</button>
                  </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal!==null&&<ProcedimientoModal initial={modal} onClose={()=>setModal(null)} onSaved={()=>{setModal(null);fetchProcs();}}/>}
    </div>
  );
}

function Medicos() {
  const C = C_LIGHT;
  const btnSecondary = mkBtnSecondary(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnOutline = mkBtnOutline(C);
  const btnGreen = mkBtnGreen(C);
  const [medicos,  setMedicos]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [modal,    setModal]    = useState(null);

  const fetchMedicos = useCallback(async () => {
    setLoading(true);
    const tok = sessionStorage.getItem("farmacapital_session_token");
    const { data, error } = tok
      ? await supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: tok })
      : { data: [], error: null };
    if (!error) setMedicos(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchMedicos(); }, [fetchMedicos]);

  const toggleActivo = async (m) => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    await supabase.rpc("admin_toggle_medico", {
      p_session_token: tok, p_id: m.id, p_activo: !m.activo,
    });
    fetchMedicos();
  };

  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{color:C.textMid,fontSize:12}}>{medicos.length} médico{medicos.length!==1?"s":""}</div>
        <button style={btnPrimary} onClick={()=>setModal({})}>➕ Nuevo médico</button>
      </div>
      {loading ? <div style={{color:C.textMid,textAlign:"center",padding:40}}>Cargando…</div> : (
        medicos.length===0
          ? <div style={{color:C.textMid,textAlign:"center",padding:40}}>Sin médicos. Agrega el primero.</div>
          : <div style={{overflowX:"auto",borderRadius:12,border:`1px solid ${C.border}`}}>
              <table className="fc-tabla-cards" style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
                <thead>
                  <tr style={{background:C.card}}>
                    {["Nombre","Especialidad","Cédula","Turno","Modelo pago","Estado","Acciones"].map(h=>(
                      <th key={h} style={{padding:"10px 14px",textAlign:"left",color:C.textMid,fontWeight:700,borderBottom:`1px solid ${C.border}`,whiteSpace:"nowrap"}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {medicos.map((m,i)=>(
                    <tr key={m.id||i} style={{background:i%2===0?"transparent":C.card+"60",opacity:m.activo?1:.5}}>
                      <td data-label="Nombre" data-primary style={{padding:"9px 14px",color:C.text,fontWeight:700,borderBottom:`1px solid ${C.border}`}}>{m.nombre}</td>
                      <td data-label="Especialidad" style={{padding:"9px 14px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{m.especialidad}</td>
                      <td data-label="Cédula" style={{padding:"9px 14px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{m.cedula||"—"}</td>
                      <td data-label="Turno" style={{padding:"9px 14px",color:C.textMid,borderBottom:`1px solid ${C.border}`}}>{m.turno||"—"}</td>
                      <td data-label="Pago" style={{padding:"9px 14px",borderBottom:`1px solid ${C.border}`}}>
                        {m.modelo_pago==="salario"
                          ? <span style={{color:C.blue,fontWeight:700}}>Salario · {fmt(m.salario_mensual || 0)} al mes</span>
                          : m.modelo_pago==="fijo"
                          ? <span style={{color:C.blue,fontWeight:700}}>${m.monto_fijo} por consulta · {m.porcentaje_procedimientos ?? 50}% proced.</span>
                          : <span style={{color:C.purple,fontWeight:700}}>{m.porcentaje}% consulta · {m.porcentaje_procedimientos ?? 50}% proced.</span>}
                      </td>
                      <td data-label="Estado" style={{padding:"9px 14px",borderBottom:`1px solid ${C.border}`}}>
                        <span style={{padding:"2px 8px",borderRadius:20,fontSize:10,fontWeight:700,background:m.activo?C.greenDim:C.redDim,color:m.activo?C.green:C.red}}>{m.activo?"Activo":"Inactivo"}</span>
                      </td>
                      <td data-label="Acciones" data-actions style={{padding:"9px 14px",borderBottom:`1px solid ${C.border}`,whiteSpace:"nowrap"}}>
                        <button onClick={()=>setModal(m)} style={{...mkBtnSmBlue(C),marginRight:6}}>✏️ Editar</button>
                        <button onClick={()=>toggleActivo(m)} style={m.activo?mkBtnSmRed(C):mkBtnSmGreen(C)}>{m.activo?"Desactivar":"Reactivar"}</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
      )}
      {modal!==null&&<MedicoModal initial={modal} onClose={()=>setModal(null)} onSaved={()=>{setModal(null);fetchMedicos();}}/>}
    </div>
  );
}

function etiquetaMes(iso, soloMes) {
  const [y, m, d] = String(iso || "").slice(0, 10).split("-").map(Number);
  if (!y || !m) return "";
  return new Date(Date.UTC(y, m - 1, d || 1)).toLocaleDateString("es-MX", {
    day: soloMes ? undefined : "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function Liquidacion() {
  const C = C_LIGHT;
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const [medicos, setMedicos] = useState([]);
  const [medicoId, setMedicoId] = useState("");
  const [fecha, setFecha] = useState(hoyISOMexico());
  const [data, setData] = useState(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok) return;
    supabase.rpc("empleado_listar_medicos_consultorio", { p_session_token: tok }).then(({ data: rows }) => {
      const list = Array.isArray(rows) ? rows : [];
      setMedicos(list);
      if (list.length && !medicoId) setMedicoId(String(list[0].id));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cargar = useCallback(async () => {
    const tok = sessionStorage.getItem("farmacapital_session_token");
    if (!tok || !medicoId) return;
    setCargando(true);
    const { data: corte, error } = await supabase.rpc("admin_corte_mensual_medico", {
      p_session_token: tok,
      p_medico_id: Number(medicoId),
      p_fecha: fecha,
    });
    if (error) showToast("No se pudo cargar el corte: " + error.message, "error");
    setData(error ? null : corte);
    setCargando(false);
  }, [medicoId, fecha]);

  useEffect(() => { cargar(); }, [cargar]);

  const moverMes = (delta) => {
    const ym = addMonthsYm(String(fecha).slice(0, 7), delta);
    setFecha(`${ym}-01`);
  };

  const corte = resumenCorteMensual({
    salario: data?.salario_mensual,
    precioConsulta: data?.precio_consulta,
    mes: data?.mes_inicio,
    fechaIngreso: data?.fecha_ingreso,
    dias: Array.isArray(data?.dias) ? data.dias : [],
  });
  const avance = corte.salario > 0 ? Math.min(100, Math.round((corte.monto / corte.salario) * 100)) : 0;
  const celda = { padding: "8px 12px", borderBottom: `1px solid ${C.border}`, fontSize: 12, color: C.text };
  const tarjeta = { padding: "12px 14px", borderRadius: 12, border: `1px solid ${C.border}`, background: C.card, minWidth: 140, flex: "1 1 140px" };

  return (
    <div>
      <p style={{ margin: "0 0 14px", color: C.textMid, fontSize: 13, lineHeight: 1.5, maxWidth: 640 }}>
        Los $12,000 son un mes en el que pasa todos sus lunes a sábado. Si un festivo cae en su horario, como el 25 de diciembre o el 1 de enero, ese mes no se le cuenta completo. La farmacia sí abre.
        Aquí se ve cuándo las consultas cubren lo de este mes y cuánto sobra. La mitad de ese sobrante es la idea del corte futuro: todavía no se le suma al pago.
      </p>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 16 }}>
        <div style={{ minWidth: 220 }}>
          <label style={labelStyle}>MÉDICO</label>
          <select className="farmacapital-field-input farmacapital-field-select" value={medicoId} onChange={(e) => setMedicoId(e.target.value)} style={inputStyle}>
            {medicos.length === 0 && <option value="">Sin médicos</option>}
            {medicos.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
          </select>
        </div>
        <button type="button" style={mkBtnSecondary(C)} onClick={() => moverMes(-1)}>← Mes anterior</button>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, paddingBottom: 8, textTransform: "capitalize" }}>
          {data?.mes_inicio ? etiquetaMes(data.mes_inicio, true) : "…"}
        </div>
        <button type="button" style={mkBtnSecondary(C)} onClick={() => moverMes(1)}>Mes siguiente →</button>
        <RefreshButton onClick={cargar} />
      </div>

      {medicos.length === 0 && !cargando && (
        <div style={{ color: C.textMid, fontSize: 13, padding: "8px 0 16px" }}>
          Andrik sigue en Médicos. Si esta lista sale vacía, recarga la página.
        </div>
      )}

      {cargando ? (
        <div style={{ color: C.textMid, textAlign: "center", padding: 30 }}>Cargando…</div>
      ) : data && (
        <>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
            <div style={tarjeta}>
              <div style={labelStyle}>SALARIO DE ESTE MES</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{fmt(corte.salario)}</div>
              {!corte.esCompleto && (
                <div style={{ fontSize: 11, color: C.textMid, marginTop: 4, lineHeight: 1.35 }}>
                  No es el mes completo ({fmt(corte.salarioCompleto)}).
                  {[
                    corte.ingreso ? `Entró el ${etiquetaMes(corte.ingreso)}` : "",
                    corte.noPasa.length > 0 ? `no pasa ${corte.noPasa.map((f) => `${f.nombre.toLowerCase()} (${etiquetaMes(f.fecha)})`).join(", ")}` : "",
                  ].filter(Boolean).map((t, i) => (i === 0 ? ` ${t.charAt(0).toUpperCase()}${t.slice(1)}` : ` y ${t}`)).join("")}
                  {`: se pagan ${corte.diasTrabaja} de ${corte.diasHorario} días de lunes a sábado.`}
                </div>
              )}
            </div>
            <div style={tarjeta}>
              <div style={labelStyle}>CONSULTAS COBRADAS</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.text }}>{corte.consultas}</div>
              <div style={{ fontSize: 11, color: C.textMid }}>{fmt(corte.monto)} a {fmt(corte.precio)} la pública</div>
            </div>
            <div style={tarjeta}>
              <div style={labelStyle}>{corte.extra > 0 ? "SOBRANTE" : "FALTA PARA CUBRIRLO"}</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: corte.extra > 0 ? C.green : C.text }}>{fmt(corte.extra > 0 ? corte.extra : corte.faltan)}</div>
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ height: 8, borderRadius: 99, background: C.border, overflow: "hidden" }}>
              <div style={{ width: `${avance}%`, height: "100%", background: corte.extra > 0 ? C.green : C.blue }} />
            </div>
            <div style={{ marginTop: 8, fontSize: 13, color: C.text, lineHeight: 1.45 }}>
              {corte.salario <= 0
                ? "Falta capturar el salario mensual en Médicos."
                : corte.diaCubre
                  ? `El salario se cubrió el ${etiquetaMes(corte.diaCubre)}. De ahí en adelante las consultas son extra: ${fmt(corte.extra)}. Si el corte ya cerrara, la mitad de ese extra (${fmt(corte.mitadExtra)}) sería del médico, encima de los ${fmt(corte.salario)}. Hoy no se paga.`
                  : `Van ${corte.consultas} de ${corte.consultasParaCubrir} consultas para cubrir el salario. Faltan ${corte.consultasFaltan}, unos ${fmt(corte.faltan)}.`}
            </div>
          </div>

          <div style={{ overflowX: "auto", borderRadius: 12, border: `1px solid ${C.border}`, marginBottom: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: C.card }}>
                  {["Día", "Consultas", "Cobrado", "Acumulado"].map((h) => (
                    <th key={h} style={{ ...celda, textAlign: "left", color: C.textMid, fontWeight: 700 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corte.filas.length === 0 && (
                  <tr><td colSpan={4} style={{ ...celda, textAlign: "center", color: C.textMid, padding: 28 }}>Este mes todavía no hay consultas cobradas.</td></tr>
                )}
                {corte.filas.map((d) => (
                  <tr key={d.fecha} style={{ background: d.cubre ? C.greenDim : "transparent" }}>
                    <td style={celda}>{etiquetaMes(d.fecha)}{d.cubre ? " · aquí se cubre" : ""}</td>
                    <td style={celda}>{d.consultas}</td>
                    <td style={celda}>{fmt(d.monto)}</td>
                    <td style={{ ...celda, fontWeight: 700 }}>{fmt(d.acumulado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ fontSize: 12, color: C.textMid, lineHeight: 1.45 }}>
            Los procedimientos cobrados van aparte ({Number(data.procedimientos) || 0}, {fmt(data.monto_procedimientos)}) y no entran en esta cuenta del salario.
          </div>
        </>
      )}
    </div>
  );
}

export default function ConsultorioModule({ usuario, onNavigate }) {
  // Ficha a pantalla completa (la misma que usa la Agenda médica). Sin onNavigate, queda la ventana anterior.
  const abrirFicha = onNavigate ? (citaId) => onNavigate("consulta", { citaId, volver: "cons" }) : undefined;
  const C = C_LIGHT;
  const isMobile = useMediaQuery("(max-width: 768px)");
  const isDoctora = usuario?.rol === "doctora";
  const inputStyle = mkInputStyle(C);
  const labelStyle = mkLabelStyle(C);
  const btnPrimary = mkBtnPrimary(C);
  const btnSecondary = mkBtnSecondary(C);
  const btnGreen = mkBtnGreen(C);
  const btnSmBlue = mkBtnSmBlue(C);
  const btnSmGreen = mkBtnSmGreen(C);
  const btnSmRed = mkBtnSmRed(C);
  const [tab, setTab] = useState("espera");
  const TABS_ALL = [
    { id: "espera", label: "Lista de espera", labelMobile: "Lista", Icon: Hourglass },
    { id: "consulta", label: "En consulta", labelMobile: "Consulta", Icon: HeartPulse },
    { id: "procedimientos", label: "Procedimientos", labelMobile: "Procedim.", Icon: Syringe },
    { id: "medicos", label: "Médicos", Icon: UserRound },
    { id: "liquidacion", label: "Corte mensual", labelMobile: "Corte", Icon: Wallet },
  ];
  const TABS = isDoctora ? TABS_ALL.filter((t) => t.id !== "medicos" && t.id !== "liquidacion" && t.id !== "procedimientos") : TABS_ALL;
  useEffect(() => {
    if (isDoctora && (tab === "medicos" || tab === "liquidacion" || tab === "procedimientos")) setTab("espera");
  }, [isDoctora, tab]);
  return (
    <div style={{padding:isMobile?0:24,background:C.bg,minHeight:"100dvh",fontFamily:"var(--fc-body)"}}>
      <div style={{marginBottom:20}}>
        <PageHero Icon={Stethoscope} sub="Gestión médica · FarmaCapital">Consultorio</PageHero>
        {isDoctora && (
          <div
            style={{
              marginTop: 12,
              padding: "12px 14px",
              borderRadius: 10,
              border: `1px solid ${C.blue}35`,
              background: C.blueDim,
              color: C.text,
              fontSize: 12,
              lineHeight: 1.45,
            }}
          >
            <strong>Atender un paciente:</strong> en <em>Lista de espera</em> elige a quien ya pagó caja y pulsa{" "}
            <strong>Llamar</strong>. En la ficha documentas el diagnóstico, la receta y eliges el procedimiento que se hizo.
            El precio ya está definido y se cobra en caja. Médicos, liquidación y el catálogo de procedimientos los ve el administrador.
          </div>
        )}
      </div>
      <div style={{ marginBottom: 24 }}>
        <SegmentedNav
          size="md"
          activation="auto"
          ariaLabel="Secciones del consultorio"
          items={TABS}
          value={tab}
          onChange={setTab}
          isMobile={isMobile}
        />
      </div>
      {tab === "espera" && <ListaEspera onLlamoPaciente={() => setTab("consulta")} onAbrirFicha={abrirFicha} />}
      {tab === "consulta" && <EnConsulta usuario={usuario} onAbrirFicha={abrirFicha} />}
      {tab === "procedimientos" && <Procedimientos readOnly={isDoctora} />}
      {tab === "medicos" && !isDoctora && <Medicos />}
      {tab === "liquidacion" && !isDoctora && <Liquidacion />}
      <OnboardingTour tourId="cons" usuario={usuario} />
    </div>
  );
}
