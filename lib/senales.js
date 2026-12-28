// lib/senales.js
// Detección de señales de compra según la estrategia EL 3%.
// Regla (según documento):
//   - El SMI en la vela anterior estaba por debajo de -40 (sobreventa extrema).
//   - El SMI actual es mayor que el anterior (giro al alza).
//   - El SMI anterior venía bajando o plano (para que sea un giro, no una subida en curso).
//   - Confirmación con datos diarios cerrados.
//   - Precio de entrada = cierre de la vela que confirma la señal.

const UMBRAL_SOBREVENTA = -40;

/**
 * Detecta la señal EL 3% en la última vela cerrada.
 *
 * @param {Array<{date:string, open:number, high:number, low:number, close:number}>} velas
 * @param {Array<number|null>} smis  Mismo length que velas. null donde no hay SMI.
 * @returns {null | {
 *   fechaSenal: string,
 *   precioEntrada: number,
 *   smiAnterior: number,
 *   smiActual: number,
 *   smiPrevio: number,
 *   umbral: number
 * }}
 */
export function detectarSenalEL3(velas, smis) {
  if (!Array.isArray(velas) || !Array.isArray(smis)) return null;
  if (velas.length !== smis.length) return null;
  if (velas.length < 3) return null;

  const i = velas.length - 1;
  const s0 = smis[i];     // SMI actual (vela que confirma)
  const s1 = smis[i - 1]; // SMI anterior
  const s2 = smis[i - 2]; // SMI previo al anterior

  if (s0 === null || s0 === undefined) return null;
  if (s1 === null || s1 === undefined) return null;
  if (s2 === null || s2 === undefined) return null;

  // Regla EL 3%:
  const enSobreventa = s1 < UMBRAL_SOBREVENTA;        // el anterior estaba por debajo de -40
  const giraAlAlza = s0 > s1;                          // el actual supera al anterior
  const veniaBajandoOPlano = s2 >= s1;                 // el anterior venía bajando o plano

  if (!(enSobreventa && giraAlAlza && veniaBajandoOPlano)) {
    return null;
  }

  const velaSenal = velas[i];
  if (!velaSenal || velaSenal.close === null || velaSenal.close === undefined) {
    return null;
  }

  return {
    fechaSenal: velaSenal.date,
    precioEntrada: velaSenal.close,
    smiAnterior: s1,
    smiActual: s0,
    smiPrevio: s2,
    umbral: UMBRAL_SOBREVENTA
  };
}

/**
 * Devuelve el estado de una empresa respecto a la regla EL 3% para la última vela.
 * Útil para la sección "En vigilancia": empresas que están cerca de cumplir la condición.
 *
 * @returns {{
 *   estado: 'senal' | 'vigilancia' | 'nada' | 'sin_datos',
 *   smiActual: number|null,
 *   smiAnterior: number|null,
 *   variacion: number|null,
 *   distanciaUmbral: number|null,
 *   fechaUltimoDato: string|null
 * }}
 */
export function estadoEL3(velas, smis) {
  const vacio = {
    estado: 'sin_datos',
    smiActual: null,
    smiAnterior: null,
    variacion: null,
    distanciaUmbral: null,
    fechaUltimoDato: null
  };

  if (!Array.isArray(velas) || !Array.isArray(smis)) return vacio;
  if (velas.length !== smis.length) return vacio;
  if (velas.length < 2) return vacio;

  const i = velas.length - 1;
  const s0 = smis[i];
  const s1 = smis[i - 1];

  if (s0 === null || s0 === undefined) return vacio;

  const variacion = (s1 !== null && s1 !== undefined) ? s0 - s1 : null;
  const distanciaUmbral = s0 - UMBRAL_SOBREVENTA;

  const senal = detectarSenalEL3(velas, smis);
  if (senal) {
    return {
      estado: 'senal',
      smiActual: s0,
      smiAnterior: s1 ?? null,
      variacion,
      distanciaUmbral,
      fechaUltimoDato: velas[i].date
    };
  }

  // "En vigilancia": SMI por debajo de -30 (cerca de -40) pero sin señal confirmada.
  // El umbral de vigilancia es una decisión de producto; lo dejamos en -30 como
  // "cerca de sobreventa extrema". Se puede ajustar en una sola línea.
  const UMBRAL_VIGILANCIA = -30;
  if (s0 < UMBRAL_VIGILANCIA) {
    return {
      estado: 'vigilancia',
      smiActual: s0,
      smiAnterior: s1 ?? null,
      variacion,
      distanciaUmbral,
      fechaUltimoDato: velas[i].date
    };
  }

  return {
    estado: 'nada',
    smiActual: s0,
    smiAnterior: s1 ?? null,
    variacion,
    distanciaUmbral,
    fechaUltimoDato: velas[i].date
  };
}
