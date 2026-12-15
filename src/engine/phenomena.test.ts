import { GENERATORS, GENERATOR_IDS, PHENOMENON, TIERED_UPGRADES, type ResourceId } from './content';
import { D } from './decimal';
import { productionPerSecond, resourceRatePerSecond } from './formulas';
import { simulateOffline } from './offline';
import {
  advancePhenomena,
  catchPhenomenon,
  frontierEra,
  phenomenaEra,
  phenomenonDelay,
  phenomenonInterval,
  phenomenonRandom,
  restartPhenomena,
} from './phenomena';
import { bigCrunch, buyTier } from './prestige';
import type { GameState } from './state';
import { makeState, type StateOverrides } from './testing';
import { tick } from './tick';

/** Cuántica con la mejora de fenómenos y generadores que producen. */
const withFoam = (overrides: StateOverrides = {}) =>
  makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 }, ...overrides });

/** Avanza de a 1 s hasta que aparezca un fenómeno (falla a los 200 s). */
function untilPhenomenon(state: GameState): GameState {
  let s = state;
  for (let i = 0; i < 200; i++) {
    s = tick(s, 1).state;
    if (s.stats.phenomenon !== null) return s;
  }
  throw new Error('no phenomenon in 200 s');
}

const shownFrom = (state: GameState) => untilPhenomenon(tick(state, 1).state);

describe('frontierEra and phenomenaEra', () => {
  it('is the most advanced unlocked era with generators; the planet era does not count', () => {
    expect(frontierEra(makeState({ bigBangDone: false }))).toBeNull();
    expect(frontierEra(makeState())).toBe('quantum');
    expect(frontierEra(makeState({ era: 'planet' }))).toBe('stellar');
  });

  it('needs the phenomena upgrade of the frontier era', () => {
    expect(phenomenaEra(makeState())).toBeNull();
    expect(phenomenaEra(withFoam())).toBe('quantum');
    // Al abrir la nucleosíntesis siguen los cuánticos, hasta comprar los de la era nueva.
    expect(phenomenaEra(withFoam({ era: 'nucleosynthesis' }))).toBe('quantum');
    expect(phenomenaEra(makeState({ era: 'nucleosynthesis', upgrades: ['fusionFlashes'] }))).toBe(
      'nucleosynthesis',
    );
    expect(
      phenomenaEra(
        makeState({ era: 'nucleosynthesis', upgrades: ['quantumFoamBursts', 'fusionFlashes'] }),
      ),
    ).toBe('nucleosynthesis');
    // Los de la nucleosíntesis siguen en la estelar hasta comprar `collapsingClouds`.
    expect(phenomenaEra(makeState({ era: 'stellar', upgrades: ['fusionFlashes'] }))).toBe(
      'nucleosynthesis',
    );
    expect(phenomenaEra(makeState({ era: 'stellar', upgrades: ['collapsingClouds'] }))).toBe(
      'stellar',
    );
    // La era planeta no tiene generadores ni los suyos: siguen los de la estelar.
    expect(phenomenaEra(makeState({ era: 'planet', upgrades: ['collapsingClouds'] }))).toBe(
      'stellar',
    );
  });
});

describe('phenomenon timing', () => {
  it('phenomenonRandom is deterministic and in [0, 1)', () => {
    for (let seen = 0; seen < 50; seen++) {
      const u = phenomenonRandom(2, seen);
      expect(u).toBe(phenomenonRandom(2, seen));
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
    }
    expect(phenomenonRandom(0, 0)).not.toBe(phenomenonRandom(0, 1));
  });

  it('waits the interval ± jitter', () => {
    const s = withFoam();
    for (let seen = 0; seen < 30; seen++) {
      const d = phenomenonDelay({ ...s, stats: { ...s.stats, phenomenaSeen: seen } });
      expect(d).toBeGreaterThanOrEqual(PHENOMENON.intervalSeconds * (1 - PHENOMENON.jitter));
      expect(d).toBeLessThanOrEqual(PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter));
    }
  });

  it('the frequency upgrade multiplies the interval by its tier value', () => {
    const { tiers } = TIERED_UPGRADES.phenomenonFrequency;
    const rich = withFoam({ prestige: { singularities: D(1e6), totalSingularities: D(1e6) } });
    expect(phenomenonInterval(rich)).toBe(PHENOMENON.intervalSeconds);
    const one = buyTier(rich, 'phenomenonFrequency');
    expect(one.prestige.tieredLevels.phenomenonFrequency).toBe(1);
    expect(phenomenonInterval(one)).toBeCloseTo(
      PHENOMENON.intervalSeconds * Number(tiers[0].value),
    );
  });
});

