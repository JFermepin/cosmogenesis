/// <reference types="node" />
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ERA_IDS, UPGRADE_IDS, UPGRADES, type EraId } from '../src/engine/content';
import { DEFAULT_DT, simulate } from '../src/engine/sim/simulate';
import {
  ERA_MINUTES_TARGET,
  BALANCE_TARGETS,
  eraMinutes,
  eraWindows,
  tapShareProfile,
} from '../src/engine/sim/targets';
import {
  bisect,
  costTargets,
  diskKnob,
  rockyPlanetKnob,
  roundSig,
  scaleKnob,
  tapKnob,
  type Knob,
} from './tune-knobs';

/**
 * Afinador automático de ritmo: ajusta en MEMORIA (nunca escribe archivos de contenido) el toque
 * y los costos de cada era hasta que dure lo que dice `ERA_MINUTES_TARGET`, con el perfil base y
 * caza 1 de 2. Imprime una tabla y escribe docs/balance/tune.json; los números se pasan a mano a
 * `src/engine/content`. Uso: `npm run balance:tune [-- --only <era>]`.
 */
const MAX_HOURS = 16;
const SAMPLE_EVERY_SECONDS = 3600;
const OUT_FILE = fileURLToPath(new URL('../docs/balance/tune.json', import.meta.url));
/** Error relativo aceptado en la duración. */
const DURATION_TOLERANCE = 0.05;
const MAX_ROUNDS = 3;
const TAP_STEPS = 8;
const DURATION_STEPS = 9;
const DISK_STEPS = 8;
const EARTH_STEPS = 8;
const FIRST_UPGRADE_SECONDS = 60;
const EARTH_MIN_HOURS = BALANCE_TARGETS.earthHours[0];

const args = process.argv.slice(2);
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? args[onlyIndex + 1] : undefined;
if (only !== undefined && !(ERA_IDS as readonly string[]).includes(only)) {
  console.error(`--only: era desconocida "${only}". Eras: ${ERA_IDS.join(', ')}`);
  process.exit(1);
}
const eras: readonly EraId[] = only === undefined ? ERA_IDS : [only as EraId];

let runs = 0;
const startedAt = Date.now();
const elapsed = () => `${((Date.now() - startedAt) / 1000).toFixed(0)} s`;

interface Measure {
  minutes: number | null;
  mid: number | null;
  end: number | null;
  /** Cuándo se compró la primera mejora de la cuántica (s); null si nunca. */
  firstUpgradeAt: number | null;
  /** Fracción de la ventana Planeta en la que cae la Tierra; null si no hay dato. */
  earthFraction: number | null;
  earthHours: number | null;
}

/** Una corrida del perfil base y su lectura para `era`. Cuenta contra el presupuesto. */
function run(era: EraId): Measure {
  runs++;
  const next = ERA_IDS[ERA_IDS.indexOf(era) + 1];
  const report = simulate({
    dt: DEFAULT_DT,
    maxHours: MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    trackTapShare: true,
    stopAtEra: next,
  });
  const tap = tapShareProfile(report)[era];
  const window = eraWindows(report).planet;
  const earthAt = report.milestoneAt.firstWorld;
  const quantumUpgrades = UPGRADE_IDS.filter((id) => UPGRADES[id].era === 'quantum');
  const firstTimes = quantumUpgrades
    .map((id) => report.upgradeFirstAt[id])
    .filter((t): t is number => t !== undefined);
  return {
    minutes: eraMinutes(report)[era] ?? null,
    mid: tap?.mid ?? null,
    end: tap?.end ?? null,
    firstUpgradeAt: firstTimes.length === 0 ? null : Math.min(...firstTimes),
    earthFraction:
      window !== undefined && earthAt !== undefined
        ? (earthAt - window.from) / (window.to - window.from)
        : null,
    earthHours: earthAt === undefined ? null : earthAt / 3600,
  };
}

/** Mide mientras bisecciona y deja una línea por paso. */
function logged(label: string, read: () => number, knob: Knob, unit = ''): () => number {
  let step = 0;
  return () => {
    const t0 = Date.now();
    const value = read();
    step++;
    console.log(
      `  [${label}] paso ${step} (corrida ${runs}, ${((Date.now() - t0) / 1000).toFixed(0)} s, total ${elapsed()}): ` +
        `${knob.name}=${roundSig(knob.get(), 4)} -> ${Number.isFinite(value) ? roundSig(value, 4) : 'sin dato'}${unit}`,
    );
    return value;
  };
}

