import type { Decimal } from '@/engine';

export const THRESHOLDS = [10, 25, 50, 100] as const;
export type Threshold = (typeof THRESHOLDS)[number];

/**
 * Umbral más alto cruzado hacia arriba por una compra, o null. Solo se llama al comprar:
 * cargar una partida no celebra.
 */
export function crossedThreshold(prevOwned: Decimal, nextOwned: Decimal): Threshold | null {
  let crossed: Threshold | null = null;
  for (const threshold of THRESHOLDS) {
    if (prevOwned.lt(threshold) && nextOwned.gte(threshold)) crossed = threshold;
  }
  return crossed;
}
