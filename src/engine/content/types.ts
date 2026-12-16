import type { DecimalSource } from '../decimal';
import type {
  ArchetypeId,
  ConstantId,
  EraId,
  GeneratorId,
  MilestoneEvent,
  MilestoneId,
  PermanentUpgradeId,
  ProjectId,
  ResourceId,
  TieredUpgradeId,
  UpgradeId,
} from './ids';

export type Condition =
  | { type: 'always' }
  | { type: 'resourceAtLeast'; resource: ResourceId; amount: DecimalSource }
  | { type: 'generatorAtLeast'; generator: GeneratorId; count: DecimalSource }
  | { type: 'projectOwned'; project: ProjectId }
  /** Una mejora permanente comprada (sobrevive al Big Crunch). */
  | { type: 'permanentOwned'; upgrade: PermanentUpgradeId }
  /** Una mejora de este universo comprada (la escalera de cada era se abre paso a paso). */
  | { type: 'upgradeOwned'; upgrade: UpgradeId };

/**
 * Condición de un hito. Suma `eraUnlocked`, que lee `state.unlocked.eras` ya actualizado
 * (los hitos se evalúan después de updateUnlocks). No es parte de `Condition`, así que el
 * compilador impide usarla en el `unlock` de eras, generadores, mejoras o proyectos.
 */
export type MilestoneCondition = Condition | { type: 'eraUnlocked'; era: EraId };

export interface EraDef {
  id: EraId;
  order: number;
  /**
   * Costo de comprarla (Fase 6: las eras se compran). `null` solo en la primera: la abre el
   * Big Bang.
   */
  cost: { resource: ResourceId; amount: DecimalSource } | null;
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
  /** Escalera, paso 1: multiplica el toque de la era. */
  | { type: 'eraTapMultiplier'; era: EraId; factor: DecimalSource }
  /** Escalera, paso 2: con el calor al máximo, el toque de la era vale hasta ×factor. */
  | { type: 'eraHeatCap'; era: EraId; factor: DecimalSource }
  /** Escalera, paso 3: aparecen los fenómenos de la era. */
  | { type: 'phenomena'; era: EraId }
  /** Escalera, paso 4: la era compra sola sus generadores. */
  | { type: 'autobuy'; era: EraId }
  /** Habilita la ráfaga al rojo vivo. */
  | { type: 'redHotBurst' }
  /**
   * Multiplica la producción de `target` por 1 + perUnit × unidades de `source`. Si son de la
   * misma era es una sinergia; si no, un puente entre eras.
   */
  | { type: 'generatorSynergy'; source: GeneratorId; target: GeneratorId; perUnit: number }
  /** Reemplaza el crecimiento del costo de un generador. */
  | { type: 'generatorCostGrowth'; generator: GeneratorId; growth: DecimalSource }
  /** Cazar un fenómeno de la era hace brotar otro (ver `PHENOMENON_ECHO`), que no encadena. */
  | { type: 'phenomenonEcho'; era: EraId }
  /** Cada fenómeno de la era cazado desde la compra suma `perCatch` a su producción, con tope. */
  | { type: 'phenomenonTrace'; era: EraId; perCatch: number; maxCatches: number }
  /** Cazar un fenómeno de la era multiplica su producción por `factor` durante `seconds`. */
  | { type: 'phenomenonSurge'; era: EraId; factor: number; seconds: number };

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

/** Efecto de una constante; vale `perLevel ^ nivel` (nivel 0 = sin efecto). */
export type ConstantEffect =
  | {
      type: 'generatorRate' | 'generatorCost';
      generators: readonly GeneratorId[];
      perLevel: number;
    }
  | { type: 'offlineEfficiency'; perLevel: number };

export interface ConstantDef {
  id: ConstantId;
  /** Singularidades para desbloquearla. */
  unlockCost: DecimalSource;
  effects: readonly ConstantEffect[];
}

export type PermanentEffect =
  | { type: 'eraMultiplier'; era: EraId; factor: DecimalSource }
  | { type: 'globalMultiplier'; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource }
  | { type: 'singularityMultiplier'; factor: DecimalSource }
  /** Cada universo nuevo (después de un Big Crunch) arranca con estos generadores. */
  | { type: 'startingGenerators'; generator: GeneratorId; count: DecimalSource }
  /**
   * Solo habilita contenido: el proyecto tiene `unlock: permanentOwned` de esta permanente
   * (lo verifica content.test.ts). Las fórmulas lo ignoran.
   */
  | { type: 'unlocksProject'; project: ProjectId };

/** Compra única en Singularidades; sobrevive al Big Crunch. */
export interface PermanentUpgradeDef {
  id: PermanentUpgradeId;
  cost: DecimalSource;
  effect: PermanentEffect;
}

export interface LevelRange {
  min?: number;
  max?: number;
}

/** Condición de un arquetipo sobre los niveles de las constantes. */
export interface ArchetypeCondition {
  /** Cada constante listada tiene que estar desbloqueada y con su nivel dentro del rango. */
  levels?: Partial<Record<ConstantId, LevelRange>>;
  /** Todas las constantes desbloqueadas (al menos una) con |nivel| ≥ este valor. */
  allUnlockedAbsAtLeast?: number;
}

export type ArchetypeEffect =
  | { type: 'globalMultiplier'; factor: DecimalSource }
  | { type: 'generatorMultiplier'; generators: readonly GeneratorId[]; factor: DecimalSource }
  | { type: 'tapMultiplier'; factor: DecimalSource }
  /** Multiplica la eficiencia offline; el total se acota a OFFLINE_EFFICIENCY_CAP. */
  | { type: 'offlineEfficiency'; factor: DecimalSource }
  | { type: 'projectCost'; project: ProjectId; factor: DecimalSource };

export interface ArchetypeDef {
  id: ArchetypeId;
  condition: ArchetypeCondition;
  effect: ArchetypeEffect;
}

/**
 * Mejora permanente por niveles, en Singularidades; sobrevive al Big Crunch. `tiers[n]` es el
 * nivel n + 1: lo que cuesta subir a él y el valor que da.
 */
export interface TieredUpgradeDef {
  id: TieredUpgradeId;
  /**
   * `heatTapCap`: multiplica el techo del calor de cada era (nivel 0: ×1).
   * `phenomenonInterval`: multiplica el intervalo entre fenómenos (nivel 0: ×1; baja por nivel).
   */
  effect: 'heatTapCap' | 'phenomenonInterval';
  tiers: readonly { cost: DecimalSource; value: DecimalSource }[];
}
