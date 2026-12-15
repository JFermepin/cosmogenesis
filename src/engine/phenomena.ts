import { ERA_IDS, GENERATORS_BY_ERA, PHENOMENON, type EraId } from './content';
import { hasUpgradeEffect, tierValue } from './formulas';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { GameState } from './state';
import { isStateValid } from './validate';

/**
 * La era donde se juega: la más avanzada desbloqueada que tenga generadores (la era planeta,
 * sin generadores, no cuenta). null antes del Big Bang.
 */
export function frontierEra(state: GameState): EraId | null {
  for (let i = ERA_IDS.length - 1; i >= 0; i--) {
    const era = ERA_IDS[i];
    if (state.unlocked.eras.includes(era) && GENERATORS_BY_ERA[era].length > 0) return era;
  }
  return null;
}

/**
 * La era cuyos fenómenos aparecen ahora: la más avanzada desbloqueada cuya mejora de fenómenos
 * está comprada. Al abrir una era nueva siguen los de la anterior hasta comprar los de la nueva.
 */
export function phenomenaEra(state: GameState): EraId | null {
  if (state.unlocked.eras.length === 0) return null;
  for (let i = ERA_IDS.length - 1; i >= 0; i--) {
    const era = ERA_IDS[i];
    if (
      state.unlocked.eras.includes(era) &&
      hasUpgradeEffect(state, (e) => e.type === 'phenomena' && e.era === era)
    ) {
      return era;
    }
  }
  return null;
}

/** La espera más larga posible: el intervalo base con el jitter al tope (la mejora solo lo baja). */
const MAX_DELAY = PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter);

/** Intervalo medio entre fenómenos: el base por la mejora de frecuencia (×1 en el nivel 0). */
export function phenomenonInterval(state: GameState): number {
  return tierValue(state, 'phenomenonFrequency', 1).mul(PHENOMENON.intervalSeconds).toNumber();
}

/** Pseudoaleatorio determinista en [0, 1) a partir de dos enteros (hash de 32 bits). */
export function phenomenonRandom(crunches: number, seen: number): number {
  let h = Math.imul(crunches ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seen + 1, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Espera hasta el próximo fenómeno: intervalo × (1 ± jitter), determinista. */
export function phenomenonDelay(state: GameState): number {
  const u = phenomenonRandom(state.prestige.crunches, state.stats.phenomenaSeen);
  return phenomenonInterval(state) * (1 + PHENOMENON.jitter * (2 * u - 1));
}

function withPhenomenon(
  state: GameState,
  phenomenon: GameState['stats']['phenomenon'],
  nextPhenomenonAt: number | null,
  phenomenaSeen = state.stats.phenomenaSeen,
): GameState {
  return { ...state, stats: { ...state.stats, phenomenon, nextPhenomenonAt, phenomenaSeen } };
}

/**
 * Sin fenómeno visible y el próximo programado desde ahora (o ninguno si ninguna era abierta
 * tiene los suyos). Lo usan los saltos de tiempo: un tick largo o el progreso offline.
 */
export function restartPhenomena(state: GameState): GameState {
  const now = state.stats.playTimeSeconds;
  const next = phenomenaEra(state) === null ? null : now + phenomenonDelay(state);
  const { phenomenon, nextPhenomenonAt } = state.stats;
  if (phenomenon === null && nextPhenomenonAt === next) return state;
  return withPhenomenon(state, null, next);
}

/**
 * Avanza el ciclo de fenómenos después de un tick de `dt` segundos (con `playTimeSeconds` ya
 * actualizado): aparecer, irse, programar el próximo. Misma referencia si no cambia nada.
 */
export function advancePhenomena(state: GameState, dt: number): GameState {
  const era = phenomenaEra(state);
  const { phenomenon, nextPhenomenonAt, phenomenaSeen } = state.stats;
  if (era === null) {
    return phenomenon === null && nextPhenomenonAt === null
      ? state
      : withPhenomenon(state, null, null);
  }
  // Sin fenómenos offline ni en segundo plano: un salto largo los reprograma desde el final.
  if (dt > PHENOMENON.visibleSeconds) return restartPhenomena(state);
  const now = state.stats.playTimeSeconds;
  if (phenomenon !== null) {
    const goneAt = phenomenon.appearedAt + PHENOMENON.visibleSeconds;
    if (phenomenon.era === era && now < goneAt) return state;
    // Vencido o de otra era: se va ahora y el próximo se programa desde ahora (nunca más lejos
    // que MAX_DELAY).
    return withPhenomenon(state, null, now + phenomenonDelay(state));
  }
  // Un próximo imposible se trata como ninguno: un guardado corrupto o editado, o uno de antes de
  // que el intervalo bajara de 90 s a 45 s (su próximo puede quedar más lejos que MAX_DELAY).
  // `playTimeSeconds` no retrocede en el juego.
  if (nextPhenomenonAt === null || nextPhenomenonAt > now + MAX_DELAY) {
    return withPhenomenon(state, null, now + phenomenonDelay(state));
  }
  if (now < nextPhenomenonAt) return state;
  return withPhenomenon(state, { era, appearedAt: now }, null, phenomenaSeen + 1);
}

/**
 * Atrapa el fenómeno visible: paga `PHENOMENON.rewardSeconds` de la producción de todo el
 * universo, lo cuenta en `prestige.phenomenaCaught` y programa el próximo. Misma referencia si
 * no hay fenómeno visible.
 */
export function catchPhenomenon(state: GameState): GameState {
  const { phenomenon } = state.stats;
  if (phenomenon === null) return state;
  // Un fenómeno de una era que no está abierta (guardado raro) no cuenta ni paga.
  if (!state.unlocked.eras.includes(phenomenon.era)) return state;
  // Uno que ya venció (se fue y todavía no se avanzó el ciclo) no se puede atrapar.
  if (state.stats.playTimeSeconds >= phenomenon.appearedAt + PHENOMENON.visibleSeconds) {
    return state;
  }
  const produced = addProduction(state, PHENOMENON.rewardSeconds);
  const caught = state.prestige.phenomenaCaught;
  const next = updateProgress({
    ...produced,
    stats: {
      ...produced.stats,
      phenomenon: null,
      nextPhenomenonAt: state.stats.playTimeSeconds + phenomenonDelay(state),
    },
    prestige: {
      ...produced.prestige,
      phenomenaCaught: { ...caught, [phenomenon.era]: caught[phenomenon.era] + 1 },
    },
  });
  return isStateValid(next) ? next : state;
}
