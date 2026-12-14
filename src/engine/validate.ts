import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERA_IDS,
  PERMANENT_UPGRADE_IDS,
  TIERED_UPGRADES,
  TIERED_UPGRADE_IDS,
  type TieredUpgradeId,
} from './content';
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

/** Cada nivel es un entero entre 0 y la cantidad de niveles de la mejora. */
function tieredLevelsValid(levels: Readonly<Record<TieredUpgradeId, number>>): boolean {
  return TIERED_UPGRADE_IDS.every((id) => {
    const l = levels[id];
    return Number.isInteger(l) && l >= 0 && l <= TIERED_UPGRADES[id].tiers.length;
  });
}

/** Solo ids conocidos y sin duplicados. */
function knownUniqueIds(ids: readonly string[], known: readonly string[]): boolean {
  return ids.every((id) => known.includes(id)) && new Set(ids).size === ids.length;
}

/** Fenómenos y autocompra: contadores enteros ≥ 0, tiempos finitos y eras conocidas. */
function phenomenaValid(state: GameState): boolean {
  const { phenomenon, nextPhenomenonAt, phenomenaSeen, playTimeSeconds } = state.stats;
  const { phenomenaCaught, autobuyOff } = state.prestige;
  return (
    Number.isInteger(phenomenaSeen) &&
    phenomenaSeen >= 0 &&
    (nextPhenomenonAt === null || (Number.isFinite(nextPhenomenonAt) && nextPhenomenonAt >= 0)) &&
    (phenomenon === null ||
      (ERA_IDS.includes(phenomenon.era) &&
        Number.isFinite(phenomenon.appearedAt) &&
        phenomenon.appearedAt >= 0 &&
        phenomenon.appearedAt <= playTimeSeconds)) &&
    ERA_IDS.every((id) => Number.isInteger(phenomenaCaught[id]) && phenomenaCaught[id] >= 0) &&
    knownUniqueIds(autobuyOff, ERA_IDS)
  );
}

/**
 * Invariantes: ningún número del juego es NaN, infinito o negativo; niveles enteros en rango;
 * ids de prestige conocidos y sin repetir; no hay más Singularidades que las ganadas.
 */
export function isStateValid(state: GameState): boolean {
  const { prestige } = state;
  return (
    phenomenaValid(state) &&
    typeof state.bigBangDone === 'boolean' &&
    (state.stats.lastBurstAt === null ||
      (Number.isFinite(state.stats.lastBurstAt) &&
        state.stats.lastBurstAt >= 0 &&
        state.stats.lastBurstAt <= state.stats.playTimeSeconds)) &&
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
    (prestige.activeArchetype === null || ARCHETYPE_IDS.includes(prestige.activeArchetype)) &&
    tieredLevelsValid(prestige.tieredLevels) &&
    prestige.totalSingularities.gte(prestige.singularities)
  );
}
