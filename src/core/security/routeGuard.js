export function canAccessRoute(role, route) {
  const permissions = {
    doctora: ["/", "/patients", "/consultas", "/citas", "/expedientes", "/expediente", "/config"],
    vendedor: ["/", "/pos", "/ventas", "/cobros"],
    gerente: ["/", "/expediente"],
    admin: "*",
  };

  const allowed = permissions[role];

  if (allowed === "*") return true;
  if (!Array.isArray(allowed)) return false;

  return allowed.includes(route);
}
