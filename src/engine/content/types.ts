import type { DecimalSource } from '../decimal';
import type {
  EraId,
  GeneratorId,
  MilestoneEvent,
  MilestoneId,
  ProjectId,
  ResourceId,
  UpgradeId,
} from './ids';

export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource }
  | { type: 'projectOwned'; project: ProjectId };

/**
 * Condición de un hito. Suma `eraUnlocked`, que lee `state.unlocked.eras` ya actualizado
 * (los hitos se evalúan después de updateUnlocks). No es parte de `Condition`, así que el
 * compilador impide usarla en el `unlock` de eras, generadores, mejoras o proyectos.
 */
export type MilestoneCondition = Condition | { type: 'eraUnlocked'; era: EraId };

export interface EraDef {
  id: EraId;
  order: number;
  unlock: Condition;
}

export interface ResourceDef {
  id: ResourceId;
  era: EraId;
}

export interface GeneratorDef {
  id: GeneratorId;
  era: EraId;
  /** costo(n) = base * growth^n, con n = cantidad ya comprada */
  cost: { resource: ResourceId; base: DecimalSource; growth: DecimalSource };
  produces: { resource: ResourceId; perSecond: DecimalSource };
  unlock: Condition;
}

export type UpgradeEffect =
  | { type: 'generatorMultiplier'; generator: GeneratorId; factor: DecimalSource }
  /** Multiplica la producción de todos los generadores de la era. */
  | { type: 'eraMultiplier'; era: EraId; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource };

export interface UpgradeDef {
  id: UpgradeId;
  era: EraId;
  cost: { resource: ResourceId; amount: DecimalSource };
  effect: UpgradeEffect;
  unlock: Condition;
}

/** Compra única de costo fijo (sin crecimiento). */
export interface ProjectDef {
  id: ProjectId;
  era: EraId;
  cost: { resource: ResourceId; amount: DecimalSource };
  unlock: Condition;
}

/** Se registra una sola vez, al cumplirse la condición, y desbloquea su entrada del Diario. */
export interface MilestoneDef {
  id: MilestoneId;
  era: EraId;
  condition: MilestoneCondition;
  event?: MilestoneEvent;
}
