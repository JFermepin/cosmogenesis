import {
  GENERATORS,
  GENERATOR_IDS,
  PHENOMENON,
  PHENOMENON_ECHO,
  PHENOMENON_SLOTS,
  TIERED_UPGRADES,
  UPGRADES,
  type EraId,
  type ResourceId,
  ERA_IDS,
} from './content';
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
import type { ActivePhenomenon, GameState } from './state';
import { makeState, type StateOverrides } from './testing';
import { tick } from './tick';

/** Cuántica con la mejora de fenómenos y generadores que producen. */
const withFoam = (overrides: StateOverrides = {}) =>
  makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 }, ...overrides });

/** La espera más larga posible con la frecuencia base. */
const MAX_DELAY = PHENOMENON.intervalSeconds * PHENOMENON.maxDelayFactor;

const withStats = (state: GameState, stats: Partial<GameState['stats']>): GameState => ({
  ...state,
  stats: { ...state.stats, ...stats },
});

const phen = (
  n: number,
  slot: number,
  appearedAt: number,
  era: EraId = 'quantum',
): ActivePhenomenon => ({ era, appearedAt, n, slot, echo: false });

/** Un estado en el segundo `now` con fenómenos ya a la vista y el próximo programado. */
const shownAt = (
  now: number,
  phenomena: readonly ActivePhenomenon[],
  nextPhenomenonAt: number | null,
  overrides: StateOverrides = {},
): GameState =>
  withStats(withFoam(overrides), {
    playTimeSeconds: now,
    phenomena,
    phenomenaSeen: phenomena.reduce((m, p) => Math.max(m, p.n), 0),
    nextPhenomenonAt,
  });

/** Avanza de a `step` s hasta que aparezca un fenómeno (falla a los 400 s). */
function untilPhenomenon(state: GameState, step = 1): GameState {
  let s = state;
  for (let i = 0; i < 400 / step; i++) {
    s = tick(s, step).state;
    if (s.stats.phenomena.length > 0) return s;
  }
  throw new Error('no phenomenon in 400 s');
}

/** Un paso barato del ciclo (sin producción): avanza el reloj y el ciclo de fenómenos. */
const cycle = (state: GameState, dt: number): GameState =>
  advancePhenomena(withStats(state, { playTimeSeconds: state.stats.playTimeSeconds + dt }), dt);

const shownFrom = (state: GameState) => untilPhenomenon(tick(state, 1).state);

describe('frontierEra and phenomenaEra', () => {
  it('is the most advanced unlocked era', () => {
    expect(frontierEra(makeState({ bigBangDone: false }))).toBeNull();
    expect(frontierEra(makeState())).toBe('quantum');
    for (const era of ERA_IDS) expect(frontierEra(makeState({ era }))).toBe(era);
  });

  it('needs the phenomena upgrade of the frontier era', () => {
    expect(phenomenaEra(makeState())).toBeNull();
    expect(phenomenaEra(withFoam())).toBe('quantum');
    // Cada era empieza sin fenómenos: los de la anterior no siguen.
    expect(phenomenaEra(withFoam({ era: 'nucleosynthesis' }))).toBeNull();
    expect(phenomenaEra(makeState({ era: 'nucleosynthesis', upgrades: ['fusionFlashes'] }))).toBe(
      'nucleosynthesis',
    );
    expect(
      phenomenaEra(
        makeState({ era: 'nucleosynthesis', upgrades: ['quantumFoamBursts', 'fusionFlashes'] }),
      ),
    ).toBe('nucleosynthesis');
    expect(phenomenaEra(makeState({ era: 'stellar', upgrades: ['fusionFlashes'] }))).toBeNull();
    expect(phenomenaEra(makeState({ era: 'stellar', upgrades: ['collapsingClouds'] }))).toBe(
      'stellar',
    );
  });

  it('every era starts without phenomena, whatever was bought in the earlier ones', () => {
    const sources = Object.values(UPGRADES).filter((u) => u.effect.type === 'phenomena');
    for (const era of ERA_IDS) {
      const own = sources.filter((u) => u.effect.type === 'phenomena' && u.effect.era === era);
      const others = sources.filter((u) => !own.includes(u)).map((u) => u.id);
      expect(own).toHaveLength(1);
      expect(phenomenaEra(makeState({ era, upgrades: others }))).toBeNull();
      expect(phenomenaEra(makeState({ era, upgrades: [...others, own[0].id] }))).toBe(era);
    }
  });
});

