import { D } from './decimal';
import { createInitialState } from './state';
import { makeState } from './testing';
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

  it('rejects an invalid lifetime', () => {
    const base = createInitialState();
    const withLifetime = (lifetimeSeconds: number) => ({
      ...base,
      prestige: { ...base.prestige, lifetimeSeconds },
    });
    expect(isStateValid(withLifetime(NaN))).toBe(false);
    expect(isStateValid(withLifetime(-1))).toBe(false);
    expect(isStateValid(withLifetime(Infinity))).toBe(false);
    expect(isStateValid(withLifetime(12.5))).toBe(true);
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

  it('rejects a constants record with a missing or undefined level', () => {
    const base = createInitialState();
    const { gravity: _omitted, ...withoutGravity } = base.prestige.constants.active;
    const missing = {
      ...base,
      prestige: {
        ...base.prestige,
        constants: { ...base.prestige.constants, active: withoutGravity },
      },
    } as unknown as typeof base;
    expect(isStateValid(missing)).toBe(false);
    const undefinedLevel = {
      ...base,
      prestige: {
        ...base.prestige,
        constants: {
          ...base.prestige.constants,
          active: { ...base.prestige.constants.active, gravity: undefined },
        },
      },
    } as unknown as typeof base;
    expect(isStateValid(undefinedLevel)).toBe(false);
  });

  it('rejects an invalid pending level', () => {
    const base = createInitialState();
    const withPending = (gravity: number) => ({
      ...base,
      prestige: {
        ...base.prestige,
        constants: {
          ...base.prestige.constants,
          pending: { ...base.prestige.constants.pending, gravity },
        },
      },
    });
    expect(isStateValid(withPending(-3))).toBe(true);
    expect(isStateValid(withPending(-4))).toBe(false);
    expect(isStateValid(withPending(1.5))).toBe(false);
  });

  it('accepts only known, unique permanent upgrades', () => {
    const base = createInitialState();
    const withUpgrades = (permanentUpgrades: string[]) =>
      ({
        ...base,
        prestige: { ...base.prestige, permanentUpgrades },
      }) as unknown as typeof base;
    expect(isStateValid(withUpgrades(['quantumFoam', 'baryonSea']))).toBe(true);
    expect(isStateValid(withUpgrades(['bogus']))).toBe(false);
    expect(isStateValid(withUpgrades(['quantumFoam', 'quantumFoam']))).toBe(false);
  });

  it('accepts only known, unique unlocked constants', () => {
    const base = createInitialState();
    const withUnlocked = (unlockedConstants: string[]) =>
      ({
        ...base,
        prestige: { ...base.prestige, unlockedConstants },
      }) as unknown as typeof base;
    expect(isStateValid(withUnlocked(['gravity', 'fineStructure']))).toBe(true);
    expect(isStateValid(withUnlocked(['bogus']))).toBe(false);
    expect(isStateValid(withUnlocked(['gravity', 'gravity']))).toBe(false);
  });

  it('rejects having more singularities than were ever earned', () => {
    const base = createInitialState();
    const withSingularities = (singularities: number, totalSingularities: number) => ({
      ...base,
      prestige: {
        ...base.prestige,
        singularities: D(singularities),
        totalSingularities: D(totalSingularities),
      },
    });
    expect(isStateValid(withSingularities(5, 5))).toBe(true);
    expect(isStateValid(withSingularities(3, 10))).toBe(true);
    expect(isStateValid(withSingularities(6, 5))).toBe(false);
  });

  it('rejects an invalid starsProduced', () => {
    const base = createInitialState();
    expect(isStateValid({ ...base, stats: { ...base.stats, starsProduced: D(-1) } })).toBe(false);
  });
});

it('rejects a last burst in the future or negative', () => {
  const s = makeState();
  expect(isStateValid({ ...s, stats: { ...s.stats, lastBurstAt: -1 } })).toBe(false);
  expect(
    isStateValid({ ...s, stats: { ...s.stats, lastBurstAt: s.stats.playTimeSeconds + 1 } }),
  ).toBe(false);
  expect(isStateValid({ ...s, stats: { ...s.stats, lastBurstAt: null } })).toBe(true);
});

describe('phenomena invariants', () => {
  it('rejects broken counters, times and eras', () => {
    const s = makeState();
    expect(isStateValid(s)).toBe(true);
    expect(isStateValid({ ...s, stats: { ...s.stats, phenomenaSeen: -1 } })).toBe(false);
    expect(isStateValid({ ...s, stats: { ...s.stats, nextPhenomenonAt: NaN } })).toBe(false);
    expect(isStateValid({ ...s, stats: { ...s.stats, nextPhenomenonAt: -1 } })).toBe(false);
    expect(
      isStateValid({
        ...s,
        stats: {
          ...s.stats,
          phenomenon: { era: 'quantum', appearedAt: s.stats.playTimeSeconds + 1 },
        },
      }),
    ).toBe(false);
    expect(
      isStateValid({
        ...s,
        prestige: {
          ...s.prestige,
          phenomenaCaught: { ...s.prestige.phenomenaCaught, quantum: 1.5 },
        },
      }),
    ).toBe(false);
    expect(
      isStateValid({ ...s, prestige: { ...s.prestige, autobuyOff: ['quantum', 'quantum'] } }),
    ).toBe(false);
  });
});
