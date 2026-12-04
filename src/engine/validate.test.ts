import { D } from './decimal';
import { createInitialState } from './state';
import { isStateValid } from './validate';

describe('isStateValid', () => {
  it('accepts the initial state', () => {
    expect(isStateValid(createInitialState())).toBe(true);
  });

  it('rejects NaN, Infinity and negative resources', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(NaN) } })).toBe(false);
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(Infinity) } })).toBe(
      false,
    );
    expect(isStateValid({ ...base, resources: { ...base.resources, energy: D(-1) } })).toBe(false);
  });

  it('rejects invalid generator counts', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(NaN) } })).toBe(
      false,
    );
  });

  it('rejects negative and infinite generator counts', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(-1) } })).toBe(
      false,
    );
    expect(
      isStateValid({ ...base, generators: { ...base.generators, fluctuation: D(Infinity) } }),
    ).toBe(false);
  });

  it('rejects invalid play time', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, stats: { ...base.stats, playTimeSeconds: NaN } })).toBe(false);
    expect(isStateValid({ ...base, stats: { ...base.stats, playTimeSeconds: -1 } })).toBe(false);
  });

  it('rejects invalid prestige numbers', () => {
    const base = createInitialState();
    const withPrestige = (patch: Partial<typeof base.prestige>) => ({
      ...base,
      prestige: { ...base.prestige, ...patch },
    });
    expect(isStateValid(withPrestige({ singularities: D(-1) }))).toBe(false);
    expect(isStateValid(withPrestige({ totalSingularities: D(NaN) }))).toBe(false);
    expect(isStateValid(withPrestige({ crunches: 1.5 }))).toBe(false);
    expect(isStateValid(withPrestige({ crunches: -1 }))).toBe(false);
  });

  it('rejects constant levels that are not integers in range', () => {
    const base = createInitialState();
    const withActive = (gravity: number) => ({
      ...base,
      prestige: {
        ...base.prestige,
        constants: {
          ...base.prestige.constants,
          active: { ...base.prestige.constants.active, gravity },
        },
      },
    });
    expect(isStateValid(withActive(3))).toBe(true);
    expect(isStateValid(withActive(4))).toBe(false);
    expect(isStateValid(withActive(0.5))).toBe(false);
    expect(isStateValid(withActive(NaN))).toBe(false);
  });

  it('rejects an invalid starsProduced', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, stats: { ...base.stats, starsProduced: D(-1) } })).toBe(false);
  });
});
