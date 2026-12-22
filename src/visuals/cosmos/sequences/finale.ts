/**
 * `finale`, el final del juego (32 s): la cámara se hunde en el mar (`dive`), la primera célula se divide
 * (`cells`), la orilla pasa los días hasta la ciudad (`shore`), la cámara se aleja hasta la galaxia
 * (`away`) y vuelve a tu Tierra (`home`). Acá está lo puro de cada cuadro; las funciones son worklets.
 */
import { ease, totalMs } from '../../sequence/timeline';

/** Duración de las disoluciones de entrada y salida, y la de un corte. */
export const FINALE_EDGE_MS = 500;
/** El reloj del final corre entre estos ms. */
export const FINALE_CLOCK_FROM_MS = 9900;
export const FINALE_CLOCK_TO_MS = 15400;
const CLOCK_FROM_YEARS = 9.8e9;
const CLOCK_TO_YEARS = 13.8e9;
/** Cuánto espera la Tierra verde, como mucho, a que el final la tape. */
const LIFE_WAIT_MS = 1000;
/** Sin final que la tape, cuánto tarda en aparecer el verde. */
const LIFE_RAMP_SECONDS = 0.5;
const TOTAL_MS = totalMs('finale', false);

/** Cuánto tapa el final a la escena, 0..1. `cutMs`: ms desde que se cortó, o -1. */
export function finaleCover(ms: number, cutMs: number): number {
  'worklet';
  const edge = Math.max(0, Math.min(1, ms / FINALE_EDGE_MS, (TOTAL_MS - ms) / FINALE_EDGE_MS));
  if (cutMs < 0) return edge;
  return edge * (1 - Math.min(1, cutMs / FINALE_EDGE_MS));
}

/** Años del reloj: 9,8e9 hasta FROM, 13,8e9 desde TO, suavizado en el medio. */
export function finaleYears(ms: number): number {
  'worklet';
  const u = (ms - FINALE_CLOCK_FROM_MS) / (FINALE_CLOCK_TO_MS - FINALE_CLOCK_FROM_MS);
  return CLOCK_FROM_YEARS + (CLOCK_TO_YEARS - CLOCK_FROM_YEARS) * ease.inOut(u);
}

/**
 * Cuánto verde muestra la Tierra (0..1), yendo de `shown` a `target`. `finaleMs`: ms del final en curso,
 * o -1. El verde espera a que el final tape la escena y se va de golpe con un universo nuevo.
 */
export function lifeShown(
  shown: number,
  target: number,
  dtSeconds: number,
  finaleMs: number,
): number {
  'worklet';
  if (target <= shown) return target;
  if (finaleMs >= 0) return finaleMs < LIFE_WAIT_MS ? shown : target;
  return Math.min(target, shown + dtSeconds / LIFE_RAMP_SECONDS);
}
