import { archetypeFor } from './archetypes';
import { canAfford, spend } from './afford';
import {
  CONSTANTS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  CRUNCH_UNLOCK,
  ERAS,
  ERA_IDS,
  PERMANENT_UPGRADES,
  TIERED_UPGRADES,
  SINGULARITY_GAIN,
  UNIVERSE_HISTORY_LIMIT,
  type ConstantId,
  type EraId,
  type PermanentUpgradeId,
  type TieredUpgradeId,
} from './content';
import { isValidDecimal, snapDecimal, type Decimal } from './decimal';
import { permanentFactor } from './formulas';
import { updateProgress } from './progress';
import {
  createInitialState,
  type GameState,
  type PrestigeState,
  type UniverseRecord,
} from './state';

/** Producto de los `singularityFactor` de las eras abiertas en este universo. */
function eraSingularityFactor(state: GameState): number {
  return state.unlocked.eras.reduce((acc, id) => acc * (ERAS[id].singularityFactor ?? 1), 1);
}

/** Orden de la era más lejana abierta, contando los universos ya cerrados. */
function furthestEra(state: GameState): number {
  return Math.max(state.prestige.furthestEra, ...state.unlocked.eras.map((id) => ERAS[id].order));
}

/** La era más lejana abierta en este universo (`ERA_IDS` está en orden). */
function universeEra(state: GameState): EraId {
  return ERA_IDS.reduce((far, id) => (state.unlocked.eras.includes(id) ? id : far), ERA_IDS[0]);
}

/** El historial con este universo cerrado al final; se arma antes de reiniciar. */
function closedHistory(state: GameState, gain: Decimal): UniverseRecord[] {
  const { history, crunches, activeArchetype } = state.prestige;
  const record: UniverseRecord = {
    number: crunches + 1,
    archetype: activeArchetype,
    era: universeEra(state),
    seconds: state.stats.playTimeSeconds,
    singularities: gain,
  };
  return [...history, record].slice(-UNIVERSE_HISTORY_LIMIT);
}

/** k · producido^p · multiplicadores, sin redondear (el simulador mide tasas con esto). */
export function singularityGainExact(state: GameState): Decimal {
  const { k, p } = SINGULARITY_GAIN;
  return state.stats.starsProduced
    .pow(p)
    .mul(k)
    .mul(permanentFactor(state, 'singularityMultiplier'))
    .mul(eraSingularityFactor(state));
}

/** Singularidades que daría un Big Crunch ahora (entero). */
export function singularityGain(state: GameState): Decimal {
  return snapDecimal(singularityGainExact(state)).floor();
}

/**
 * Disponible desde la primera galaxia enana, si la ganancia llega a 1. Exige valores finitos:
 * en break_eternity `D(NaN).gte(1)` es true.
 */
export function canBigCrunch(state: GameState): boolean {
  const stars = state.stats.starsProduced;
  if (!isValidDecimal(stars) || !stars.gte(1)) return false;
  if (!state.generators[CRUNCH_UNLOCK.generator].gte(CRUNCH_UNLOCK.count)) return false;
  const gain = singularityGain(state);
  return isValidDecimal(gain) && gain.gte(1);
}

/**
 * Colapsa el universo: partida nueva que conserva `prestige` (con la ganancia sumada y las
 * constantes pendientes activas) y los hitos. Es la única transición que achica `unlocked`.
 */
export function bigCrunch(state: GameState): GameState {
  if (!canBigCrunch(state)) return state;
  const gain = singularityGain(state);
  const { prestige } = state;
  const nextPrestige: PrestigeState = {
    ...prestige,
    singularities: prestige.singularities.add(gain),
    totalSingularities: prestige.totalSingularities.add(gain),
    crunches: prestige.crunches + 1,
    furthestEra: furthestEra(state),
    constants: { active: { ...prestige.constants.pending }, pending: prestige.constants.pending },
    // La foto del arquetipo: se evalúa con las constantes desbloqueadas ahora, al empezar.
    activeArchetype: archetypeFor(prestige.constants.pending, prestige.unlockedConstants),
    history: closedHistory(state, gain),
  };
  const fresh = createInitialState();
  const generators = { ...fresh.generators };
  for (const id of nextPrestige.permanentUpgrades) {
    const effect = PERMANENT_UPGRADES[id].effect;
    if (effect.type === 'startingGenerators') {
      generators[effect.generator] = generators[effect.generator].add(effect.count);
    }
  }
  return updateProgress({
    ...fresh,
    generators,
    milestones: state.milestones,
    prestige: nextPrestige,
  });
}

