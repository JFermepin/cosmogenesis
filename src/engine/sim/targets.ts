import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERA_IDS,
  type ArchetypeId,
} from '../content';
import type { ConstantProfile } from './policy';
import type { SimReport } from './simulate';

export interface BalanceProfile {
  name: string;
  profile: ConstantProfile;
}

export interface BalanceResult {
  name: string;
  report: SimReport;
}

/** Perfil base (todo en 0) y cada constante en sus extremos. */
export const BALANCE_PROFILES: readonly BalanceProfile[] = [
  { name: 'base', profile: {} },
  ...CONSTANT_IDS.flatMap((id) =>
    [CONSTANT_LEVELS.min, CONSTANT_LEVELS.max].map((level) => ({
      name: `${id}${level > 0 ? '+' : ''}${level}`,
      profile: { [id]: level },
    })),
  ),
];

/**
 * Niveles que forman cada arquetipo, sin que gane otro de mayor prioridad (el test de
 * `targets.test.ts` lo verifica con `archetypeFor`). Ojo: el arquetipo se fija al crunch, así
 * que recién actúa desde el universo 2; el primero se juega siempre sin arquetipo.
 * Las constantes se desbloquean hasta la última con nivel distinto de 0, por eso `fineTuned`
 * necesita las tres constantes desbloqueadas: con un nivel distinto de 0 en la última (acá +1
 * en las tres, todas dentro del rango −1…+1 de su condición) se desbloquean todas.
 */
const ARCHETYPE_LEVELS: Readonly<Record<ArchetypeId, ConstantProfile>> = {
  fineTuned: { gravity: 1, fineStructure: 1, darkEnergy: 1 },
  extreme: { gravity: 3, fineStructure: -3, darkEnergy: 3 },
  greatCollapse: { gravity: 3, darkEnergy: -2 },
  fiery: { gravity: 2, fineStructure: 2 },
  bigFreeze: { gravity: -1, darkEnergy: 2 },
  luminous: { fineStructure: 2, darkEnergy: 1 },
};

/** Un perfil por arquetipo: tiene que llegar al planeta en 0,6–1,6× el tiempo del base. */
export const ARCHETYPE_PROFILES: readonly BalanceProfile[] = ARCHETYPE_IDS.map((id) => ({
  name: `archetype:${id}`,
  profile: ARCHETYPE_LEVELS[id],
}));

/** Todo lo que corre `npm run balance`: base, constantes en sus extremos y arquetipos. */
export const ALL_BALANCE_PROFILES: readonly BalanceProfile[] = [
  ...BALANCE_PROFILES,
  ...ARCHETYPE_PROFILES,
];

/** Perfil de sesiones del reporte: 1 h activa + 8 h con la app cerrada, repetido. */
export const SESSION_PATTERN = { activeSeconds: 3600, offlineSeconds: 8 * 3600 } as const;

/** Objetivos del spec de la Fase 3 (los verifica `npm run balance`). */
export const BALANCE_TARGETS = {
  era2Minutes: [10, 15],
  firstCrunchHours: [1, 2],
  crunches: [4, 6],
  planetHours: [6, 10],
  /** Tiempo al planeta de cada perfil / tiempo del perfil base. */
  profilePlanetRatio: [0.6, 1.6],
} as const satisfies Record<string, readonly [number, number]>;

export interface SimSummary {
  era2Minutes: number | null;
  firstCrunchHours: number | null;
  crunches: number;
  planetHours: number | null;
  /** Tiempo activo (sin offline) al planeta, en horas; null si no llegó. */
  planetActiveHours: number | null;
  /** Duración del último universo (inicio a planeta); null si no llegó al planeta. */
  lastUniverseHours: number | null;
  /** Cuándo se cortó por estancamiento (null si no se estancó). */
  stalledHours: number | null;
}

