import type { DecimalSource } from '../decimal';
import type { EraId, GeneratorId, ResourceId, UpgradeId } from './ids';

export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource };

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
  | { type: 'tapMultiplier'; factor: DecimalSource };

export interface UpgradeDef {
  id: UpgradeId;
  era: EraId;
  cost: { resource: ResourceId; amount: DecimalSource };
  effect: UpgradeEffect;
  unlock: Condition;
}
