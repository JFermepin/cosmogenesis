import { advancePhenomena } from './phenomena';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { GameState } from './state';
import { isStateValid } from './validate';

export { addProduction } from './production';

export interface TickResult {
  state: GameState;
  /** true si el tick produjo números inválidos y se descartó. */
  discarded: boolean;
}

/**
 * Avanza `dtSeconds` de juego. El ciclo de fenómenos solo es fiel con `dt <= PHENOMENON.visibleSeconds`:
 * con un salto mayor se descarta el visible y se reprograma el próximo desde el final (sin
 * fenómenos offline ni en segundo plano).
 */
export function tick(state: GameState, dtSeconds: number): TickResult {
  if (!state.bigBangDone) return { state, discarded: false };
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }
  const produced = addProduction(state, dtSeconds);
  const next = advancePhenomena(
    updateProgress({
      ...produced,
      stats: { ...produced.stats, playTimeSeconds: state.stats.playTimeSeconds + dtSeconds },
      prestige: {
        ...state.prestige,
        lifetimeSeconds: state.prestige.lifetimeSeconds + dtSeconds,
      },
    }),
    dtSeconds,
  );
  if (!isStateValid(next)) {
    return { state, discarded: true };
  }
  return { state: next, discarded: false };
}
