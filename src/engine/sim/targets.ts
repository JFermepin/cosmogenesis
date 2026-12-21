import {
  ARCHETYPE_IDS,
  CONSTANT_IDS,
  CONSTANT_LEVELS,
  ERA_IDS,
  UPGRADES,
  type ArchetypeId,
  type EraId,
} from '../content';
import { ladderOf } from './arc';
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

/**
 * Duración objetivo de cada era, en minutos (frente 3: la curva de ritmo aprobada). La galáctica
 * pasó de 40 a 62 min por decisión del autor (exige un crunch, el disco y reascender).
 */
export const ERA_MINUTES_TARGET: Readonly<Record<EraId, number>> = {
  quantum: 4.5,
  nucleosynthesis: 8,
  stellar: 15,
  galactic: 62,
  solar: 55,
  planet: 100,
  livingEarth: 120,
};
/** Tolerancia relativa sobre `ERA_MINUTES_TARGET`. */
export const ERA_TOLERANCE = 0.15;

/** Objetivos del balance (los verifica `npm run balance`): fase 3, frente 5 y frente 3. */
export const BALANCE_TARGETS = {
  /** Primer Big Crunch real del jugador simulado (no la disponibilidad); movido de 0,75–1,25 h. */
  firstRealCrunchHours: [1.0, 1.5],
  crunches: [5, 8],
  /** La Tierra (`rockyPlanet`). */
  earthHours: [3.5, 6],
  /** La primera célula (`firstCell`), el final. */
  finalHours: [5, 8],
  /** Mayor tramo sin nada nuevo. */
  noveltyGapMinutes: [0, 30],
  /** Peso del toque a mitad de la era y al salir de ella. */
  tapShareMid: [0, 0.25],
  tapShareEnd: [0, 0.1],
  /** Fracción de la era que pasa antes de comprar la autocompra. */
  autobuyEraFraction: [0, 0.7],
  /** Final del jugador muy atento / final del base. */
  attentiveFinalRatio: [0.75, 1],
  /** Tiempo al final de cada perfil / tiempo del perfil base. */
  profileFinalRatio: [0.6, 1.6],
} as const satisfies Record<string, readonly [number, number]>;

export interface SimSummary {
  era2Minutes: number | null;
  /** Cuándo estuvo disponible el primer crunch (informativo). */
  firstCrunchHours: number | null;
  /** Cuándo cruncheó de verdad el jugador simulado en el primer universo (null si nunca). */
  firstRealCrunchHours: number | null;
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
  return longestNoveltyGaps(report, 1)[0] ?? { from: 0, seconds: 0 };
}

/** Los n mayores tramos sin nada nuevo, de mayor a menor (con empate, el que empieza antes). */
export function longestNoveltyGaps(
  report: SimReport,
  n: number,
): { from: number; seconds: number }[] {
  const gaps: { from: number; seconds: number }[] = [];
  let from = 0;
  for (const at of [...report.noveltyAt, report.finalAt ?? report.totalSeconds]) {
    if (at - from > 0) gaps.push({ from, seconds: at - from });
    from = at;
  }
  // El orden es estable: a igual duración queda primero el que empieza antes.
  return gaps.sort((a, b) => b.seconds - a.seconds).slice(0, n);
}

/** Cuándo se abrió cada era por primera vez (segundos desde el inicio). */
export function erasFirstReachedAt(report: SimReport): Partial<Record<EraId, number>> {
  const first: Partial<Record<EraId, number>> = {};
  for (const u of report.universes) {
    for (const era of ERA_IDS) first[era] ??= u.eraReachedAt[era];
  }
  return first;
}

type Window = { from: number; to: number };

/**
 * Ventana de cada era: de su primera apertura a la primera de la siguiente (la última, hasta el
 * final). Solo las eras con las dos puntas.
 */
export function eraWindows(report: SimReport): Partial<Record<EraId, Window>> {
  const opened = erasFirstReachedAt(report);
  const windows: Partial<Record<EraId, Window>> = {};
  ERA_IDS.forEach((era, i) => {
    const from = opened[era];
    const to = i === ERA_IDS.length - 1 ? report.finalAt : opened[ERA_IDS[i + 1]];
    if (from !== undefined && to !== undefined && to !== null && to > from) {
      windows[era] = { from, to };
    }
  });
  return windows;
}

