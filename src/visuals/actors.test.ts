import {
  D,
  ERA_IDS,
  GENERATOR_IDS,
  GENERATOR_THRESHOLDS,
  GENERATORS_BY_ERA,
  createInitialState,
  type GeneratorId,
} from '@/engine';
import {
  MAX_ACTORS,
  actorsFor,
  placeActor,
  specialActorId,
  specialsFor,
  unitActorId,
  type OwnedGenerators,
} from './actors';

function owned(counts: Partial<Record<GeneratorId, number>> = {}): OwnedGenerators {
  return Object.fromEntries(GENERATOR_IDS.map((id) => [id, D(counts[id] ?? 0)])) as OwnedGenerators;
}

const everything = (n: number) =>
  owned(Object.fromEntries(GENERATOR_IDS.map((id) => [id, n])) as Record<GeneratorId, number>);

const actors = (era: (typeof ERA_IDS)[number], counts: OwnedGenerators) =>
  actorsFor(era, counts, specialsFor(era, counts));

describe('specialsFor', () => {
  const [t1, t2, t3, t4] = GENERATOR_THRESHOLDS;
  it.each([
    [t1 - 1, []],
    [t1, [t1]],
    [t2 - 1, [t1]],
    [t2, [t1, t2]],
    [t3 - 1, [t1, t2]],
    [t3, [t1, t2, t3]],
    [t4 - 1, [t1, t2, t3]],
    [t4, [t1, t2, t3, t4]],
  ])('with %i units earns %j', (n, thresholds) => {
    const specials = specialsFor('quantum', owned({ fluctuation: n }));
    expect(specials.map((s) => s.threshold)).toEqual(thresholds);
  });

  it('only looks at the generators of the era', () => {
    expect(specialsFor('stellar', owned({ fluctuation: GENERATOR_THRESHOLDS[3] }))).toEqual([]);
  });
});

