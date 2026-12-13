import { useEffect, useRef } from "react";
import firmaUrl from "../../assets/firma-andrik.png";
import { medicoTieneFirmaRegistrada } from "../../utils/firmaMedico";

let cache = "";

/** PNG de la firma (trazo negro, fondo transparente) para mostrarla sin esperar el data URL. */
export function firmaAndrikUrl() {
  return firmaUrl;
}

/** Data URL para guardarla en la receta y que la Brother la imprima. */
export async function firmaAndrikDataUrl() {
  if (cache) return cache;
  if (typeof fetch !== "function") return "";
  try {
    const res = await fetch(firmaUrl);
    const blob = await res.blob();
    cache = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });
  } catch {
    cache = "";
  }
  return cache;
}

export async function firmaRegistradaDeMedico(medico) {
  if (!medicoTieneFirmaRegistrada(medico)) return "";
  return firmaAndrikDataUrl();
}

/** Al elegir a Andrik, pone su firma. Si eliges a otro, quita solo esa firma registrada. */
export function useFirmaRegistrada(medico, setFirmaDataUrl) {
  const registrada = useRef("");
  const cedula = medico?.cedula || medico?.cedula_profesional || "";
  const id = medico?.id ?? "";
  useEffect(() => {
    let vivo = true;
    const actual = { cedula, id };
    if (!medicoTieneFirmaRegistrada(actual)) {
      setFirmaDataUrl((prev) => (prev && prev === registrada.current ? "" : prev));
      return undefined;
    }
    firmaAndrikDataUrl().then((url) => {
      if (!vivo || !url) return;
      registrada.current = url;
      setFirmaDataUrl(url);
    });
    return () => {
      vivo = false;
    };
  }, [cedula, id, setFirmaDataUrl]);
}
