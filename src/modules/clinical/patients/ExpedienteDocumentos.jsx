import { useRef, useState } from "react";
import { supabase } from "../../../supabase";
import { showToast } from "../../../ui";
import { INK, JADE } from "../fichaTema";
import {
  BUCKET_EXPEDIENTE,
  TIPOS_DOCUMENTO,
  etiquetaTipoDocumento,
  esImagenMime,
  esPdfMime,
  formatearBytes,
  validarArchivoDocumento,
  rutaStorageDocumento,
  tituloDesdeArchivo,
} from "./expedienteDocumentos";

const BORDE = "#e2e8f0";
const GRIS = "#475569";
const GRIS_SUAVE = "#64748b";

const field = {
  width: "100%",
  minHeight: 44,
  boxSizing: "border-box",
  padding: "8px 10px",
  borderRadius: 8,
  border: `1px solid ${BORDE}`,
  background: "#ffffff",
  color: "#0f172a",
  colorScheme: "light",
  WebkitTextFillColor: "#0f172a",
  caretColor: "#0f172a",
  fontSize: 14,
  fontFamily: "inherit",
};

function tokenSesion() {
  try {
    return sessionStorage.getItem("farmacapital_session_token") || localStorage.getItem("farmacapital_session_token") || "";
  } catch {
    return "";
  }
}

function fechaCorta(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return String(iso).slice(0, 10);
  }
}

/**
 * Anexos de análisis / imágenes en el expediente del paciente.
 */