describe('actorsFor', () => {
  it('has no actors with nothing bought', () => {
    expect(actors('quantum', owned())).toEqual([]);
  });

  it('adds one actor per unit bought', () => {
    expect(actors('quantum', owned({ fluctuation: 3, quarkField: 2 }))).toHaveLength(5);
  });

  it('ignores units from other eras', () => {
    expect(actors('nucleosynthesis', owned({ fluctuation: 30 }))).toEqual([]);
  });

  it.each([
    ['quantum', 'fluctuation', 'spark'],
    ['nucleosynthesis', 'protonCapture', 'atom'],
    ['stellar', 'gasCloud', 'star'],
  ] as const)('draws %s units as %s → %s', (era, generator, kind) => {
    expect(actors(era, owned({ [generator]: 1 }))[0].kind).toBe(kind);
  });

  it('is deterministic, positions included', () => {
    const counts = everything(37);
    expect(actors('stellar', counts)).toEqual(actors('stellar', everything(37)));
  });

  it('keeps normalized coordinates and unique ids', () => {
    for (const era of ERA_IDS) {
      const list = actors(era, everything(1000));
      expect(new Set(list.map((a) => a.id)).size).toBe(list.length);
      for (const a of list) {
        for (const v of [a.x, a.y, a.phase]) {
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(1);
        }
        expect(Math.abs(a.speed)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('spreads actors over the area', () => {
    const list = actors('quantum', everything(19));
    expect(new Set(list.map((a) => a.x.toFixed(3))).size).toBeGreaterThan(40);
    expect(Math.min(...list.map((a) => a.x))).toBeLessThan(0.3);
    expect(Math.max(...list.map((a) => a.x))).toBeGreaterThan(0.7);
  });

  it.each(['quantum', 'nucleosynthesis', 'stellar'] as const)(
    'never moves an actor, and removes none below the cap (%s)',
    (era) => {
      const counts: Partial<Record<GeneratorId, number>> = {};
      const seen = new Map<string, unknown>();
      let previous = actors(era, owned(counts));
      for (let n = 1; n <= 110; n++) {
        for (const id of GENERATORS_BY_ERA[era]) {
          counts[id] = n;
          const next = actors(era, owned(counts));
          for (const a of next) {
            if (seen.has(a.id)) expect(a).toEqual(seen.get(a.id));
            seen.set(a.id, a);
          }
          if (next.length < MAX_ACTORS) {
            const ids = new Set(next.map((a) => a.id));
            for (const a of previous) expect(ids.has(a.id)).toBe(true);
          }
          previous = next;
        }
      }
    },
  );

  it('gives every purchase an actor until the era reaches the cap', () => {
    // Las unidades de un solo generador + los especiales de los umbrales que alcanzó.
    const withSpecials = (n: number) => n + GENERATOR_THRESHOLDS.filter((t) => t <= n).length;
    const lastBelowCap = MAX_ACTORS - 2; // con un solo umbral alcanzado: 68 + 1 = 69 < 70
    expect(withSpecials(60)).toBe(61);
    expect(actors('stellar', owned({ gasCloud: 60 }))).toHaveLength(withSpecials(60));
    expect(withSpecials(lastBelowCap)).toBe(MAX_ACTORS - 1);
    expect(actors('stellar', owned({ gasCloud: lastBelowCap }))).toHaveLength(
      withSpecials(lastBelowCap),
    );
    expect(withSpecials(lastBelowCap + 1)).toBe(MAX_ACTORS);
    expect(actors('stellar', owned({ gasCloud: lastBelowCap + 1 }))).toHaveLength(MAX_ACTORS);
    expect(actors('stellar', owned({ gasCloud: 99 }))).toHaveLength(MAX_ACTORS);
  });

  it('shares the cap round-robin so no generator is starved', () => {
    const list = actors('stellar', owned({ gasCloud: 500, stellarCollapse: 500, supernova: 3 }));
    const units = (id: GeneratorId) =>
      list.filter((a) => a.kind !== 'special' && a.generator === id).length;
    expect(list).toHaveLength(MAX_ACTORS);
    expect(units('supernova')).toBe(3);
    // 70 - 8 especiales - 3 = 59 para repartir entre los dos grandes.
    expect([units('gasCloud'), units('stellarCollapse')]).toEqual([30, 29]);
  });

  it.each(ERA_IDS)('respects the cap and keeps every special visible (%s)', (era) => {
    const counts = everything(1e6);
    const specials = specialsFor(era, counts);
    const list = actorsFor(era, counts, specials);
    expect(list.length).toBeLessThanOrEqual(MAX_ACTORS);
    expect(list.filter((a) => a.kind === 'special')).toHaveLength(specials.length);
  });

  it('handles counts beyond the range of a double', () => {
    const counts = { ...owned(), fluctuation: D('1e1000') };
    expect(actors('quantum', counts).length).toBeLessThanOrEqual(MAX_ACTORS);
  });

  it('has a fixed dust disk in the planet era, which has no generators', () => {
    const list = actors('planet', owned());
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((a) => a.kind === 'dust')).toBe(true);
    expect(actors('planet', everything(100))).toEqual(list);
  });
});

describe('actor ids', () => {
  it('match the ids actorsFor produces', () => {
    const threshold = GENERATOR_THRESHOLDS[0];
    const own = { ...createInitialState().generators, fluctuation: D(threshold) };
    const actors = actorsFor('quantum', own, [{ generator: 'fluctuation', threshold }]);
    const ids = actors.map((actor) => actor.id);
    expect(ids).toContain(unitActorId('fluctuation', threshold - 1));
    expect(ids).toContain(specialActorId('fluctuation', threshold));
    const unit = actors.find((actor) => actor.id === unitActorId('fluctuation', threshold - 1))!;
    expect(placeActor(unit.id)).toMatchObject({ x: unit.x, y: unit.y });
  });
});
