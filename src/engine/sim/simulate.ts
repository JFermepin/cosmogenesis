import {
  ERAS,
  ERA_IDS,
  FINAL_PROJECT,
  GENERATOR_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PHENOMENON,
  PROJECTS,
  UPGRADES,
  UPGRADES_BY_ERA,
  type ConstantId,
  type EraId,
  type MilestoneId,
  type ResourceId,
  type TieredUpgradeId,
  type UpgradeId,
} from '../content';
import { simulateOffline } from '../offline';
import { igniteBigBang, isEraLocked, nextEra } from '../actions';
import type { DecimalSource } from '../decimal';
import { missingGateUpgrades } from '../era-gate';
import { resourceRatePerSecond } from '../formulas';
import { bigCrunch, canBigCrunch, singularityGain, singularityGainExact } from '../prestige';
import { progressEvents } from '../progress';
import { constantLevels, createInitialState, tieredLevels, type GameState } from '../state';
import type { PurchaseRecord } from './pulse';
import {
  playStep,
  prestigeLeftToBuy,
  spendPrestige,
  tapShareNow,
  type CatchPolicy,
  type ConstantProfile,
} from './policy';

/** Con la era siguiente (o el final) más cerca que esto, en segundos, no conviene reiniciar. */
export const NEAR_GOAL_SECONDS = 2700;
/** Crunchea cuando la tasa de Singularidades/s cae por debajo de esta fracción de su pico. */
export const CRUNCH_RATE_DROP = 0.95;
/** Tolerancia relativa para considerar que dos universos duraron y dieron lo mismo. */
export const STALL_TOLERANCE = 0.01;

/**
 * Segundos por paso por defecto. Medido contra dt = 1 con el contenido actual: dt 5 desvía
 * < 1% el tiempo al final, dt 10 ~1% (la Era 2, ~3%), dt 20 ~3% y dt 30 ~5%. Subirlo casi no
 * acelera: el costo lo domina tocar mientras el toque rinde, proporcional al tiempo simulado.
 */
export const DEFAULT_DT = 5;

/** Patrón de juego: `activeSeconds` jugando y después `offlineSeconds` con la app cerrada. */
export interface SessionPattern {
  activeSeconds: number;
  offlineSeconds: number;
}

export interface SimOptions {
  profile?: ConstantProfile;
  /** Segundos por paso. Default `DEFAULT_DT`. Mismas reglas que `playStep`. */
  dt?: number;
  /** Tope de tiempo simulado (default 24 h). */
  maxHours?: number;
  /** Cada cuántos segundos se guarda una muestra (default 60). */
  sampleEverySeconds?: number;
  /**
   * Alterna juego activo con ausencias resueltas con `simulateOffline`. Las decisiones de
   * crunch solo se toman jugando. `maxHours` cuenta el tiempo total (activo + offline).
   */
  sessions?: SessionPattern;
  /**
   * Registra las compras de generadores en `SimReport.purchases` (insumo de la métrica de
   * pulso, ver `pulse.ts`). Apagado por defecto; no cambia ningún otro campo del reporte.
   * Solo registra el juego activo: las compras de `simulateOffline` (sesiones) no se registran.
   */
  trackPurchases?: boolean;
  /** Política de caza de fenómenos. Default: uno de cada dos (`catchesPhenomenon`). */
  catches?: CatchPolicy;
  /**
   * Niveles de mejoras por niveles con los que arranca el primer universo (informativo: p. ej.
   * la frecuencia de fenómenos al tope). Sin esto, todo en 0 y nada cambia.
   */
  tieredLevels?: Partial<Record<TieredUpgradeId, number>>;
  /**
   * Registra en `SimReport.tapShare` cuánto pesa el toque en cada paso de juego activo (insumo
   * de las métricas de ritmo). Apagado por defecto; no cambia ningún otro campo del reporte.
   */
  trackTapShare?: boolean;
  /**
   * Corta la simulación en el paso en que esta era se abre por primera vez (lo usa el afinador).
   * Si ya está abierta al empezar (la cuántica), no corta.
   */
  stopAtEra?: EraId;
}

