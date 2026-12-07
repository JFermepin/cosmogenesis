import { D, ERA_IDS, GENERATOR_IDS, GENERATORS_BY_ERA, type GeneratorId } from '@/engine';
import { MAX_ACTORS, actorsFor, specialsFor, type OwnedGenerators } from './actors';

function owned(counts: Partial<Record<GeneratorId, number>> = {}): OwnedGenerators {
  return Object.fromEntries(GENERATOR_IDS.map((id) => [id, D(counts[id] ?? 0)])) as OwnedGenerators;
}

const everything = (n: number) =>
  owned(Object.fromEntries(GENERATOR_IDS.map((id) => [id, n])) as Record<GeneratorId, number>);

const actors = (era: (typeof ERA_IDS)[number], counts: OwnedGenerators) =>
  actorsFor(era, counts, specialsFor(era, counts));

describe('specialsFor', () => {
  it.each([
    [9, []],
    [10, [10]],
    [24, [10]],
    [25, [10, 25]],
    [49, [10, 25]],
    [50, [10, 25, 50]],
    [99, [10, 25, 50]],
    [100, [10, 25, 50, 100]],
  ])('with %i units earns %j', (n, thresholds) => {
    const specials = specialsFor('quantum', owned({ fluctuation: n }));
    expect(specials.map((s) => s.threshold)).toEqual(thresholds);
  });

  it('only looks at the generators of the era', () => {
    expect(specialsFor('stellar', owned({ fluctuation: 100 }))).toEqual([]);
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
    'never moves or removes an actor when buying one more unit (%s)',
    (era) => {
      const counts: Partial<Record<GeneratorId, number>> = {};
      let previous = actors(era, owned(counts));
      for (let n = 1; n <= 110; n++) {
        for (const id of GENERATORS_BY_ERA[era]) {
          counts[id] = n;
          const next = actors(era, owned(counts));
          const byId = new Map(next.map((a) => [a.id, a]));
          for (const a of previous) expect(byId.get(a.id)).toEqual(a);
          previous = next;
        }
      }
    },
  );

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
