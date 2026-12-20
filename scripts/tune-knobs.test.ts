import {
  ERAS,
  GENERATORS,
  PERMANENT_UPGRADES,
  PROJECTS,
  UPGRADES,
  UPGRADE_IDS,
} from '../src/engine/content';
import {
  bisect,
  roundDown,
  roundSig,
  vacuumResonanceKnob,
  costTargets,
  scaleKnob,
  tapKnob,
  diskKnob,
  rockyPlanetKnob,
  generatorBaseKnob,
} from './tune-knobs';
import type { Knob } from './tune-knobs';

const amountOf = (id: keyof typeof UPGRADES) => Number(UPGRADES[id].cost.amount);

// Los objetos de contenido son compartidos entre tests: cada perilla se devuelve a su valor.
const touched: { knob: Knob; original: number }[] = [];
function track<T extends Knob>(knob: T): T {
  touched.push({ knob, original: knob.get() });
  return knob;
}
afterEach(() => {
  for (const { knob, original } of touched.splice(0)) knob.set(original);
});

describe('bisect', () => {
  const make = () => {
    let value = 0;
    return { knob: { name: 'x', get: () => value, set: (v: number) => (value = v) } };
  };

  it('encuentra la raíz de una función monótona (escala lineal)', () => {
    const { knob } = make();
    const result = bisect(knob, 0, 100, () => knob.get() * 2, 50, {
      tolerance: 0.01,
      maxSteps: 40,
      log: false,
    });
    expect(result.converged).toBe(true);
    expect(result.value).toBeCloseTo(25, 0);
  });

  it('encuentra la raíz en escala logarítmica', () => {
    const { knob } = make();
    const result = bisect(knob, 0.01, 100, () => knob.get() ** 2, 9, {
      tolerance: 0.01,
      maxSteps: 40,
      log: true,
    });
    expect(result.converged).toBe(true);
    expect(result.value).toBeCloseTo(3, 1);
  });

  it('avisa cuando no converge (objetivo fuera del rango o pocos pasos)', () => {
    const { knob } = make();
    const out = bisect(knob, 1, 10, () => knob.get(), 500, {
      tolerance: 0.01,
      maxSteps: 10,
      log: false,
    });
    expect(out.converged).toBe(false);
    const few = bisect(knob, 0, 1000, () => knob.get(), 123.456, {
      tolerance: 0.0001,
      maxSteps: 3,
      log: false,
    });
    expect(few.converged).toBe(false);
  });

  it('deja la perilla en el mejor valor probado', () => {
    const { knob } = make();
    const result = bisect(knob, 0, 100, () => knob.get(), 40, {
      tolerance: 0.01,
      maxSteps: 40,
      log: false,
    });
    expect(knob.get()).toBe(result.value);
  });
});

describe('bisect (casos borde)', () => {
  const make = () => {
    let value = 0;
    return { get: () => value, set: (v: number) => (value = v), name: 'x' };
  };

  it('con una función decreciente y el signo invertido encuentra la raíz', () => {
    const knob = make();
    // t = 100 − valor decrece; el llamador pasa −t y −objetivo para que crezca.
    const result = bisect(knob, 0, 100, () => -(100 - knob.get()), -40, {
      tolerance: 0.01,
      maxSteps: 40,
      log: false,
    });
    expect(result.converged).toBe(true);
    expect(100 - result.value).toBeCloseTo(40, 0);
  });

  it('si todas las medidas son NaN no converge y deja la perilla como estaba', () => {
    const knob = make();
    knob.set(7);
    const result = bisect(knob, 1, 100, () => Number.NaN, 5, {
      tolerance: 0.01,
      maxSteps: 5,
      log: true,
    });
    expect(result.converged).toBe(false);
    expect(knob.get()).toBe(7);
  });
});

describe('roundDown', () => {
  it('redondea hacia abajo a 2 cifras', () => {
    expect(roundDown(12999)).toBe(12000);
    expect(roundDown(0.4299)).toBeCloseTo(0.42, 10);
    expect(roundDown(0.42)).toBeCloseTo(0.42, 10);
  });
});

describe('roundSig', () => {
  it('redondea a 2 cifras significativas por defecto', () => {
    expect(roundSig(12345)).toBe(12000);
    expect(roundSig(0.0123456)).toBe(0.012);
    expect(roundSig(12345, 3)).toBe(12300);
    expect(roundSig(0)).toBe(0);
  });
});