describe('phenomenon timing', () => {
  it('pays a minute of production every two minutes on average (front 3)', () => {
    expect(PHENOMENON.intervalSeconds).toBe(120);
    expect(PHENOMENON.rewardSeconds).toBe(60);
    expect(PHENOMENON_ECHO.rewardSeconds).toBe(30);
  });

  it('phenomenonRandom is deterministic and in [0, 1)', () => {
    for (let seen = 0; seen < 50; seen++) {
      const u = phenomenonRandom(2, seen);
      expect(u).toBe(phenomenonRandom(2, seen));
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
    }
    expect(phenomenonRandom(0, 0)).not.toBe(phenomenonRandom(0, 1));
  });

  it('the first phenomenon of a universe waits exactly firstDelaySeconds', () => {
    const s = withFoam();
    expect(s.stats.phenomenaSeen).toBe(0);
    expect(phenomenonDelay(s)).toBe(PHENOMENON.firstDelaySeconds);
    // También con la mejora de frecuencia: quien la compra ve enseguida qué compró.
    const fast = withFoam({ prestige: { tieredLevels: { phenomenonFrequency: 3 } } });
    expect(phenomenonDelay(fast)).toBe(PHENOMENON.firstDelaySeconds);
  });

  it('the later waits are exponential: mean near the interval, clamped to [min, max]', () => {
    const s = withFoam();
    const delays: number[] = [];
    for (let crunches = 0; crunches < 20; crunches++) {
      for (let seen = 1; seen <= 200; seen++) {
        const state = withStats(withFoam({ prestige: { crunches } }), { phenomenaSeen: seen });
        delays.push(phenomenonDelay(state));
      }
    }
    expect(phenomenonDelay(withStats(s, { phenomenaSeen: 5 }))).toBe(
      phenomenonDelay(withStats(s, { phenomenaSeen: 5 })),
    );
    expect(Math.min(...delays)).toBe(PHENOMENON.minDelaySeconds);
    expect(Math.max(...delays)).toBe(MAX_DELAY);
    const mean = delays.reduce((a, b) => a + b, 0) / delays.length;
    // Acotar a [2, 3 × media] deja la media un poco por debajo de la nominal.
    expect(mean).toBeGreaterThan(PHENOMENON.intervalSeconds * 0.85);
    expect(mean).toBeLessThan(PHENOMENON.intervalSeconds * 1.05);
    // Hay esperas muy cortas y muy largas: el ritmo no es regular.
    expect(delays.filter((d) => d < 6).length / delays.length).toBeGreaterThan(0.05);
    expect(delays.filter((d) => d > 100).length / delays.length).toBeGreaterThan(0.05);
  });

  it('the frequency upgrade multiplies the interval and the delays by its tier value', () => {
    const { tiers } = TIERED_UPGRADES.phenomenonFrequency;
    const rich = withFoam({ prestige: { singularities: D(1e6), totalSingularities: D(1e6) } });
    expect(phenomenonInterval(rich)).toBe(PHENOMENON.intervalSeconds);
    const one = buyTier(rich, 'phenomenonFrequency');
    expect(one.prestige.tieredLevels.phenomenonFrequency).toBe(1);
    expect(phenomenonInterval(one)).toBeCloseTo(
      PHENOMENON.intervalSeconds * Number(tiers[0].value),
    );
    const longest = Math.max(
      ...Array.from({ length: 400 }, (_, seen) =>
        phenomenonDelay(withStats(one, { phenomenaSeen: seen + 1 })),
      ),
    );
    expect(longest).toBeCloseTo(phenomenonInterval(one) * PHENOMENON.maxDelayFactor);
  });
});

