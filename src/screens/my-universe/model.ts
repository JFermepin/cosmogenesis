import {
  D,
  ERA_IDS,
  FINAL_PROJECT,
  GENERATORS_BY_ERA,
  MILESTONE_IDS,
  MILESTONES,
  PROJECTS,
  UPGRADES_BY_ERA,
  type ArchetypeId,
  type Decimal,
  type EraId,
  type GameState,
  type PermanentUpgradeId,
  type ResourceId,
  type UniverseRecord,
  type UpgradeId,
} from '@/engine';
import { currentEra } from '@/components/hud-model';
import { nextEraGoal } from '@/screens/timeline/timeline-model';

export type UniverseGoal =
  | { kind: 'cost'; to: 'era' | 'final'; resource: ResourceId; current: Decimal; target: Decimal }
  | { kind: 'locked'; upgrade: PermanentUpgradeId }
  | { kind: 'missing'; upgrades: UpgradeId[] };

export interface EraHistory {
  /** En este universo. */
  opened: boolean;
  generators: Decimal;
  upgrades: { got: number; total: number };
  /** Solo en la era actual. */
  goal: UniverseGoal | null;
  caught: number;
  journal: { got: number; total: number };
}

/** Lo que falta desde la era actual: la próxima era o, en la última, el proyecto final. */
function currentGoal(game: GameState, era: EraId): UniverseGoal | null {
  if (era === ERA_IDS[ERA_IDS.length - 1]) {
    if (game.projects.includes(FINAL_PROJECT)) return null;
    const { resource, amount } = PROJECTS[FINAL_PROJECT].cost;
    return {
      kind: 'cost',
      to: 'final',
      resource,
      current: game.resources[resource],
      target: D(amount),
    };
  }
  const next = nextEraGoal(game);
  if (next === null) return null;
  if (next.lockedBy !== null) return { kind: 'locked', upgrade: next.lockedBy };
  if (next.missing.length > 0) return { kind: 'missing', upgrades: next.missing };
  const { resource, current, target } = next;
  return { kind: 'cost', to: 'era', resource, current, target };
}

export function eraHistory(game: GameState, era: EraId): EraHistory {
  const opened = game.unlocked.eras.includes(era);
  const upgrades = UPGRADES_BY_ERA[era];
  const journal = MILESTONE_IDS.filter((id) => MILESTONES[id].era === era);
  return {
    opened,
    generators: GENERATORS_BY_ERA[era].reduce((sum, id) => sum.add(game.generators[id]), D(0)),
    upgrades: {
      got: upgrades.filter((id) => game.upgrades.includes(id)).length,
      total: upgrades.length,
    },
    goal: opened && currentEra(game.unlocked.eras) === era ? currentGoal(game, era) : null,
    caught: game.prestige.phenomenaCaught[era],
    journal: {
      got: journal.filter((id) => game.milestones.includes(id)).length,
      total: journal.length,
    },
  };
}

export interface UniverseList {
  current: { number: number; archetype: ArchetypeId | null; era: EraId; seconds: number };
  /** Del más nuevo al más viejo. */
  closed: UniverseRecord[];
  /** Universos cerrados de los que no quedó registro. */
  unrecorded: number;
}

export function universeList(game: GameState): UniverseList {
  const { crunches, activeArchetype, history } = game.prestige;
  return {
    current: {
      number: crunches + 1,
      archetype: activeArchetype,
      era: currentEra(game.unlocked.eras),
      seconds: game.stats.playTimeSeconds,
    },
    closed: [...history].reverse(),
    unrecorded: Math.max(0, crunches - history.length),
  };
}
