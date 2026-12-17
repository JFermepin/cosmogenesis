import {
  ERA_IDS,
  GENERATORS_BY_ERA,
  PHENOMENON,
  PHENOMENON_ECHO,
  PHENOMENON_SLOTS,
  UPGRADES,
  type EraId,
} from './content';
import { hasUpgradeEffect, tierValue } from './formulas';
import { addProduction } from './production';
import { updateProgress } from './progress';
import type { ActivePhenomenon, GameState, PendingEcho } from './state';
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
  echoes: readonly PendingEcho[],
  nextPhenomenonAt: number | null,
  phenomenaSeen = state.stats.phenomenaSeen,
): GameState {
  return {
    ...state,
    stats: { ...state.stats, phenomena, echoes, nextPhenomenonAt, phenomenaSeen },
  };
}

/**
 * Sin fenómenos visibles ni ecos por brotar, y el próximo corrido: lo usan los saltos de tiempo
 * (un tick largo o el progreso offline). `elapsed` es lo que duró el salto: el reloj ya está al final, y antes del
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
  const { phenomena, echoes, nextPhenomenonAt } = state.stats;
  if (phenomena.length === 0 && echoes.length === 0 && nextPhenomenonAt === next) return state;
  return withPhenomena(state, [], [], next);
}

/** Sales del pseudoaleatorio para el cuadrante: el de un fenómeno y el de su eco no se copian. */
const SLOT_SALT = 0x5bd1e995;
const ECHO_SALT = 0x1b873593;

/** Un cuadrante libre, al azar (determinista por universo y orden), o null si no queda ninguno. */
function freeSlot(
  state: GameState,
  taken: readonly { slot: number }[],
  n: number,
  salt = SLOT_SALT,
): number | null {
  const free: number[] = [];
  for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
    if (!taken.some((p) => p.slot === slot)) free.push(slot);
  }
  if (free.length === 0) return null;
  const u = phenomenonRandom(state.prestige.crunches ^ salt, n);
  return free[Math.floor(u * free.length)];
}

/**
 * Avanza el ciclo de fenómenos después de un tick de `dt` segundos (con `playTimeSeconds` ya
 * actualizado): se van los vencidos y los de una era cerrada, brotan los ecos a su hora (en el
 * cuadrante que tenían reservado) y aparece el próximo si le toca (como mucho uno por llamada).
 * Cada fenómeno llega por su cuenta: el próximo se programa cuando aparece uno, no cuando se va,
 * y un eco no lo mueve. Misma referencia si no cambia nada.
 */
export function advancePhenomena(state: GameState, dt: number): GameState {
  const era = phenomenaEra(state);
  const { phenomena, echoes, nextPhenomenonAt, phenomenaSeen } = state.stats;
  if (era === null) {
    return phenomena.length === 0 && echoes.length === 0 && nextPhenomenonAt === null
      ? state
      : withPhenomena(state, [], [], null);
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
  let pending = echoes;
  if (echoes.length > 0) {
    pending = echoes.filter((e) => now < e.at && state.unlocked.eras.includes(e.era));
    if (pending.length === echoes.length) pending = echoes;
    for (const e of echoes) {
      if (now < e.at || !state.unlocked.eras.includes(e.era)) continue;
      seen += 1;
      visible = [...visible, { era: e.era, appearedAt: now, n: seen, slot: e.slot, echo: true }];
    }
  }
  if (next === null || !Number.isFinite(next) || next > now + maxDelay(state)) {
    // Un próximo imposible se trata como ninguno: un guardado corrupto o editado, o uno de antes
    // de que los números cambiaran (su próximo puede quedar más lejos que la espera máxima).
    // `playTimeSeconds` no retrocede en el juego.
    next = now + delayAfter(state, seen);
  } else if (now >= next) {
    seen += 1;
    // Un eco por brotar ya tiene su lugar: cuenta como visible y nadie le toma el cuadrante.
    const taken = [...visible, ...pending];
    const slot = taken.length < PHENOMENON.maxVisible ? freeSlot(state, taken, seen) : null;
    // Sin lugar, este se pierde igual: cuenta como aparecido y se programa el siguiente.
    if (slot !== null) visible = [...visible, { era, appearedAt: now, n: seen, slot, echo: false }];
    next = now + delayAfter(state, seen);
  }
  if (
    visible === phenomena &&
    pending === echoes &&
    next === nextPhenomenonAt &&
    seen === phenomenaSeen
  ) {
    return state;
  }
  return withPhenomena(state, visible, pending, next, seen);
}

/** Segundos de producción que paga cazar un fenómeno: menos si es un eco. */
export function phenomenonReward(phenomenon: Pick<ActivePhenomenon, 'echo'>): number {
  return phenomenon.echo ? PHENOMENON_ECHO.rewardSeconds : PHENOMENON.rewardSeconds;
}

/**
 * Lo que dejan las mejoras compradas al cazar `caught` (ya fuera de los visibles): su eco, una
 * traza, el brote de su era y el adelanto de la autocopia. Manda la era del fenómeno, no la de frente.
 */
function afterCatch(state: GameState, caught: ActivePhenomenon): GameState['stats'] {
  const { era } = caught;
  let { echoes, phenomenonTraces, surgeEndsAt, copySeconds } = state.stats;
  const now = state.stats.playTimeSeconds;
  for (const id of state.upgrades) {
    const effect = UPGRADES[id].effect;
    if (effect.type === 'phenomenonEcho' && effect.era === era && !caught.echo) {
      const taken = [...state.stats.phenomena, ...echoes];
      // Otro cuadrante que el cazado; si no queda ninguno, el mismo (acaba de liberarse).
      const slot = freeSlot(state, [...taken, caught], caught.n, ECHO_SALT) ?? caught.slot;
      echoes = [...echoes, { era, at: now + PHENOMENON_ECHO.delaySeconds, slot }];
    } else if (effect.type === 'phenomenonTrace' && effect.era === era) {
      const traces = Math.min(effect.maxCatches, phenomenonTraces[era] + 1);
      phenomenonTraces = { ...phenomenonTraces, [era]: traces };
    } else if (effect.type === 'phenomenonSurge' && effect.era === era) {
      surgeEndsAt = { ...surgeEndsAt, [era]: now + effect.seconds };
    } else if (effect.type === 'selfCopy' && effect.era === era) {
      copySeconds = Math.min(effect.fullSeconds, copySeconds + effect.catchSeconds);
    }
  }
  return { ...state.stats, echoes, phenomenonTraces, surgeEndsAt, copySeconds };
}

/**
 * Atrapa el fenómeno visible número `n`: paga `phenomenonReward` segundos de la producción de
 * todo el universo (a la tasa de antes de cazarlo), lo cuenta en `prestige.phenomenaCaught` y
 * aplica las mejoras de fenómenos de su era (eco, traza, brote, autocopia). No toca a los demás ni cuándo llega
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
  const produced = addProduction(state, phenomenonReward(phenomenon));
  const caught = state.prestige.phenomenaCaught;
  const left: GameState = {
    ...produced,
    stats: { ...produced.stats, phenomena: phenomena.filter((p) => p !== phenomenon) },
  };
  const next = updateProgress({
    ...left,
    stats: afterCatch(left, phenomenon),
    prestige: {
      ...produced.prestige,
      phenomenaCaught: { ...caught, [phenomenon.era]: caught[phenomenon.era] + 1 },
    },
  });
  return isStateValid(next) ? next : state;
}
