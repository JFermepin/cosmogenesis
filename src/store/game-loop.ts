export const TICK_MS = 100;
export const MAX_TICK_SECONDS = 1;

/** Segundos transcurridos entre dos lecturas de reloj, acotados a [0, MAX_TICK_SECONDS]. */
export function computeDt(lastMs: number, nowMs: number): number {
  const seconds = (nowMs - lastMs) / 1000;
  if (!(seconds > 0)) return 0;
  return Math.min(seconds, MAX_TICK_SECONDS);
}
