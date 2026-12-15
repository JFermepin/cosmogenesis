import type { EraId } from '@/engine';
import type { Point } from './visual-events';

/** Eras con fenómenos: las que tienen generadores. La era planeta no tiene. */
export const PHENOMENON_ERAS = ['quantum', 'nucleosynthesis', 'stellar'] as const;
export type PhenomenonEra = (typeof PHENOMENON_ERAS)[number];

/** Tipo visual de cada fenómeno en el shader (`phenB.y`). Objeto plano: se lee en un worklet. */
export const PHENOMENON_KIND: Readonly<Record<PhenomenonEra, number>> = {
  quantum: 0,
  nucleosynthesis: 1,
  stellar: 2,
};

export function isPhenomenonEra(era: EraId): era is PhenomenonEra {
  'worklet';
  return era === 'quantum' || era === 'nucleosynthesis' || era === 'stellar';
}

/** Radio base del brillo en dp: lo que se ve (el shader lo escala por tipo, hasta ×1,6 la nube). */
export const PHENOMENON_RADIUS_DP = 36;
/**
 * Radio de toque en dp (≥ 48, generoso): lo que caza. Cubre la nube entera (su cuerpo llega a
 * 1,1 × 1,6 × 36 ≈ 63 dp) y los núcleos de la fusión (~38 dp más su ancho). Las puntas de la
 * estrella de la fusión (~70 dp) sobresalen un instante: no hace falta cubrirlas.
 */
export const PHENOMENON_HIT_DP = 64;
/** Cuánto dura la vista previa de Ajustes (no depende del engine). */
export const PHENOMENON_PREVIEW_SECONDS = 10;

/** Márgenes de la zona del cosmos (0..1): lejos de los bordes y del HUD de arriba. */
const MARGIN_X = 0.2;
const MARGIN_Y = 0.25;

/** 0..1 pseudoaleatorio y determinista a partir de un entero (hash de 32 bits). */
function unit(seed: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (h >>> 0) / 0x100000000;
}

/**
 * Id visual del fenómeno: el mismo universo (`crunches`) y el mismo momento de aparición dan
 * siempre el mismo lugar, en la app y en los tests. Entero de 32 bits sin signo.
 */
export function phenomenonSeed(crunches: number, appearedAt: number): number {
  return (Math.imul(crunches + 1, 100003) + Math.round(appearedAt * 1000)) >>> 0;
}

/** Lugar del fenómeno en la zona del cosmos (0..1), dentro de los márgenes. */
export function phenomenonSpot(seed: number): Point {
  return {
    x: MARGIN_X + unit(seed) * (1 - 2 * MARGIN_X),
    y: MARGIN_Y + unit(seed ^ 0x9e3779b9) * (1 - 2 * MARGIN_Y),
  };
}

/** Si un toque en `at` (dp del canvas) caza el fenómeno centrado en `center`. */
export function isOnPhenomenon(at: Point, center: Point): boolean {
  const dx = at.x - center.x;
  const dy = at.y - center.y;
  return dx * dx + dy * dy <= PHENOMENON_HIT_DP * PHENOMENON_HIT_DP;
}