export function summarize(report: SimReport): SimSummary {
  const last = report.universes[report.universes.length - 1];
  const era2 = report.universes[0]?.eraReachedAt[ERA_IDS[1]];
  return {
    era2Minutes: era2 === undefined ? null : era2 / 60,
    firstCrunchHours:
      report.firstCrunchAvailableAt === null ? null : report.firstCrunchAvailableAt / 3600,
    crunches: report.crunches,
    planetHours: report.planetAt === null ? null : report.planetAt / 3600,
    planetActiveHours:
      report.planetActiveSeconds === null ? null : report.planetActiveSeconds / 3600,
    lastUniverseHours:
      report.planetAt === null || !last ? null : (report.planetAt - last.startedAt) / 3600,
    stalledHours: report.stalled && report.stalledAt !== null ? report.stalledAt / 3600 : null,
  };
}

export function inRange(value: number | null, [lo, hi]: readonly [number, number]): boolean {
  return value !== null && value >= lo && value <= hi;
}

const show = (value: number | null) => (value === null ? 'never' : value.toFixed(2));

/** Por qué un recorrido no llegó al planeta: se estancó o se le acabó el tiempo. */
export function planetMissReason(report: SimReport): string {
  const s = summarize(report);
  if (s.stalledHours !== null) {
    return `stalls at ${s.stalledHours.toFixed(2)} h after ${s.crunches} crunches, planet never reached`;
  }
  return `planet not reached in ${(report.totalSeconds / 3600).toFixed(2)} h`;
}

/** Lista legible de los objetivos que no se cumplen (vacía si todo está bien). */
export function checkTargets(results: readonly BalanceResult[]): string[] {
  const base = results.find((r) => r.name === 'base');
  if (!base) return ['missing base profile'];
  const b = summarize(base.report);
  const t = BALANCE_TARGETS;
  const failures: string[] = [];
  if (!inRange(b.era2Minutes, t.era2Minutes)) {
    failures.push(`base: era 2 at ${show(b.era2Minutes)} min (target ${t.era2Minutes.join('–')})`);
  }
  if (!inRange(b.firstCrunchHours, t.firstCrunchHours)) {
    failures.push(
      `base: first crunch at ${show(b.firstCrunchHours)} h (target ${t.firstCrunchHours.join('–')})`,
    );
  }
  if (!inRange(b.crunches, t.crunches)) {
    failures.push(`base: ${b.crunches} crunches (target ${t.crunches.join('–')})`);
  }
  if (b.planetHours === null) {
    failures.push(`base: ${planetMissReason(base.report)}`);
  } else if (!inRange(b.planetHours, t.planetHours)) {
    failures.push(`base: planet at ${show(b.planetHours)} h (target ${t.planetHours.join('–')})`);
  }
  for (const r of results) {
    if (r === base) continue;
    const s = summarize(r.report);
    if (s.planetHours === null) {
      failures.push(`${r.name}: ${planetMissReason(r.report)}`);
    } else if (b.planetHours !== null) {
      const ratio = s.planetHours / b.planetHours;
      if (!inRange(ratio, t.profilePlanetRatio)) {
        failures.push(
          `${r.name}: planet at ${ratio.toFixed(2)}× base (target ${t.profilePlanetRatio.join('–')})`,
        );
      }
    }
  }
  if (b.planetHours === null && results.length > 1) {
    failures.push('profile ratios not checked: the base profile never reached the planet');
  }
  return failures;
}

/**
 * Con sesiones (offline incluido), cada perfil tiene que llegar al planeta en un tiempo
 * activo dentro de `profilePlanetRatio` del perfil base: Λ no puede romper el ritmo.
 */
export function checkSessionTargets(results: readonly BalanceResult[]): string[] {
  const base = results.find((r) => r.name === 'base');
  if (!base) return ['sessions: missing base profile'];
  const b = base.report.planetActiveSeconds;
  if (b === null) return [`sessions base: ${planetMissReason(base.report)}`];
  const range = BALANCE_TARGETS.profilePlanetRatio;
  const failures: string[] = [];
  for (const r of results) {
    if (r === base) continue;
    const v = r.report.planetActiveSeconds;
    if (v === null) {
      failures.push(`sessions ${r.name}: ${planetMissReason(r.report)}`);
      continue;
    }
    const ratio = v / b;
    if (!inRange(ratio, range)) {
      failures.push(
        `sessions ${r.name}: planet at ${ratio.toFixed(2)}× base active time (target ${range.join('–')})`,
      );
    }
  }
  return failures;
}
