import { D, snapDecimal, type Decimal } from './decimal';
import {
  GENERATORS,
  GENERATOR_IDS,
  TAP_BASE,
  UPGRADES,
  type GeneratorId,
  type ResourceId,
} from './content';
import type { GameState } from './state';

export function generatorCost(state: GameState, id: GeneratorId): Decimal {
  const { base, growth } = GENERATORS[id].cost;
  return snapDecimal(D(base).mul(D(growth).pow(state.generators[id])));
}

export function generatorMultiplier(state: GameState, id: GeneratorId): Decimal {
  const era = GENERATORS[id].era;
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    if (effect.type === 'generatorMultiplier' && effect.generator === id) {
      return acc.mul(effect.factor);
    }
    if (effect.type === 'eraMultiplier' && effect.era === era) return acc.mul(effect.factor);
    return acc;
  }, D(1));
}

export function productionPerSecond(state: GameState, id: GeneratorId): Decimal {
  return state.generators[id]
    .mul(GENERATORS[id].produces.perSecond)
    .mul(generatorMultiplier(state, id));
}

export function resourceRatePerSecond(state: GameState, resource: ResourceId): Decimal {
  return GENERATOR_IDS.filter((id) => GENERATORS[id].produces.resource === resource).reduce(
    (acc, id) => acc.add(productionPerSecond(state, id)),
    D(0),
  );
}

export function tapValue(state: GameState): Decimal {
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    return effect.type === 'tapMultiplier' ? acc.mul(effect.factor) : acc;
  }, D(TAP_BASE));
}
