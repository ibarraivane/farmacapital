import { ArrowRight, FlaskConical } from "lucide-react";
import TarjetaProducto from "./TarjetaProducto";
import FiltroChips from "./FiltroChips";
import EnlaceTienda from "./EnlaceTienda";
import FiltroPresentacionChips from "../../FiltroPresentacionChips";
import { C_LIGHT } from "../../../constants";
import { pageIdToTiendaPath } from "../../../shared/tiendaRoutes";

const ORDENES = [
  { id: "relevancia", label: "Relevancia" },
  { id: "precio", label: "Menor precio" },
];

function precioDe(prod) {
  const n = Number(prod?.precio);
  return Number.isFinite(n) && n > 0.01 ? n : Infinity;
}

/** Orden del catálogo v2: relevancia (el que ya trae la lista) o menor precio. */
export function ordenarCatalogoV2(lista, orden) {
  if (orden !== "precio") return lista || [];
  return [...(lista || [])].sort((a, b) => precioDe(a) - precioDe(b));
}

/**
 * Catálogo con el diseño de ChatGPT (Fase D).
 * No filtra ni busca por su cuenta: recibe la lista ya filtrada por la tienda
 * y solo cambia la presentación, los chips de categoría y el orden.
 *
 * `categorias` puede ser corta (subsecciones) o larga (decenas de marcas): los
 * chips muestran las de más producto según `conteos` y el resto va en «Ver todas».
 */
export default function CatalogoV2({
  titulo = "Catálogo",
  descripcion = "Revisa la presentación, disponibilidad y forma de entrega de cada producto.",
  productos = [],
  total = 0,
  categorias = [],
  categoria = "Todos",
  onCategoria,
  conteos = {},
  maxChips,
  etiquetaMas = "Ver todas",
  etiquetaBuscar = "Buscar",
  orden = "relevancia",
  onOrden,
  hayMas = false,
  onVerMas,
  loading = false,
  onProducto,
  onAgregar,
  setPage,
  avisoRx = null,
  correccion = null,
  onElegirCorreccion,
  filtroPresentacion = null,
}) {
  const lista = ordenarCatalogoV2(productos, orden);

  return (
    <div className="fc-body">
      <div className="fc-page-top">
        <h1>{titulo}</h1>
        <EnlaceTienda className="fc-textbtn" href={pageIdToTiendaPath("home")} onNavigate={() => setPage?.("home")}>Inicio</EnlaceTienda>
      </div>
      <p className="fc-description">{descripcion}</p>

      {avisoRx}

      {correccion?.corregida ? (
        <p className="fc-description" style={{ marginBottom: 12 }}>
          <span style={{ fontWeight: 700 }}>¿Quisiste decir? </span>
          <button type="button" className="fc-textbtn" onClick={() => onElegirCorreccion?.(correccion.corregida)}>
            {correccion.corregida}
          </button>
        </p>
      ) : null}

      {categorias.length > 1 ? (
        <div className="fc-filters">
          <FiltroChips
            opciones={categorias}
            valor={categoria}
            onChange={onCategoria}
            conteos={conteos}
            max={maxChips}
            etiquetaMas={etiquetaMas}
            etiquetaBuscar={etiquetaBuscar}
          />
          <select
            className="fc-filter-select"
            aria-label="Ordenar productos"
            value={orden}
            onChange={(e) => onOrden?.(e.target.value)}
          >
            {ORDENES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
      ) : null}

      {filtroPresentacion ? (
        <FiltroPresentacionChips
          opciones={filtroPresentacion.opciones}
          forma={filtroPresentacion.forma}
          dosis={filtroPresentacion.dosis}
          onForma={filtroPresentacion.onForma}
          onDosis={filtroPresentacion.onDosis}
          C={C_LIGHT}
        />
      ) : null}

      <p className="fc-small" role="status" style={{ marginBottom: 15 }}>
        {loading && !lista.length
          ? "Cargando catálogo…"
          : `${total || lista.length} producto${(total || lista.length) === 1 ? "" : "s"} · Precios en línea`}
      </p>

      {lista.length ? (
        <>
          <div className="fc-grid">
            {lista.map((p) => <TarjetaProducto key={p.id} prod={p} onClick={onProducto} onAgregar={onAgregar} />)}
          </div>
          {hayMas ? (
            <button type="button" className="fc-secondary" style={{ marginTop: 20 }} onClick={onVerMas}>
              Ver más productos
            </button>
          ) : null}
        </>
      ) : (
        <div className="fc-empty">
          <h2>No encontramos esa combinación.</h2>
          <p>Prueba con otra búsqueda, quita los filtros o pídenos que te lo consigamos.</p>
        </div>
      )}

      <EnlaceTienda className="fc-quote-link" href={pageIdToTiendaPath("cotizar")} onNavigate={() => setPage?.("cotizar")}>
        <FlaskConical aria-hidden="true" />
        <span>
          <strong>¿No está aquí?</strong>
          Te cotizamos medicamentos especializados y difíciles de conseguir, sin costo.
        </span>
        <ArrowRight aria-hidden="true" />
      </EnlaceTienda>
    </div>
  );
}