/**
 * Peso del toque normalizado: 1 = justo en el límite (mid ≤ 0,25 y end ≤ 0,1). Crece con el
 * toque, así que sirve para bisecar el mayor toque que cumple. Sin dato de un lado cuenta 0.
 */
function tapPressure(m: Measure): number {
  return Math.max(
    (m.mid ?? 0) / BALANCE_TARGETS.tapShareMid[1],
    (m.end ?? 0) / BALANCE_TARGETS.tapShareEnd[1],
  );
}

/**
 * La primera mejora de la cuántica antes de 60 s es una cota INFERIOR del toque (más toque, antes
 * se compra), al revés que el peso: no entra en la bisección, se verifica aparte.
 */
function firstUpgradeOk(era: EraId, m: Measure): boolean {
  return (
    era !== 'quantum' || (m.firstUpgradeAt !== null && m.firstUpgradeAt < FIRST_UPGRADE_SECONDS)
  );
}

interface EraResult {
  era: EraId;
  target: number;
  minutes: number | null;
  tapMid: number | null;
  tapEnd: number | null;
  converged: boolean;
  notes: string[];
  knobs: { name: string; original: number; value: number }[];
  costs: { label: string; original: number; value: number }[];
}

const results: EraResult[] = [];

for (const era of eras) {
  const target = ERA_MINUTES_TARGET[era];
  console.log(`\n=== ${era} (objetivo ${target} min) — ${elapsed()} ===`);
  const notes: string[] = [];
  const tap = tapKnob(era);
  const targets = costTargets(era);
  const scale = scaleKnob(era, targets);
  const disk = era === 'galactic' ? diskKnob() : undefined;
  const rocky = era === 'planet' ? rockyPlanetKnob() : undefined;
  const originals = new Map<Knob, number>(
    [tap, scale, disk, rocky].filter((k): k is Knob => k !== undefined).map((k) => [k, k.get()]),
  );
  const startRuns = runs;
  let measure: Measure = {
    minutes: null,
    mid: null,
    end: null,
    firstUpgradeAt: null,
    earthFraction: null,
    earthHours: null,
  };
  let ok = false;

  for (let round = 1; round <= MAX_ROUNDS && !ok; round++) {
    console.log(`- vuelta ${round}`);
    // 1. Toque: el mayor valor que cumple (queda justo por debajo del límite).
    const tapStart = tap.get();
    const t = bisect(
      tap,
      tapStart / 100,
      tapStart * 10,
      logged('toque', () => tapPressure(run(era)), tap),
      0.95,
      { tolerance: 0.05, maxSteps: TAP_STEPS, log: true },
    );
    if (!t.converged)
      notes.push(
        `toque: sin converger (mejor ${roundSig(t.value, 3)}, presión ${roundSig(t.measured, 3)})`,
      );

    // 2. Duración.
    if (disk !== undefined) {
      const d = bisect(
        disk,
        1,
        1000,
        logged('disco', () => run(era).minutes ?? Number.NaN, disk, ' min'),
        target,
        { tolerance: DURATION_TOLERANCE, maxSteps: DISK_STEPS, log: true },
      );
      if (!d.converged) {
        notes.push('disco: sin converger, se prueba scale:galactic');
        disk.set(originals.get(disk)!);
      }
    }
    const afterDisk = run(era);
    const off =
      afterDisk.minutes === null ||
      Math.abs(afterDisk.minutes - target) > DURATION_TOLERANCE * target;
    if (disk === undefined || off) {
      const s = bisect(
        scale,
        0.01,
        100,
        logged('escala', () => run(era).minutes ?? Number.NaN, scale, ' min'),
        target,
        { tolerance: DURATION_TOLERANCE, maxSteps: DURATION_STEPS, log: true },
      );
      if (!s.converged)
        notes.push(
          `duración: sin converger (mejor factor ${roundSig(s.value, 3)}, ${roundSig(s.measured, 3)} min)`,
        );
    }

    // Planeta: la Tierra al 85–95 % de la ventana y nunca antes de 3,5 h.
    if (rocky !== undefined) {
      let goal = 0.9;
      let e = bisect(
        rocky,
        rocky.get() / 100,
        rocky.get() * 100,
        logged('tierra', () => run(era).earthFraction ?? Number.NaN, rocky),
        goal,
        { tolerance: 0.05 / 0.9, maxSteps: EARTH_STEPS, log: true },
      );
      let at = run(era);
      if (
        at.earthFraction !== null &&
        at.earthFraction >= 0.85 &&
        at.earthHours !== null &&
        at.earthHours < EARTH_MIN_HOURS
      ) {
        notes.push(
          `tierra: ${roundSig(at.earthHours, 3)} h < ${EARTH_MIN_HOURS} h al ${roundSig(at.earthFraction * 100, 3)} %, se lleva al 100 %`,
        );
        goal = 0.99;
        e = bisect(
          rocky,
          rocky.get(),
          rocky.get() * 3,
          logged('tierra', () => run(era).earthFraction ?? Number.NaN, rocky),
          goal,
          { tolerance: 0.01, maxSteps: EARTH_STEPS, log: true },
        );
        at = run(era);
      }
      if (!e.converged) notes.push(`tierra: sin converger (fracción ${roundSig(e.measured, 3)})`);
      if (at.earthHours !== null && at.earthHours < EARTH_MIN_HOURS) {
        notes.push(`tierra: cae a ${roundSig(at.earthHours, 3)} h, antes de ${EARTH_MIN_HOURS} h`);
      }
    }

    // Verificación de la vuelta.
    measure = run(era);
    const durationOk =
      measure.minutes !== null && Math.abs(measure.minutes - target) <= DURATION_TOLERANCE * target;
    const tapOk = tapPressure(measure) <= 1 && firstUpgradeOk(era, measure);
    ok = durationOk && tapOk;
    console.log(
      `  vuelta ${round}: duración ${measure.minutes === null ? 'sin dato' : roundSig(measure.minutes, 4)} min ` +
        `(${durationOk ? 'ok' : 'fuera'}), primera mejora ${measure.firstUpgradeAt === null ? '—' : roundSig(measure.firstUpgradeAt, 3) + ' s'}, toque mid ${measure.mid === null ? '—' : roundSig(measure.mid, 3)} / end ${measure.end === null ? '—' : roundSig(measure.end, 3)} (${tapOk ? 'ok' : 'fuera'})`,
    );
  }
  if (!ok) notes.push('no cumplió duración y toque a la vez tras las vueltas');

  // Valores finales redondeados a 2 cifras; se verifican con una corrida más.
  const costs = targets.map((c) => ({
    label: c.label,
    original: c.original,
    value: roundSig(c.original * scale.get()),
  }));
  tap.set(roundSig(tap.get()));
  if (disk !== undefined) disk.set(roundSig(disk.get()));
  if (rocky !== undefined) rocky.set(roundSig(rocky.get()));
  targets.forEach((c, i) => {
    c.cost.amount = costs[i].value;
  });
  const final = run(era);
  console.log(
    `  con los valores redondeados: ${final.minutes === null ? 'sin dato' : roundSig(final.minutes, 4)} min ` +
      `(objetivo ${target}); ${runs - startRuns} corridas en esta era`,
  );
  results.push({
    era,
    target,
    minutes: final.minutes,
    tapMid: final.mid,
    tapEnd: final.end,
    converged: ok,
    notes,
    knobs: [tap, disk, rocky]
      .filter((k): k is Knob => k !== undefined)
      .map((k) => ({ name: k.name, original: originals.get(k)!, value: k.get() })),
    costs: [
      ...(scale.get() === 1
        ? []
        : [{ label: `factor ${scale.name}`, original: 1, value: roundSig(scale.get(), 3) }]),
      ...costs.filter((c) => c.value !== c.original),
    ],
  });
}