/** Tiempos en segundos desde el inicio de la simulación. */
export interface UniverseReport {
  startedAt: number;
  eraReachedAt: Partial<Record<EraId, number>>;
  /** Primer momento en que se podía crunchear en este universo. */
  crunchAvailableAt: number | null;
  /** ✦ que habría dado crunchear justo al estar disponible (informativo; el simulador no lo hace). */
  gainAtAvailable?: number | null;
  /** Cuándo se cruncheó (null si es el último universo). */
  endedAt: number | null;
  /** Singularidades que dio al cerrarse. */
  gain: number | null;
}

export interface SimSample {
  t: number;
  universe: number;
  totalSingularities: number;
}

export interface SimReport {
  profile: Record<ConstantId, number>;
  universes: UniverseReport[];
  /** Primera vez que se alcanzó cada hito. */
  milestoneAt: Partial<Record<MilestoneId, number>>;
  firstCrunchAvailableAt: number | null;
  /** Cuándo se compró el proyecto final (null si no llegó). */
  finalAt: number | null;
  /**
   * Cuándo hubo algo nuevo: la primera vez de cada mejora, era o proyecto, y cada Big Crunch. Volver a
   * comprar algo después de un crunch no cuenta.
   */
  noveltyAt: readonly number[];
  crunches: number;
  totalSeconds: number;
  /** Segundos jugados activamente (sin sesiones, igual a totalSeconds). */
  activeSeconds: number;
  /** Tiempo activo al llegar al final (null si no llegó). */
  finalActiveSeconds: number | null;
  /**
   * La simulación se cortó porque los universos se repetían sin progreso posible
   * (ver `isStalled`): el perfil nunca llegaría al final.
   */
  stalled: boolean;
  /** Cuándo se cortó por estancamiento (null si no se estancó). */
  stalledAt: number | null;
  /** Desde t = 0 cada `sampleEverySeconds`, más una muestra final en `totalSeconds`. */
  samples: SimSample[];
  /** Compras de generadores en orden; solo con `SimOptions.trackPurchases`. */
  purchases?: PurchaseRecord[];
  /** Peso del toque por paso de juego activo; solo con `SimOptions.trackTapShare`. */
  tapShare?: { t: number; universe: number; era: EraId; share: number }[];
  /** Cuándo se compró por primera vez cada mejora (siempre registrado; solo juego activo). */
  upgradeFirstAt: Partial<Record<UpgradeId, number>>;
}

/** Segundos que faltan para juntar `cost` a la tasa de ahora (0 si ya alcanza, Infinity sin tasa). */
function secondsToAfford(
  state: GameState,
  cost: { resource: ResourceId; amount: DecimalSource },
): number {
  const missing = state.resources[cost.resource].neg().add(cost.amount);
  if (missing.lte(0)) return 0;
  const rate = resourceRatePerSecond(state, cost.resource);
  return rate.gt(0) ? missing.div(rate).toNumber() : Infinity;
}

/**
 * Segundos que faltan para pagar la era siguiente, o el proyecto final, a la tasa de ahora. Si faltan
 * mejoras obligatorias de la era de ahora, también hay que comprarlas: cuenta lo que tarda la más
 * lenta, o Infinity si alguna todavía no se desbloqueó.
 */
export function secondsToGoal(state: GameState): number {
  const next = nextEra(state);
  // Una era cerrada no se alcanza esperando.
  if (next !== null && isEraLocked(state, next)) return Infinity;
  const cost = next === null ? PROJECTS[FINAL_PROJECT].cost : ERAS[next].cost;
  if (cost === null) return 0;
  const gateEra = next === null ? PROJECTS[FINAL_PROJECT].era : ERA_IDS[ERA_IDS.indexOf(next) - 1];
  let seconds = secondsToAfford(state, cost);
  for (const id of missingGateUpgrades(state, gateEra)) {
    if (!state.unlocked.upgrades.includes(id)) return Infinity;
    seconds = Math.max(seconds, secondsToAfford(state, UPGRADES[id].cost));
  }
  return seconds;
}

/** Las ✦ que tendría para gastar si cruncheara ahora. */
const purseAfterCrunch = (state: GameState) =>
  state.prestige.singularities.add(singularityGain(state));

/**
 * Si el jugador simulado evalúa la regla del pico en este paso: el crunch tiene que estar
 * disponible, lo ganado tiene que pagar alguna permanente nueva, y la era siguiente (o el final) no
 * puede estar cerca. Sin esto reinicia sin ganar nada.
 */
