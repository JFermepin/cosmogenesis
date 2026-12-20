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
  generatorBaseKnob,
  generatorBases,
  rockyPlanetKnob,
  roundDown,
  roundSig,
  scaleKnob,
  tapKnob,
  vacuumResonanceKnob,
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
/** Error relativo de la bisección de duración (el objetivo duro del spec es ±15 %). */
const DURATION_TOLERANCE = 0.05;
/**
 * Con los valores ya redondeados a 2 cifras se acepta ±10 % como "converge": el redondeo mueve un
 * poco los costos y el objetivo duro del spec es ±15 %.
 */
const FINAL_TOLERANCE = 0.1;
const MAX_ROUNDS = 3;
const TAP_STEPS = 8;
const DURATION_STEPS = 9;
const DISK_STEPS = 8;
const GEN_STEPS = 9;
/** Rango del factor sobre `cost.base` de los generadores de nucleosíntesis. */
const GEN_RANGE = [0.3, 1] as const;
/** Rango de la escala de costos de nucleosíntesis: sin llegar al piso 0,0104 (mejoras sin sentido). */
const NUCLEO_SCALE_RANGE = [0.1, 100] as const;
const EARTH_STEPS = 8;
const VACUUM_STEPS = 8;
/** Tope de corridas por era: si se pasa, se avisa y se sigue con la siguiente. */
const MAX_RUNS_PER_ERA = 120;
const FIRST_UPGRADE_LIMIT = 60;
/** Se busca bajo 55 s para dejar margen al límite de 60 s. */
const FIRST_UPGRADE_GOAL = 55;
const EARTH_MIN_HOURS = BALANCE_TARGETS.earthHours[0];
const EARTH_WINDOW = [0.85, 0.95] as const;

const args = process.argv.slice(2);
const onlyIndex = args.indexOf('--only');
const only = onlyIndex >= 0 ? args[onlyIndex + 1] : undefined;
if (only !== undefined && !(ERA_IDS as readonly string[]).includes(only)) {
  console.error(`--only: era desconocida "${only}". Eras: ${ERA_IDS.join(', ')}`);
  process.exit(1);
}
const eras: readonly EraId[] = only === undefined ? ERA_IDS : [only as EraId];

let runs = 0;
let eraRuns = 0;
const startedAt = Date.now();
const elapsed = () => `${((Date.now() - startedAt) / 1000).toFixed(0)} s`;

class BudgetExceeded extends Error {}

interface Measure {
  minutes: number | null;
  mid: number | null;
  end: number | null;
  /** Cuándo se compró la primera mejora de la cuántica (s); null si nunca. */
  firstUpgradeAt: number | null;
  /**
   * Fracción de la ventana Planeta en la que cae la Tierra. null si no hay ventana (la era
   * siguiente no se abrió); 2 si la ventana existe pero la Tierra no se compró antes de cortar
   * (demasiado tarde).
   */
  earthFraction: number | null;
  earthHours: number | null;
  /** Fin de la ventana Planeta, en horas. */
  planetEndHours: number | null;
  planetStartHours: number | null;
}

