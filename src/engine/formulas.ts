import { AFFORD_TOLERANCE, canAfford } from './afford';
import { activeArchetype, archetypeFactor, archetypeGeneratorFactor } from './archetypes';
import { D, snapDecimal, type Decimal, type DecimalSource } from './decimal';
import {
  ARCHETYPES,
  CONSTANTS,
  COSMIC_MEMORY_FACTOR,
  ERAS,
  ERA_IDS,
  CONSTANT_IDS,
  GENERATORS,
  GENERATOR_IDS,
  GENERATOR_THRESHOLDS,
  OFFLINE_EFFICIENCY_BASE,
  OFFLINE_EFFICIENCY_CAP,
  PERMANENT_UPGRADES,
  PROJECTS,
  TAP_BASE_BY_ERA,
  TAP_RESOURCE_BY_ERA,
  THRESHOLD_FACTOR,
  TIERED_UPGRADES,
  UPGRADES,
  type ConstantEffect,
  type ConstantId,
  type EraId,
  type GeneratorId,
  type GeneratorThreshold,
  type ProjectId,
  type ResourceId,
  type TieredUpgradeId,
  type UpgradeEffect,
} from './content';
import type { GameState } from './state';

/** perLevel^level, sin ruido de pow; 1 exacto en el nivel 0. */
export function levelFactor(perLevel: number, level: number): Decimal {
  return level === 0 ? D(1) : snapDecimal(D(perLevel).pow(level));
}

/** Producto de los efectos `kind` de las constantes ACTIVAS sobre un generador. */
export function constantFactor(
  state: GameState,
  generator: GeneratorId,
  kind: 'generatorRate' | 'generatorCost',
): Decimal {
  let acc = D(1);
  for (const id of CONSTANT_IDS) {
    const level = state.prestige.constants.active[id];
    if (level === 0) continue;
    for (const effect of CONSTANTS[id].effects) {
      if (effect.type === kind && effect.generators.includes(generator)) {
        acc = acc.mul(levelFactor(effect.perLevel, level));
      }
    }
  }
  return acc;
}

/** Multiplicador de las mejoras permanentes sobre un generador (por era y global). */
export function permanentGeneratorMultiplier(state: GameState, id: GeneratorId): Decimal {
  const era = GENERATORS[id].era;
  return state.prestige.permanentUpgrades.reduce((acc, upgradeId) => {
    const effect = PERMANENT_UPGRADES[upgradeId].effect;
    if (effect.type === 'globalMultiplier') return acc.mul(effect.factor);
    if (effect.type === 'eraMultiplier' && effect.era === era) return acc.mul(effect.factor);
    return acc;
  }, D(1));
}

/** Producto de los factores permanentes de un tipo que no depende del generador. */
export function permanentFactor(
  state: GameState,
  type: 'tapMultiplier' | 'singularityMultiplier',
): Decimal {
  return state.prestige.permanentUpgrades.reduce((acc, upgradeId) => {
    const effect = PERMANENT_UPGRADES[upgradeId].effect;
    return effect.type === type ? acc.mul(effect.factor) : acc;
  }, D(1));
}

/**
 * Cuánto crece el costo de un generador por unidad: el del contenido, o el de la mejora comprada
 * que lo reemplaza (`generatorCostGrowth`). Única fuente para el costo unitario y los lotes.
 */
export function generatorGrowth(state: GameState, id: GeneratorId): Decimal {
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect = UPGRADES[upgradeId].effect;
    return effect.type === 'generatorCostGrowth' && effect.generator === id
      ? D(effect.growth)
      : acc;
  }, D(GENERATORS[id].cost.growth));
}

export function generatorCost(state: GameState, id: GeneratorId): Decimal {
  return snapDecimal(
    D(GENERATORS[id].cost.base)
      .mul(generatorGrowth(state, id).pow(state.generators[id]))
      .mul(constantFactor(state, id, 'generatorCost')),
  );
}

/**
 * Lo que cuestan las próximas `count` unidades de un generador (suma geométrica):
 * costo actual × (growth^count − 1) / (growth − 1).
 */