describe('phenomenon cycle in tick', () => {
  it('never appears without the phenomena upgrade of the current era', () => {
    let s = makeState({ generators: { fluctuation: 10 } });
    for (let i = 0; i < 300; i++) s = tick(s, 1).state;
    expect(s.stats.phenomenon).toBeNull();
    expect(s.stats.nextPhenomenonAt).toBeNull();
  });

  it('schedules, appears within the jittered interval and counts what it showed', () => {
    const scheduled = tick(withFoam(), 1).state;
    expect(scheduled.stats.nextPhenomenonAt).not.toBeNull();
    const shown = untilPhenomenon(scheduled);
    expect(shown.stats.phenomenon).toEqual({
      era: 'quantum',
      appearedAt: shown.stats.playTimeSeconds,
    });
    expect(shown.stats.phenomenaSeen).toBe(1);
    expect(shown.stats.nextPhenomenonAt).toBeNull();
    expect(shown.stats.playTimeSeconds).toBeLessThanOrEqual(
      2 + PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter),
    );
  });

  it('leaves after visibleSeconds and schedules the next one after that', () => {
    let s = shownFrom(withFoam());
    const appearedAt = s.stats.phenomenon!.appearedAt;
    for (let i = 0; i < PHENOMENON.visibleSeconds - 1; i++) s = tick(s, 1).state;
    expect(s.stats.phenomenon).not.toBeNull();
    s = tick(s, 1).state;
    expect(s.stats.phenomenon).toBeNull();
    expect(s.stats.nextPhenomenonAt!).toBeGreaterThan(appearedAt + PHENOMENON.visibleSeconds);
  });

  it('varies the delay between universes but keeps it within the jitter', () => {
    const delays = Array.from({ length: 30 }, (_, crunches) =>
      phenomenonDelay(withFoam({ prestige: { crunches } })),
    );
    for (const d of delays) {
      expect(d).toBeGreaterThanOrEqual(PHENOMENON.intervalSeconds * (1 - PHENOMENON.jitter));
      expect(d).toBeLessThanOrEqual(PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter));
    }
    expect(new Set(delays).size).toBeGreaterThan(1);
  });

  it('keeps a phenomenon when the tick is exactly visibleSeconds, drops it above', () => {
    const s = tick(withFoam(), 1).state;
    const due: GameState = {
      ...s,
      stats: { ...s.stats, nextPhenomenonAt: s.stats.playTimeSeconds + 5 },
    };
    const exact = tick(due, PHENOMENON.visibleSeconds).state;
    expect(exact.stats.phenomenon).toEqual({
      era: 'quantum',
      appearedAt: exact.stats.playTimeSeconds,
    });
    const longer = tick(due, PHENOMENON.visibleSeconds + 0.5).state;
    expect(longer.stats.phenomenon).toBeNull();
  });

  it('a long tick (offline, background) drops the visible one and schedules from the end', () => {
    const shown = shownFrom(withFoam());
    const after = tick(shown, PHENOMENON.visibleSeconds + 5).state;
    expect(after.stats.phenomenon).toBeNull();
    expect(after.stats.nextPhenomenonAt!).toBeGreaterThan(after.stats.playTimeSeconds);
  });

  it('unlocking a newer era keeps the visible phenomenon and the cycle going', () => {
    const shown = shownFrom(withFoam());
    const moved: GameState = {
      ...shown,
      unlocked: { ...shown.unlocked, eras: [...shown.unlocked.eras, 'nucleosynthesis'] },
    };
    const next = advancePhenomena(moved, 0.1);
    expect(next).toBe(moved);
    expect(next.stats.phenomenon?.era).toBe('quantum');
  });

  it('buying the newer era upgrade replaces the visible phenomenon', () => {
    const shown = shownFrom(withFoam());
    const moved: GameState = {
      ...shown,
      upgrades: [...shown.upgrades, 'fusionFlashes'],
      unlocked: { ...shown.unlocked, eras: [...shown.unlocked.eras, 'nucleosynthesis'] },
    };
    const next = advancePhenomena(moved, 0.1);
    expect(next.stats.phenomenon).toBeNull();
    expect(next.stats.nextPhenomenonAt).not.toBeNull();
  });

  it('counts a carried-over phenomenon in its own era, not the frontier one', () => {
    const shown = shownFrom(withFoam({ era: 'nucleosynthesis' }));
    expect(shown.stats.phenomenon?.era).toBe('quantum');
    const caught = catchPhenomenon(shown);
    expect(caught.prestige.phenomenaCaught.quantum).toBe(1);
    expect(caught.prestige.phenomenaCaught.nucleosynthesis).toBe(0);
  });

  it('returns the same state when nothing changes', () => {
    const s = makeState();
    expect(advancePhenomena(s, 1)).toBe(s);
    expect(restartPhenomena(s)).toBe(s);
  });
});

describe('offline', () => {
  it('never shows a phenomenon and schedules the next one from the return', () => {
    const shown = shownFrom(withFoam());
    const { state } = simulateOffline(shown, 3600);
    expect(state.stats.phenomenon).toBeNull();
    expect(state.stats.nextPhenomenonAt!).toBeGreaterThan(state.stats.playTimeSeconds);
  });
});

