import { ERA_IDS, GENERATORS_BY_ERA, PHENOMENON, PHENOMENON_SLOTS, type EraId } from './content';
import { hasUpgradeEffect, tierValue } from './formulas';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { ActivePhenomenon, GameState } from './state';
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

/** La espera más larga que puede programarse ahora (la mejora de frecuencia la baja). */
function maxDelay(state: GameState): number {
  return Math.max(
    PHENOMENON.firstDelaySeconds,
    phenomenonInterval(state) * PHENOMENON.maxDelayFactor,
  );
}

/**
 * Espera hasta el próximo cuando `seen` fenómenos ya aparecieron en el universo: ninguno todavía,
 * `firstDelaySeconds`; después una exponencial de media `phenomenonInterval` (determinista),
 * acotada a [`minDelaySeconds`, `maxDelayFactor` × media].
 */
function delayAfter(state: GameState, seen: number): number {
  if (seen === 0) return PHENOMENON.firstDelaySeconds;
  const mean = phenomenonInterval(state);
  const u = phenomenonRandom(state.prestige.crunches, seen);
  const wait = -Math.log(1 - u) * mean;
  return Math.min(Math.max(wait, PHENOMENON.minDelaySeconds), mean * PHENOMENON.maxDelayFactor);
}

/** Espera hasta el próximo fenómeno con los que ya aparecieron en este universo. */
export function phenomenonDelay(state: GameState): number {
  return delayAfter(state, state.stats.phenomenaSeen);
}

function withPhenomena(
  state: GameState,
  phenomena: readonly ActivePhenomenon[],
  nextPhenomenonAt: number | null,
  phenomenaSeen = state.stats.phenomenaSeen,
): GameState {
  return { ...state, stats: { ...state.stats, phenomena, nextPhenomenonAt, phenomenaSeen } };
}

/**
 * Sin fenómenos visibles y el próximo corrido: lo usan los saltos de tiempo (un tick largo o el
 * progreso offline). `elapsed` es lo que duró el salto: el reloj ya está al final, y antes del
 * salto estaba en `now - elapsed`. El próximo conserva la espera que le faltaba (como mínimo
 * `minDelaySeconds`) contada desde el regreso: las sesiones cortas suman y no se reprograma
 * siempre la misma espera. Sin un próximo válido se programa como siempre. Sin ninguna era
 * abierta con los suyos, ninguno.
 */
export function restartPhenomena(state: GameState, elapsed = 0): GameState {
  const now = state.stats.playTimeSeconds;
  const before = now - elapsed;
  const left = state.stats.nextPhenomenonAt;
  const valid = left !== null && Number.isFinite(left) && left <= before + maxDelay(state);
  const next =
    phenomenaEra(state) === null
      ? null
      : valid
        ? now + Math.max(PHENOMENON.minDelaySeconds, left - before)
        : now + phenomenonDelay(state);
  const { phenomena, nextPhenomenonAt } = state.stats;
  if (phenomena.length === 0 && nextPhenomenonAt === next) return state;
  return withPhenomena(state, [], next);
}

/** Un cuadrante libre, al azar (determinista por universo y orden), o null si no queda ninguno. */
function freeSlot(state: GameState, taken: readonly ActivePhenomenon[], n: number): number | null {
  const free: number[] = [];
  for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
    if (!taken.some((p) => p.slot === slot)) free.push(slot);
  }
  if (free.length === 0) return null;
  const u = phenomenonRandom(state.prestige.crunches ^ 0x5bd1e995, n);
  return free[Math.floor(u * free.length)];
}

/**
 * Avanza el ciclo de fenómenos después de un tick de `dt` segundos (con `playTimeSeconds` ya
 * actualizado): se van los vencidos y los de una era cerrada, y aparece el próximo si le toca
 * (como mucho uno por llamada). Cada fenómeno llega por su cuenta: el próximo se programa cuando
 * aparece uno, no cuando se va. Misma referencia si no cambia nada.
 */
export function advancePhenomena(state: GameState, dt: number): GameState {
  const era = phenomenaEra(state);
  const { phenomena, nextPhenomenonAt, phenomenaSeen } = state.stats;
  if (era === null) {
    return phenomena.length === 0 && nextPhenomenonAt === null
      ? state
      : withPhenomena(state, [], null);
  }
  // Sin fenómenos offline ni en segundo plano: un salto largo los reprograma desde el final.
  if (dt > PHENOMENON.visibleSeconds) return restartPhenomena(state, dt);
  const now = state.stats.playTimeSeconds;
  const alive = phenomena.filter(
    (p) => now < p.appearedAt + PHENOMENON.visibleSeconds && state.unlocked.eras.includes(p.era),
  );
  let visible = alive.length === phenomena.length ? phenomena : alive;
  let next = nextPhenomenonAt;
  let seen = phenomenaSeen;
  if (next === null || !Number.isFinite(next) || next > now + maxDelay(state)) {
    // Un próximo imposible se trata como ninguno: un guardado corrupto o editado, o uno de antes
    // de que los números cambiaran (su próximo puede quedar más lejos que la espera máxima).
    // `playTimeSeconds` no retrocede en el juego.
    next = now + delayAfter(state, seen);
  } else if (now >= next) {
    seen += 1;
    const slot = visible.length < PHENOMENON.maxVisible ? freeSlot(state, visible, seen) : null;
    // Sin lugar, este se pierde igual: cuenta como aparecido y se programa el siguiente.
    if (slot !== null) visible = [...visible, { era, appearedAt: now, n: seen, slot, echo: false }];
    next = now + delayAfter(state, seen);
  }
  if (visible === phenomena && next === nextPhenomenonAt && seen === phenomenaSeen) return state;
  return withPhenomena(state, visible, next, seen);
}

/**
 * Atrapa el fenómeno visible número `n`: paga `PHENOMENON.rewardSeconds` de la producción de
 * todo el universo y lo cuenta en `prestige.phenomenaCaught`. No toca a los demás ni cuándo llega
 * el próximo. Misma referencia si ese no está, ya venció o su era no está abierta.
 */
export function catchPhenomenon(state: GameState, n: number): GameState {
  const { phenomena } = state.stats;
  const phenomenon = phenomena.find((p) => p.n === n);
  if (phenomenon === undefined) return state;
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
    stats: { ...produced.stats, phenomena: phenomena.filter((p) => p !== phenomenon) },
    prestige: {
      ...produced.prestige,
      phenomenaCaught: { ...caught, [phenomenon.era]: caught[phenomenon.era] + 1 },
    },
  });
  return isStateValid(next) ? next : state;
}
