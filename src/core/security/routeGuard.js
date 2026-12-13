export function canAccessRoute(role, route) {
  const permissions = {
    doctora: ["/", "/patients", "/consultas", "/citas", "/expedientes", "/expediente", "/recetas", "/documentos", "/config"],
    vendedor: ["/", "/pos", "/ventas", "/cobros"],
    gerente: ["/", "/expediente", "/recetas", "/documentos"],
    admin: "*",
  };

  const allowed = permissions[role];

  if (allowed === "*") return true;
  if (!Array.isArray(allowed)) return false;

  return allowed.includes(route);
}