export function bulkCost(state: GameState, id: GeneratorId, count: number): Decimal {
  if (!(count >= 1)) return D(0);
  const growth = generatorGrowth(state, id);
  const unit = generatorCost(state, id);
  // Con growth 1 la suma geométrica degenera en unidad × cantidad (y dividiría por 0).
  if (growth.eq(1)) return snapDecimal(unit.mul(count));
  return snapDecimal(unit.mul(growth.pow(count).sub(1)).div(growth.sub(1)));
}

/** Cuántas unidades del generador alcanza a pagar el saldo actual (0 si ninguna). */
export function maxAffordable(state: GameState, id: GeneratorId): number {
  const balance = state.resources[GENERATORS[id].cost.resource];
  const unit = generatorCost(state, id);
  if (balance.lt(unit.mul(1 - AFFORD_TOLERANCE))) return 0;
  const g = generatorGrowth(state, id);
  // n = floor(log_g(saldo · (g − 1) / costo + 1)); se corrige ±1 por redondeo. Con growth 1 el
  // costo es lineal: n = floor(saldo / costo).
  const estimate = g.eq(1)
    ? balance.div(unit).toNumber()
    : balance.mul(g.sub(1)).div(unit).add(1).log(g).toNumber();
  if (!Number.isFinite(estimate)) return 1;
  let n = Math.max(1, Math.floor(estimate));
  // Más allá de 2^53 un entero ya no cambia al sumarle 1: no hay nada que corregir (y los
  // bucles de abajo no terminarían).
  if (n >= Number.MAX_SAFE_INTEGER) return n;
  // El error del logaritmo es de ±1 unidad: unas pocas vueltas alcanzan.
  for (let i = 0; i < 4 && n > 1 && !canAfford(balance, bulkCost(state, id, n)); i++) n--;
  for (let i = 0; i < 4 && canAfford(balance, bulkCost(state, id, n + 1)); i++) n++;
  return n;
}

/** THRESHOLD_FACTOR elevado a la cantidad de umbrales alcanzados por el generador. */
export function thresholdMultiplier(state: GameState, id: GeneratorId): Decimal {
  const owned = state.generators[id];
  const reached = GENERATOR_THRESHOLDS.filter((t) => owned.gte(t)).length;
  return reached === 0 ? D(1) : snapDecimal(D(THRESHOLD_FACTOR).pow(reached));
}

/** El próximo umbral del generador, o null si ya pasó el último. */
export function nextThreshold(state: GameState, id: GeneratorId): GeneratorThreshold | null {
  const owned = state.generators[id];
  return GENERATOR_THRESHOLDS.find((t) => owned.lt(t)) ?? null;
}

/** Lo que multiplica ahora una sinergia o un puente: 1 + perUnit × unidades de `source`. */
export function synergyMultiplier(
  state: GameState,
  effect: Extract<UpgradeEffect, { type: 'generatorSynergy' }>,
): Decimal {
  return snapDecimal(state.generators[effect.source].mul(effect.perUnit).add(1));
}

/** Trazas que cuentan: los fenómenos de la era cazados desde la compra, hasta el tope. */
export function traceCount(
  state: GameState,
  effect: Extract<UpgradeEffect, { type: 'phenomenonTrace' }>,
): number {
  return Math.min(state.stats.phenomenonTraces[effect.era], effect.maxCatches);
}

/** Lo que multiplican ahora las trazas de los fenómenos cazados de la era del efecto. */
export function traceMultiplier(
  state: GameState,
  effect: Extract<UpgradeEffect, { type: 'phenomenonTrace' }>,
): Decimal {
  return snapDecimal(D(effect.perCatch).mul(traceCount(state, effect)).add(1));
}

/** Segundos de juego que le quedan al brote de la era; 0 si no hay. */
export function surgeSecondsLeft(state: GameState, era: EraId): number {
  return Math.max(0, state.stats.surgeEndsAt[era] - state.stats.playTimeSeconds);
}

/** Lo que multiplican a su era `merges` fusiones: los bonos se suman. */
export function mergeMultiplier(
  effect: Extract<UpgradeEffect, { type: 'merge' }>,
  merges: number,
): number {
  return 1 + effect.bonus * merges;
}

/** Lo que multiplica la autocopia después de crecer `copySeconds`: de 1 al techo, en línea recta. */
export function selfCopyMultiplier(
  effect: Extract<UpgradeEffect, { type: 'selfCopy' }>,
  copySeconds: number,
): number {
  return 1 + (effect.max - 1) * Math.min(1, copySeconds / effect.fullSeconds);
}

