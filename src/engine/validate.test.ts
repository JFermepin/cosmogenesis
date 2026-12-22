import {
  ERAS,
  ERA_IDS,
  MECHANIC_CLOCK_LIMITS,
  PHENOMENON,
  PHENOMENON_ECHO,
  PHENOMENON_SLOTS,
  UNIVERSE_HISTORY_LIMIT,
} from './content';
import { D } from './decimal';
import { createInitialState, type GameState, type UniverseRecord } from './state';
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

  it('rejects a furthest era that does not exist', () => {
    const base = createInitialState();
    const withFurthest = (furthestEra: number) => ({
      ...base,
      prestige: { ...base.prestige, furthestEra },
    });
    const last = ERAS[ERA_IDS[ERA_IDS.length - 1]].order;
    for (const bad of [-1, 1.5, NaN, last + 1]) expect(isStateValid(withFurthest(bad))).toBe(false);
    expect(isStateValid(withFurthest(last))).toBe(true);
  });

  it('rejects the data of a mechanic out of its range', () => {
    const base = createInitialState();
    const withStats = (patch: Partial<GameState['stats']>) =>
      isStateValid({ ...base, stats: { ...base.stats, playTimeSeconds: 100, ...patch } });
    const { pressureSeconds, copySeconds } = MECHANIC_CLOCK_LIMITS;
    expect(withStats({ merges: 2, orbit: 'outer', orbitMovedAt: 100 })).toBe(true);
    expect(withStats({ pressureSeconds, copySeconds })).toBe(true);
    for (const merges of [-1, 0.5, NaN]) expect(withStats({ merges })).toBe(false);
    expect(withStats({ orbit: 'middle' as never })).toBe(false);
    for (const orbitMovedAt of [-1, NaN, 101]) expect(withStats({ orbitMovedAt })).toBe(false);
    for (const bad of [-1, NaN]) {
      expect(withStats({ pressureSeconds: bad })).toBe(false);
      expect(withStats({ copySeconds: bad })).toBe(false);
    }
    expect(withStats({ pressureSeconds: pressureSeconds + 1 })).toBe(false);
    expect(withStats({ copySeconds: copySeconds + 1 })).toBe(false);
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
    const withPhenomena = (phenomena: GameState['stats']['phenomena'], seen = 3): GameState => ({
      ...s,
      stats: { ...s.stats, playTimeSeconds: 50, phenomenaSeen: seen, phenomena },
    });
    const ok = { era: 'quantum', appearedAt: 45, n: 1, slot: 0, echo: false } as const;
    expect(isStateValid(withPhenomena([]))).toBe(true);
    expect(
      isStateValid(withPhenomena([ok, { ...ok, n: 2, slot: 1 }, { ...ok, n: 3, slot: 3 }])),
    ).toBe(true);
    expect(isStateValid(withPhenomena([{ ...ok, appearedAt: 51 }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, appearedAt: -1 }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, era: 'nope' as never }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, n: 0 }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, n: 1.5 }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, n: 4 }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, slot: PHENOMENON_SLOTS }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, slot: -1 }]))).toBe(false);
    expect(isStateValid(withPhenomena([{ ...ok, slot: 0.5 }]))).toBe(false);
    // `n` o cuadrante repetidos, o más de los que caben.
    expect(isStateValid(withPhenomena([ok, { ...ok, slot: 1 }]))).toBe(false);
    expect(isStateValid(withPhenomena([ok, { ...ok, n: 2 }]))).toBe(false);
    const many = Array.from({ length: PHENOMENON.maxVisible + 1 }, (_, i) => ({
      ...ok,
      n: i + 1,
      slot: i,
    }));
    expect(isStateValid(withPhenomena(many, many.length))).toBe(false);
    // Ecos: en su demora, en un cuadrante libre y sin pasar el tope de lugares.
    const withEchoes = (echoes: GameState['stats']['echoes']): GameState => ({
      ...withPhenomena([ok]),
      stats: { ...withPhenomena([ok]).stats, echoes },
    });
    const echo = { era: 'quantum', at: 50 + PHENOMENON_ECHO.delaySeconds, slot: 1 } as const;
    expect(isStateValid(withEchoes([echo]))).toBe(true);
    expect(isStateValid(withEchoes([echo, { ...echo, slot: 2 }]))).toBe(true);
    expect(isStateValid(withEchoes([{ ...echo, slot: ok.slot }]))).toBe(false);
    expect(isStateValid(withEchoes([echo, echo]))).toBe(false);
    expect(isStateValid(withEchoes([{ ...echo, at: 60 }]))).toBe(false);
    expect(isStateValid(withEchoes([{ ...echo, at: NaN }]))).toBe(false);
    expect(isStateValid(withEchoes([{ ...echo, slot: PHENOMENON_SLOTS }]))).toBe(false);
    expect(isStateValid(withEchoes([1, 2, 3].map((slot) => ({ ...echo, slot }))))).toBe(false);
    for (const key of ['phenomenonTraces', 'surgeEndsAt'] as const) {
      for (const bad of [-1, NaN, Infinity]) {
        const stats = { ...s.stats, [key]: { ...s.stats[key], stellar: bad } };
        expect(isStateValid({ ...s, stats })).toBe(false);
      }
    }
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

describe('phenomenaSeen limit', () => {
  it('rejects a count where `seen + 1` would stop changing', () => {
    const s = makeState();
    expect(isStateValid({ ...s, stats: { ...s.stats, phenomenaSeen: 2 ** 40 } })).toBe(true);
    expect(isStateValid({ ...s, stats: { ...s.stats, phenomenaSeen: 2 ** 53 } })).toBe(false);
    expect(
      isStateValid({ ...s, stats: { ...s.stats, phenomenaSeen: Number.MAX_SAFE_INTEGER } }),
    ).toBe(false);
  });
});

describe('universe history', () => {
  const entry = (number: number, patch: Partial<Record<keyof UniverseRecord, unknown>> = {}) =>
    ({
      number,
      archetype: null,
      era: 'quantum',
      seconds: 10,
      singularities: D(1),
      ...patch,
    }) as UniverseRecord;
  const valid = (history: UniverseRecord[], crunches = 1000) => {
    const s = createInitialState();
    return isStateValid({ ...s, prestige: { ...s.prestige, crunches, history } });
  };
  const many = (count: number) => Array.from({ length: count }, (_, i) => entry(i + 1));

  it('accepts a history in order, up to the limit', () => {
    expect(valid([entry(1), entry(3, { archetype: 'fiery' })])).toBe(true);
    expect(valid(many(UNIVERSE_HISTORY_LIMIT))).toBe(true);
  });

  it('rejects more entries than the limit', () => {
    expect(valid(many(UNIVERSE_HISTORY_LIMIT + 1))).toBe(false);
  });

  it.each([
    ['below 1', [entry(0)]],
    ['not an integer', [entry(1.5)]],
    ['repeated', [entry(2), entry(2)]],
    ['out of order', [entry(3), entry(2)]],
    ['greater than the crunches', [entry(6)]],
  ])('rejects a number %s', (_, history) => {
    expect(valid(history, 5)).toBe(false);
  });

  it.each([
    { era: 'nope' },
    { archetype: 'nope' },
    { seconds: -1 },
    { seconds: NaN },
    { seconds: Infinity },
    { singularities: D(-1) },
    { singularities: D(NaN) },
  ])('rejects %p', (patch) => {
    expect(valid([entry(1, patch)])).toBe(false);
  });
});
