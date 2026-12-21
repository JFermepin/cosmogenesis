/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LADDER_ERAS,
  decisionsPerWindow,
  firstTapShare,
  ladderOf,
  minTapShare,
  simulateArc,
} from '../src/engine/sim/arc';
import { ERA_IDS, TIERED_UPGRADES } from '../src/engine/content';
import { catchesEveryPhenomenon } from '../src/engine/sim/policy';
import { DEFAULT_DT, simulate } from '../src/engine/sim/simulate';
import {
  ALL_BALANCE_PROFILES,
  ERA_MINUTES_TARGET,
  BALANCE_TARGETS,
  SESSION_PATTERN,
  autobuyFraction,
  checkAttentive,
  checkSessionTargets,
  checkTargets,
  eraMinutes,
  erasFirstReachedAt,
  longestNoveltyGaps,
  summarize,
  tapShareProfile,
  type BalanceResult,
} from '../src/engine/sim/targets';
import { checkPulse, pulseMetrics, purchaseTimes } from '../src/engine/sim/pulse';
import { formatNoveltyGaps, renderReportHtml } from './balance-report';

/** Corre todos los perfiles, imprime una tabla y escribe docs/balance/report.{json,html}. */
const MAX_HOURS = 30;
/** Cada cuánto se guarda una muestra de la serie (solo va al JSON: el gráfico usa los crunches). */
const SAMPLE_EVERY_SECONDS = 300;
/** Relativa al script, no al directorio desde donde se lo corre. */
const OUT_DIR = fileURLToPath(new URL('../docs/balance/', import.meta.url));

const startedAt = Date.now();
const results: BalanceResult[] = ALL_BALANCE_PROFILES.map(({ name, profile }) => ({
  name,
  report: simulate({
    profile,
    dt: DEFAULT_DT,
    maxHours: MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    // El peso del toque solo se mide en el perfil base.
    trackTapShare: name === 'base',
  }),
}));

const fixed = (v: number | null, digits: number) => (v === null ? '—' : v.toFixed(digits));
console.table(
  results.map(({ name, report }) => {
    const s = summarize(report);
    return {
      profile: name,
      'era 2 (min)': fixed(s.era2Minutes, 1),
      '1st crunch avail. (h)': fixed(s.firstCrunchHours, 2),
      '1st crunch real (h)': fixed(s.firstRealCrunchHours, 2),
      crunches: s.crunches,
      'Earth (h)': fixed(s.earthHours, 2),
      'end (h)': fixed(s.finalHours, 2),
      'novelty gap (min)': fixed(s.noveltyGapMinutes, 0),
      'stalled at (h)': fixed(s.stalledHours, 2),
    };
  }),
);

if (results[0] !== undefined) {
  console.log(
    `Novelty gaps (min @ start), base profile: ${formatNoveltyGaps(longestNoveltyGaps(results[0].report, 3))}`,
  );
  console.log('Eras opened for the first time (h), base profile');
  console.table(
    Object.fromEntries(
      Object.entries(erasFirstReachedAt(results[0].report)).map(([era, at]) => [
        era,
        fixed(at / 3600, 2),
      ]),
    ),
  );
}

if (results[0] !== undefined) {
  const base = results[0].report;
  const minutes = eraMinutes(base);
  const tap = tapShareProfile(base);
  console.log('Era duration vs target (min), base profile');
  console.table(
    Object.fromEntries(
      ERA_IDS.map((era) => [
        era,
        {
          minutes: fixed(minutes[era] ?? null, 1),
          target: ERA_MINUTES_TARGET[era],
          'vs target':
            minutes[era] === undefined ? '—' : fixed(minutes[era]! / ERA_MINUTES_TARGET[era], 2),
        },
      ]),
    ),
  );
  console.log('Tap weight (share of the era income), base profile');
  console.table(
    Object.fromEntries(
      ERA_IDS.map((era) => [
        era,
        {
          'mid-era': fixed(tap[era]?.mid ?? null, 2),
          'leaving the era': fixed(tap[era]?.end ?? null, 2),
        },
      ]),
    ),
  );
  console.log('Autobuy: fraction of the era elapsed before buying it, base profile');
  console.table(
    Object.fromEntries(
      ERA_IDS.map((era) => [era, { fraction: fixed(autobuyFraction(base, era), 2) }]),
    ),
  );
  console.log(
    `First real crunch (base): ${fixed(summarize(base).firstRealCrunchHours, 2)} h (target ${BALANCE_TARGETS.firstRealCrunchHours.join('–')}).`,
  );
}

/** Tope total (activo + offline) para el perfil de sesiones: 30 h activas. */
const SESSIONS_MAX_HOURS = 30 * 9;
const sessionResults: BalanceResult[] = ALL_BALANCE_PROFILES.map(({ name, profile }) => ({
  name,
  report: simulate({
    profile,
    dt: DEFAULT_DT,
    maxHours: SESSIONS_MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    sessions: SESSION_PATTERN,
  }),
}));
const baseActive = sessionResults.find((r) => r.name === 'base')?.report.finalActiveSeconds;
console.log('Sessions: 1 h active + 8 h offline');
console.table(
  sessionResults.map(({ name, report }) => {
    const s = summarize(report);
    return {
      profile: name,
      crunches: s.crunches,
      'real days (informative)': fixed(report.totalSeconds / 86400, 1),
      'end, active (h)': fixed(s.finalActiveHours, 2),
      'end, total (h)': fixed(s.finalHours, 2),
      'vs base': fixed(
        report.finalActiveSeconds !== null && baseActive
          ? report.finalActiveSeconds / baseActive
          : null,
        2,
      ),
    };
  }),
);