/** El lado elegido de la órbita gana y el otro pierde; los demás generadores no cambian. */
function orbitFactor(
  state: GameState,
  effect: Extract<UpgradeEffect, { type: 'orbit' }>,
  id: GeneratorId,
): number {
  if (id !== effect.inner && id !== effect.outer) return 1;
  return id === effect[state.stats.orbit] ? effect.boost : effect.penalty;
}

/** Lo que aporta una mejora comprada a la producción del generador `id`, de la era `era`. */
function upgradeFactor(
  state: GameState,
  effect: UpgradeEffect,
  id: GeneratorId,
  era: EraId,
): DecimalSource {
  switch (effect.type) {
    case 'generatorMultiplier':
      return effect.generator === id ? effect.factor : 1;
    case 'eraMultiplier':
      return effect.era === era ? effect.factor : 1;
    case 'generatorSynergy':
      return effect.target === id ? synergyMultiplier(state, effect) : 1;
    case 'phenomenonTrace':
      return effect.era === era ? traceMultiplier(state, effect) : 1;
    case 'phenomenonSurge':
      return effect.era === era && surgeSecondsLeft(state, era) > 0 ? effect.factor : 1;
    case 'merge':
      return effect.era === era ? mergeMultiplier(effect, state.stats.merges) : 1;
    case 'orbit':
      return orbitFactor(state, effect, id);
    case 'selfCopy':
      return effect.generator === id ? selfCopyMultiplier(effect, state.stats.copySeconds) : 1;
    default:
      return 1;
  }
}

/** Memoria cósmica de la era: lo que multiplica su producción (1 si todavía no se superó). */
export function cosmicMemory(state: GameState, era: EraId): number {
  return ERAS[era].order < state.prestige.furthestEra ? COSMIC_MEMORY_FACTOR : 1;
}

export function generatorMultiplier(state: GameState, id: GeneratorId): Decimal {
  const era = GENERATORS[id].era;
  const fromUpgrades = state.upgrades.reduce(
    (acc, upgradeId) => acc.mul(upgradeFactor(state, UPGRADES[upgradeId].effect, id, era)),
    D(1),
  );
  return fromUpgrades
    .mul(permanentGeneratorMultiplier(state, id))
    .mul(constantFactor(state, id, 'generatorRate'))
    .mul(thresholdMultiplier(state, id))
    .mul(archetypeGeneratorFactor(state, id))
    .mul(cosmicMemory(state, era));
}

export function productionPerSecond(state: GameState, id: GeneratorId): Decimal {
  return state.generators[id]
    .mul(GENERATORS[id].produces.perSecond)
    .mul(generatorMultiplier(state, id));
}

export function resourceRatePerSecond(state: GameState, resource: ResourceId): Decimal {
  return GENERATOR_IDS.filter((id) => GENERATORS[id].produces.resource === resource).reduce(
    (acc, id) => acc.add(productionPerSecond(state, id)),
    D(0),
  );
}

/** Valor del nivel actual de una mejora por niveles; `base` en el nivel 0. */
export function tierValue(state: GameState, id: TieredUpgradeId, base: DecimalSource): Decimal {
  const level = state.prestige.tieredLevels[id];
  return level === 0 ? D(base) : D(TIERED_UPGRADES[id].tiers[level - 1].value);
}

/** Producto de los `factor` de las mejoras compradas con efecto `type` sobre la era. */
function eraUpgradeFactor(
  state: GameState,
  type: 'eraTapMultiplier' | 'eraHeatCap',
  era: EraId,
): Decimal {
  return state.upgrades.reduce((acc, upgradeId) => {
    const effect: UpgradeEffect = UPGRADES[upgradeId].effect;
    return effect.type === type && effect.era === era ? acc.mul(effect.factor) : acc;
  }, D(1));
}

/** Si alguna mejora comprada tiene un efecto que cumple `match`. */
export function hasUpgradeEffect(
  state: GameState,
  match: (effect: UpgradeEffect) => boolean,
): boolean {
  return state.upgrades.some((id) => match(UPGRADES[id].effect));
}

/** Multiplicador de las mejoras de toque de la era (escalera, paso 1). */
export function eraTapMultiplier(state: GameState, era: EraId): Decimal {
  return eraUpgradeFactor(state, 'eraTapMultiplier', era);
}