describe('phenomenon cycle in tick', () => {
  it('never appears without the phenomena upgrade of the current era', () => {
    let s = makeState({ generators: { fluctuation: 10 } });
    for (let i = 0; i < 300; i++) s = tick(s, 1).state;
    expect(s.stats.phenomena).toEqual([]);
    expect(s.stats.nextPhenomenonAt).toBeNull();
  });

  it('schedules the first one at firstDelaySeconds and shows it exactly then', () => {
    const scheduled = tick(withFoam(), 1).state;
    expect(scheduled.stats.nextPhenomenonAt).toBe(1 + PHENOMENON.firstDelaySeconds);
    const shown = untilPhenomenon(scheduled);
    expect(shown.stats.playTimeSeconds).toBe(1 + PHENOMENON.firstDelaySeconds);
    expect(shown.stats.phenomena).toEqual([
      {
        era: 'quantum',
        appearedAt: shown.stats.playTimeSeconds,
        n: 1,
        slot: expect.any(Number),
        echo: false,
      },
    ]);
    expect(shown.stats.phenomenaSeen).toBe(1);
    // El próximo se programa al aparecer uno, no al irse.
    expect(shown.stats.nextPhenomenonAt!).toBeGreaterThanOrEqual(
      shown.stats.playTimeSeconds + PHENOMENON.minDelaySeconds,
    );
    expect(shown.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      shown.stats.playTimeSeconds + MAX_DELAY,
    );
  });

  it('leaves after visibleSeconds without touching the schedule', () => {
    let s = shownFrom(withFoam());
    const { appearedAt } = s.stats.phenomena[0];
    const next = s.stats.nextPhenomenonAt;
    // Si el próximo cae dentro de la vida del primero, el test no mide solo la partida del primero.
    expect(next).not.toBeNull();
    s = withStats(s, { nextPhenomenonAt: appearedAt + 100 });
    for (let i = 0; i < PHENOMENON.visibleSeconds - 1; i++) s = tick(s, 1).state;
    expect(s.stats.phenomena).toHaveLength(1);
    s = tick(s, 1).state;
    expect(s.stats.phenomena).toEqual([]);
    expect(s.stats.nextPhenomenonAt).toBe(appearedAt + 100);
  });

  it('is deterministic: the same universe plays out the same way', () => {
    const run = () => {
      let s = withFoam();
      const log: unknown[] = [];
      for (let i = 0; i < 600; i++) {
        s = cycle(s, 0.5);
        log.push([s.stats.phenomena, s.stats.nextPhenomenonAt, s.stats.phenomenaSeen]);
      }
      return JSON.stringify(log);
    };
    expect(run()).toBe(run());
  });

  it('is random: several at once, long gaps, never more than maxVisible, distinct quadrants', () => {
    let maxAtOnce = 0;
    let longestGap = 0;
    let shortestGap = Infinity;
    let appearances = 0;
    for (const crunches of [0, 1, 2]) {
      let s = withFoam({ prestige: { crunches } });
      let lastSeen = s.stats.phenomenaSeen;
      let lastAppearedAt = 0;
      for (let i = 0; i < 60_000; i++) {
        s = cycle(s, 0.5);
        const { phenomena } = s.stats;
        const slots = phenomena.map((p) => p.slot);
        if (
          phenomena.length > PHENOMENON.maxVisible ||
          new Set(slots).size !== slots.length ||
          slots.some((slot) => !(Number.isInteger(slot) && slot >= 0 && slot < PHENOMENON_SLOTS))
        ) {
          throw new Error(`bad visible list at ${s.stats.playTimeSeconds}`);
        }
        maxAtOnce = Math.max(maxAtOnce, phenomena.length);
        if (s.stats.phenomenaSeen !== lastSeen) {
          const now = s.stats.playTimeSeconds;
          if (lastSeen > 0) {
            longestGap = Math.max(longestGap, now - lastAppearedAt);
            shortestGap = Math.min(shortestGap, now - lastAppearedAt);
          }
          appearances++;
          lastSeen = s.stats.phenomenaSeen;
          lastAppearedAt = now;
        }
      }
    }
    // 3 universos de 30 000 s: unas 90 000 / intervalo apariciones (con margen por los topes).
    expect(appearances).toBeGreaterThan((0.8 * 90_000) / PHENOMENON.intervalSeconds);
    expect(maxAtOnce).toBeGreaterThanOrEqual(2);
    expect(longestGap).toBeGreaterThan(100);
    expect(shortestGap).toBeLessThan(PHENOMENON.visibleSeconds / 2);
  });

  it('at max frequency three can be visible together', () => {
    const levels = TIERED_UPGRADES.phenomenonFrequency.tiers.length;
    let s = withFoam({ prestige: { tieredLevels: { phenomenonFrequency: levels } } });
    let maxAtOnce = 0;
    for (let i = 0; i < 40_000; i++) {
      s = cycle(s, 0.5);
      maxAtOnce = Math.max(maxAtOnce, s.stats.phenomena.length);
    }
    expect(maxAtOnce).toBe(PHENOMENON.maxVisible);
  });

  it('keeps a phenomenon when the tick is exactly visibleSeconds, drops everything above', () => {
    const s = tick(withFoam(), 1).state;
    const due = withStats(s, { nextPhenomenonAt: s.stats.playTimeSeconds + 5 });
    const exact = tick(due, PHENOMENON.visibleSeconds).state;
    expect(exact.stats.phenomena).toHaveLength(1);
    expect(exact.stats.phenomena[0].appearedAt).toBe(exact.stats.playTimeSeconds);
    const longer = tick(due, PHENOMENON.visibleSeconds + 0.5).state;
    expect(longer.stats.phenomena).toEqual([]);
  });

  it('a long tick (offline, background) drops all the visible ones and schedules from the end', () => {
    const s = shownAt(100, [phen(1, 0, 95), phen(2, 1, 98)], 120);
    const after = tick(s, PHENOMENON.visibleSeconds + 5).state;
    expect(after.stats.phenomena).toEqual([]);
    expect(after.stats.nextPhenomenonAt!).toBeGreaterThan(after.stats.playTimeSeconds);
    expect(after.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      after.stats.playTimeSeconds + MAX_DELAY,
    );
  });

  it('never creates more than one phenomenon per call, even when far behind', () => {
    const s = shownAt(100, [], 1);
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.phenomena).toHaveLength(1);
    expect(next.stats.phenomenaSeen).toBe(1);
    expect(next.stats.nextPhenomenonAt!).toBeGreaterThan(100);
  });

  it('the next one is scheduled when one appears, whether or not the others were caught', () => {
    const s = shownAt(100, [phen(1, 0, 95)], 100);
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.phenomena.map((p) => p.n)).toEqual([1, 2]);
    expect(next.stats.nextPhenomenonAt!).toBeGreaterThanOrEqual(100 + PHENOMENON.minDelaySeconds);
  });

  it('each new one takes a free quadrant: never the busy ones', () => {
    for (let crunches = 0; crunches < 30; crunches++) {
      const s = shownAt(100, [phen(1, 0, 95), phen(2, 3, 96)], 100, { prestige: { crunches } });
      const next = advancePhenomena(s, 0.1);
      expect(next.stats.phenomena).toHaveLength(3);
      expect([1, 2]).toContain(next.stats.phenomena[2].slot);
    }
    const slots = new Set<number>();
    for (let crunches = 0; crunches < 60; crunches++) {
      const next = advancePhenomena(shownAt(100, [], 100, { prestige: { crunches } }), 0.1);
      slots.add(next.stats.phenomena[0].slot);
    }
    // Al azar: sobre muchos universos se usan todos los cuadrantes.
    expect(slots.size).toBe(PHENOMENON_SLOTS);
  });

  it('when there is no room the due one is lost and the next is scheduled', () => {
    const full = [phen(1, 0, 95), phen(2, 1, 96), phen(3, 2, 97)];
    const s = shownAt(100, full, 100);
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.phenomena).toEqual(full);
    expect(next.stats.phenomenaSeen).toBe(4);
    expect(next.stats.nextPhenomenonAt!).toBeGreaterThanOrEqual(100 + PHENOMENON.minDelaySeconds);
    expect(next.stats.nextPhenomenonAt!).toBeLessThanOrEqual(100 + MAX_DELAY);
  });

  it('a phenomenon that expired leaves; the others stay', () => {
    const s = shownAt(105, [phen(1, 0, 95), phen(2, 1, 100)], 200);
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.phenomena.map((p) => p.n)).toEqual([2]);
    expect(next.stats.nextPhenomenonAt).toBe(200);
  });

  it('unlocking a newer era clears the visible phenomena, the echoes and the schedule', () => {
    const shown = withStats(shownAt(100, [phen(1, 0, 98), phen(2, 2, 99)], 150), {
      echoes: [{ era: 'quantum', at: 100.5, slot: 1 }],
    });
    const moved: GameState = {
      ...shown,
      unlocked: { ...shown.unlocked, eras: [...shown.unlocked.eras, 'nucleosynthesis'] },
    };
    const next = advancePhenomena(moved, 0.1);
    expect(next.stats.phenomena).toEqual([]);
    expect(next.stats.echoes).toEqual([]);
    expect(next.stats.nextPhenomenonAt).toBeNull();
    expect(next.stats.phenomenaSeen).toBe(shown.stats.phenomenaSeen);
  });

  it('buying the upgrade of the newer era brings its first phenomenon after firstDelaySeconds', () => {
    const waiting = withStats(
      withFoam({ era: 'nucleosynthesis', upgrades: ['quantumFoamBursts', 'fusionFlashes'] }),
      { playTimeSeconds: 100, phenomenaSeen: 7, nextPhenomenonAt: null },
    );
    const scheduled = advancePhenomena(waiting, 0.1);
    expect(scheduled.stats.nextPhenomenonAt).toBe(100 + PHENOMENON.firstDelaySeconds);
    const shown = cycle(scheduled, PHENOMENON.firstDelaySeconds);
    expect(shown.stats.phenomena.map((p) => [p.n, p.era])).toEqual([[8, 'nucleosynthesis']]);
  });

  it('leftovers of an earlier era (old save) leave and only the current era shows', () => {
    const s = withStats(
      shownAt(100, [phen(1, 0, 99), phen(2, 1, 99, 'nucleosynthesis')], 150, {
        era: 'nucleosynthesis',
        upgrades: ['quantumFoamBursts', 'fusionFlashes'],
      }),
      { echoes: [{ era: 'quantum', at: 99.5, slot: 2 }] },
    );
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.phenomena.map((p) => p.n)).toEqual([2]);
    expect(next.stats.echoes).toEqual([]);
  });

  it('drops a visible phenomenon of an era that is not open', () => {
    const s = shownAt(100, [phen(1, 0, 99, 'stellar'), phen(2, 1, 99)], 150);
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.phenomena.map((p) => p.n)).toEqual([2]);
  });

  it('catching one just before the new era clears it counts in its own era', () => {
    const shown = shownAt(100, [phen(1, 0, 99)], 150, { era: 'nucleosynthesis' });
    const caught = catchPhenomenon(shown, shown.stats.phenomena[0].n);
    expect(caught.prestige.phenomenaCaught.quantum).toBe(1);
    expect(caught.prestige.phenomenaCaught.nucleosynthesis).toBe(0);
  });

  it('returns the same state when nothing changes', () => {
    const s = makeState();
    expect(advancePhenomena(s, 1)).toBe(s);
    expect(restartPhenomena(s)).toBe(s);
    const busy = shownAt(100, [phen(1, 0, 98), phen(2, 2, 99)], 150);
    expect(advancePhenomena(busy, 0.1)).toBe(busy);
  });

  it('a state with a past phenomenon list but no era clears it', () => {
    const s = shownAt(100, [phen(1, 0, 98)], 150);
    const without = { ...s, upgrades: [] };
    const next = advancePhenomena(without, 0.1);
    expect(next.stats.phenomena).toEqual([]);
    expect(next.stats.nextPhenomenonAt).toBeNull();
  });
});

