import type { ConstantId, EraId, MilestoneId, ProjectId } from '../content';
import { bigCrunch, canBigCrunch, singularityGain, singularityGainExact } from '../prestige';
import { progressEvents } from '../progress';
import { constantLevels, createInitialState, type GameState } from '../state';
import { playStep, spendPrestige, type ConstantProfile } from './policy';

/** El proyecto que termina el MVP (y la simulación). */
const FINAL_PROJECT: ProjectId = 'rockyPlanet';
/** Crunchea cuando la tasa de Singularidades/s cae por debajo de esta fracción de su pico. */
export const CRUNCH_RATE_DROP = 0.95;

export interface SimOptions {
  profile?: ConstantProfile;
  /** Segundos por paso (default 5). Mismas reglas que `playStep`: > 0 y toques enteros. */
  dt?: number;
  /** Tope de tiempo simulado (default 24 h). */
  maxHours?: number;
  /** Cada cuántos segundos se guarda una muestra (default 60). */
  sampleEverySeconds?: number;
}

/** Tiempos en segundos desde el inicio de la simulación. */
export interface UniverseReport {
  startedAt: number;
  eraReachedAt: Partial<Record<EraId, number>>;
  /** Primer momento en que se podía crunchear en este universo. */
  crunchAvailableAt: number | null;
  /** Cuándo se crunecheó (null si es el último universo). */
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
  planetAt: number | null;
  crunches: number;
  totalSeconds: number;
  samples: SimSample[];
}

/** Regla del pico: actualiza el pico o decide crunchear cuando la tasa cae. */
export function crunchCheck(peak: number, rate: number): { crunch: boolean; peak: number } {
  if (rate > peak) return { crunch: false, peak: rate };
  return { crunch: rate < peak * CRUNCH_RATE_DROP, peak };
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

/** Juega con la política codiciosa hasta el planeta o hasta `maxHours`. Puro y determinista. */
export function simulate(options: SimOptions = {}): SimReport {
  const profile = options.profile ?? {};
  const dt = options.dt ?? 5;
  // Se valida antes del bucle para que falle aunque maxHours sea 0 (playStep valida lo demás).
  if (!(dt > 0)) throw new Error(`simulate: dt=${dt} must be > 0`);
  const maxSeconds = (options.maxHours ?? 24) * 3600;
  const sampleEvery = options.sampleEverySeconds ?? 60;

  let s = createInitialState();
  let t = 0;
  let peak = 0;
  let nextSample = 0;
  let current = newUniverse(0, s);
  const universes = [current];
  const milestoneAt: Partial<Record<MilestoneId, number>> = {};
  const samples: SimSample[] = [];
  let firstCrunchAvailableAt: number | null = null;
  let planetAt: number | null = null;

  while (t < maxSeconds) {
    const prev = s;
    s = playStep(s, dt);
    t += dt;
    const events = progressEvents(prev, s);
    for (const era of events.eras) current.eraReachedAt[era] ??= t;
    for (const id of events.milestones) milestoneAt[id] ??= t;
    if (t >= nextSample) {
      samples.push({
        t,
        universe: universes.length - 1,
        totalSingularities: s.prestige.totalSingularities.toNumber(),
      });
      nextSample += sampleEvery;
    }
    if (s.projects.includes(FINAL_PROJECT)) {
      planetAt = t;
      break;
    }
    if (!canBigCrunch(s)) continue;
    current.crunchAvailableAt ??= t;
    firstCrunchAvailableAt ??= t;
    const rate = singularityGainExact(s).toNumber() / s.stats.playTimeSeconds;
    const decision = crunchCheck(peak, rate);
    peak = decision.peak;
    if (!decision.crunch) continue;
    // Antes del crunch: gastar y elegir constantes (pending se activa en el crunch).
    const ready = spendPrestige(s, profile);
    current.endedAt = t;
    current.gain = singularityGain(ready).toNumber();
    s = spendPrestige(bigCrunch(ready), profile);
    current = newUniverse(t, s);
    universes.push(current);
    peak = 0;
  }

  return {
    profile: constantLevels(profile),
    universes,
    milestoneAt,
    firstCrunchAvailableAt,
    planetAt,
    crunches: universes.length - 1,
    totalSeconds: t,
    samples,
  };
}
