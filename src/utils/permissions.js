// Permisos por rol — fuente de verdad de qué módulos puede ver cada perfil.
// Se aplica en dos capas:
//   1. En el modal "Módulos" de Usuarios: filtra los candidatos que un admin
//      puede marcar para un usuario no-admin. Evita que el admin habilite
//      accidentalmente módulos sensibles.
//   2. En Admin.renderPage(): bloquea el acceso con una pantalla 🔒 si un
//      usuario navega (o deep-linka) a un módulo fuera de su rol.
//
// Regla general:
//   - Admin → todos los módulos (siempre).
//   - Vendedor → piso operativo, sin finanzas ni costos. Nunca los BLOQUEADOS
//     aunque un admin los agregue a modulos_custom. Devoluciones sí: el piso
//     identifica la venta con folio o teléfono.
//   - Doctora → agenda clínica y expediente (sin POS/caja/finanzas).

export const MODULOS_BLOQUEADOS_VENDEDOR = [
  "dash",         // Dashboard con datos sensibles del negocio
  "rrhh",         // RR.HH. / nómina
  "config_cons",  // Metas
  "promo",        // Promociones
  "fact",         // Facturación CFDI
  "banners",      // Banners de la tienda online
  "fichas",       // Revisión de fichas de producto
  "resenas",      // Moderación de reseñas de la tienda
  "usuarios",     // Gestión de usuarios
  "bot",          // Asistente IA (costos por uso)
  "cli",          // Clientes & Puntos (alta en el POS al vender)
  "cof",          // Módulo COFEPRIS (licencias / bitácora completa; receta va en POS)
  "trans",        // Transacciones / consolidado
  "cons",         // Consultorio (configuración clínica)
  "exp_dr",       // Expedientes
  "rec_dr",       // Recetas (solo doctora)
  "doc_dr",       // Documentos médicos (solo doctora y admin)
  "insumos_cons", // Inventario del consultorio (doctora y admin; la vendedora surte desde el POS)
  "cotiz",        // Cotizaciones: costos y margen (oficina del dueño)
  "sinonimos",    // Sinónimos de búsqueda (solo admin escribe)
];

// Default del rol (barra lateral). Pedidos online vive como pestaña del POS.
export const NAV_VENDEDOR_DEFAULT = [
  "midia",
  "pos",
  "dev",
  "ped_mostrador",
  "compra_personal", // Compra de personal (precio de empleado): solicitar y cobrar. Sin costo/margen.
  "agenda",
  "recibir",
  "inv",
  "caja",
  "ayuda",
  "pwa",
];

// Lo que un admin PUEDE habilitar de más (atajo; no finanzas).
export const MODULOS_DISPONIBLES_VENDEDOR = [
  ...NAV_VENDEDOR_DEFAULT,
  "ped_online",
];

export const MODULOS_DISPONIBLES_DOCTORA = [
  "cons_dr",
  "insumos_cons",
  "exp_dr",
  "rec_dr",
  "doc_dr",
  "ayuda",
];

export function rolEsAdmin(rol) {
  return rol === "admin" || rol === "gerente";
}

export function modulosPermitidosParaRol(rol) {
  if (rolEsAdmin(rol)) return "all";
  if (rol === "vendedor") return MODULOS_DISPONIBLES_VENDEDOR;
  if (rol === "doctora")  return MODULOS_DISPONIBLES_DOCTORA;
  return [];
}

export function defaultIdsPorRolPermisos(rol) {
  if (rolEsAdmin(rol)) return null;
  if (rol === "vendedor") return NAV_VENDEDOR_DEFAULT;
  if (rol === "doctora")  return MODULOS_DISPONIBLES_DOCTORA;
  return [];
}

// 1. Admin siempre puede.
// 2. Si el rol lo bloquea categóricamente → no.
// 3. Si tiene modulos_custom.activos, se respeta (∩ whitelist).
// 4. Si no, default del rol.
export function puedeVerModulo(usuario, moduloId) {
  if (!usuario || !moduloId) return false;
  if (moduloId === "ayuda") return true;
  if (moduloId === "consulta") {
    return puedeVerModulo(usuario, "agenda") || puedeVerModulo(usuario, "cons_dr");
  }
  if (moduloId === "expediente") {
    return puedeVerModulo(usuario, "exp_dr");
  }
  if (moduloId === "rec_dr" || moduloId === "doc_dr" || moduloId === "insumos_cons") {
    if (usuario.rol === "vendedor") return false;
    if (usuario.rol === "doctora") return true;
    return rolEsAdmin(usuario.rol);
  }
  if (moduloId === "recibir") {
    if (usuario.rol === "doctora") return false;
    return puedeVerModulo(usuario, "inv");
  }
  // Compra de personal es del piso (POS). Si el vendedor ya tiene módulos
  // personalizados de antes de este alta, igual debe poder cobrar lo aprobado.
  if (moduloId === "compra_personal" && usuario.rol === "vendedor") {
    return puedeVerModulo(usuario, "pos");
  }
  if (rolEsAdmin(usuario.rol)) return true;

  if (usuario.rol === "vendedor" && MODULOS_BLOQUEADOS_VENDEDOR.includes(moduloId)) {
    return false;
  }

  const permitidos = modulosPermitidosParaRol(usuario.rol);
  if (permitidos === "all") return true;
  if (!Array.isArray(permitidos) || !permitidos.includes(moduloId)) return false;

  const custom = Array.isArray(usuario.modulos_custom?.activos)
    ? usuario.modulos_custom.activos
    : null;
  if (custom && custom.length > 0) {
    return custom.includes(moduloId);
  }

  const defaults = defaultIdsPorRolPermisos(usuario.rol);
  if (!Array.isArray(defaults)) return true;
  return defaults.includes(moduloId);
}

export function inyectarNavOperacionPiso(ids) {
  const out = Array.isArray(ids) ? [...ids] : [];
  if (!out.includes("recibir") && out.includes("inv")) {
    out.splice(out.indexOf("inv"), 0, "recibir");
  }
  // Lista viva de lo que piden en mostrador: visible en piso (POS/inv).
  if (!out.includes("ped_mostrador") && (out.includes("pos") || out.includes("inv"))) {
    const afterDev = out.indexOf("dev");
    if (afterDev >= 0) out.splice(afterDev + 1, 0, "ped_mostrador");
    else if (out.includes("pos")) out.splice(out.indexOf("pos") + 1, 0, "ped_mostrador");
    else out.push("ped_mostrador");
  }
  if (!out.includes("compra_personal") && out.includes("pos")) {
    const afterMostrador = out.indexOf("ped_mostrador");
    if (afterMostrador >= 0) out.splice(afterMostrador + 1, 0, "compra_personal");
    else out.splice(out.indexOf("pos") + 1, 0, "compra_personal");
  }
  if (!out.includes("ayuda")) {
    const at = out.indexOf("inv");
    if (at >= 0) out.splice(at + 1, 0, "ayuda");
    else out.push("ayuda");
  }
  return out;
}

export function filtrarModulosPorRol(ids, rol) {
  if (rolEsAdmin(rol)) return ids;
  const permitidos = modulosPermitidosParaRol(rol);
  if (permitidos === "all") return ids;
  if (!Array.isArray(permitidos)) return [];
  return ids.filter((id) => permitidos.includes(id));
}
