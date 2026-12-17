import { UPGRADES, type UpgradeEffect } from './content';
import type { Decimal } from './decimal';
import { mergeMultiplier, selfCopyMultiplier } from './formulas';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { GameState, OrbitSide } from './state';
import { isStateValid } from './validate';

/**
 * Las mecánicas de las eras nuevas, una por era: fusionar, órbita, presión y autocopia. Cada una
 * existe con su mejora comprada; sus números salen del efecto de esa mejora. Las consultas
 * (`...Status`) devuelven null sin la mejora; las acciones, la misma referencia si no se puede.
 */

type EffectOf<T extends UpgradeEffect['type']> = Extract<UpgradeEffect, { type: T }>;

/** El efecto de tipo `type` de la mejora comprada que lo tenga, o null. */
function ownedEffect<T extends UpgradeEffect['type']>(
  state: GameState,
  type: T,
): EffectOf<T> | null {
  for (const id of state.upgrades) {
    const { effect } = UPGRADES[id];
    if (effect.type === type) return effect as EffectOf<T>;
  }
  return null;
}

const withStats = (state: GameState, stats: Partial<GameState['stats']>): GameState => ({
  ...state,
  stats: { ...state.stats, ...stats },
});

export interface MergeStatus {
  /** Unidades que hay y que pide la próxima fusión. */
  owned: Decimal;
  needed: number;
  ready: boolean;
  /** Unidades que se llevaría la próxima. */
  sacrificed: Decimal;
  /** Lo que multiplica ahora a la era, y lo que multiplicaría después de una más. */
  multiplier: number;
  nextMultiplier: number;
}

export function mergeStatus(state: GameState): MergeStatus | null {
  const effect = ownedEffect(state, 'merge');
  if (effect === null) return null;
  const { merges } = state.stats;
  const owned = state.generators[effect.generator];
  const needed = effect.first + effect.step * merges;
  return {
    owned,
    needed,
    ready: owned.gte(needed),
    sacrificed: owned.div(2).floor(),
    multiplier: mergeMultiplier(effect, merges),
    nextMultiplier: mergeMultiplier(effect, merges + 1),
  };
}

/** Sacrifica la mitad de las unidades a cambio de producción para toda la era. */
export function mergeGenerators(state: GameState): GameState {
  const effect = ownedEffect(state, 'merge');
  const status = mergeStatus(state);
  if (effect === null || status === null || !status.ready) return state;
  return withStats(
    {
      ...state,
      generators: { ...state.generators, [effect.generator]: status.owned.sub(status.sacrificed) },
    },
    { merges: state.stats.merges + 1 },
  );
}

export interface OrbitStatus {
  side: OrbitSide;
  /** Lo que falta para poder moverla (tiempo de juego); 0 si ya se puede. */
  secondsLeft: number;
}

export function orbitStatus(state: GameState): OrbitStatus | null {
  const effect = ownedEffect(state, 'orbit');
  if (effect === null) return null;
  const { orbit, orbitMovedAt, playTimeSeconds } = state.stats;
  const readyAt = orbitMovedAt === null ? 0 : orbitMovedAt + effect.cooldownSeconds;
  return { side: orbit, secondsLeft: Math.max(0, readyAt - playTimeSeconds) };
}

export function moveOrbit(state: GameState, to: OrbitSide): GameState {
  const status = orbitStatus(state);
  if (status === null || status.side === to || status.secondsLeft > 0) return state;
  return withStats(state, { orbit: to, orbitMovedAt: state.stats.playTimeSeconds });
}

export interface PressureStatus {
  /** 0..1 */
  fraction: number;
  /** Desde qué fracción se puede liberar. */
  minFraction: number;
  ready: boolean;
  /** Segundos de producción que pagaría ahora. */
  rewardSeconds: number;
}

export function pressureStatus(state: GameState): PressureStatus | null {
  const effect = ownedEffect(state, 'pressure');
  if (effect === null) return null;
  const fraction = Math.min(1, state.stats.pressureSeconds / effect.fullSeconds);
  return {
    fraction,
    minFraction: effect.minFraction,
    ready: fraction >= effect.minFraction,
    rewardSeconds: effect.rewardSeconds * fraction * fraction,
  };
}

/** Paga la presión juntada en segundos de producción (a las tasas de ahora) y la vacía. */
export function releasePressure(state: GameState): GameState {
  const status = pressureStatus(state);
  if (status === null || !status.ready) return state;
  const paid = addProduction(state, status.rewardSeconds);
  const next = updateProgress(withStats(paid, { pressureSeconds: 0 }));
  return isStateValid(next) ? next : state;
}

export interface SelfCopyStatus {
  multiplier: number;
  /** Lo que falta para el techo; 0 si ya llegó. */
  secondsLeft: number;
}

export function selfCopyStatus(state: GameState): SelfCopyStatus | null {
  const effect = ownedEffect(state, 'selfCopy');
  if (effect === null) return null;
  return {
    multiplier: selfCopyMultiplier(effect, state.stats.copySeconds),
    secondsLeft: Math.max(0, effect.fullSeconds - state.stats.copySeconds),
  };
}

/** En cuántos segundos la autocopia llega a su techo: ahí cambia la forma de producir. Null si no crece. */
export function copyCeilingIn(state: GameState): number | null {
  const status = selfCopyStatus(state);
  return status === null || status.secondsLeft === 0 ? null : status.secondsLeft;
}

/** Corre los relojes de la presión y la autocopia, cada uno hasta su tope. */
export function advanceMechanics(state: GameState, dt: number): GameState {
  const pressure = ownedEffect(state, 'pressure');
  const copy = ownedEffect(state, 'selfCopy');
  if (pressure === null && copy === null) return state;
  const { pressureSeconds, copySeconds } = state.stats;
  return withStats(state, {
    ...(pressure && { pressureSeconds: Math.min(pressure.fullSeconds, pressureSeconds + dt) }),
    ...(copy && { copySeconds: Math.min(copy.fullSeconds, copySeconds + dt) }),
  });
}
