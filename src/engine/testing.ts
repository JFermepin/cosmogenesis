import { D, type DecimalSource } from './decimal';
import {
  ERAS,
  ERA_IDS,
  type EraId,
  type GeneratorId,
  type ProjectId,
  type ResourceId,
  type UpgradeId,
} from './content';
import { updateProgress } from './progress';
import { createInitialState, type GameState, type PrestigeState } from './state';

export interface StateOverrides {
  resources?: Partial<Record<ResourceId, DecimalSource>>;
  generators?: Partial<Record<GeneratorId, DecimalSource>>;
  upgrades?: UpgradeId[];
  projects?: ProjectId[];
  starsProduced?: DecimalSource;
  prestige?: Partial<PrestigeState>;
}

/** Copia los arrays y registros de prestige para que el estado no comparta referencias. */
function copyPrestige(prestige: PrestigeState): PrestigeState {
  return {
    ...prestige,
    constants: {
      active: { ...prestige.constants.active },
      pending: { ...prestige.constants.pending },
    },
    unlockedConstants: [...prestige.unlockedConstants],
    permanentUpgrades: [...prestige.permanentUpgrades],
  };
}

/** Estado inicial con overrides, y desbloqueos recalculados. */
export function makeState(overrides: StateOverrides = {}): GameState {
  const base = createInitialState();
  const resources = { ...base.resources };
  for (const [id, value] of Object.entries(overrides.resources ?? {})) {
    if (value !== undefined) resources[id as ResourceId] = D(value);
  }
  const generators = { ...base.generators };
  for (const [id, value] of Object.entries(overrides.generators ?? {})) {
    if (value !== undefined) generators[id as GeneratorId] = D(value);
  }
  return updateProgress({
    ...base,
    resources,
    generators,
    upgrades: [...(overrides.upgrades ?? [])],
    projects: [...(overrides.projects ?? [])],
    stats: {
      ...base.stats,
      starsProduced: D(overrides.starsProduced ?? base.stats.starsProduced),
    },
    prestige: copyPrestige({ ...base.prestige, ...overrides.prestige }),
  });
}

/**
 * Recursos mínimos para que estén desbloqueadas todas las eras hasta `era` inclusive, leídos
 * del contenido: los tests no dependen de los umbrales de balance.
 */
export function eraResources(era: EraId): Partial<Record<ResourceId, DecimalSource>> {
  const resources: Partial<Record<ResourceId, DecimalSource>> = {};
  for (const id of ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1)) {
    const unlock = ERAS[id].unlock;
    if (unlock.type === 'resourceAtLeast') resources[unlock.resource] = unlock.amount;
    else if (unlock.type !== 'always')
      throw new Error(`eraResources: unsupported unlock for ${id}`);
  }
  return resources;
}