describe('offline', () => {
  it('never shows a phenomenon and schedules the next one from the return', () => {
    const shown = shownFrom(withFoam());
    const { state } = simulateOffline(shown, 3600);
    expect(state.stats.phenomena).toEqual([]);
    expect(state.stats.nextPhenomenonAt!).toBeGreaterThan(state.stats.playTimeSeconds);
  });
});

describe('catchPhenomenon', () => {
  it('pays rewardSeconds of the whole production, counts it and leaves the schedule alone', () => {
    const shown = shownFrom(withFoam());
    const rate = resourceRatePerSecond(shown, 'energy');
    const { n } = shown.stats.phenomena[0];
    const caught = catchPhenomenon(shown, n);
    const gained = caught.resources.energy.sub(shown.resources.energy);
    expect(gained.toNumber()).toBeCloseTo(rate.mul(PHENOMENON.rewardSeconds).toNumber(), 6);
    expect(caught.stats.phenomena).toEqual([]);
    expect(caught.stats.nextPhenomenonAt).toBe(shown.stats.nextPhenomenonAt);
    expect(caught.prestige.phenomenaCaught.quantum).toBe(1);
  });

  it('catching one does not alter the others, their quadrants or the next arrival', () => {
    const s = shownAt(100, [phen(1, 0, 95), phen(2, 2, 97), phen(3, 3, 99)], 140);
    const caught = catchPhenomenon(s, 2);
    expect(caught.stats.phenomena).toEqual([phen(1, 0, 95), phen(3, 3, 99)]);
    expect(caught.stats.nextPhenomenonAt).toBe(140);
    expect(caught.stats.phenomenaSeen).toBe(s.stats.phenomenaSeen);
    expect(caught.prestige.phenomenaCaught.quantum).toBe(1);
  });

  it('returns the same reference when that phenomenon is not visible', () => {
    const s = shownAt(100, [phen(1, 0, 95)], 140);
    expect(catchPhenomenon(s, 7)).toBe(s);
    const none = withFoam();
    expect(catchPhenomenon(none, 1)).toBe(none);
  });

  it('the count survives a Big Crunch; the cycle does not', () => {
    const shown = shownFrom(withFoam({ starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }));
    const caught = catchPhenomenon(shown, shown.stats.phenomena[0].n);
    const next = bigCrunch(untilPhenomenon(caught));
    expect(next.prestige.phenomenaCaught.quantum).toBe(1);
    expect(next.stats.phenomena).toEqual([]);
    expect(next.stats.nextPhenomenonAt).toBeNull();
    expect(next.stats.phenomenaSeen).toBe(0);
  });
});

