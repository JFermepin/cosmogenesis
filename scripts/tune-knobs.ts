/**
 * Perillas del afinador de ritmo (`balance-tune.ts`). Sin efectos al importarlo: solo definiciones.
 * Las perillas escriben directo en los objetos de contenido importados (no están congelados), en
 * memoria; nunca tocan los archivos de `src/engine/content`.
 */
import {
  ERAS,
  ERA_IDS,
  GENERATORS,
  GENERATOR_IDS,
  PERMANENT_UPGRADES,
  PROJECTS,
  TAP_BASE_BY_ERA,
  UPGRADES,
  UPGRADE_IDS,
  type EraId,
} from '../src/engine/content';

export interface Knob {
  name: string;
  get(): number;
  set(value: number): void;
}

/** Los objetos de contenido son `Readonly`: el afinador los muta a propósito. */
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
interface Costed {
  cost: { amount: unknown } | null;
}
const mutableCost = (item: Costed) => item.cost as Mutable<{ amount: unknown }>;

/** Toque base de una era (`TAP_BASE_BY_ERA`). */
export function tapKnob(era: EraId): Knob {
  const table = TAP_BASE_BY_ERA as Mutable<typeof TAP_BASE_BY_ERA>;
  return {
    name: `tap:${era}`,
    get: () => Number(table[era] ?? 0),
    set: (value) => {
      table[era] = value;
    },
  };
}

export interface CostTarget {
  /** Nombre legible del costo, p. ej. `UPGRADES.quantumTap1` o `ERAS.stellar`. */
  label: string;
  cost: Mutable<{ amount: unknown }>;
  /** Valor original, capturado al crear los objetivos. */
  original: number;
}

/**
 * Los costos que mueve `scaleKnob(era)`: las mejoras de la era (salvo `vacuumResonance`) y el
 * costo de entrar a la siguiente (en Tierra viva, `firstCell`).
 */
export function costTargets(era: EraId): CostTarget[] {
  const targets: CostTarget[] = [];
  for (const id of UPGRADE_IDS) {
    if (UPGRADES[id].era !== era || id === 'vacuumResonance') continue;
    const cost = mutableCost(UPGRADES[id]);
    targets.push({ label: `UPGRADES.${id}`, cost, original: Number(cost.amount) });
  }
  const next = ERA_IDS[ERA_IDS.indexOf(era) + 1];
  const gate = next === undefined ? PROJECTS.firstCell : ERAS[next];
  if (gate.cost !== null) {
    const label = next === undefined ? 'PROJECTS.firstCell' : `ERAS.${next}`;
    const cost = mutableCost(gate);
    targets.push({ label, cost, original: Number(cost.amount) });
  }
  return targets;
}

/**
 * Factor sobre los costos de una era (1 = como hoy). Parte siempre de los valores originales
 * capturados al crear la perilla: no acumula.
 */
export function scaleKnob(era: EraId, targets: CostTarget[] = costTargets(era)): Knob {
  let factor = 1;
  return {
    name: `scale:${era}`,
    get: () => factor,
    set: (value) => {
      factor = value;
      for (const t of targets) t.cost.amount = t.original * value;
    },
  };
}

/** Costo en ✦ del disco protoplanetario (entero). */
export function diskKnob(): Knob {
  const def = PERMANENT_UPGRADES.protoplanetaryDisk as Mutable<
    typeof PERMANENT_UPGRADES.protoplanetaryDisk
  >;
  return {
    name: 'disk',
    get: () => Number(def.cost),
    set: (value) => {
      def.cost = Math.max(1, Math.round(value));
    },
  };
}

/**
 * Costo de `vacuumResonance`, la primera mejora de la cuántica. `scaleKnob` no la toca: solo se
 * baja (con esta perilla) si hace falta para comprarla antes de 60 s.
 */
export function vacuumResonanceKnob(): Knob {
  const cost = mutableCost(UPGRADES.vacuumResonance);
  return {
    name: 'vacuumResonance',
    get: () => Number(cost.amount),
    set: (value) => {
      cost.amount = value;
    },
  };
}