/**
 * Pulso: perfil base, primer universo, con dt = 1 (el dt default es grueso para contar
 * compras). Se corre hasta un poco después del primer crunch de la corrida normal.
 */
const baseReport = results.find((r) => r.name === 'base')?.report;
const firstEnd = baseReport?.universes[0]?.endedAt ?? MAX_HOURS * 3600;
const pulseRun = simulate({ dt: 1, maxHours: (firstEnd * 1.1) / 3600, trackPurchases: true });
const pulse = pulseMetrics(purchaseTimes(pulseRun.purchases ?? [], 0));
const noBaseline = pulse.filter((m) => m.baselineInterval === null).length;
console.log(
  'Note: "1st crunch real" is the optimum of the simulator peak rule, not a player; the 1-2 h target measures availability.',
);
console.log(
  `1st universe: crunching as soon as it is available would give ${baseReport?.universes[0]?.gainAtAvailable ?? '—'} singularities (vs ${baseReport?.universes[0]?.gain ?? '—'} at the peak).`,
);
console.log('Pulse: purchases to recover the pace after each threshold (base, first universe)');
console.table(
  pulse.map((m) => ({
    threshold: `${m.generator} x${m.threshold}`,
    'at (min)': fixed(m.crossedAt / 60, 1),
    'per min before': fixed(m.perMinuteBefore, 1),
    'per min after': fixed(m.perMinuteAfter, 1),
    'recovers in': m.recoveryPurchases ?? '—',
  })),
);

console.log(`Pulse: ${noBaseline} thresholds without a baseline (not judged).`);

/** Arco del frente 1: escalera, fracción de toque y compras del arranque (perfil base, dt = 1). */
const arc = simulateArc(3 * 3600);
console.log('Arc: ladder step times (min since entering the era), first universe');
console.table(
  LADDER_ERAS.map((era) => {
    const entered = arc.eraEnteredAt[era];
    const row: Record<string, string> = { era };
    ladderOf(era).forEach((id, i) => {
      const at = arc.upgradeAt[id];
      row[`step ${i + 1}`] =
        at === undefined || entered === undefined ? '—' : fixed((at - entered) / 60, 1);
    });
    row['1st window tap share'] = fixed(firstTapShare(arc, era), 2);
    row['min tap share'] = fixed(minTapShare(arc, era), 2);
    return row;
  }),
);
const startWindows = decisionsPerWindow(arc, 180, 900);
const generatorBuys = arc.purchases
  .filter((p) => p.kind === 'generator' && p.t <= 900)
  .reduce((n, p) => n + p.count, 0);
console.log(
  `Arc: first upgrade at ${fixed(Math.min(...(Object.values(arc.upgradeAt) as number[])), 0)} s; ` +
    `upgrades or eras per 3-min window (first 15 min): ${startWindows.join(' · ')}; ` +
    `generator units per minute: ${fixed(generatorBuys / 15, 1)}.`,
);

/**
 * Informativo (no guarda): el perfil base si el jugador caza TODOS los fenómenos, y además con la
 * mejora de frecuencia al tope. La guarda usa la política de uno de cada dos.
 */
const catchAllVariants = [
  { policy: 'catch 1 of 2 (guard)', options: {} },
  { policy: 'catch all', options: { catches: catchesEveryPhenomenon } },
  {
    policy: 'catch all + max frequency',
    options: {
      catches: catchesEveryPhenomenon,
      tieredLevels: { phenomenonFrequency: TIERED_UPGRADES.phenomenonFrequency.tiers.length },
    },
  },
].map(({ policy, options }) => {
  const report = simulate({
    dt: DEFAULT_DT,
    maxHours: MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    ...options,
  });
  const s = summarize(report);
  return { policy, report, firstCrunchHours: s.firstCrunchHours, finalHours: s.finalHours };
});
console.log('Phenomenon catching (base profile, informative: the guard is 1 of 2)');
console.table(
  catchAllVariants.map((v) => ({
    policy: v.policy,
    '1st crunch avail. (h)': fixed(v.firstCrunchHours, 2),
    'end (h)': fixed(v.finalHours, 2),
  })),
);

const attentive = catchAllVariants.find((v) => v.policy === 'catch all + max frequency')!.report;
const failures = [
  ...checkTargets(results),
  ...(baseReport ? checkAttentive(baseReport, attentive) : []),
  ...checkSessionTargets(sessionResults),
  ...checkPulse(pulse),
];
if (failures.length === 0) console.log('All balance targets met.');
else console.log(`Targets missed:\n- ${failures.join('\n- ')}`);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  path.join(OUT_DIR, 'report.json'),
  `${JSON.stringify(
    {
      failures,
      results,
      sessionResults,
      arc: {
        eraEnteredAt: arc.eraEnteredAt,
        upgradeAt: arc.upgradeAt,
        tapShare: arc.tapShare,
        startWindows,
        firstTapShare: Object.fromEntries(LADDER_ERAS.map((era) => [era, firstTapShare(arc, era)])),
      },
      catchPolicies: catchAllVariants.map(({ report: _report, ...rest }) => rest),
    },
    null,
    2,
  )}\n`,
);
fs.writeFileSync(
  path.join(OUT_DIR, 'report.html'),
  renderReportHtml(results, failures, undefined, pulse, {
    catches: catchAllVariants.map(({ policy, finalHours }) => ({ policy, finalHours })),
    sessions: sessionResults,
  }),
);
console.log(`Simulated in ${((Date.now() - startedAt) / 1000).toFixed(1)} s.`);
console.log(
  `Wrote ${path.relative(process.cwd(), OUT_DIR).split(path.sep).join('/')}/report.{json,html}`,
);
