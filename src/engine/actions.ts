import { GENERATORS, TAP_RESOURCE, UPGRADES, type GeneratorId, type UpgradeId } from './content';
import { updateUnlocks } from './conditions';
import { generatorCost, tapValue } from './formulas';
import type { GameState } from './state';

export function tap(state: GameState): GameState {
  return updateUnlocks({
    ...state,
    resources: {
      ...state.resources,
      [TAP_RESOURCE]: state.resources[TAP_RESOURCE].add(tapValue(state)),
    },
  });
}

export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  if (!state.unlocked.generators.includes(id)) return false;
  return state.resources[GENERATORS[id].cost.resource].gte(generatorCost(state, id));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  if (!canBuyGenerator(state, id)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateUnlocks({
    ...state,
    resources: {
      ...state.resources,
      [costResource]: state.resources[costResource].sub(generatorCost(state, id)),
    },
    generators: { ...state.generators, [id]: state.generators[id].add(1) },
  });
}

export function canBuyUpgrade(state: GameState, id: UpgradeId): boolean {
  if (!state.unlocked.upgrades.includes(id)) return false;
  if (state.upgrades.includes(id)) return false;
  const { resource, amount } = UPGRADES[id].cost;
  return state.resources[resource].gte(amount);
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  if (!canBuyUpgrade(state, id)) return state;
  const { resource, amount } = UPGRADES[id].cost;
  return updateUnlocks({
    ...state,
    resources: { ...state.resources, [resource]: state.resources[resource].sub(amount) },
    upgrades: [...state.upgrades, id],
  });
}
