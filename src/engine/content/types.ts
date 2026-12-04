import type { DecimalSource } from '../decimal';
import type { EraId, GeneratorId, MilestoneId, ProjectId, ResourceId, UpgradeId } from './ids';

export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource }
  /**
   * Lee `state.unlocked.eras` tal como está al evaluar la condición. Pensada para hitos (se
   * evalúan después de updateUnlocks). En el `unlock` de eras, generadores o mejoras vería las
   * eras previas a la pasada (un tick de atraso) y además es redundante con el gating: no usar ahí.
   */
  | { type: 'eraUnlocked'; era: EraId }
  | { type: 'projectOwned'; project: ProjectId };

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

/** Momentos especiales que la UI muestra con un modal en lugar de un aviso simple. */
export type MilestoneEvent = 'recombination' | 'mvpComplete';

/** Se registra una sola vez, al cumplirse la condición, y desbloquea su entrada del Diario. */
export interface MilestoneDef {
  id: MilestoneId;
  era: EraId;
  condition: Condition;
  event?: MilestoneEvent;
}
