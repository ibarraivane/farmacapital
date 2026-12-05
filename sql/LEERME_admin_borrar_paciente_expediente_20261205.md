# Borrar paciente + expediente (admin)

1. En Supabase SQL Editor: pegar y **Run** el contenido de  
   `sql/patch_admin_borrar_paciente_expediente_20261205.sql`
2. Recargar el admin.
3. Desde **Clientes** (perfil), **Expedientes** o la página del expediente: botón admin → confirmar con `ELIMINAR EXPEDIENTE`.

Borra citas, recetas, ficha y documentos. Conserva compras (soft-delete del cliente si hay pedidos).
