/**
 * Racha de calor (0..1), solo visual. Las funciones son worklets: corren en el hilo de UI
 * (Reanimated).
 */

export function heatOnTap(heat: number, msSinceLastTap: number): number {
  'worklet';
  return Math.min(1, heat + (msSinceLastTap < 500 ? 0.09 : 0.04));
}

export function heatDecay(heat: number, msSinceLastTap: number, dtSeconds: number): number {
  'worklet';
  const perSecond = msSinceLastTap > 600 ? 0.35 : 0.05;
  return Math.max(0, heat - perSecond * dtSeconds);
}

export interface RedHot {
  /** Listo para disparar "¡Al rojo vivo!". Arranca en true. */
  armed: boolean;
  /** true solo en la actualización que llega a 1. */
  fired: boolean;
}

/** Dispara al llegar a 1 y se rearma recién por debajo de 0,5. */
export function updateRedHot(armed: boolean, heat: number): RedHot {
  'worklet';
  if (armed && heat >= 1) return { armed: false, fired: true };
  return { armed: armed || heat < 0.5, fired: false };
}

/** El calor `msSinceLastTap` después del último toque, de una vez (lo usa el hilo JS). */
export function heatAfter(heat: number, msSinceLastTap: number): number {
  'worklet';
  const slow = Math.min(msSinceLastTap, 600);
  const fast = Math.max(0, msSinceLastTap - 600);
  return Math.max(0, heat - (0.05 * slow) / 1000 - (0.35 * fast) / 1000);
}
