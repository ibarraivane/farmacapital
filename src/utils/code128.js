/**
 * Código de barras Code 128 (subconjunto B) en SVG puro, solo negro sobre blanco.
 * Sirve para el folio de la receta (FC-RX-2026-000001): el mostrador lo escanea en el POS.
 */
const PATRONES = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312",
  "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222",
  "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131",
  "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321",
  "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121",
  "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321",
  "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224",
  "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114",
  "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112",
  "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113",
  "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412",
  "211214", "211232", "2331112",
];

const START_B = 104;
const STOP = 106;

export function codigosCode128B(texto) {
  const s = String(texto ?? "");
  const codigos = [START_B];
  for (const ch of s) {
    const v = ch.charCodeAt(0) - 32;
    if (v < 0 || v > 94) throw new Error(`Carácter no válido para Code 128-B: ${ch}`);
    codigos.push(v);
  }
  let suma = START_B;
  for (let i = 1; i < codigos.length; i++) suma += codigos[i] * i;
  codigos.push(suma % 103, STOP);
  return codigos;
}

/** Ancho en módulos de las barras (11 por símbolo, 13 el de paro). */
export function modulosCode128B(texto) {
  return codigosCode128B(texto).reduce((a, c) => a + PATRONES[c].split("").reduce((x, n) => x + Number(n), 0), 0);
}

/**
 * @param {string} texto
 * @param {{ modulo?: number, alto?: number }} opts modulo = px por módulo (>= 1 para que la Brother lo imprima nítido)
 * @returns {string} <svg …> listo para incrustar en el HTML de la receta
 */
export function code128SvgString(texto, { modulo = 2, alto = 44 } = {}) {
  const codigos = codigosCode128B(texto);
  const quiet = 10;
  let x = quiet;
  const barras = [];
  for (const c of codigos) {
    const anchos = PATRONES[c].split("").map(Number);
    anchos.forEach((n, i) => {
      if (i % 2 === 0) barras.push(`<rect x="${x * modulo}" y="0" width="${n * modulo}" height="${alto}" fill="#000"/>`);
      x += n;
    });
  }
  const ancho = (x + quiet) * modulo;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}" shape-rendering="crispEdges" role="img" aria-label="Código de barras ${String(texto).replace(/[<>&"]/g, "")}"><rect width="${ancho}" height="${alto}" fill="#fff"/>${barras.join("")}</svg>`;
}