/** Duración de cada era, en minutos. */
export function eraMinutes(report: SimReport): Partial<Record<EraId, number>> {
  const minutes: Partial<Record<EraId, number>> = {};
  for (const [era, w] of Object.entries(eraWindows(report)) as [EraId, Window][]) {
    minutes[era] = (w.to - w.from) / 60;
  }
  return minutes;
}

const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Muestras del peso del toque en la primera visita a una era: las del primer universo donde
 * aparece, con el progreso (0–1) dentro de esa visita (de su primera a su última muestra, o sea
 * hasta que abre la siguiente era o termina el universo). Las visitas posteriores se ignoran.
 */
export function firstVisitTapSamples(
  report: SimReport,
  era: EraId,
): { progress: number; share: number }[] {
  const own = (report.tapShare ?? []).filter((sample) => sample.era === era);
  if (own.length === 0) return [];
  const universe = Math.min(...own.map((sample) => sample.universe));
  const visit = own.filter((sample) => sample.universe === universe);
  const from = Math.min(...visit.map((sample) => sample.t));
  const to = Math.max(...visit.map((sample) => sample.t));
  const span = to - from;
  return visit.map((sample) => ({
    progress: span > 0 ? (sample.t - from) / span : 0,
    share: sample.share,
  }));
}

/**
 * Peso del toque por era en su primera visita: promedio de las muestras a mitad (progreso
 * 0,45–0,55) y al salir (0,9–1). Solo las eras con ventana (abrió la siguiente). Necesita
 * `trackTapShare`; sin muestras da null.
 */
export function tapShareProfile(
  report: SimReport,
): Partial<Record<EraId, { mid: number | null; end: number | null }>> {
  const profile: Partial<Record<EraId, { mid: number | null; end: number | null }>> = {};
  const windows = eraWindows(report);
  for (const era of ERA_IDS) {
    if (windows[era] === undefined) continue;
    const mid: number[] = [];
    const end: number[] = [];
    for (const { progress, share } of firstVisitTapSamples(report, era)) {
      if (progress >= 0.45 && progress <= 0.55) mid.push(share);
      if (progress >= 0.9) end.push(share);
    }
    profile[era] = { mid: average(mid), end: average(end) };
  }
  return profile;
}

/** La autocompra de una era: el último peldaño de su escalera (undefined si la era no tiene). */
function autobuyOf(era: EraId) {
  const ladder = ladderOf(era);
  const last = ladder[ladder.length - 1];
  return last !== undefined && UPGRADES[last].effect.type === 'autobuy' ? last : undefined;
}

/**
 * Qué parte de la ventana de la era pasó antes de la primera compra de su autocompra; null si no
 * hay ventana, la era no tiene autocompra o nunca se compró.
 */
export function autobuyFraction(report: SimReport, era: EraId): number | null {
  const window = eraWindows(report)[era];
  const id = autobuyOf(era);
  const boughtAt = id === undefined ? undefined : report.upgradeFirstAt[id];
  if (window === undefined || boughtAt === undefined) return null;
  return (boughtAt - window.from) / (window.to - window.from);
}

/**
 * Cada universo (desde el segundo) tiene que llegar a la era más lejana del anterior en menos
 * tiempo que el anterior. Una línea por cada uno que no lo hace; vacío = cumple.
 */
export function prestigeAccelerates(report: SimReport): string[] {
  const lines: string[] = [];
  for (let i = 1; i < report.universes.length; i++) {
    const prev = report.universes[i - 1];
    const cur = report.universes[i];
    const farthest = [...ERA_IDS].reverse().find((era) => prev.eraReachedAt[era] !== undefined);
    if (farthest === undefined) continue;
    const reachedPrev = prev.eraReachedAt[farthest]! - prev.startedAt;
    const reachedCur = cur.eraReachedAt[farthest];
    if (reachedCur === undefined) {
      // Solo se salta el último universo si sigue en curso: uno que terminó y no llegó es más lento.
      if (cur.endedAt !== null) lines.push(`universo ${i + 1} nunca llegó a ${farthest}`);
      continue;
    }
    const took = reachedCur - cur.startedAt;
    if (took > reachedPrev) {
      lines.push(
        `universe ${i + 1} takes ${(took / 60).toFixed(1)} min to reach ${farthest}, universe ${i} took ${(reachedPrev / 60).toFixed(1)} min`,
      );
    }
  }
  return lines;
}