export default function ExpedienteDocumentos({ clienteId, documentos = [], onCambio }) {
  const inputRef = useRef(null);
  const [tipo, setTipo] = useState("analisis");
  const [titulo, setTitulo] = useState("");
  const [notas, setNotas] = useState("");
  const [subiendo, setSubiendo] = useState(false);
  const [borrandoId, setBorrandoId] = useState(null);
  const [formAbierto, setFormAbierto] = useState(false);

  const lista = Array.isArray(documentos) ? documentos : [];

  const subir = async (file) => {
    const check = validarArchivoDocumento(file);
    if (!check.ok) {
      showToast(check.error, "warning");
      return;
    }
    const tok = tokenSesion();
    if (!tok || !clienteId) {
      showToast("Sesión expirada.", "error");
      return;
    }
    const nombreTitulo = String(titulo || "").trim() || tituloDesdeArchivo(file.name) || "Documento";
    const path = rutaStorageDocumento(clienteId, file.name);
    setSubiendo(true);
    try {
      const { error: upErr } = await supabase.storage.from(BUCKET_EXPEDIENTE).upload(path, file, {
        upsert: false,
        cacheControl: "3600",
        contentType: check.mime,
      });
      if (upErr) {
        if (/Bucket not found|not found/i.test(upErr.message || "")) {
          throw new Error("Falta correr sql/patch_expediente_documentos_20261205.sql (bucket expediente-clinico).");
        }
        throw upErr;
      }
      const { data: pub } = supabase.storage.from(BUCKET_EXPEDIENTE).getPublicUrl(path);
      const { data: resp, error: rpcErr } = await supabase.rpc("medico_registrar_paciente_documento", {
        p_session_token: tok,
        p_cliente_id: Number(clienteId),
        p_payload: {
          titulo: nombreTitulo,
          tipo,
          mime: check.mime,
          storage_path: path,
          url_publica: pub?.publicUrl || null,
          bytes: file.size,
          notas: String(notas || "").trim() || null,
        },
      });
      if (rpcErr) throw rpcErr;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo registrar el documento");
      showToast("Documento anexado al expediente.", "success");
      setTitulo("");
      setNotas("");
      setFormAbierto(false);
      onCambio?.();
    } catch (e) {
      showToast(String(e.message || e), "error");
    } finally {
      setSubiendo(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const eliminar = async (doc) => {
    if (!doc?.id || !window.confirm(`¿Quitar «${doc.titulo}» del expediente?`)) return;
    const tok = tokenSesion();
    if (!tok) {
      showToast("Sesión expirada.", "error");
      return;
    }
    setBorrandoId(doc.id);
    try {
      const { data: resp, error } = await supabase.rpc("medico_eliminar_paciente_documento", {
        p_session_token: tok,
        p_documento_id: doc.id,
      });
      if (error) throw error;
      if (!resp?.success) throw new Error(resp?.error || "No se pudo eliminar");
      if (doc.storage_path) {
        try {
          await supabase.storage.from(BUCKET_EXPEDIENTE).remove([doc.storage_path]);
        } catch {
          /* el soft-delete en BD basta */
        }
      }
      showToast("Documento eliminado.", "success");
      onCambio?.();
    } catch (e) {
      showToast(String(e.message || e), "error");
    } finally {
      setBorrandoId(null);
    }
  };

  return (
    <section
      data-testid="expediente-documentos"
      style={{ background: "#fff", border: `1px solid ${BORDE}`, borderRadius: 12, padding: 14 }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
        <h2 style={{ margin: 0, color: INK, fontSize: 12, fontWeight: 800, letterSpacing: 0.6, textTransform: "uppercase" }}>
          Documentos · análisis
        </h2>
        <button
          type="button"
          onClick={() => setFormAbierto((v) => !v)}
          style={{
            minHeight: 36,
            padding: "0 12px",
            borderRadius: 8,
            border: "none",
            background: formAbierto ? "#e2e8f0" : JADE,
            color: formAbierto ? INK : "#fff",
            fontWeight: 800,
            fontSize: 13,
            cursor: "pointer",
          }}
        >
          {formAbierto ? "Cerrar" : "Anexar"}
        </button>
      </div>

      {formAbierto && (
        <div style={{ display: "grid", gap: 8, marginBottom: 12, padding: 10, borderRadius: 10, background: "#f8fafc", border: `1px solid ${BORDE}` }}>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: GRIS }}>Tipo</span>
            <select
              className="farmacapital-field-input farmacapital-field-select"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
              style={field}
            >
              {TIPOS_DOCUMENTO.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: GRIS }}>Título</span>
            <input
              className="farmacapital-field-input"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              style={field}
              placeholder="Ej. Química sanguínea 5 dic"
            />
          </label>
          <label style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: GRIS }}>Nota (opcional)</span>
            <input
              className="farmacapital-field-input"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              style={field}
              placeholder="Laboratorio, fecha del estudio…"
            />
          </label>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,.pdf"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) subir(f);
            }}
          />
          <button
            type="button"
            disabled={subiendo}
            onClick={() => inputRef.current?.click()}
            style={{
              minHeight: 44,
              borderRadius: 10,
              border: `1px dashed ${INK}`,
              background: "#fff",
              color: INK,
              fontWeight: 800,
              cursor: subiendo ? "wait" : "pointer",
            }}
          >
            {subiendo ? "Subiendo…" : "Elegir PDF o imagen"}
          </button>
        </div>
      )}

      {lista.length === 0 ? (
        <div style={{ fontSize: 13, color: GRIS_SUAVE, fontStyle: "italic" }}>
          Sin documentos anexados. PDF o foto de análisis / estudios.
        </div>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {lista.map((doc) => {
            const url = doc.url_publica || null;
            const img = esImagenMime(doc.mime);
            const pdf = esPdfMime(doc.mime, doc.titulo);
            return (
              <li
                key={doc.id}
                style={{ display: "grid", gridTemplateColumns: img && url ? "56px 1fr auto" : "1fr auto", gap: 10, alignItems: "center", padding: 8, borderRadius: 10, border: `1px solid ${BORDE}` }}
              >
                {img && url ? (
                  <a href={url} target="_blank" rel="noreferrer" style={{ display: "block", width: 56, height: 56, borderRadius: 8, overflow: "hidden", background: "#f1f5f9" }}>
                    <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  </a>
                ) : null}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: INK, overflowWrap: "anywhere" }}>{doc.titulo}</div>
                  <div style={{ fontSize: 11, color: GRIS, marginTop: 2 }}>
                    {etiquetaTipoDocumento(doc.tipo)}
                    {doc.bytes != null ? ` · ${formatearBytes(doc.bytes)}` : ""}
                    {doc.created_at ? ` · ${fechaCorta(doc.created_at)}` : ""}
                    {pdf ? " · PDF" : ""}
                  </div>
                  {doc.notas ? <div style={{ fontSize: 12, color: GRIS_SUAVE, marginTop: 2 }}>{doc.notas}</div> : null}
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: "#1E3ABA", marginTop: 4, display: "inline-block" }}>
                      Abrir
                    </a>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={borrandoId === doc.id}
                  onClick={() => eliminar(doc)}
                  aria-label="Eliminar documento"
                  style={{ minWidth: 44, minHeight: 44, border: "none", background: "transparent", color: "#b91c1c", cursor: "pointer", fontWeight: 800 }}
                >
                  {borrandoId === doc.id ? "…" : "✕"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
