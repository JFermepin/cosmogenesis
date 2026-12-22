import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERAS,
  ERA_IDS,
  MECHANIC_CLOCK_LIMITS,
  PERMANENT_UPGRADE_IDS,
  PHENOMENA_SEEN_LIMIT,
  PHENOMENON,
  PHENOMENON_ECHO,
  PHENOMENON_SLOTS,
  TIERED_UPGRADES,
  TIERED_UPGRADE_IDS,
  UNIVERSE_HISTORY_LIMIT,
  type TieredUpgradeId,
} from './content';
import { isValidDecimal, type Decimal } from './decimal';
import type { ActivePhenomenon, GameState, PendingEcho, UniverseRecord } from './state';

/** El orden de la última era del contenido. */
const LAST_ERA_ORDER = ERAS[ERA_IDS[ERA_IDS.length - 1]].order;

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

/** El historial: dentro del tope, en orden, sin repetir y sin universos que no se cerraron. */
function historyValid(history: readonly UniverseRecord[], crunches: number): boolean {
  return (
    history.length <= UNIVERSE_HISTORY_LIMIT &&
    history.every(
      (u, i) =>
        Number.isInteger(u.number) &&
        u.number > (i === 0 ? 0 : history[i - 1].number) &&
        u.number <= crunches &&
        ERA_IDS.includes(u.era) &&
        (u.archetype === null || ARCHETYPE_IDS.includes(u.archetype)) &&
        Number.isFinite(u.seconds) &&
        u.seconds >= 0 &&
        allValidAndNonNegative([u.singularities]),
    )
  );
}

/**
 * Los fenómenos a la vista: como mucho `maxVisible`, cada uno de una era conocida, aparecido ya
 * y numerado dentro de lo visto, en un cuadrante que existe; ni `n` ni cuadrante repetidos.
 */
function visiblePhenomenaValid(
  phenomena: readonly ActivePhenomenon[],
  seen: number,
  playTimeSeconds: number,
): boolean {
  return (
    phenomena.length <= PHENOMENON.maxVisible &&
    phenomena.every(
      (p) =>
        ERA_IDS.includes(p.era) &&
        Number.isFinite(p.appearedAt) &&
        p.appearedAt >= 0 &&
        p.appearedAt <= playTimeSeconds &&
        Number.isInteger(p.n) &&
        p.n >= 1 &&
        p.n <= seen &&
        Number.isInteger(p.slot) &&
        p.slot >= 0 &&
        p.slot < PHENOMENON_SLOTS &&
        typeof p.echo === 'boolean',
    ) &&
    new Set(phenomena.map((p) => p.n)).size === phenomena.length &&
    new Set(phenomena.map((p) => p.slot)).size === phenomena.length
  );
}

/** Ecos por brotar: eras conocidas, a tiempo, y sin pisar el lugar ni el cuadrante de otro. */
function echoesValid(
  echoes: readonly PendingEcho[],
  phenomena: readonly ActivePhenomenon[],
  playTimeSeconds: number,
): boolean {
  const slots = [...phenomena, ...echoes].map((p) => p.slot);
  return (
    slots.length <= PHENOMENON.maxVisible &&
    new Set(slots).size === slots.length &&
    echoes.every(
      (e) =>
        ERA_IDS.includes(e.era) &&
        Number.isFinite(e.at) &&
        e.at >= 0 &&
        e.at <= playTimeSeconds + PHENOMENON_ECHO.delaySeconds &&
        Number.isInteger(e.slot) &&
        e.slot >= 0 &&
        e.slot < PHENOMENON_SLOTS,
    )
  );
}

/** Fenómenos y autocompra: contadores enteros ≥ 0, tiempos finitos y eras conocidas. */
function phenomenaValid(state: GameState): boolean {
  const { phenomena, nextPhenomenonAt, phenomenaSeen, playTimeSeconds } = state.stats;
  const { echoes, phenomenonTraces, surgeEndsAt } = state.stats;
  const { phenomenaCaught, autobuyOff } = state.prestige;
  return (
    Number.isInteger(phenomenaSeen) &&
    phenomenaSeen >= 0 &&
    phenomenaSeen < PHENOMENA_SEEN_LIMIT &&
    (nextPhenomenonAt === null || (Number.isFinite(nextPhenomenonAt) && nextPhenomenonAt >= 0)) &&
    visiblePhenomenaValid(phenomena, phenomenaSeen, playTimeSeconds) &&
    echoesValid(echoes, phenomena, playTimeSeconds) &&
    ERA_IDS.every((id) => Number.isInteger(phenomenonTraces[id]) && phenomenonTraces[id] >= 0) &&
    ERA_IDS.every((id) => Number.isFinite(surgeEndsAt[id]) && surgeEndsAt[id] >= 0) &&
    ERA_IDS.every((id) => Number.isInteger(phenomenaCaught[id]) && phenomenaCaught[id] >= 0) &&
    knownUniqueIds(autobuyOff, ERA_IDS)
  );
}

/** Mecánicas de las eras nuevas: fusiones enteras, un lado conocido y relojes dentro de su tope. */
function mechanicsValid(state: GameState): boolean {
  const { merges, orbit, orbitMovedAt, pressureSeconds, copySeconds, playTimeSeconds } =
    state.stats;
  const within = (value: number, max: number) => value >= 0 && value <= max;
  return (
    Number.isInteger(merges) &&
    merges >= 0 &&
    (orbit === 'inner' || orbit === 'outer') &&
    (orbitMovedAt === null || within(orbitMovedAt, playTimeSeconds)) &&
    within(pressureSeconds, MECHANIC_CLOCK_LIMITS.pressureSeconds) &&
    within(copySeconds, MECHANIC_CLOCK_LIMITS.copySeconds)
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
    mechanicsValid(state) &&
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
    Number.isInteger(prestige.furthestEra) &&
    prestige.furthestEra >= 0 &&
    prestige.furthestEra <= LAST_ERA_ORDER &&
    levelsValid(prestige.constants.active) &&
    levelsValid(prestige.constants.pending) &&
    knownUniqueIds(prestige.unlockedConstants, CONSTANT_IDS) &&
    knownUniqueIds(prestige.permanentUpgrades, PERMANENT_UPGRADE_IDS) &&
    knownUniqueIds(prestige.discoveredArchetypes, ARCHETYPE_IDS) &&
    (prestige.activeArchetype === null || ARCHETYPE_IDS.includes(prestige.activeArchetype)) &&
    tieredLevelsValid(prestige.tieredLevels) &&
    historyValid(prestige.history, prestige.crunches) &&
    prestige.totalSingularities.gte(prestige.singularities)
  );
}
