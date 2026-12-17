import { ERA_IDS } from './content';
import { advanceMechanics, copyCeilingIn } from './mechanics';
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
 * Produce durante `dt` y deja el reloj al final. Parte el paso donde termina un brote y donde la
 * autocopia llega a su techo: el resultado no depende del tamaño del paso. Con `frozen` la presión y
 * la autocopia conservan su valor.
 */
function produce(state: GameState, dt: number, frozen: boolean): GameState {
  const start = state.stats.playTimeSeconds;
  const end = start + dt;
  const ceiling = frozen ? null : copyCeilingIn(state);
  const cuts = [
    ...ERA_IDS.map((era) => state.stats.surgeEndsAt[era]),
    ...(ceiling === null ? [] : [start + ceiling]),
  ]
    .filter((at) => at > start && at < end)
    .sort((a, b) => a - b);
  let s = state;
  let from = start;
  for (const to of [...cuts, end]) {
    // El último tramo, sin cortes, es `dt` exacto (no `end - start`, que arrastra redondeo).
    const span = cuts.length === 0 ? dt : to - from;
    // La autocopia crece en línea recta: producir con su valor a mitad del tramo da el total exacto.
    const halfway = frozen ? s : advanceMechanics(s, span / 2);
    const produced = addProduction(halfway, span);
    s = frozen ? produced : advanceMechanics(produced, span / 2);
    s = { ...s, stats: { ...s.stats, playTimeSeconds: to } };
    from = to;
  }
  return s;
}

/**
 * Avanza `dtSeconds` de juego. El ciclo de fenómenos solo es fiel con `dt <= PHENOMENON.visibleSeconds`:
 * con un salto mayor se descarta el visible y se reprograma el próximo desde el final (sin
 * fenómenos offline ni en segundo plano). `frozen`: la presión y la autocopia no avanzan (offline).
 */
export function tick(state: GameState, dtSeconds: number, frozen = false): TickResult {
  if (!state.bigBangDone) return { state, discarded: false };
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) {
    return { state, discarded: false };
  }
  const produced = produce(state, dtSeconds, frozen);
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