export function considersCrunch(state: GameState): boolean {
  if (!canBigCrunch(state)) return false;
  const purse = purseAfterCrunch(state);
  const { permanentUpgrades } = state.prestige;
  const paysSomething = PERMANENT_UPGRADE_IDS.some(
    (id) => !permanentUpgrades.includes(id) && purse.gte(PERMANENT_UPGRADES[id].cost),
  );
  return paysSomething && secondsToGoal(state) > NEAR_GOAL_SECONDS;
}

/**
 * La era siguiente está cerrada, lo ganado ya paga su llave y no queda ninguna mejora por comprar en
 * la era de ahora: no tiene sentido esperar al pico.
 */
export function paysEraKey(state: GameState): boolean {
  const next = nextEra(state);
  if (next === null || !isEraLocked(state, next)) return false;
  const { unlock } = ERAS[next];
  if (unlock?.type !== 'permanentOwned') return false;
  const current = ERA_IDS[ERA_IDS.indexOf(next) - 1];
  if (UPGRADES_BY_ERA[current].some((id) => !state.upgrades.includes(id))) return false;
  return purseAfterCrunch(state).gte(PERMANENT_UPGRADES[unlock.upgrade].cost);
}

/** Regla del pico: actualiza el pico o decide crunchear cuando la tasa cae. */
export function crunchCheck(peak: number, rate: number): { crunch: boolean; peak: number } {
  if (rate > peak) return { crunch: false, peak: rate };
  return { crunch: rate < peak * CRUNCH_RATE_DROP, peak };
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= STALL_TOLERANCE * Math.max(Math.abs(a), Math.abs(b));
}

/**
 * Dos universos cerrados seguidos con la misma duración y ganancia (tolerancia
 * `STALL_TOLERANCE`) y sin cambios en el medio (`changed`: compras de prestige, hitos nuevos
 * o compras todavía pendientes): el siguiente va a ser igual, la simulación no progresa.
 *
 * Supuesto: el universo siguiente depende solo de las permanentes, las constantes, los hitos y la era
 * más lejana (memoria cósmica).
 * Si se agrega contenido que dependa del historial de prestige (crunches, ✦ totales), hay que
 * sumarlo a `prestigeChoices` o esta detección va a cortar recorridos que sí progresan.
 */
export function isStalled(prev: UniverseReport, curr: UniverseReport, changed: boolean): boolean {
  if (changed) return false;
  if (prev.endedAt === null || prev.gain === null) return false;
  if (curr.endedAt === null || curr.gain === null) return false;
  return (
    near(prev.endedAt - prev.startedAt, curr.endedAt - curr.startedAt) && near(prev.gain, curr.gain)
  );
}

/**
 * Lo que el jugador eligió en prestige; si no cambia, no compró nada. Mismo supuesto que
 * `isStalled`: si un efecto pasa a depender de `crunches` o de las ✦ totales, sumarlo acá.
 */
function prestigeChoices(state: GameState): string {
  const { permanentUpgrades, unlockedConstants, constants } = state.prestige;
  return JSON.stringify([permanentUpgrades, unlockedConstants, constants.pending]);
}

export interface CrunchStates {
  /** Estado al decidir el crunch, antes de gastar. */
  before: GameState;
  /** Después de gastar antes del crunch. */
  ready: GameState;
  /** Recién cruncheado. */
  crunched: GameState;
  /** Después de gastar en el universo nuevo. */
  next: GameState;
  /** Si el universo que se cierra empezó con compras o tuvo hitos nuevos. */
  changedSinceStart: boolean;
  /** Si al perfil todavía le queda prestige por comprar. */
  leftToBuy: boolean;
}

/**
 * Qué cambió en un crunch: `changed` alimenta `isStalled` para el universo que se cierra;
 * `nextStartsChanged` dice si el universo nuevo arranca distinto al anterior. Las compras de
 * antes y de después del crunch cuentan igual: las dos definen cómo arranca el universo nuevo.
 */
export function crunchChanges(c: CrunchStates): { changed: boolean; nextStartsChanged: boolean } {
  const boughtBefore = prestigeChoices(c.ready) !== prestigeChoices(c.before);
  const boughtAfter = prestigeChoices(c.next) !== prestigeChoices(c.crunched);
  // La memoria cósmica crece con la era más lejana: el universo nuevo no arranca igual.
  const wentFurther = c.crunched.prestige.furthestEra !== c.before.prestige.furthestEra;
  const nextStartsChanged = boughtBefore || boughtAfter || wentFurther;
  return { changed: c.changedSinceStart || nextStartsChanged || c.leftToBuy, nextStartsChanged };
}

