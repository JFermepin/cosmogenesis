export const TICK_MS = 100;
export const MAX_TICK_SECONDS = 1;

/** Segundos transcurridos entre dos lecturas de reloj, acotados a [0, MAX_TICK_SECONDS]. */
export function computeDt(lastMs: number, nowMs: number): number {
  const seconds = (nowMs - lastMs) / 1000;
  if (!(seconds > 0)) return 0;
  return Math.min(seconds, MAX_TICK_SECONDS);
}

/**
 * Solo desarrollo: un tick acelerado se parte en pasos de a lo sumo esto. Tiene que ser menor que
 * `PHENOMENON.visibleSeconds`: un `dt` mayor hace que el engine descarte el fenómeno visible.
 */
export const MAX_DEV_STEP_SECONDS = 5;

/** Parte `seconds` de juego en pasos de a lo sumo `MAX_DEV_STEP_SECONDS`. */
export function devSteps(seconds: number): number[] {
  if (!(seconds > 0)) return [0];
  const count = Math.ceil(seconds / MAX_DEV_STEP_SECONDS);
  return Array.from({ length: count }, () => seconds / count);
}
