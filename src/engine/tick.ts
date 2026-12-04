import { GENERATORS, GENERATOR_IDS } from './content';
import { updateProgress } from './progress';
import { productionPerSecond } from './formulas';
import type { GameState } from './state';
import { isStateValid } from './validate';

export interface TickResult {
  state: GameState;
  /** true si el tick produjo números inválidos y se descartó. */
  discarded: boolean;
}

export function tick(state: GameState, dtSeconds: number): TickResult {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }

  const resources = { ...state.resources };
  for (const id of GENERATOR_IDS) {
    const target = GENERATORS[id].produces.resource;
    resources[target] = resources[target].add(productionPerSecond(state, id).mul(dtSeconds));
  }

  const next = updateProgress({
    ...state,
    resources,
    stats: { ...state.stats, playTimeSeconds: state.stats.playTimeSeconds + dtSeconds },
  });

  if (!isStateValid(next)) {
    return { state, discarded: true };
  }
  return { state: next, discarded: false };
}
