import { PERMANENT_UPGRADES, SINGULARITY_GAIN } from './content';
import { isValidDecimal, snapDecimal, type Decimal } from './decimal';
import { permanentFactor } from './formulas';
import { updateProgress } from './progress';
import { createInitialState, type GameState, type PrestigeState } from './state';

/** k · producido^p · multiplicadores, sin redondear (el simulador mide tasas con esto). */
export function singularityGainExact(state: GameState): Decimal {
  const { k, p } = SINGULARITY_GAIN;
  return state.stats.starsProduced
    .pow(p)
    .mul(k)
    .mul(permanentFactor(state, 'singularityMultiplier'));
}

/** Singularidades que daría un Big Crunch ahora (entero). */
export function singularityGain(state: GameState): Decimal {
  return snapDecimal(singularityGainExact(state)).floor();
}

/**
 * Disponible desde la primera estrella, si la ganancia llega a 1. Exige valores finitos:
 * en break_eternity `D(NaN).gte(1)` es true.
 */
export function canBigCrunch(state: GameState): boolean {
  const stars = state.stats.starsProduced;
  if (!isValidDecimal(stars) || !stars.gte(1)) return false;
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
    constants: { active: { ...prestige.constants.pending }, pending: prestige.constants.pending },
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