describe('catchPhenomenon', () => {
  it('pays rewardSeconds of the whole production, counts it and schedules the next', () => {
    const shown = shownFrom(withFoam());
    const rate = resourceRatePerSecond(shown, 'energy');
    const caught = catchPhenomenon(shown);
    const gained = caught.resources.energy.sub(shown.resources.energy);
    expect(gained.toNumber()).toBeCloseTo(rate.mul(PHENOMENON.rewardSeconds).toNumber(), 6);
    expect(caught.stats.phenomenon).toBeNull();
    expect(caught.stats.nextPhenomenonAt!).toBeGreaterThan(caught.stats.playTimeSeconds);
    expect(caught.prestige.phenomenaCaught.quantum).toBe(1);
  });

  it('returns the same reference without a visible phenomenon', () => {
    const s = withFoam();
    expect(catchPhenomenon(s)).toBe(s);
  });

  it('the count survives a Big Crunch; the cycle does not', () => {
    const caught = catchPhenomenon(shownFrom(withFoam({ starsProduced: 1e6 })));
    const next = bigCrunch(untilPhenomenon(caught));
    expect(next.prestige.phenomenaCaught.quantum).toBe(1);
    expect(next.stats.phenomenon).toBeNull();
    expect(next.stats.phenomenaSeen).toBe(0);
  });
});

describe('repairs', () => {
  it('reschedules a nextPhenomenonAt that is absurdly far away (clock went back, corrupt value)', () => {
    const s = withFoam();
    const absurd: GameState = { ...s, stats: { ...s.stats, nextPhenomenonAt: 1e9 } };
    const next = advancePhenomena({ ...absurd, stats: { ...absurd.stats, playTimeSeconds: 5 } }, 1);
    expect(next.stats.nextPhenomenonAt).not.toBeNull();
    expect(next.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      5 + PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter),
    );
    // Uno dentro del rango normal no se toca.
    const ok: GameState = {
      ...s,
      stats: { ...s.stats, playTimeSeconds: 5, nextPhenomenonAt: 5 + PHENOMENON.intervalSeconds },
    };
    expect(advancePhenomena(ok, 1)).toBe(ok);
  });

  it('does not count a phenomenon of an era that is not unlocked', () => {
    const s = withFoam();
    const odd: GameState = {
      ...s,
      stats: { ...s.stats, phenomenon: { era: 'stellar', appearedAt: 0 } },
    };
    expect(catchPhenomenon(odd)).toBe(odd);
  });
});

describe('catching, hardened', () => {
  const maxDelay = PHENOMENON.intervalSeconds * (1 + PHENOMENON.jitter);

  it('a second catch over the same phenomenon changes nothing', () => {
    const caught = catchPhenomenon(shownFrom(withFoam()));
    expect(catchPhenomenon(caught)).toBe(caught);
  });

  it('does not pay a phenomenon that already expired', () => {
    const shown = shownFrom(withFoam());
    const late: GameState = {
      ...shown,
      stats: {
        ...shown.stats,
        playTimeSeconds: shown.stats.phenomenon!.appearedAt + PHENOMENON.visibleSeconds,
      },
    };
    expect(catchPhenomenon(late)).toBe(late);
  });

  it('pays rewardSeconds of the generators of every era, derived from their production', () => {
    const shown = shownFrom(
      makeState({
        era: 'nucleosynthesis',
        upgrades: ['fusionFlashes'],
        generators: { fluctuation: 10, quarkField: 3, protonCapture: 7, heliumSynthesis: 12 },
      }),
    );
    expect(shown.stats.phenomenon).not.toBeNull();
    const caught = catchPhenomenon(shown);
    const expected = new Map<ResourceId, number>();
    for (const id of GENERATOR_IDS) {
      const target = GENERATORS[id].produces.resource;
      const reward = productionPerSecond(shown, id).mul(PHENOMENON.rewardSeconds).toNumber();
      expected.set(target, (expected.get(target) ?? 0) + reward);
    }
    expect([...expected.keys()].length).toBeGreaterThan(2);
    for (const [resource, reward] of expected) {
      const gained = caught.resources[resource].sub(shown.resources[resource]).toNumber();
      expect(gained).toBeCloseTo(reward, 6);
    }
    expect(caught.prestige.phenomenaCaught.nucleosynthesis).toBe(1);
  });

  it('schedules the next one within the maximum delay after catching', () => {
    const caught = catchPhenomenon(shownFrom(withFoam()));
    expect(caught.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      caught.stats.playTimeSeconds + maxDelay,
    );
  });

  it('schedules the next one within the maximum delay after offline progress', () => {
    const { state } = simulateOffline(shownFrom(withFoam()), 3600);
    expect(state.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      state.stats.playTimeSeconds + maxDelay,
    );
  });

  it('a phenomenon of another era leaves and reschedules within the maximum delay', () => {
    const shown = shownFrom(withFoam());
    const moved: GameState = {
      ...shown,
      stats: {
        ...shown.stats,
        phenomenon: { era: 'nucleosynthesis', appearedAt: shown.stats.playTimeSeconds },
      },
      unlocked: { ...shown.unlocked, eras: ['quantum'] },
    };
    const next = advancePhenomena(moved, 1);
    expect(next.stats.phenomenon).toBeNull();
    expect(next.stats.nextPhenomenonAt!).toBeLessThanOrEqual(next.stats.playTimeSeconds + maxDelay);
  });
});