/** Una corrida del perfil base y su lectura para `era`. Cuenta contra el presupuesto de la era. */
function run(era: EraId, force = false): Measure {
  if (!force && eraRuns >= MAX_RUNS_PER_ERA) throw new BudgetExceeded();
  runs++;
  eraRuns++;
  const next = ERA_IDS[ERA_IDS.indexOf(era) + 1];
  const report = simulate({
    dt: DEFAULT_DT,
    maxHours: MAX_HOURS,
    sampleEverySeconds: SAMPLE_EVERY_SECONDS,
    trackTapShare: true,
    stopAtEra: next,
  });
  const tap = tapShareProfile(report)[era];
  const planet = eraWindows(report).planet;
  const earthAt = report.milestoneAt.firstWorld;
  const firstTimes = UPGRADE_IDS.filter((id) => UPGRADES[id].era === 'quantum')
    .map((id) => report.upgradeFirstAt[id])
    .filter((t): t is number => t !== undefined);
  let earthFraction: number | null = null;
  if (planet !== undefined) {
    earthFraction =
      earthAt === undefined ? 2 : Math.min(2, (earthAt - planet.from) / (planet.to - planet.from));
  }
  return {
    minutes: eraMinutes(report)[era] ?? null,
    mid: tap?.mid ?? null,
    end: tap?.end ?? null,
    firstUpgradeAt: firstTimes.length === 0 ? null : Math.min(...firstTimes),
    earthFraction,
    earthHours: earthAt === undefined ? null : earthAt / 3600,
    planetEndHours: planet === undefined ? null : planet.to / 3600,
    planetStartHours: planet === undefined ? null : planet.from / 3600,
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
 * toque, así que sirve para bisecar el mayor toque que cumple. Sin ningún dato (la era siguiente
 * no se abrió en 16 h) devuelve NaN: la bisección lo trata como "demasiado pesado" y baja el toque.
 */
function tapPressure(m: Measure): number {
  if (m.mid === null && m.end === null) return Number.NaN;
  return Math.max(
    (m.mid ?? 0) / BALANCE_TARGETS.tapShareMid[1],
    (m.end ?? 0) / BALANCE_TARGETS.tapShareEnd[1],
  );
}

const tapOk = (m: Measure) =>
  m.mid !== null &&
  m.end !== null &&
  m.mid <= BALANCE_TARGETS.tapShareMid[1] &&
  m.end <= BALANCE_TARGETS.tapShareEnd[1];

/**
 * La primera mejora de la cuántica antes de 60 s es una cota INFERIOR del toque (más toque, antes
 * se compra), al revés que el peso: no entra en la bisección del toque, se verifica aparte y, si
 * falla, se baja el costo de `vacuumResonance`.
 */
const firstUpgradeOk = (era: EraId, m: Measure) =>
  era !== 'quantum' || (m.firstUpgradeAt !== null && m.firstUpgradeAt < FIRST_UPGRADE_LIMIT);

const durationOk = (m: Measure, target: number, tolerance: number) =>
  m.minutes !== null && Math.abs(m.minutes - target) <= tolerance * target;

/** Meta de la Tierra: 85–95 % de la ventana; al 100 % si al 95 % caería antes de 3,5 h. */
function earthGoal(m: Measure): { goal: number; tolerance: number; full: boolean } {
  const full =
    m.planetStartHours !== null &&
    m.planetEndHours !== null &&
    m.planetStartHours + 0.95 * (m.planetEndHours - m.planetStartHours) < EARTH_MIN_HOURS;
  return full ? { goal: 0.99, tolerance: 0.01, full } : { goal: 0.9, tolerance: 0.05 / 0.9, full };
}

function earthOk(m: Measure): boolean {
  if (m.earthFraction === null || m.earthHours === null) return false;
  if (m.earthHours < EARTH_MIN_HOURS) return false;
  const { full } = earthGoal(m);
  return m.earthFraction >= EARTH_WINDOW[0] && (full || m.earthFraction <= EARTH_WINDOW[1]);
}

interface EraResult {
  era: EraId;
  target: number;
  minutes: number | null;
  tapMid: number | null;
  tapEnd: number | null;
  firstUpgradeAt: number | null;
  earthHours: number | null;
  earthFraction: number | null;
  converged: boolean;
  notes: string[];
  knobs: { name: string; original: number; value: number; literal?: string }[];
  costs: { label: string; original: number; value: number }[];
}

const results: EraResult[] = [];

for (const era of eras) {
  const target = ERA_MINUTES_TARGET[era];
  console.log(`\n=== ${era} (objetivo ${target} min) — ${elapsed()} ===`);
  eraRuns = 0;
  const notes: string[] = [];
  const tap = tapKnob(era);
  const targets = costTargets(era);
  const scale = scaleKnob(era, targets);
  const gen = era === 'nucleosynthesis' ? generatorBaseKnob(era) : undefined;
  const disk = era === 'galactic' ? diskKnob() : undefined;
  const rocky = era === 'planet' ? rockyPlanetKnob() : undefined;
  const vacuum = era === 'quantum' ? vacuumResonanceKnob() : undefined;
  const knobs = [tap, scale, gen, disk, rocky, vacuum].filter((k): k is Knob => k !== undefined);
  const originals = new Map<Knob, number>(knobs.map((k) => [k, k.get()]));
  const snapshot = () => knobs.map((k) => k.get());
  let measure: Measure | undefined;
  let ok = false;

  try {
    for (let round = 1; round <= MAX_ROUNDS && !ok; round++) {
      console.log(`- vuelta ${round}`);
      const lapStart = snapshot();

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
          `toque: sin converger (mejor ${roundSig(t.value, 3)}, presión ${roundSig(t.measured, 3)}); ojo, puede pasarse del límite`,
        );

      // 2. Duración.
      let scaleNeeded = true;
      if (disk !== undefined) {
        // El disco cuesta ✦ y se compra en un crunch: la duración de la galáctica es una función
        // escalón del costo (cada ✦ de más puede mover el crunch entero). Por eso converge poco.
        const diskLapStart = disk.get();
        const d = bisect(
          disk,
          1,
          1000,
          logged('disco', () => run(era).minutes ?? Number.NaN, disk, ' min'),
          target,
          { tolerance: DURATION_TOLERANCE, maxSteps: DISK_STEPS, log: true },
        );
        if (d.converged) scaleNeeded = false;
        else {
          notes.push('disco: sin converger, se prueba scale:galactic');
          disk.set(diskLapStart); // el valor del inicio de ESTA vuelta, no el original
        }
      }
      if (gen !== undefined) {
        // Nucleosíntesis: palanca principal = base de sus tres generadores (factor 0,3–1).
        const g = bisect(
          gen,
          GEN_RANGE[0],
          GEN_RANGE[1],
          logged('gen base', () => run(era).minutes ?? Number.NaN, gen, ' min'),
          target,
          { tolerance: DURATION_TOLERANCE, maxSteps: GEN_STEPS, log: true },
        );
        if (g.converged) scaleNeeded = false;
        else notes.push('gen base: sin converger, se suma scale:nucleosynthesis [0,1–100]');
      }
      if (scaleNeeded) {
        // Rango absoluto (el spec): un rango relativo al factor de ahora se va achicando vuelta
        // tras vuelta cuando la duración no depende de este factor. Nucleosíntesis no baja de 0,1
        // (costos 100× menores vuelven las mejoras irrelevantes) y conserva el mejor `gen`.
        const [sLo, sHi] = era === 'nucleosynthesis' ? NUCLEO_SCALE_RANGE : ([0.01, 100] as const);
        const s = bisect(
          scale,
          sLo,
          sHi,
          logged('escala', () => run(era).minutes ?? Number.NaN, scale, ' min'),
          target,
          { tolerance: DURATION_TOLERANCE, maxSteps: DURATION_STEPS, log: true },
        );
        if (!s.converged)
          notes.push(
            `duración: sin converger (mejor factor ${roundSig(s.value, 3)}, ${roundSig(s.measured, 3)} min)`,
          );
      }

      // 3. Planeta: la Tierra al 85–95 % de la ventana (100 % si no, cae antes de 3,5 h).
      if (rocky !== undefined) {
        const before = run(era);
        const { goal, tolerance, full } = earthGoal(before);
        if (before.planetEndHours !== null && before.planetEndHours < EARTH_MIN_HOURS) {
          notes.push(
            `Tierra imposible antes de 3,5 h: la ventana Planeta termina a ${roundSig(before.planetEndHours, 3)} h; revisar eras anteriores`,
          );
        }
        if (full)
          notes.push('tierra: al 95 % caería antes de 3,5 h, se apunta al 100 % de la ventana');
        // Mayor costo -> la Tierra llega más tarde, así que la fracción crece con el costo. Si la
        // Tierra no se compró antes de cortar, la fracción es 2 ("demasiado tarde"): la bisección
        // BAJA el costo, que es lo correcto. Sin ventana (NaN) también se baja.
        const e = bisect(
          rocky,
          rocky.get() / 10,
          rocky.get() * 10,
          logged('tierra', () => run(era).earthFraction ?? Number.NaN, rocky),
          goal,
          { tolerance, maxSteps: EARTH_STEPS, log: true },
        );
        if (!e.converged) notes.push(`tierra: sin converger (fracción ${roundSig(e.measured, 3)})`);
      }

      // Verificación de la vuelta (y, en la cuántica, el remedio de la primera mejora).
      measure = run(era);
      if (vacuum !== undefined && !firstUpgradeOk(era, measure)) {
        console.log(
          `  primera mejora a ${measure.firstUpgradeAt === null ? 'nunca' : roundSig(measure.firstUpgradeAt, 3) + ' s'}: se baja vacuumResonance`,
        );
        // Más costo -> se compra más tarde (creciente, no hace falta invertir el signo). Nunca
        // comprada cuenta como muy tarde. Meta 55 s con 10 % de margen: [49,5 · 60,5].
        const v = bisect(
          vacuum,
          vacuum.get() / 100,
          vacuum.get(),
          logged('vacuumResonance', () => run(era).firstUpgradeAt ?? 1e6, vacuum, ' s'),
          FIRST_UPGRADE_GOAL,
          { tolerance: 0.1, maxSteps: VACUUM_STEPS, log: true },
        );
        if (!v.converged)
          notes.push(`vacuumResonance: sin converger (${roundSig(v.measured, 3)} s)`);
        measure = run(era);
      }

      const flags = {
        duration: durationOk(measure, target, DURATION_TOLERANCE),
        tap: tapOk(measure),
        first: firstUpgradeOk(era, measure),
        earth: rocky === undefined || earthOk(measure),
      };
      ok = flags.duration && flags.tap && flags.first && flags.earth;
      console.log(
        `  vuelta ${round}: duración ${measure.minutes === null ? 'sin dato' : roundSig(measure.minutes, 4)} min (${flags.duration ? 'ok' : 'fuera'}), ` +
          `toque mid ${measure.mid === null ? '—' : roundSig(measure.mid, 3)} / end ${measure.end === null ? '—' : roundSig(measure.end, 3)} (${flags.tap ? 'ok' : 'fuera'})` +
          (era === 'quantum'
            ? `, primera mejora ${measure.firstUpgradeAt === null ? '—' : roundSig(measure.firstUpgradeAt, 3) + ' s'} (${flags.first ? 'ok' : 'fuera'})`
            : '') +
          (rocky !== undefined
            ? `, Tierra ${measure.earthHours === null ? '—' : roundSig(measure.earthHours, 3) + ' h'} al ${measure.earthFraction === null ? '—' : roundSig(measure.earthFraction * 100, 3) + ' %'} (${flags.earth ? 'ok' : 'fuera'})`
            : ''),
      );
      if (!ok && snapshot().every((v, i) => v === lapStart[i])) {
        notes.push('la vuelta no cambió ninguna perilla: se corta');
        break;
      }
    }
  } catch (error) {
    if (!(error instanceof BudgetExceeded)) throw error;
    notes.push(`tope de ${MAX_RUNS_PER_ERA} corridas por era alcanzado: se sigue con lo que hay`);
    console.log(`  ! tope de ${MAX_RUNS_PER_ERA} corridas alcanzado en ${era}`);
  }

  // Valores finales redondeados a 2 cifras. El toque se redondea HACIA ABAJO (más toque =
  // más peso, y mid/end nunca pueden pasar el límite); si aun así pasa, se baja de a 5 %.
  const costs = targets.map((c) => ({
    label: c.label,
    original: c.original,
    value: roundSig(c.original * scale.get()),
  }));
  targets.forEach((c, i) => {
    c.cost.amount = costs[i].value;
  });
  for (const k of [gen, disk, rocky, vacuum]) if (k !== undefined) k.set(roundSig(k.get()));
  tap.set(roundDown(tap.get()));
  let final = run(era, true);
  for (let i = 0; i < 4 && !tapOk(final) && final.mid !== null; i++) {
    tap.set(roundDown(tap.get() * 0.95));
    final = run(era, true);
  }
  const finalFlags = {
    duration: durationOk(final, target, FINAL_TOLERANCE),
    tap: tapOk(final),
    first: firstUpgradeOk(era, final),
    earth: rocky === undefined || earthOk(final),
  };
  const converged = Object.values(finalFlags).every(Boolean);
  for (const [name, passes] of Object.entries(finalFlags)) {
    if (!passes) notes.push(`final (redondeado): no cumple ${name}`);
  }
  console.log(
    `  con los valores redondeados: ${final.minutes === null ? 'sin dato' : roundSig(final.minutes, 4)} min (objetivo ${target}, ±${FINAL_TOLERANCE * 100} %), ` +
      `toque mid ${final.mid === null ? '—' : roundSig(final.mid, 3)} / end ${final.end === null ? '—' : roundSig(final.end, 3)}; ${eraRuns} corridas en esta era; ${converged ? 'CONVERGE' : 'NO converge'}`,
  );
  results.push({
    era,
    target,
    minutes: final.minutes,
    tapMid: final.mid,
    tapEnd: final.end,
    firstUpgradeAt: final.firstUpgradeAt,
    earthHours: final.earthHours,
    earthFraction: final.earthFraction,
    converged,
    notes,
    knobs: [tap, gen, disk, rocky, vacuum]
      .filter((k): k is Knob => k !== undefined)
      .filter((k) => k === tap || k.get() !== originals.get(k))
      .map((k) => ({
        name: k === gen ? `gen base: ${era}` : k.name,
        original: originals.get(k)!,
        value: k.get(),
        // El factor multiplica `cost.base` (no `growth`) de los generadores de la era.
        literal:
          k === gen
            ? `factor sobre cost.base; bases resultantes ${JSON.stringify(
                Object.fromEntries(
                  Object.entries(generatorBases(era)).map(([id, b]) => [id, roundSig(b, 4)]),
                ),
              )}`
            : undefined,
      })),
    costs: [
      ...(scale.get() === 1
        ? []
        : [{ label: `factor ${scale.name}`, original: 1, value: roundSig(scale.get(), 3) }]),
      ...costs.filter((c) => c.value !== c.original),
    ],
  });
}

console.log(`\n=== Resultado (${runs} corridas, ${elapsed()}) ===`);
const fixed = (v: number | null, digits: number) => (v === null ? '—' : Number(v.toFixed(digits)));
console.table(
  results.map((r) => ({
    era: r.era,
    'objetivo (min)': r.target,
    'medido (min)': fixed(r.minutes, 1),
    'toque mid': fixed(r.tapMid, 3),
    'toque end': fixed(r.tapEnd, 3),
    'gen base (factor)': r.knobs.find((k) => k.name.startsWith('gen base'))?.value ?? '',
    'escala mejoras': r.costs.find((c) => c.label === 'factor scale:nucleosynthesis')?.value ?? '',
    'primera mejora (s)': r.era === 'quantum' ? fixed(r.firstUpgradeAt, 0) : '',
    'Tierra (h)': r.era === 'planet' ? fixed(r.earthHours, 2) : '',
    'Tierra (% ventana)':
      r.era === 'planet' && r.earthFraction !== null ? fixed(r.earthFraction * 100, 0) : '',
    converge: r.converged ? 'sí' : 'NO',
  })),
);
console.log('\nPerillas y costos (original -> nuevo; pasar a mano a src/engine/content):');
for (const r of results) {
  console.log(`- ${r.era}`);
  for (const k of r.knobs)
    console.log(
      `    ${k.name}: ${k.original} -> ${k.value}${k.literal === undefined ? '' : ` (${k.literal})`}`,
    );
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
