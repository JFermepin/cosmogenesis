import { ARCHETYPE_IDS, CONSTANT_IDS, CONSTANT_LEVELS, PERMANENT_UPGRADE_IDS } from './content';
import { isValidDecimal, type Decimal } from './decimal';
import type { GameState } from './state';

function allValidAndNonNegative(values: Decimal[]): boolean {
  return values.every((v) => isValidDecimal(v) && v.gte(0));
}

/** Cada constante tiene un nivel entero en rango (una clave faltante o undefined es inválida). */
function levelsValid(levels: Readonly<Record<(typeof CONSTANT_IDS)[number], number>>): boolean {
  return CONSTANT_IDS.every((id) => {
    const l = levels[id];
    return Number.isInteger(l) && l >= CONSTANT_LEVELS.min && l <= CONSTANT_LEVELS.max;
  });
}

/** Solo ids conocidos y sin duplicados. */
function knownUniqueIds(ids: readonly string[], known: readonly string[]): boolean {
  return ids.every((id) => known.includes(id)) && new Set(ids).size === ids.length;
}

/**
 * Invariantes: ningún número del juego es NaN, infinito o negativo; niveles enteros en rango;
 * ids de prestige conocidos y sin repetir; no hay más Singularidades que las ganadas.
 */
export function isStateValid(state: GameState): boolean {
  const { prestige } = state;
  return (
    typeof state.bigBangDone === 'boolean' &&
    allValidAndNonNegative(Object.values(state.resources)) &&
    allValidAndNonNegative(Object.values(state.generators)) &&
    allValidAndNonNegative([
      state.stats.starsProduced,
      prestige.singularities,
      prestige.totalSingularities,
    ]) &&
    Number.isFinite(state.stats.playTimeSeconds) &&
    state.stats.playTimeSeconds >= 0 &&
    Number.isFinite(prestige.lifetimeSeconds) &&
    prestige.lifetimeSeconds >= 0 &&
    Number.isInteger(prestige.crunches) &&
    prestige.crunches >= 0 &&
    levelsValid(prestige.constants.active) &&
    levelsValid(prestige.constants.pending) &&
    knownUniqueIds(prestige.unlockedConstants, CONSTANT_IDS) &&
    knownUniqueIds(prestige.permanentUpgrades, PERMANENT_UPGRADE_IDS) &&
    knownUniqueIds(prestige.discoveredArchetypes, ARCHETYPE_IDS) &&
    prestige.totalSingularities.gte(prestige.singularities)
  );
}
