import { CONSTANT_LEVELS } from './content';
import { isValidDecimal, type Decimal } from './decimal';
import type { GameState } from './state';

function allValidAndNonNegative(values: Decimal[]): boolean {
  return values.every((v) => isValidDecimal(v) && v.gte(0));
}

function levelsValid(levels: Readonly<Record<string, number>>): boolean {
  return Object.values(levels).every(
    (l) => Number.isInteger(l) && l >= CONSTANT_LEVELS.min && l <= CONSTANT_LEVELS.max,
  );
}

/** Invariantes: ningún número del juego es NaN, infinito o negativo; niveles enteros en rango. */
export function isStateValid(state: GameState): boolean {
  const { prestige } = state;
  return (
    allValidAndNonNegative(Object.values(state.resources)) &&
    allValidAndNonNegative(Object.values(state.generators)) &&
    allValidAndNonNegative([
      state.stats.starsProduced,
      prestige.singularities,
      prestige.totalSingularities,
    ]) &&
    Number.isFinite(state.stats.playTimeSeconds) &&
    state.stats.playTimeSeconds >= 0 &&
    Number.isInteger(prestige.crunches) &&
    prestige.crunches >= 0 &&
    levelsValid(prestige.constants.active) &&
    levelsValid(prestige.constants.pending)
  );
}