describe('scaleKnob', () => {
  it('duplica los costos de nucleosíntesis y de la era estelar; set(1) los devuelve exactos', () => {
    const knob = track(scaleKnob('nucleosynthesis'));
    const ids = UPGRADE_IDS.filter((id) => UPGRADES[id].era === 'nucleosynthesis');
    const before = ids.map(amountOf);
    const eraBefore = Number(ERAS.stellar.cost!.amount);
    expect(ids.length).toBeGreaterThan(0);

    knob.set(2);
    expect(ids.map(amountOf)).toEqual(before.map((v) => v * 2));
    expect(Number(ERAS.stellar.cost!.amount)).toBe(eraBefore * 2);

    knob.set(1);
    expect(ids.map(amountOf)).toEqual(before);
    expect(Number(ERAS.stellar.cost!.amount)).toBe(eraBefore);
  });

  it('no acumula: set(2) dos veces sigue siendo el doble del original', () => {
    const knob = track(scaleKnob('nucleosynthesis'));
    const before = Number(ERAS.stellar.cost!.amount);
    knob.set(2);
    knob.set(2);
    expect(Number(ERAS.stellar.cost!.amount)).toBe(before * 2);
    knob.set(1);
  });

  it('no toca vacuumResonance en la cuántica', () => {
    const knob = track(scaleKnob('quantum'));
    const before = amountOf('vacuumResonance');
    knob.set(3);
    expect(amountOf('vacuumResonance')).toBe(before);
    knob.set(1);
  });

  it('en Tierra viva escala firstCell en lugar de la era siguiente', () => {
    const knob = track(scaleKnob('livingEarth'));
    const before = Number(PROJECTS.firstCell.cost.amount);
    knob.set(2);
    expect(Number(PROJECTS.firstCell.cost.amount)).toBe(before * 2);
    knob.set(1);
  });
});

describe('otras perillas', () => {
  it('tapKnob escribe en TAP_BASE_BY_ERA', () => {
    const knob = track(tapKnob('stellar'));
    knob.set(2.5);
    expect(Number(knob.get())).toBe(2.5);
  });

  it('diskKnob redondea a entero', () => {
    const knob = track(diskKnob());
    knob.set(61.6);
    expect(PERMANENT_UPGRADES.protoplanetaryDisk.cost).toBe(62);
  });

  it('rockyPlanetKnob escribe el costo del proyecto', () => {
    const knob = track(rockyPlanetKnob());
    knob.set(1234);
    expect(Number(PROJECTS.rockyPlanet.cost.amount)).toBe(1234);
  });
});

describe('costos de Tierra viva y vacuumResonance', () => {
  it('costTargets de livingEarth incluye firstCell y no una era siguiente', () => {
    const labels = costTargets('livingEarth').map((t) => t.label);
    expect(labels).toContain('PROJECTS.firstCell');
    expect(labels.some((l) => l.startsWith('ERAS.'))).toBe(false);
  });

  it('costTargets de la cuántica no incluye vacuumResonance', () => {
    expect(costTargets('quantum').map((t) => t.label)).not.toContain('UPGRADES.vacuumResonance');
  });

  it('vacuumResonanceKnob escribe y se restaura', () => {
    const knob = track(vacuumResonanceKnob());
    const before = knob.get();
    knob.set(before / 2);
    expect(amountOf('vacuumResonance')).toBe(before / 2);
    knob.set(before);
    expect(amountOf('vacuumResonance')).toBe(before);
  });
});

describe('generatorBaseKnob', () => {
  const NUCLEO = ['protonCapture', 'heliumSynthesis', 'recombination'] as const;
  const baseOf = (id: (typeof NUCLEO)[number]) => Number(GENERATORS[id].cost.base);

  it('el factor 0,5 reduce a la mitad la base de los tres generadores de nucleosíntesis', () => {
    const originals = NUCLEO.map(baseOf);
    const knob = track(generatorBaseKnob('nucleosynthesis'));
    knob.set(0.5);
    NUCLEO.forEach((id, i) => expect(baseOf(id)).toBeCloseTo(originals[i] * 0.5, 9));
  });

  it('set(1) restaura exacto y no acumula', () => {
    const originals = NUCLEO.map(baseOf);
    const knob = track(generatorBaseKnob('nucleosynthesis'));
    knob.set(0.5);
    knob.set(0.5);
    knob.set(0.3);
    knob.set(1);
    NUCLEO.forEach((id, i) => expect(baseOf(id)).toBe(originals[i]));
    expect(knob.get()).toBe(1);
  });

  it('no toca el crecimiento ni los generadores de otras eras', () => {
    const growths = NUCLEO.map((id) => GENERATORS[id].cost.growth);
    const other = GENERATORS.fluctuation.cost.base;
    const knob = track(generatorBaseKnob('nucleosynthesis'));
    knob.set(0.4);
    NUCLEO.forEach((id, i) => expect(GENERATORS[id].cost.growth).toBe(growths[i]));
    expect(GENERATORS.fluctuation.cost.base).toBe(other);
  });
});