console.log(`\n=== Resultado (${runs} corridas, ${elapsed()}) ===`);
console.table(
  results.map((r) => ({
    era: r.era,
    'objetivo (min)': r.target,
    'medido (min)': r.minutes === null ? '—' : Number(r.minutes.toFixed(1)),
    'toque mid': r.tapMid === null ? '—' : Number(r.tapMid.toFixed(3)),
    'toque end': r.tapEnd === null ? '—' : Number(r.tapEnd.toFixed(3)),
    converge: r.converged ? 'sí' : 'NO',
  })),
);
console.log('\nPerillas y costos (original -> nuevo; pasar a mano a src/engine/content):');
for (const r of results) {
  console.log(`- ${r.era}`);
  for (const k of r.knobs) console.log(`    ${k.name}: ${k.original} -> ${k.value}`);
  for (const c of r.costs) console.log(`    ${c.label}: ${c.original} -> ${c.value}`);
  for (const n of r.notes) console.log(`    ! ${n}`);
}

fs.mkdirSync(fileURLToPath(new URL('../docs/balance/', import.meta.url)), { recursive: true });
fs.writeFileSync(
  OUT_FILE,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      runs,
      seconds: Math.round((Date.now() - startedAt) / 1000),
      eras: results,
    },
    null,
    2,
  ),
);
console.log(`\nEscrito ${OUT_FILE}`);
