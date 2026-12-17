import { GENERATORS, type Decimal, type EraId, type GeneratorId } from '@/engine';
import { placeActor, specialActorId, unitActorId } from './actors';
import { crossedThreshold, type Threshold } from './celebrations';
import { featureId, featureSpot, isDeepEra } from './deep-features';
import type { Point } from './visual-events';

export interface PurchasePlan {
  /** Actores que no se dibujan hasta que llega el proyectil. */
  hide: string[];
  /** Destino del proyectil, 0..1 de la zona del cosmos. */
  target: Point;
  threshold: Threshold | null;
}

/** Unidades nuevas que se esconden hasta el impacto, como mucho (una compra ×máx puede ser enorme). */
export const MAX_HIDDEN_UNITS = 25;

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
  const first = Math.floor(before.toNumber());
  if (GENERATORS[generator].era !== sceneEra) {
    const spot = placeActor(`${generator}:elsewhere:${first}`);
    return { hide: [], target: { x: spot.x, y: spot.y }, threshold };
  }
  // Eras nuevas: no hay actor por unidad; el proyectil vuela al rasgo del generador, que crece al llegar.
  if (isDeepEra(sceneEra)) {
    const spot = featureSpot(generator);
    return { hide: [featureId(generator)], target: { x: spot.x, y: spot.y }, threshold };
  }
  // Compra en lote: se esconden todas las unidades nuevas (hasta el tope) y aparecen juntas.
  const count = Math.min(MAX_HIDDEN_UNITS, Math.max(1, Math.floor(after.toNumber()) - first));
  const units = Array.from({ length: count }, (_, i) => unitActorId(generator, first + i));
  const spot = placeActor(units[0]);
  return {
    hide: threshold === null ? units : [...units, specialActorId(generator, threshold)],
    target: { x: spot.x, y: spot.y },
    threshold,
  };
}