/** Costo de La Tierra (`rockyPlanet`). */
export function rockyPlanetKnob(): Knob {
  const cost = mutableCost(PROJECTS.rockyPlanet);
  return {
    name: 'rockyPlanet',
    get: () => Number(cost.amount),
    set: (value) => {
      cost.amount = value;
    },
  };
}

export interface BisectOptions {
  /** Error relativo aceptado: |medido − objetivo| ≤ tolerance × |objetivo|. */
  tolerance: number;
  maxSteps: number;
  /** Bisecar en escala logarítmica (para rangos de varios órdenes de magnitud). */
  log: boolean;
}

/**
 * Bisección sobre una perilla. Supone que `measure` crece con el valor; si decrece, el llamador
 * invierte el signo. Un `measured` no finito (NaN: sin dato) cuenta como "demasiado alto".
 * Deja la perilla en el mejor valor probado: el más cercano al objetivo en valor ABSOLUTO, así
 * que si no converge puede quedar del lado malo de una restricción unilateral (p. ej. un tope):
 * el llamador tiene que verificarlo. Si ningún paso dio dato, la perilla vuelve a su valor inicial.
 */
export function bisect(
  knob: Knob,
  lo: number,
  hi: number,
  measure: () => number,
  goal: number,
  { tolerance, maxSteps, log }: BisectOptions,
): { value: number; measured: number; converged: boolean } {
  let best = { value: knob.get(), measured: Number.NaN, error: Infinity };
  let converged = false;
  for (let step = 0; step < maxSteps; step++) {
    const mid = log ? Math.sqrt(lo * hi) : (lo + hi) / 2;
    knob.set(mid);
    const measured = measure();
    const error = Number.isFinite(measured) ? Math.abs(measured - goal) : Infinity;
    if (error < best.error) best = { value: mid, measured, error };
    if (error <= tolerance * Math.abs(goal)) {
      converged = true;
      break;
    }
    // Un valor inválido (NaN) se trata como "demasiado alto": achica el rango por arriba.
    if (Number.isFinite(measured) && measured < goal) lo = mid;
    else hi = mid;
  }
  knob.set(best.value);
  return { value: best.value, measured: best.measured, converged };
}

/** Redondea hacia abajo a `digits` cifras significativas (para no pasar un tope). */
export function roundDown(value: number, digits = 2): number {
  if (value <= 0 || !Number.isFinite(value)) return value;
  const scale = 10 ** (Math.floor(Math.log10(value)) - digits + 1);
  return Math.floor(value / scale + 1e-9) * scale;
}

/** Redondea a `digits` cifras significativas. */
export function roundSig(value: number, digits = 2): number {
  if (value === 0 || !Number.isFinite(value)) return value;
  return Number(value.toPrecision(digits));
}

/**
 * Factor (1 = como hoy) sobre el `cost.base` ORIGINAL de todos los generadores de una era. No toca
 * `growth`. Parte siempre de las bases capturadas al crear la perilla: no acumula.
 */
export function generatorBaseKnob(era: EraId): Knob {
  const targets = GENERATOR_IDS.filter((id) => GENERATORS[id].era === era).map((id) => ({
    id,
    cost: GENERATORS[id].cost as Mutable<(typeof GENERATORS)[typeof id]['cost']>,
    original: Number(GENERATORS[id].cost.base),
  }));
  let factor = 1;
  return {
    name: `gen base:${era}`,
    get: () => factor,
    set: (value) => {
      factor = value;
      for (const t of targets) t.cost.base = t.original * value;
    },
  };
}

/** Bases actuales de los generadores de una era (para mostrar el resultado del factor). */
export function generatorBases(era: EraId): Record<string, number> {
  return Object.fromEntries(
    GENERATOR_IDS.filter((id) => GENERATORS[id].era === era).map((id) => [
      id,
      Number(GENERATORS[id].cost.base),
    ]),
  );
}
