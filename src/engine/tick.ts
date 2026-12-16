import { ERA_IDS } from './content';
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
 * Produce durante `dt` y deja el reloj al final. Si un brote termina adentro, parte el paso en
 * ese instante: el resultado no depende del tamaño del paso.
 */
function produce(state: GameState, dt: number): GameState {
  const start = state.stats.playTimeSeconds;
  const end = start + dt;
  const cuts = ERA_IDS.map((era) => state.stats.surgeEndsAt[era])
    .filter((at) => at > start && at < end)
    .sort((a, b) => a - b);
  let s = state;
  let from = start;
  for (const to of [...cuts, end]) {
    // El último tramo, sin cortes, es `dt` exacto (no `end - start`, que arrastra redondeo).
    const produced = addProduction(s, cuts.length === 0 ? dt : to - from);
    s = { ...produced, stats: { ...produced.stats, playTimeSeconds: to } };
    from = to;
  }
  return s;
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
  const produced = produce(state, dtSeconds);
  const next = advancePhenomena(
    updateProgress({
      ...produced,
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
