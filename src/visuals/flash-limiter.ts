export type FlashKind = 'normal' | 'bigBang';

const FLASHES: Readonly<Record<FlashKind, { opacity: number; durationMs: number }>> = {
  normal: { opacity: 0.6, durationMs: 400 },
  bigBang: { opacity: 0.9, durationMs: 700 },
};

const MAX_PER_WINDOW = 3;
const WINDOW_MS = 1000;

export type FlashDecision =
  | {
      allowed: true;
      history: readonly number[];
      /** Opacidad máxima: un efecto más suave puede usar menos. */
      opacity: number;
      durationMs: number;
    }
  | { allowed: false; history: readonly number[] };

/**
 * Nunca más de 3 destellos por segundo. `history` son los instantes (ms) de los destellos
 * permitidos; se pasa el devuelto en la llamada siguiente. `now` debe venir de un reloj
 * monótono.
 */
export function allowFlash(
  history: readonly number[],
  now: number,
  kind: FlashKind,
): FlashDecision {
  const recent = history.filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) return { allowed: false, history: recent };
  return { allowed: true, history: [...recent, now], ...FLASHES[kind] };
}