function withPrestige(state: GameState, patch: Partial<PrestigeState>): GameState {
  return { ...state, prestige: { ...state.prestige, ...patch } };
}

export type ConstantUnlockStatus = 'unlocked' | 'needsPrevious' | 'unaffordable' | 'available';

/**
 * Las constantes se desbloquean en orden (G → α → Λ): cada una exige la anterior. El orden se
 * mira antes que el saldo, así la UI puede decir qué falta.
 */
export function constantUnlockStatus(state: GameState, id: ConstantId): ConstantUnlockStatus {
  const { unlockedConstants, singularities } = state.prestige;
  if (unlockedConstants.includes(id)) return 'unlocked';
  const index = CONSTANT_IDS.indexOf(id);
  if (index > 0 && !unlockedConstants.includes(CONSTANT_IDS[index - 1])) return 'needsPrevious';
  return canAfford(singularities, CONSTANTS[id].unlockCost) ? 'available' : 'unaffordable';
}

export function canUnlockConstant(state: GameState, id: ConstantId): boolean {
  return constantUnlockStatus(state, id) === 'available';
}

export function unlockConstant(state: GameState, id: ConstantId): GameState {
  if (!canUnlockConstant(state, id)) return state;
  const { singularities, unlockedConstants } = state.prestige;
  return withPrestige(state, {
    singularities: spend(singularities, CONSTANTS[id].unlockCost),
    unlockedConstants: [...unlockedConstants, id],
  });
}

/** Elige el nivel del próximo universo (entero, dentro del rango); solo constantes desbloqueadas. */
export function setPendingConstant(state: GameState, id: ConstantId, level: number): GameState {
  if (!state.prestige.unlockedConstants.includes(id) || !Number.isFinite(level)) return state;
  // `|| 0` normaliza -0 (Math.round(-0.4)) a 0.
  const rounded = Math.round(level) || 0;
  const clamped = Math.min(CONSTANT_LEVELS.max, Math.max(CONSTANT_LEVELS.min, rounded));
  const { constants } = state.prestige;
  if (constants.pending[id] === clamped) return state;
  return withPrestige(state, {
    constants: { ...constants, pending: { ...constants.pending, [id]: clamped } },
  });
}

export function canBuyPermanentUpgrade(state: GameState, id: PermanentUpgradeId): boolean {
  const { permanentUpgrades, singularities } = state.prestige;
  if (permanentUpgrades.includes(id)) return false;
  return canAfford(singularities, PERMANENT_UPGRADES[id].cost);
}

export function buyPermanentUpgrade(state: GameState, id: PermanentUpgradeId): GameState {
  if (!canBuyPermanentUpgrade(state, id)) return state;
  const { singularities, permanentUpgrades } = state.prestige;
  // Como las demás acciones: lo que la permanente desbloquea (p. ej. la Era solar) vale ya.
  return updateProgress(
    withPrestige(state, {
      singularities: spend(singularities, PERMANENT_UPGRADES[id].cost),
      permanentUpgrades: [...permanentUpgrades, id],
    }),
  );
}

export function canBuyTier(state: GameState, id: TieredUpgradeId): boolean {
  const tier = TIERED_UPGRADES[id].tiers[state.prestige.tieredLevels[id]];
  return tier !== undefined && canAfford(state.prestige.singularities, tier.cost);
}

export function buyTier(state: GameState, id: TieredUpgradeId): GameState {
  if (!canBuyTier(state, id)) return state;
  const level = state.prestige.tieredLevels[id];
  const tier = TIERED_UPGRADES[id].tiers[level];
  return updateProgress(
    withPrestige(state, {
      singularities: spend(state.prestige.singularities, tier.cost),
      tieredLevels: { ...state.prestige.tieredLevels, [id]: level + 1 },
    }),
  );
}