/**
 * Techo del calor de la era: factor del paso 2 (1 si no se compró) × valor de la Forja (1 en el
 * nivel 0).
 */
export function heatCap(state: GameState, era: EraId): Decimal {
  return snapDecimal(
    eraUpgradeFactor(state, 'eraHeatCap', era).mul(tierValue(state, 'stellarForge', 1)),
  );
}

/** Multiplicador del toque de la era por calor: 1 + (techo − 1) · calor, con el calor en [0, 1]. */
export function heatTapMultiplier(state: GameState, heat: number, era: EraId): Decimal {
  const h = Number.isFinite(heat) ? Math.min(1, Math.max(0, heat)) : 0;
  return snapDecimal(heatCap(state, era).sub(1).mul(h).add(1));
}

/** Costo de un proyecto, con el efecto del arquetipo activo. */
export function projectCost(state: GameState, id: ProjectId): Decimal {
  const base = D(PROJECTS[id].cost.amount);
  const archetype = activeArchetype(state);
  if (archetype === null) return base;
  const effect = ARCHETYPES[archetype].effect;
  return effect.type === 'projectCost' && effect.project === id
    ? snapDecimal(base.mul(effect.factor))
    : base;
}

/** Multiplicadores globales del toque (permanentes y arquetipo), iguales para todas las eras. */
export function tapValue(state: GameState): Decimal {
  return permanentFactor(state, 'tapMultiplier').mul(archetypeFactor(state, 'tapMultiplier'));
}

/** Lo que suma un toque de un recurso de toque: una era, su recurso y la cantidad. */
export interface TapGain {
  era: EraId;
  resource: ResourceId;
  amount: Decimal;
}

/**
 * Lo que paga un toque con `heat`, en orden de eras: el recurso de toque de cada era desbloqueada.
 * Cada uno vale `TAP_BASE_BY_ERA × mejoras de toque de la era × tapValue × calor de la era`:
 * un valor fijo, que pierde peso a medida que crecen los generadores.
 */
export function tapGains(state: GameState, heat = 0): TapGain[] {
  const global = tapValue(state);
  return ERA_IDS.flatMap((era) => {
    const resource = TAP_RESOURCE_BY_ERA[era];
    const base = TAP_BASE_BY_ERA[era];
    if (resource === undefined || base === undefined || !state.unlocked.eras.includes(era)) {
      return [];
    }
    const amount = D(base)
      .mul(eraTapMultiplier(state, era))
      .mul(global)
      .mul(heatTapMultiplier(state, heat, era));
    return [{ era, resource, amount: snapDecimal(amount) }];
  });
}

/** Eficiencia del progreso offline (Fase 4): base × efectos `offlineEfficiency` activos. */
export function offlineEfficiency(state: GameState): Decimal {
  let acc = D(OFFLINE_EFFICIENCY_BASE);
  for (const id of CONSTANT_IDS) {
    const level = state.prestige.constants.active[id];
    if (level === 0) continue;
    for (const effect of CONSTANTS[id].effects) {
      if (effect.type === 'offlineEfficiency') acc = acc.mul(levelFactor(effect.perLevel, level));
    }
  }
  acc = acc.mul(archetypeFactor(state, 'offlineEfficiency'));
  return acc.gt(OFFLINE_EFFICIENCY_CAP) ? D(OFFLINE_EFFICIENCY_CAP) : acc;
}

/** Un efecto de constante evaluado en un nivel, para mostrarlo en la UI. */
export interface ConstantEffectView {
  type: ConstantEffect['type'];
  generators: readonly GeneratorId[];
  factor: Decimal;
  /** true si ayuda al jugador (sube una tasa o la eficiencia, o baja un costo). */
  beneficial: boolean;
  /** true si el factor es 1 (nivel 0). */
  neutral: boolean;
}

export function constantEffects(id: ConstantId, level: number): ConstantEffectView[] {
  return CONSTANTS[id].effects.map((effect) => {
    const factor = levelFactor(effect.perLevel, level);
    return {
      type: effect.type,
      generators: effect.type === 'offlineEfficiency' ? [] : effect.generators,
      factor,
      beneficial: effect.type === 'generatorCost' ? factor.lt(1) : factor.gt(1),
      neutral: factor.eq(1),
    };
  });
}
