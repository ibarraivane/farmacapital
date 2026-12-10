/**
 * Sube foto de producto al bucket `productos` y actualiza imagen_url / imagen_mobile_url.
 * Prefiere /api/admin/storage-upload (como ImageUploader) cuando hay sessionToken;
 * si no, cae a supabase.storage (como BulkImagesModal).
 */

export async function subirFotoProducto({
  supabase,
  sessionToken,
  productoId,
  file,
  sku,
}) {
  if (!file) throw new Error("Falta el archivo de imagen");
  if (!supabase) throw new Error("Falta cliente supabase");

  const rawExt = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const ext = rawExt === "jfif" ? "jpg" : rawExt || "jpg";
  const safeSku = String(sku || productoId || "prod")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "prod";
  const fileName = `${safeSku}-${Date.now()}.${ext}`;

  const mimeFromExt = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
  };
  const fileMime =
    file.type && String(file.type).startsWith("image/")
      ? file.type
      : mimeFromExt[ext] || "image/jpeg";

  const tok = String(sessionToken || "").trim();
  let publicUrl;

  if (tok) {
    const resp = await fetch("/api/admin/storage-upload", {
      method: "POST",
      headers: {
        "Content-Type": fileMime,
        "X-Session-Token": tok,
        "X-Bucket": "productos",
        "X-File-Name": fileName,
        ...(productoId != null && productoId !== "" ? { "X-Producto-Id": String(productoId) } : {}),
      },
      body: file,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.ok) {
      throw new Error(data?.message || data?.error || `Error ${resp.status}`);
    }
    publicUrl = data.publicUrl;
  } else {
    const { error: upErr } = await supabase.storage
      .from("productos")
      .upload(fileName, file, { upsert: true, cacheControl: "3600", contentType: fileMime });
    if (upErr) throw upErr;
    const { data: pub } = supabase.storage.from("productos").getPublicUrl(fileName);
    publicUrl = `${pub.publicUrl}?v=${Date.now()}`;
  }

  if (!publicUrl) throw new Error("No se obtuvo URL pública de la imagen");

  const pid = productoId != null && productoId !== "" ? productoId : null;
  if (pid != null) {
    if (!tok) throw new Error("Sesión expirada.");
    const { error: updErr } = await supabase.rpc("admin_editar_producto", {
      p_session_token: tok,
      p_producto_id: pid,
      p_patch: { imagen_url: publicUrl, imagen_mobile_url: publicUrl },
    });
    if (updErr) {
      // Vendedora: puede poner la primera foto de un producto que no tiene.
      if (!/admin|gerente|rol|permis/i.test(String(updErr.message || ""))) throw updErr;
      const { data: r2, error: e2 } = await supabase.rpc("empleado_poner_foto_producto", {
        p_session_token: tok,
        p_producto_id: pid,
        p_url: publicUrl,
      });
      if (e2) throw e2;
      if (r2 && r2.success === false) throw new Error(r2.error || "No se guardó la foto");
    }
  }

  return { publicUrl };
}
