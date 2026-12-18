/**
 * `ocean`, "los primeros mares": el globo de lava de la era planetaria se apaga (`cool`), sale el vapor
 * en nubes (`steam`) y suben los mares mientras la cámara se acerca hasta ver el horizonte (`seas`). Todo
 * es la escena de Tierra viva con su entrada (`deepA.w`): en 0 es el mismo globo de lava, con la paleta
 * de la planetaria, que le cede el lugar a la del mar a medida que la lava se apaga. El cambio de escena
 * es una disolución corta al empezar, entre dos dibujos casi iguales. Las funciones son worklets.
 */
import { ease, phaseStart, totalMs } from '../../sequence/timeline';

export type OceanPhase = 'cool' | 'steam' | 'seas';

/** Cuándo (ms desde el inicio) se suelta la planetaria: el globo de lava pasa a ser la Tierra. */
export const OCEAN_SWAP_AT = 60;
/** El cambio de escena, entre el globo de lava y el mismo globo dibujado por Tierra viva. */
export const OCEAN_DISSOLVE_SECONDS = 0.4;
const STEAM_AT = phaseStart('ocean', 'steam');
const SEAS_AT = phaseStart('ocean', 'seas');
const TOTAL_MS = totalMs('ocean', false);

/** Nombre de la fase para `ms` desde el inicio (la última pasado el final). */
export function oceanPhaseAt(ms: number): OceanPhase {
  'worklet';
  if (ms < STEAM_AT) return 'cool';
  if (ms < SEAS_AT) return 'steam';
  return 'seas';
}

/** La entrada de la escena de Tierra viva: de 0 (el globo de lava) a 1 (los mares, de cerca). */
export function oceanEntry(ms: number): number {
  'worklet';
  return ease.inOut(ms / TOTAL_MS);
}
