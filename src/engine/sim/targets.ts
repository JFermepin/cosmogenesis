import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERA_IDS,
  type ArchetypeId,
  type EraId,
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

/** Un perfil por arquetipo: tiene que llegar al final en 0,6–1,6× el tiempo del base. */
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

/** Objetivos del balance (los verifica `npm run balance`): fase 3 y frente 5. */
export const BALANCE_TARGETS = {
  era2Minutes: [10, 15],
  firstCrunchHours: [1, 2],
  crunches: [5, 8],
  /** La Tierra (`rockyPlanet`). */
  earthHours: [3.5, 6],
  /** La primera célula (`firstCell`), el final. */
  finalHours: [5, 8],
  /** Mayor tramo sin nada nuevo. */
  noveltyGapMinutes: [0, 30],
  /** Tiempo al final de cada perfil / tiempo del perfil base. */
  profileFinalRatio: [0.6, 1.6],
} as const satisfies Record<string, readonly [number, number]>;

export interface SimSummary {
  era2Minutes: number | null;
  firstCrunchHours: number | null;
  crunches: number;
  /** Cuándo se completó La Tierra por primera vez. */
  earthHours: number | null;
  finalHours: number | null;
  /** Mayor tramo sin nada nuevo hasta el final (o hasta que se cortó la corrida). */
  noveltyGapMinutes: number;
  /** Tiempo activo (sin offline) al final, en horas; null si no llegó. */
  finalActiveHours: number | null;
  /** Duración del último universo (inicio a final); null si no llegó al final. */
  lastUniverseHours: number | null;
  /** Cuándo se cortó por estancamiento (null si no se estancó). */
  stalledHours: number | null;
}

/** El mayor tramo sin nada nuevo: cuándo empieza y cuánto dura, en segundos. */
export function longestNoveltyGap(report: SimReport): { from: number; seconds: number } {
  let from = 0;
  let longest = { from: 0, seconds: 0 };
  for (const at of [...report.noveltyAt, report.finalAt ?? report.totalSeconds]) {
    if (at - from > longest.seconds) longest = { from, seconds: at - from };
    from = at;
  }
  return longest;
}

/** Cuándo se abrió cada era por primera vez (segundos desde el inicio). */
export function erasFirstReachedAt(report: SimReport): Partial<Record<EraId, number>> {
  const first: Partial<Record<EraId, number>> = {};
  for (const u of report.universes) {
    for (const era of ERA_IDS) first[era] ??= u.eraReachedAt[era];
  }
  return first;
}

export function summarize(report: SimReport): SimSummary {
  const last = report.universes[report.universes.length - 1];
  const earthAt = report.milestoneAt.firstWorld;
  const era2 = report.universes[0]?.eraReachedAt[ERA_IDS[1]];
  return {
    era2Minutes: era2 === undefined ? null : era2 / 60,
    firstCrunchHours:
      report.firstCrunchAvailableAt === null ? null : report.firstCrunchAvailableAt / 3600,
    crunches: report.crunches,
    earthHours: earthAt === undefined ? null : earthAt / 3600,
    finalHours: report.finalAt === null ? null : report.finalAt / 3600,
    noveltyGapMinutes: longestNoveltyGap(report).seconds / 60,
    finalActiveHours: report.finalActiveSeconds === null ? null : report.finalActiveSeconds / 3600,
    lastUniverseHours:
      report.finalAt === null || !last ? null : (report.finalAt - last.startedAt) / 3600,
    stalledHours: report.stalled && report.stalledAt !== null ? report.stalledAt / 3600 : null,
  };
}

export function inRange(value: number | null, [lo, hi]: readonly [number, number]): boolean {
  return value !== null && value >= lo && value <= hi;
}

const show = (value: number | null) => (value === null ? 'never' : value.toFixed(2));

/** Por qué un recorrido no llegó al final: se estancó o se le acabó el tiempo. */
export function finalMissReason(report: SimReport): string {
  const s = summarize(report);
  if (s.stalledHours !== null) {
    return `stalls at ${s.stalledHours.toFixed(2)} h after ${s.crunches} crunches, end never reached`;
  }
  return `end not reached in ${(report.totalSeconds / 3600).toFixed(2)} h`;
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
  if (!inRange(b.earthHours, t.earthHours)) {
    failures.push(`base: the Earth at ${show(b.earthHours)} h (target ${t.earthHours.join('–')})`);
  }
  if (!inRange(b.noveltyGapMinutes, t.noveltyGapMinutes)) {
    const from = longestNoveltyGap(base.report).from / 3600;
    failures.push(
      `base: ${b.noveltyGapMinutes.toFixed(0)} min without anything new from ${from.toFixed(2)} h (target at most ${t.noveltyGapMinutes[1]})`,
    );
  }
  if (b.finalHours === null) {
    failures.push(`base: ${finalMissReason(base.report)}`);
  } else if (!inRange(b.finalHours, t.finalHours)) {
    failures.push(`base: end at ${show(b.finalHours)} h (target ${t.finalHours.join('–')})`);
  }
  for (const r of results) {
    if (r === base) continue;
    const s = summarize(r.report);
    if (s.finalHours === null) {
      failures.push(`${r.name}: ${finalMissReason(r.report)}`);
    } else if (b.finalHours !== null) {
      const ratio = s.finalHours / b.finalHours;
      if (!inRange(ratio, t.profileFinalRatio)) {
        failures.push(
          `${r.name}: end at ${ratio.toFixed(2)}× base (target ${t.profileFinalRatio.join('–')})`,
        );
      }
    }
  }
  if (b.finalHours === null && results.length > 1) {
    failures.push('profile ratios not checked: the base profile never reached the end');
  }
  return failures;
}

/**
 * Con sesiones (offline incluido), cada perfil tiene que llegar al final en un tiempo
 * activo dentro de `profileFinalRatio` del perfil base: Λ no puede romper el ritmo.
 */
export function checkSessionTargets(results: readonly BalanceResult[]): string[] {
  const base = results.find((r) => r.name === 'base');
  if (!base) return ['sessions: missing base profile'];
  const b = base.report.finalActiveSeconds;
  if (b === null) return [`sessions base: ${finalMissReason(base.report)}`];
  const range = BALANCE_TARGETS.profileFinalRatio;
  const failures: string[] = [];
  for (const r of results) {
    if (r === base) continue;
    const v = r.report.finalActiveSeconds;
    if (v === null) {
      failures.push(`sessions ${r.name}: ${finalMissReason(r.report)}`);
      continue;
    }
    const ratio = v / b;
    if (!inRange(ratio, range)) {
      failures.push(
        `sessions ${r.name}: end at ${ratio.toFixed(2)}× base active time (target ${range.join('–')})`,
      );
    }
  }
  return failures;
}
