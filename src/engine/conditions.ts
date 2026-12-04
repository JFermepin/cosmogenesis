import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  PROJECTS,
  PROJECT_IDS,
  RESOURCE_IDS,
  UPGRADES,
  UPGRADE_IDS,
  type Condition,
  type EraId,
  type MilestoneCondition,
  type ResourceId,
} from './content';
import type { GameState } from './state';

export function isConditionMet(state: GameState, condition: Condition): boolean {
  switch (condition.type) {
    case 'always':
      return true;
    case 'resourceAtLeast':
      return state.resources[condition.resource].gte(condition.amount);
    case 'generatorAtLeast':
      return state.generators[condition.generator].gte(condition.count);
    case 'projectOwned':
      return state.projects.includes(condition.project);
    case 'permanentOwned':
      return state.prestige.permanentUpgrades.includes(condition.upgrade);
  }
}

export function isMilestoneConditionMet(state: GameState, condition: MilestoneCondition): boolean {
  return condition.type === 'eraUnlocked'
    ? state.unlocked.eras.includes(condition.era)
    : isConditionMet(state, condition);
}

function addMet<T extends string>(
  current: readonly T[],
  all: readonly T[],
  met: (id: T) => boolean,
): readonly T[] {
  const added = all.filter((id) => !current.includes(id) && met(id));
  return added.length === 0 ? current : [...current, ...added];
}

/**
 * Eras en secuencia: ERA_IDS está en orden (lo verifica content.test.ts) y una era solo se
 * agrega si la anterior ya está desbloqueada, en esta pasada o antes.
 */
function nextEras(state: GameState): readonly EraId[] {
  const current = state.unlocked.eras;
  const added: EraId[] = [];
  ERA_IDS.forEach((id, i) => {
    if (current.includes(id)) return;
    const previousOpen =
      i === 0 || current.includes(ERA_IDS[i - 1]) || added.includes(ERA_IDS[i - 1]);
    if (previousOpen && isConditionMet(state, ERAS[id].unlock)) added.push(id);
  });
  return added.length === 0 ? current : [...current, ...added];
}

/**
 * Agrega los ids cuyas condiciones se cumplen. Misma referencia si no cambia nada.
 * Las eras se calculan primero y en secuencia (una era exige la anterior): un generador o
 * mejora solo se desbloquea si su era ya está desbloqueada (en esta misma pasada o antes) y
 * además se cumple su `unlock`.
 */
export function updateUnlocks(state: GameState): GameState {
  const { unlocked } = state;
  const eras = nextEras(state);
  const eraOpen = (era: EraId) => eras.includes(era);
  const generators = addMet(
    unlocked.generators,
    GENERATOR_IDS,
    (id) => eraOpen(GENERATORS[id].era) && isConditionMet(state, GENERATORS[id].unlock),
  );
  const upgrades = addMet(
    unlocked.upgrades,
    UPGRADE_IDS,
    (id) => eraOpen(UPGRADES[id].era) && isConditionMet(state, UPGRADES[id].unlock),
  );
  const projects = addMet(
    unlocked.projects,
    PROJECT_IDS,
    (id) => eraOpen(PROJECTS[id].era) && isConditionMet(state, PROJECTS[id].unlock),
  );
  if (
    eras === unlocked.eras &&
    generators === unlocked.generators &&
    upgrades === unlocked.upgrades &&
    projects === unlocked.projects
  ) {
    return state;
  }
  return { ...state, unlocked: { eras, generators, upgrades, projects } };
}

/**
 * Recursos que la UI debe mostrar, en orden de contenido.
 * Devuelve un array nuevo en cada llamada: en selectores de Zustand usar useShallow.
 */
export function visibleResources(state: GameState): ResourceId[] {
  return RESOURCE_IDS.filter(
    (id) =>
      state.resources[id].gt(0) ||
      state.unlocked.generators.some((g) => GENERATORS[g].produces.resource === id),
  );
}