function newUniverse(t: number, state: GameState): UniverseReport {
  return {
    startedAt: t,
    eraReachedAt: Object.fromEntries(state.unlocked.eras.map((era) => [era, t])),
    crunchAvailableAt: null,
    endedAt: null,
    gain: null,
  };
}

/**
 * Juega con la política codiciosa hasta el final, hasta `maxHours` o hasta detectar que se
 * estancó (`stalled`). Puro y determinista.
 */
export function simulate(options: SimOptions = {}): SimReport {
  const profile = options.profile ?? {};
  const dt = options.dt ?? DEFAULT_DT;
  // Se valida antes del bucle para que falle aunque maxHours sea 0 (playStep valida lo demás).
  if (!(dt > 0)) throw new Error(`simulate: dt=${dt} must be > 0`);
  // Con un dt mayor el ciclo de fenómenos se apaga (ver `tick`) y el balance mediría sin ellos.
  if (dt > PHENOMENON.visibleSeconds) {
    throw new Error(`simulate: dt=${dt} must be <= ${PHENOMENON.visibleSeconds} (phenomena)`);
  }
  const sessions = options.sessions;
  if (sessions) {
    const { activeSeconds, offlineSeconds } = sessions;
    const activeOk = Number.isFinite(activeSeconds) && activeSeconds > 0;
    const offlineOk = Number.isFinite(offlineSeconds) && offlineSeconds >= 0;
    if (!activeOk || !offlineOk) {
      throw new Error(`simulate: invalid sessions ${JSON.stringify(sessions)}`);
    }
  }
  const maxSeconds = (options.maxHours ?? 24) * 3600;
  const sampleEvery = options.sampleEverySeconds ?? 60;

  // El jugador simulado detona el Big Bang sin demora: el universo arranca en la era cuántica.
  const initial = createInitialState();
  let s = igniteBigBang(
    options.tieredLevels === undefined
      ? initial
      : {
          ...initial,
          prestige: { ...initial.prestige, tieredLevels: tieredLevels(options.tieredLevels) },
        },
  );
  let t = 0;
  let peak = 0;
  let current = newUniverse(0, s);
  const universes = [current];
  const milestoneAt: Partial<Record<MilestoneId, number>> = {};
  const samples: SimSample[] = [];
  let firstCrunchAvailableAt: number | null = null;
  let finalAt: number | null = null;
  const noveltyAt: number[] = [];
  const known = new Set<string>(s.unlocked.eras);
  const noteNovelties = () => {
    const fresh = [...s.unlocked.eras, ...s.upgrades, ...s.projects].filter((id) => !known.has(id));
    if (fresh.length === 0) return;
    for (const id of fresh) known.add(id);
    noveltyAt.push(t);
  };
  let active = 0;
  let sessionActive = 0;
  let finalActiveSeconds: number | null = null;
  let stalledAt: number | null = null;
  // Si el universo actual empezó con compras de prestige, o con hitos nuevos durante él.
  let changedSinceStart = false;
  const purchases: PurchaseRecord[] | undefined = options.trackPurchases ? [] : undefined;
  const tapShare: NonNullable<SimReport['tapShare']> | undefined = options.trackTapShare
    ? []
    : undefined;
  const upgradeFirstAt: Partial<Record<UpgradeId, number>> = {};

  const sample = () =>
    samples.push({
      t,
      universe: universes.length - 1,
      totalSingularities: s.prestige.totalSingularities.toNumber(),
    });
  sample();
  // Siempre por delante de `t`, aunque sampleEvery < dt.
  let nextSample = sampleEvery;

  while (t < maxSeconds) {
    const prev = s;
    s = playStep(s, dt, options.catches);
    t += dt;
    active += dt;
    sessionActive += dt;
    if (purchases) {
      for (const generator of GENERATOR_IDS) {
        const count = s.generators[generator].sub(prev.generators[generator]).toNumber();
        if (count > 0) purchases.push({ t, universe: universes.length - 1, generator, count });
      }
    }
    noteNovelties();
    for (const id of s.upgrades) {
      if (!prev.upgrades.includes(id)) upgradeFirstAt[id] ??= t;
    }
    if (tapShare) {
      const now = tapShareNow(s);
      if (now !== null) tapShare.push({ t, universe: universes.length - 1, ...now });
    }
    const events = progressEvents(prev, s);
    for (const era of events.eras) current.eraReachedAt[era] ??= t;
    for (const id of events.milestones) milestoneAt[id] ??= t;
    if (events.milestones.length > 0) changedSinceStart = true;
    if (options.stopAtEra !== undefined && events.eras.includes(options.stopAtEra)) break;
    if (s.projects.includes(FINAL_PROJECT)) {
      finalAt = t;
      finalActiveSeconds = active;
      break;
    }
    if (canBigCrunch(s)) {
      if (current.crunchAvailableAt === null) {
        current.crunchAvailableAt = t;
        current.gainAtAvailable = singularityGain(s).toNumber();
      }
      firstCrunchAvailableAt ??= t;
    }
    if (considersCrunch(s)) {
      // Singularidades por segundo de este universo. La unidad no importa: `crunchCheck` solo
      // compara la tasa contra su propio pico, como proporción.
      const rate = singularityGainExact(s).toNumber() / s.stats.playTimeSeconds;
      const decision = paysEraKey(s) ? { crunch: true, peak } : crunchCheck(peak, rate);
      peak = decision.peak;
      if (decision.crunch) {
        // Antes del crunch: gastar y elegir constantes (pending se activa en el crunch).
        const ready = spendPrestige(s, profile);
        current.endedAt = t;
        current.gain = singularityGain(ready).toNumber();
        const crunched = bigCrunch(ready);
        // spendPrestige solo toca `prestige`, que no decide canBigCrunch: tiene que crunchear.
        if (crunched === ready) throw new Error(`simulate: bigCrunch did not run at t=${t}`);
        const next = igniteBigBang(spendPrestige(crunched, profile));
        const { changed, nextStartsChanged } = crunchChanges({
          before: s,
          ready,
          crunched,
          next,
          changedSinceStart,
          leftToBuy: prestigeLeftToBuy(next, profile),
        });
        noveltyAt.push(t);
        // Los hitos que da el propio crunch (`cyclicUniverse`) no caen en ningún paso. No suman a
        // `changedSinceStart`: no son avance de un universo y cambiarían la detección de estancamiento.
        for (const id of progressEvents(s, next).milestones) milestoneAt[id] ??= t;
        const closed = current;
        s = next;
        current = newUniverse(t, s);
        universes.push(current);
        peak = 0;
        changedSinceStart = nextStartsChanged;
        if (universes.length >= 3 && isStalled(universes[universes.length - 3], closed, changed)) {
          stalledAt = t;
          break;
        }
      }
    }
    if (t >= nextSample) {
      sample();
      nextSample = (Math.floor(t / sampleEvery) + 1) * sampleEvery;
    }
    if (sessions && sessionActive >= sessions.activeSeconds) {
      const before = s;
      const away = simulateOffline(s, sessions.offlineSeconds);
      if (away.discarded) throw new Error(`simulate: offline discarded at t=${t}`);
      s = away.state;
      t += away.summary.seconds;
      sessionActive = 0;
      const offlineEvents = progressEvents(before, s);
      for (const era of offlineEvents.eras) current.eraReachedAt[era] ??= t;
      for (const id of offlineEvents.milestones) milestoneAt[id] ??= t;
      if (offlineEvents.milestones.length > 0) changedSinceStart = true;
      if (t >= nextSample) {
        sample();
        nextSample = (Math.floor(t / sampleEvery) + 1) * sampleEvery;
      }
    }
  }
  if (samples[samples.length - 1].t !== t) sample();

  return {
    profile: constantLevels(profile),
    universes,
    milestoneAt,
    firstCrunchAvailableAt,
    finalAt,
    noveltyAt,
    crunches: universes.length - 1,
    totalSeconds: t,
    activeSeconds: active,
    finalActiveSeconds,
    stalled: stalledAt !== null,
    stalledAt,
    samples,
    ...(purchases ? { purchases } : {}),
    ...(tapShare ? { tapShare } : {}),
    upgradeFirstAt,
  };
}
