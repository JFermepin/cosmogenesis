import { D, type DecimalSource } from './decimal';
import {
  ERAS,
  ERA_GATE_UPGRADES,
  ERA_IDS,
  UPGRADES,
  type EraId,
  type GeneratorId,
  type ProjectId,
  type ResourceId,
  type TieredUpgradeId,
  type UpgradeEffect,
  type UpgradeId,
} from './content';
import { archetypeFor } from './archetypes';
import { updateProgress } from './progress';
import {
  createInitialState,
  eraCounts,
  tieredLevels,
  type GameState,
  type PrestigeState,
} from './state';

export interface StateOverrides {
  resources?: Partial<Record<ResourceId, DecimalSource>>;
  generators?: Partial<Record<GeneratorId, DecimalSource>>;
  upgrades?: UpgradeId[];
  projects?: ProjectId[];
  starsProduced?: DecimalSource;
  /** Los registros por id pueden ser parciales: lo que falte vale 0. */
  prestige?: Partial<Omit<PrestigeState, 'tieredLevels' | 'phenomenaCaught'>> & {
    tieredLevels?: Partial<Record<TieredUpgradeId, number>>;
    phenomenaCaught?: Partial<Record<EraId, number>>;
  };
  /** Abre las eras hasta esta inclusive (como si se hubieran comprado). */
  era?: EraId;
  /** Default true: los tests arrancan después del Big Bang. */
  bigBangDone?: boolean;
}

/** Si el test no fija el arquetipo activo, sale de las constantes activas que pide. */
function withArchetype(prestige: PrestigeState, overrides: StateOverrides): PrestigeState {
  if (overrides.prestige?.activeArchetype !== undefined) return prestige;
  return {
    ...prestige,
    activeArchetype: archetypeFor(prestige.constants.active, prestige.unlockedConstants),
  };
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
    discoveredArchetypes: [...prestige.discoveredArchetypes],
    tieredLevels: { ...tieredLevels(prestige.tieredLevels) },
    phenomenaCaught: eraCounts(prestige.phenomenaCaught),
    autobuyOff: [...prestige.autobuyOff],
    history: [...prestige.history],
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
    prestige: copyPrestige(
      withArchetype(
        {
          ...base.prestige,
          ...overrides.prestige,
          tieredLevels: tieredLevels(overrides.prestige?.tieredLevels),
          phenomenaCaught: eraCounts(overrides.prestige?.phenomenaCaught),
        },
        overrides,
      ),
    ),
    bigBangDone: overrides.bigBangDone ?? true,
    unlocked: {
      ...base.unlocked,
      eras:
        overrides.era === undefined || overrides.bigBangDone === false
          ? []
          : ERA_IDS.slice(0, ERA_IDS.indexOf(overrides.era) + 1),
    },
  });
}

/**
 * Lo que cuestan las eras hasta `era` inclusive, leído del contenido: alcanza para comprarlas
 * en orden. No las abre (para eso, la opción `era` de makeState).
 */
export function eraResources(era: EraId): Partial<Record<ResourceId, DecimalSource>> {
  const resources: Partial<Record<ResourceId, DecimalSource>> = {};
  for (const id of ERA_IDS.slice(0, ERA_IDS.indexOf(era) + 1)) {
    const cost = ERAS[id].cost;
    if (cost) resources[cost.resource] = cost.amount;
  }
  return resources;
}

/** El efecto de una mejora, con su tipo: falla si el contenido cambió de tipo. */
export function effectOf<T extends UpgradeEffect['type']>(
  id: UpgradeId,
  type: T,
): Extract<UpgradeEffect, { type: T }> {
  const { effect } = UPGRADES[id];
  if (effect.type !== type) throw new Error(`${id} is not ${type}`);
  return effect as Extract<UpgradeEffect, { type: T }>;
}

/** Las mejoras obligatorias de las eras hasta `era` inclusive: con ellas se puede pasar a la siguiente. */
export function gateUpgrades(era: EraId): UpgradeId[] {
  const last = ERAS[era].order;
  return ERA_GATE_UPGRADES.filter((id) => ERAS[UPGRADES[id].era].order <= last);
}
