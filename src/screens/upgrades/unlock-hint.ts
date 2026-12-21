import {
  D,
  type Condition,
  type Decimal,
  type EraId,
  type GameState,
  type GeneratorId,
  type PermanentUpgradeId,
  type ProjectId,
  type ResourceId,
  type UpgradeId,
} from '@/engine';

/** Qué falta para desbloquear algo, ya con el progreso acotado al objetivo. */
export type UnlockHint =
  | { type: 'always' }
  | { type: 'resource'; resource: ResourceId; current: Decimal; target: Decimal }
  | { type: 'generator'; generator: GeneratorId; current: Decimal; target: Decimal }
  | { type: 'project'; project: ProjectId }
  | { type: 'permanent'; upgrade: PermanentUpgradeId }
  | { type: 'upgrade'; upgrade: UpgradeId }
  | { type: 'furthestEra'; era: EraId };

function capped(current: Decimal, target: Decimal): Decimal {
  return current.gt(target) ? target : current;
}

/** Traduce una condición de desbloqueo a lo que el jugador tiene que lograr. Función pura. */
export function unlockHint(state: GameState, condition: Condition): UnlockHint {
  switch (condition.type) {
    case 'always':
      return { type: 'always' };
    case 'resourceAtLeast': {
      const target = D(condition.amount);
      return {
        type: 'resource',
        resource: condition.resource,
        current: capped(state.resources[condition.resource], target),
        target,
      };
    }
    case 'generatorAtLeast': {
      const target = D(condition.count);
      return {
        type: 'generator',
        generator: condition.generator,
        current: capped(state.generators[condition.generator], target),
        target,
      };
    }
    case 'projectOwned':
      return { type: 'project', project: condition.project };
    case 'permanentOwned':
      return { type: 'permanent', upgrade: condition.upgrade };
    case 'upgradeOwned':
      return { type: 'upgrade', upgrade: condition.upgrade };
    case 'furthestEraAtLeast':
      return { type: 'furthestEra', era: condition.era };
  }
}
