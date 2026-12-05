/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DT, simulate } from '../src/engine/sim/simulate';
import {
  BALANCE_PROFILES,
  SESSION_PATTERN,
  checkSessionTargets,
  checkTargets,
  summarize,
  type BalanceResult,
} from '../src/engine/sim/targets';
import { renderReportHtml } from './balance-report';

/** Corre todos los perfiles, imprime una tabla y escribe docs/balance/report.{json,html}. */
const MAX_HOURS = 30;
/** Cada cuánto se guarda una muestra de la serie (solo va al JSON: el gráfico usa los crunches). */
const SAMPLE_EVERY_SECONDS = 300;
/** Relativa al script, no al directorio desde donde se lo corre. */
const OUT_DIR = fileURLToPath(new URL('../docs/balance/', import.meta.url));

const startedAt = Date.now();
const results: BalanceResult[] = BALANCE_PROFILES.map(({ name, profile }) => ({
  name,
  report: simulate({
    profile,
    dt: DEFAULT_DT,
    maxHours: MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
  }),
}));

const fixed = (v: number | null, digits: number) => (v === null ? '—' : v.toFixed(digits));
console.table(
  results.map(({ name, report }) => {
    const s = summarize(report);
    return {
      profile: name,
      'era 2 (min)': fixed(s.era2Minutes, 1),
      '1st crunch (h)': fixed(s.firstCrunchHours, 2),
      crunches: s.crunches,
      'planet (h)': fixed(s.planetHours, 2),
      'stalled at (h)': fixed(s.stalledHours, 2),
    };
  }),
);

/** Tope total (activo + offline) para el perfil de sesiones: 30 h activas. */
const SESSIONS_MAX_HOURS = 30 * 9;
const sessionResults: BalanceResult[] = BALANCE_PROFILES.map(({ name, profile }) => ({
  name,
  report: simulate({
    profile,
    dt: DEFAULT_DT,
    maxHours: SESSIONS_MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    sessions: SESSION_PATTERN,
  }),
}));
const baseActive = sessionResults.find((r) => r.name === 'base')?.report.planetActiveSeconds;
console.log('Sessions: 1 h active + 8 h offline');
console.table(
  sessionResults.map(({ name, report }) => {
    const s = summarize(report);
    return {
      profile: name,
      crunches: s.crunches,
      'planet, active (h)': fixed(s.planetActiveHours, 2),
      'planet, total (h)': fixed(s.planetHours, 2),
      'vs base': fixed(
        report.planetActiveSeconds !== null && baseActive
          ? report.planetActiveSeconds / baseActive
          : null,
        2,
      ),
    };
  }),
);

const failures = [...checkTargets(results), ...checkSessionTargets(sessionResults)];
if (failures.length === 0) console.log('All balance targets met.');
else console.log(`Targets missed:\n- ${failures.join('\n- ')}`);

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(
  path.join(OUT_DIR, 'report.json'),
  `${JSON.stringify({ failures, results, sessionResults }, null, 2)}\n`,
);
fs.writeFileSync(path.join(OUT_DIR, 'report.html'), renderReportHtml(results, failures));
console.log(`Simulated in ${((Date.now() - startedAt) / 1000).toFixed(1)} s.`);
console.log(
  `Wrote ${path.relative(process.cwd(), OUT_DIR).split(path.sep).join('/')}/report.{json,html}`,
);
