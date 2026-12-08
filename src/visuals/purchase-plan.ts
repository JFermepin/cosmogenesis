import { GENERATORS, type Decimal, type EraId, type GeneratorId } from '@/engine';
import { placeActor, specialActorId, unitActorId } from './actors';
import { crossedThreshold, type Threshold } from './celebrations';
import type { Point } from './visual-events';

export interface PurchasePlan {
  /** Actores que no se dibujan hasta que llega el proyectil. */
  hide: string[];
  /** Destino del proyectil, 0..1 de la zona del cosmos. */
  target: Point;
  threshold: Threshold | null;
}

/**
 * Qué anima una compra de generador. Solo la llama una compra (nunca la carga de una partida):
 * por eso cargar con 100 unidades no celebra. `sceneEra` es la era que dibuja el canvas: una
 * compra en una era anterior hace proyectil e impacto, pero no agrega actor.
 */
export function planPurchase(
  generator: GeneratorId,
  before: Decimal,
  after: Decimal,
  sceneEra: EraId,
): PurchasePlan | null {
  if (!after.gt(before)) return null;
  const threshold = crossedThreshold(before, after);
  const index = Math.floor(before.toNumber());
  const unit = unitActorId(generator, index);
  if (GENERATORS[generator].era !== sceneEra) {
    const spot = placeActor(`${generator}:elsewhere:${index}`);
    return { hide: [], target: { x: spot.x, y: spot.y }, threshold };
  }
  const spot = placeActor(unit);
  return {
    hide: threshold === null ? [unit] : [unit, specialActorId(generator, threshold)],
    target: { x: spot.x, y: spot.y },
    threshold,
  };
}
