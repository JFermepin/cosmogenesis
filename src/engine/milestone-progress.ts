import { MILESTONES, type MilestoneId } from './content';
import { D, Decimal, type DecimalSource } from './decimal';
import type { GameState } from './state';

export interface MilestoneProgress {
  current: Decimal;
  target: Decimal;
}

function toward(current: DecimalSource, target: DecimalSource): MilestoneProgress {
  const goal = D(target);
  return { current: Decimal.max(0, Decimal.min(D(current).floor(), goal)), target: goal };
}

/** null si la condición es de sí o no (era, proyecto, mejora, `always`). `current` entero, entre 0 y `target`. */
export function milestoneProgress(state: GameState, id: MilestoneId): MilestoneProgress | null {
  const { condition } = MILESTONES[id];
  switch (condition.type) {
    case 'resourceAtLeast':
      return toward(state.resources[condition.resource], condition.amount);
    case 'generatorAtLeast':
      return toward(state.generators[condition.generator], condition.count);
    case 'phenomenaCaught':
      return toward(state.prestige.phenomenaCaught[condition.era], condition.count);
    case 'crunches':
      return toward(state.prestige.crunches, condition.count);
    case 'archetypes':
      return toward(state.prestige.discoveredArchetypes.length, condition.count);
    case 'always':
    case 'projectOwned':
    case 'permanentOwned':
    case 'upgradeOwned':
    case 'furthestEraAtLeast':
    case 'eraUnlocked':
      return null;
  }
}
