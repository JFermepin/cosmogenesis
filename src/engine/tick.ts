import { GENERATORS, GENERATOR_IDS, PRESTIGE_RESOURCE } from './content';
import { updateProgress } from './progress';
import { productionPerSecond } from './formulas';
import type { GameState } from './state';
import { isStateValid } from './validate';

export interface TickResult {
  state: GameState;
  /** true si el tick produjo números inválidos y se descartó. */
  discarded: boolean;
}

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

export function tick(state: GameState, dtSeconds: number): TickResult {
  if (!state.bigBangDone) return { state, discarded: false };
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }
  const produced = addProduction(state, dtSeconds);
  const next = updateProgress({
    ...produced,
    stats: { ...produced.stats, playTimeSeconds: state.stats.playTimeSeconds + dtSeconds },
    prestige: {
      ...state.prestige,
      lifetimeSeconds: state.prestige.lifetimeSeconds + dtSeconds,
    },
  });
  if (!isStateValid(next)) {
    return { state, discarded: true };
  }
  return { state: next, discarded: false };
}
