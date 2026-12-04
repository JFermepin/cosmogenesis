import {
  GENERATORS,
  PROJECTS,
  TAP_RESOURCE,
  UPGRADES,
  type GeneratorId,
  type ProjectId,
  type UpgradeId,
} from './content';
import { canAfford, spend } from './afford';
import { updateProgress } from './progress';
import { generatorCost, tapValue } from './formulas';
import type { Decimal } from './decimal';
import type { GameState } from './state';

function withEntry<K extends string>(
  record: Record<K, Decimal>,
  key: K,
  value: Decimal,
): Record<K, Decimal> {
  const next = { ...record };
  next[key] = value;
  return next;
}

export function tap(state: GameState): GameState {
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      TAP_RESOURCE,
      state.resources[TAP_RESOURCE].add(tapValue(state)),
    ),
  });
}

export function canBuyGenerator(state: GameState, id: GeneratorId): boolean {
  if (!state.unlocked.generators.includes(id)) return false;
  return canAfford(state.resources[GENERATORS[id].cost.resource], generatorCost(state, id));
}

export function buyGenerator(state: GameState, id: GeneratorId): GameState {
  if (!canBuyGenerator(state, id)) return state;
  const costResource = GENERATORS[id].cost.resource;
  return updateProgress({
    ...state,
    resources: withEntry(
      state.resources,
      costResource,
      spend(state.resources[costResource], generatorCost(state, id)),
    ),
    generators: withEntry(state.generators, id, state.generators[id].add(1)),
  });
}

export function canBuyUpgrade(state: GameState, id: UpgradeId): boolean {
  if (!state.unlocked.upgrades.includes(id)) return false;
  if (state.upgrades.includes(id)) return false;
  const { resource, amount } = UPGRADES[id].cost;
  return canAfford(state.resources[resource], amount);
}

export function buyUpgrade(state: GameState, id: UpgradeId): GameState {
  if (!canBuyUpgrade(state, id)) return state;
  const { resource, amount } = UPGRADES[id].cost;
  return updateProgress({
    ...state,
    resources: withEntry(state.resources, resource, spend(state.resources[resource], amount)),
    upgrades: [...state.upgrades, id],
  });
}

export function canBuyProject(state: GameState, id: ProjectId): boolean {
  if (!state.unlocked.projects.includes(id)) return false;
  if (state.projects.includes(id)) return false;
  const { resource, amount } = PROJECTS[id].cost;
  return canAfford(state.resources[resource], amount);
}

export function buyProject(state: GameState, id: ProjectId): GameState {
  if (!canBuyProject(state, id)) return state;
  const { resource, amount } = PROJECTS[id].cost;
  return updateProgress({
    ...state,
    resources: withEntry(state.resources, resource, spend(state.resources[resource], amount)),
    projects: [...state.projects, id],
  });
}
