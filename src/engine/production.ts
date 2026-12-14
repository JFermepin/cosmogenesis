import { GENERATORS, GENERATOR_IDS, PRESTIGE_RESOURCE } from './content';
import { productionPerSecond } from './formulas';
import type { GameState } from './state';

/** Suma `seconds` de producción de todos los generadores. No toca el tiempo de juego. */
export function addProduction(state: GameState, seconds: number): GameState {
  const resources = { ...state.resources };
  let starsProduced = state.stats.starsProduced;
  for (const id of GENERATOR_IDS) {
    const target = GENERATORS[id].produces.resource;
    const produced = productionPerSecond(state, id).mul(seconds);
    resources[target] = resources[target].add(produced);
    if (target === PRESTIGE_RESOURCE) starsProduced = starsProduced.add(produced);
  }
  return { ...state, resources, stats: { ...state.stats, starsProduced } };
}