describe('repairs', () => {
  it('reschedules a nextPhenomenonAt that is absurdly far away (clock went back, corrupt value)', () => {
    const s = withFoam();
    const absurd = withStats(s, { nextPhenomenonAt: 1e9, playTimeSeconds: 5 });
    const next = advancePhenomena(absurd, 1);
    expect(next.stats.nextPhenomenonAt).not.toBeNull();
    expect(next.stats.nextPhenomenonAt!).toBeLessThanOrEqual(5 + MAX_DELAY);
    // Uno dentro del rango normal no se toca.
    const ok = withStats(s, {
      playTimeSeconds: 5,
      nextPhenomenonAt: 5 + PHENOMENON.intervalSeconds,
    });
    expect(advancePhenomena(ok, 1)).toBe(ok);
  });

  it('reschedules a next beyond the longest possible wait (a save from before the numbers changed)', () => {
    const s = withStats(withFoam(), {
      playTimeSeconds: 5,
      phenomenaSeen: 3,
      nextPhenomenonAt: 5 + MAX_DELAY + 1,
    });
    const next = advancePhenomena(s, 1);
    expect(next.stats.nextPhenomenonAt!).toBeLessThanOrEqual(5 + MAX_DELAY);
    expect(next.stats.nextPhenomenonAt!).toBeGreaterThanOrEqual(5 + PHENOMENON.minDelaySeconds);
    // Con la mejora de frecuencia la espera máxima baja: un próximo viejo y lejano se reprograma.
    const fast = withStats(withFoam({ prestige: { tieredLevels: { phenomenonFrequency: 3 } } }), {
      playTimeSeconds: 5,
      phenomenaSeen: 3,
      nextPhenomenonAt: 5 + MAX_DELAY,
    });
    expect(advancePhenomena(fast, 1).stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      5 + phenomenonInterval(fast) * PHENOMENON.maxDelayFactor,
    );
  });

  it('schedules from nothing when there is no next (loaded save, missing field)', () => {
    const s = withStats(withFoam(), { playTimeSeconds: 30, phenomenaSeen: 4 });
    const next = advancePhenomena(s, 0.1);
    expect(next.stats.nextPhenomenonAt!).toBeGreaterThan(30);
    expect(next.stats.phenomena).toEqual([]);
  });

  it('does not count a phenomenon of an era that is not unlocked', () => {
    const odd = shownAt(100, [phen(1, 0, 99, 'stellar')], 150);
    expect(catchPhenomenon(odd, 1)).toBe(odd);
  });
});