export function summarize(report: SimReport): SimSummary {
  const last = report.universes[report.universes.length - 1];
  const earthAt = report.milestoneAt.firstWorld;
  const era2 = report.universes[0]?.eraReachedAt[ERA_IDS[1]];
  const firstEnd = report.universes[0]?.endedAt ?? null;
  return {
    era2Minutes: era2 === undefined ? null : era2 / 60,
    firstCrunchHours:
      report.firstCrunchAvailableAt === null ? null : report.firstCrunchAvailableAt / 3600,
    firstRealCrunchHours: firstEnd === null ? null : firstEnd / 3600,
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

/** Duración por era, peso del toque, autocompra y aceleración del prestigio del perfil base. */
function checkPacing(report: SimReport): string[] {
  const t = BALANCE_TARGETS;
  const failures: string[] = [];
  const minutes = eraMinutes(report);
  const tap = tapShareProfile(report);
  // Sin muestras (corrida sin `trackTapShare`) los chequeos del toque pasarían en vacío.
  if (report.tapShare === undefined) {
    failures.push('peso del toque no medido: correr con trackTapShare');
  }
  for (const era of ERA_IDS) {
    const target = ERA_MINUTES_TARGET[era];
    const min = minutes[era];
    if (min !== undefined && Math.abs(min - target) > target * ERA_TOLERANCE) {
      failures.push(
        `base: era ${era} lasts ${min.toFixed(1)} min (target ${target} ±${ERA_TOLERANCE * 100} %)`,
      );
    }
    const share = tap[era];
    if (share?.mid != null && !inRange(share.mid, t.tapShareMid)) {
      failures.push(
        `base: era ${era} tap weight at mid-era ${share.mid.toFixed(2)} (target at most ${t.tapShareMid[1]})`,
      );
    }
    if (share?.end != null && !inRange(share.end, t.tapShareEnd)) {
      failures.push(
        `base: era ${era} tap weight leaving the era ${share.end.toFixed(2)} (target at most ${t.tapShareEnd[1]})`,
      );
    }
    if (minutes[era] !== undefined && autobuyOf(era) !== undefined) {
      const fraction = autobuyFraction(report, era);
      if (fraction === null) {
        failures.push(`base: era ${era} never buys its autobuy`);
      } else if (!inRange(fraction, t.autobuyEraFraction)) {
        failures.push(
          `base: era ${era} autobuy at ${(fraction * 100).toFixed(0)} % of the era (target at most ${t.autobuyEraFraction[1] * 100} %)`,
        );
      }
    }
  }
  for (const line of prestigeAccelerates(report)) failures.push(`base: ${line}`);
  return failures;
}

/**
 * El jugador muy atento (caza todo + frecuencia máxima) tiene que terminar antes que el base, pero
 * no más de ~33 % antes: la razón final atento / base va de 0,75 a 1.
 */
export function checkAttentive(base: SimReport, attentive: SimReport): string[] {
  if (base.finalAt === null) return [];
  if (attentive.finalAt === null) return [`attentive: ${finalMissReason(attentive)}`];
  const ratio = attentive.finalAt / base.finalAt;
  const range = BALANCE_TARGETS.attentiveFinalRatio;
  return inRange(ratio, range)
    ? []
    : [
        `attentive: end at ${ratio.toFixed(2)}× base (must be faster than base but at most ~33 % faster: ${range.join('–')})`,
      ];
}

/** Lista legible de los objetivos que no se cumplen (vacía si todo está bien). */
export function checkTargets(results: readonly BalanceResult[]): string[] {
  const base = results.find((r) => r.name === 'base');
  if (!base) return ['missing base profile'];
  const b = summarize(base.report);
  const t = BALANCE_TARGETS;
  const failures: string[] = [];
  if (!inRange(b.firstRealCrunchHours, t.firstRealCrunchHours)) {
    failures.push(
      `base: first real crunch at ${show(b.firstRealCrunchHours)} h (target ${t.firstRealCrunchHours.join('–')})`,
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
  failures.push(...checkPacing(base.report));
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
