import {
  ERAS,
  ERA_IDS,
  D,
  isEraLocked,
  missingGateUpgrades,
  nextEra,
  type Decimal,
  type EraId,
  type GameState,
  type PermanentUpgradeId,
  type ResourceId,
  type UpgradeId,
} from '@/engine';
import { currentEra } from '@/components/hud-model';

export type TimelineState = 'past' | 'current' | 'future';
export type TimelineKey = 'bigBang' | EraId;
export interface TimelinePage {
  key: TimelineKey;
  state: TimelineState;
  discovered: boolean;
}

/** Una era está descubierta si se abrió en este universo o en uno anterior. */
export function eraDiscovered(game: GameState, era: EraId): boolean {
  return game.unlocked.eras.includes(era) || ERAS[era].order <= game.prestige.furthestEra;
}

/** El Big Bang y las ocho eras, en orden, con su estado respecto de la era actual. */
export function timelinePages(game: GameState): TimelinePage[] {
  const current = ERAS[currentEra(game.unlocked.eras)].order;
  const pages: TimelinePage[] = [{ key: 'bigBang', state: 'past', discovered: true }];
  for (const era of ERA_IDS) {
    const { order } = ERAS[era];
    pages.push({
      key: era,
      state: order < current ? 'past' : order > current ? 'future' : 'current',
      discovered: eraDiscovered(game, era),
    });
  }
  return pages;
}

export interface NextEraGoal {
  era: EraId;
  resource: ResourceId;
  current: Decimal;
  target: Decimal;
  lockedBy: PermanentUpgradeId | null;
  /** Mejoras obligatorias de la era actual que todavía faltan para abrir la próxima. */
  missing: UpgradeId[];
}

/** Lo que falta para la próxima era; null si no hay (última era). */
export function nextEraGoal(game: GameState): NextEraGoal | null {
  const next = nextEra(game);
  if (next === null) return null;
  const { cost, unlock } = ERAS[next];
  if (cost === null) return null;
  return {
    era: next,
    resource: cost.resource,
    current: game.resources[cost.resource],
    target: D(cost.amount),
    lockedBy: isEraLocked(game, next) && unlock?.type === 'permanentOwned' ? unlock.upgrade : null,
    missing: missingGateUpgrades(game, ERA_IDS[ERA_IDS.indexOf(next) - 1]),
  };
}