describe('catching, hardened', () => {
  it('a second catch over the same phenomenon changes nothing', () => {
    const shown = shownFrom(withFoam());
    const caught = catchPhenomenon(shown, shown.stats.phenomena[0].n);
    expect(catchPhenomenon(caught, shown.stats.phenomena[0].n)).toBe(caught);
  });

  it('does not pay a phenomenon that just expired', () => {
    const late = shownAt(95 + PHENOMENON.visibleSeconds, [phen(1, 0, 95)], 300);
    expect(catchPhenomenon(late, 1)).toBe(late);
    const justBefore = shownAt(95 + PHENOMENON.visibleSeconds - 0.1, [phen(1, 0, 95)], 300);
    expect(catchPhenomenon(justBefore, 1)).not.toBe(justBefore);
  });

  it('pays rewardSeconds of the generators of every era, derived from their production', () => {
    const shown = shownFrom(
      makeState({
        era: 'nucleosynthesis',
        upgrades: ['fusionFlashes'],
        generators: { fluctuation: 10, quarkField: 3, protonCapture: 7, heliumSynthesis: 12 },
      }),
    );
    expect(shown.stats.phenomena.length).toBeGreaterThan(0);
    const caught = catchPhenomenon(shown, shown.stats.phenomena[0].n);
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

  it('schedules the next one within the maximum delay after offline progress', () => {
    const { state } = simulateOffline(shownFrom(withFoam()), 3600);
    expect(state.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      state.stats.playTimeSeconds + MAX_DELAY,
    );
  });
});

describe('coming back from a jump (long tick, offline)', () => {
  /** Juega `play` s de a 1 s y después una ausencia; cuenta los fenómenos nuevos entre sesiones. */
  function sessions(crunches: number, play: number, away: number, rounds: number): number {
    let s = withFoam({ prestige: { crunches } });
    const seenAtStart = s.stats.phenomenaSeen;
    for (let r = 0; r < rounds; r++) {
      for (let i = 0; i < play; i++) s = cycle(s, 1);
      s = simulateOffline(s, away).state;
    }
    return s.stats.phenomenaSeen - seenAtStart;
  }

  it('short sessions with absences in between keep producing phenomena', () => {
    for (const crunches of [0, 1, 2, 3, 4]) {
      for (const away of [20, 300, 7200]) {
        expect(sessions(crunches, 60, away, 12)).toBeGreaterThan(2);
      }
    }
  });

  it('mixes short and long absences', () => {
    let s = withFoam();
    for (const away of [15, 7200, 40, 15, 3600, 90, 20]) {
      for (let i = 0; i < 60; i++) s = cycle(s, 1);
      s = simulateOffline(s, away).state;
    }
    for (let i = 0; i < 300; i++) s = cycle(s, 1);
    expect(s.stats.phenomenaSeen).toBeGreaterThan(0);
  });

  it('keeps the wait that was left: the jump only moves the next one by what it already had', () => {
    const s = shownAt(100, [phen(1, 0, 95)], 130);
    const back = simulateOffline(s, 3600).state;
    expect(back.stats.phenomena).toEqual([]);
    expect(back.stats.nextPhenomenonAt).toBe(back.stats.playTimeSeconds + 30);
    // Un próximo ya vencido espera como mínimo `minDelaySeconds` desde la vuelta.
    const due = simulateOffline(shownAt(100, [], 90), 3600).state;
    expect(due.stats.nextPhenomenonAt).toBe(due.stats.playTimeSeconds + PHENOMENON.minDelaySeconds);
    // Lo mismo con un tick largo.
    const long = tick(shownAt(100, [phen(1, 0, 95)], 130), 50).state;
    expect(long.stats.phenomena).toEqual([]);
    expect(long.stats.nextPhenomenonAt).toBe(long.stats.playTimeSeconds + 30);
  });

  it('a short absence neither creates nor spends a phenomenon', () => {
    const s = tick(withFoam(), 1).state;
    expect(s.stats.nextPhenomenonAt).toBe(s.stats.playTimeSeconds + PHENOMENON.firstDelaySeconds);
    const back = simulateOffline(s, 15).state;
    expect(back.stats.phenomena).toEqual([]);
    expect(back.stats.phenomenaSeen).toBe(0);
    // Quedaban 10 s: ahora quedan 10 s desde la vuelta, y el primero sale ahí.
    expect(back.stats.nextPhenomenonAt).toBe(back.stats.playTimeSeconds + 10);
    const shown = untilPhenomenon(back);
    expect(shown.stats.phenomenaSeen).toBe(1);
  });

  it('a short absence over a due next one does not spend it either', () => {
    const s = shownAt(100, [], 102);
    const back = simulateOffline(s, 15).state;
    expect(back.stats.phenomena).toEqual([]);
    expect(back.stats.phenomenaSeen).toBe(0);
    expect(back.stats.nextPhenomenonAt).toBe(back.stats.playTimeSeconds + 2);
  });

  it('without a valid next it schedules as usual', () => {
    const s = withStats(withFoam(), {
      playTimeSeconds: 30,
      phenomenaSeen: 4,
      nextPhenomenonAt: null,
    });
    const back = simulateOffline(s, 3600).state;
    expect(back.stats.nextPhenomenonAt!).toBeGreaterThanOrEqual(
      back.stats.playTimeSeconds + PHENOMENON.minDelaySeconds,
    );
    expect(back.stats.nextPhenomenonAt!).toBeLessThanOrEqual(
      back.stats.playTimeSeconds + MAX_DELAY,
    );
  });
});

describe('scheduling details', () => {
  it('the next arrival is scheduled with the count that already includes the new one', () => {
    for (let crunches = 0; crunches < 10; crunches++) {
      const shown = untilPhenomenon(withFoam({ prestige: { crunches } }));
      expect(shown.stats.nextPhenomenonAt).toBe(
        shown.stats.playTimeSeconds + phenomenonDelay(shown),
      );
      const second = advancePhenomena(
        withStats(shown, { playTimeSeconds: shown.stats.nextPhenomenonAt! }),
        0.1,
      );
      expect(second.stats.phenomenaSeen).toBe(2);
      expect(second.stats.nextPhenomenonAt).toBe(
        second.stats.playTimeSeconds + phenomenonDelay(second),
      );
    }
  });

  it('the wait and the quadrant are not correlated', () => {
    let same = 0;
    let total = 0;
    for (let crunches = 0; crunches < 600; crunches++) {
      const s = shownAt(100, [], 100, { prestige: { crunches } });
      // `shownAt` deja seen = 0; con 1 visto previo la espera ya es exponencial.
      const before = withStats(s, { phenomenaSeen: 1 });
      const next = advancePhenomena(before, 0.1);
      const wait = next.stats.nextPhenomenonAt! - 100;
      if (wait <= PHENOMENON.minDelaySeconds || wait >= MAX_DELAY) continue;
      const u = 1 - Math.exp(-wait / PHENOMENON.intervalSeconds);
      total++;
      if (next.stats.phenomena[0].slot === Math.floor(u * PHENOMENON_SLOTS)) same++;
    }
    expect(total).toBeGreaterThan(400);
    // Independientes: coinciden ~1/4 de las veces; el mismo hash daría el 100 %.
    expect(same / total).toBeLessThan(0.45);
  });
});
