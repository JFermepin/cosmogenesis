/** Mejoras con identidad (frente 2) sobre los fenómenos: eco, trazas y brote. */
import { PHENOMENON, PHENOMENON_ECHO, PHENOMENON_SLOTS, type EraId } from './content';
import { generatorMultiplier, surgeSecondsLeft, traceCount } from './formulas';
import { simulateOffline } from './offline';
import { catchPhenomenon, phenomenonReward } from './phenomena';
import { bigCrunch } from './prestige';
import type { ActivePhenomenon, GameState } from './state';
import { effectOf, makeState, type StateOverrides } from './testing';
import { createInitialState } from './state';
import { tick } from './tick';
import { isStateValid } from './validate';

// Cantidades de a menos de 10: sin umbrales, que también multiplican.
const withStats = (state: GameState, stats: Partial<GameState['stats']>): GameState => ({
  ...state,
  stats: { ...state.stats, ...stats },
});

/** Un estado en el segundo `now` con un fenómeno de `era` recién aparecido en cada cuadrante. */
function shown(
  era: EraId,
  slots: number[],
  overrides: StateOverrides,
  echo = false,
  now = 100,
): GameState {
  const phenomena: ActivePhenomenon[] = slots.map((slot, i) => ({
    era,
    appearedAt: now,
    n: i + 1,
    slot,
    echo,
  }));
  return withStats(makeState(overrides), {
    playTimeSeconds: now,
    phenomena,
    phenomenaSeen: slots.length,
    nextPhenomenonAt: now + 60,
  });
}
describe('phenomenonEcho', () => {
  const cascade: StateOverrides = {
    upgrades: ['quantumFoamBursts', 'foamCascade'],
    generators: { fluctuation: 10 },
  };

  it('schedules an echo in another free quadrant, without moving the next phenomenon', () => {
    for (let slot = 0; slot < PHENOMENON_SLOTS; slot++) {
      const s = shown('quantum', [slot], cascade);
      const after = catchPhenomenon(s, 1);
      expect(after.stats.echoes).toEqual([
        { era: 'quantum', at: 100 + PHENOMENON_ECHO.delaySeconds, slot: expect.any(Number) },
      ]);
      expect(after.stats.echoes[0].slot).not.toBe(slot);
      expect(after.stats.nextPhenomenonAt).toBe(s.stats.nextPhenomenonAt);
      expect(isStateValid(after)).toBe(true);
    }
  });

  it('never takes a quadrant in use, nor the one just freed while another is free', () => {
    const s = shown('quantum', [0, 1, 2], cascade);
    expect(catchPhenomenon(s, 1).stats.echoes[0].slot).toBe(3);
  });

  it('does not schedule anything without the upgrade or for another era', () => {
    const plain = shown('quantum', [0], { upgrades: ['quantumFoamBursts'] });
    expect(catchPhenomenon(plain, 1).stats.echoes).toEqual([]);
    const flash = shown('nucleosynthesis', [0], {
      era: 'nucleosynthesis',
      upgrades: ['quantumFoamBursts', 'foamCascade', 'fusionFlashes'],
    });
    expect(catchPhenomenon(flash, 1).stats.echoes).toEqual([]);
  });

  it('follows the era of the phenomenon, not the frontier', () => {
    const s = shown('quantum', [0], { ...cascade, era: 'nucleosynthesis' });
    expect(catchPhenomenon(s, 1).stats.echoes).toHaveLength(1);
  });

  it('the echo shows up on time, in its quadrant, pays less and does not chain', () => {
    const caught = catchPhenomenon(shown('quantum', [0], cascade), 1);
    const [{ slot, at }] = caught.stats.echoes;
    const early = tick(caught, 1).state;
    expect(early.stats.phenomena).toEqual([]);
    expect(early.stats.echoes).toHaveLength(1);
    const late = tick(early, 0.25).state;
    expect(late.stats.playTimeSeconds).toBeGreaterThanOrEqual(at);
    expect(late.stats.echoes).toEqual([]);
    expect(late.stats.phenomena).toEqual([
      { era: 'quantum', appearedAt: late.stats.playTimeSeconds, n: 2, slot, echo: true },
    ]);
    expect(late.stats.phenomenaSeen).toBe(2);
    expect(phenomenonReward(late.stats.phenomena[0])).toBe(PHENOMENON_ECHO.rewardSeconds);
    const paid = catchPhenomenon(late, 2);
    const gain = paid.resources.energy.sub(late.resources.energy);
    const rate = tick(late, 1).state.resources.energy.sub(late.resources.energy);
    expect(gain.div(rate).toNumber()).toBeCloseTo(PHENOMENON_ECHO.rewardSeconds, 6);
    expect(paid.stats.echoes).toEqual([]);
    expect(paid.prestige.phenomenaCaught.quantum).toBe(2);
  });

  it('keeps its place: nothing else takes it nor exceeds maxVisible', () => {
    // Tres lugares: dos a la vista y el eco por brotar; al próximo no le queda ninguno.
    const s = shown('quantum', [0, 1, 2], cascade);
    const caught = withStats(catchPhenomenon(s, 1), { nextPhenomenonAt: 100.5 });
    const full = tick(caught, 0.5).state;
    expect(full.stats.phenomena).toHaveLength(PHENOMENON.maxVisible - 1);
    expect(full.stats.echoes).toHaveLength(1);
    // Ese se perdió (contó como aparecido) y el eco llega igual.
    const after = tick(full, 1).state;
    expect(after.stats.phenomena).toHaveLength(PHENOMENON.maxVisible);
    expect(isStateValid(after)).toBe(true);
  });

  it('is dropped by a long step and by an absence', () => {
    const caught = catchPhenomenon(shown('quantum', [0], cascade), 1);
    const long = tick(caught, PHENOMENON.visibleSeconds + 1).state;
    expect(long.stats.echoes).toEqual([]);
    expect(long.stats.phenomena).toEqual([]);
    const away = simulateOffline(caught, 5).state;
    expect(away.stats.echoes).toEqual([]);
    expect(away.stats.phenomena).toEqual([]);
  });
});

describe('phenomenonTrace', () => {
  const effect = effectOf('primordialLithium', 'phenomenonTrace');
  const era: StateOverrides = { era: 'nucleosynthesis', generators: { protonCapture: 9 } };

  it('counts the catches since it was bought, up to its cap', () => {
    const before = shown('nucleosynthesis', [0], { ...era, upgrades: ['fusionFlashes'] });
    expect(catchPhenomenon(before, 1).stats.phenomenonTraces.nucleosynthesis).toBe(0);

    const s = shown('nucleosynthesis', [0], {
      ...era,
      upgrades: ['fusionFlashes', 'primordialLithium'],
    });
    const one = catchPhenomenon(s, 1);
    expect(traceCount(one, effect)).toBe(1);
    expect(generatorMultiplier(one, 'protonCapture').toNumber()).toBeCloseTo(1 + effect.perCatch);
    expect(generatorMultiplier(one, 'fluctuation').toNumber()).toBe(1);

    const atCap = withStats(s, {
      phenomenonTraces: { ...s.stats.phenomenonTraces, nucleosynthesis: effect.maxCatches },
    });
    const more = catchPhenomenon(atCap, 1);
    expect(more.stats.phenomenonTraces.nucleosynthesis).toBe(effect.maxCatches);
    expect(generatorMultiplier(more, 'protonCapture').toNumber()).toBeCloseTo(
      1 + effect.perCatch * effect.maxCatches,
    );
  });
});

describe('phenomenonSurge', () => {
  const effect = effectOf('starburst', 'phenomenonSurge');
  const stellar: StateOverrides = {
    era: 'stellar',
    generators: { gasCloud: 9, fluctuation: 9 },
    upgrades: ['collapsingClouds', 'starburst'],
  };

  it('starts at the catch, which is paid at the old rate, and multiplies only its era', () => {
    const s = shown('stellar', [0], stellar);
    const calm = shown('stellar', [0], { ...stellar, upgrades: ['collapsingClouds'] });
    const after = catchPhenomenon(s, 1);
    expect(after.resources.gas).toEqual(catchPhenomenon(calm, 1).resources.gas);
    expect(surgeSecondsLeft(after, 'stellar')).toBe(effect.seconds);
    expect(generatorMultiplier(after, 'gasCloud').toNumber()).toBe(effect.factor);
    expect(generatorMultiplier(after, 'fluctuation').toNumber()).toBe(1);
  });

  it('another catch restarts the time instead of stacking', () => {
    const s = shown('stellar', [0, 1], stellar);
    const first = tick(catchPhenomenon(s, 1), 8).state;
    const second = catchPhenomenon(first, 2);
    expect(surgeSecondsLeft(second, 'stellar')).toBeCloseTo(effect.seconds);
    expect(generatorMultiplier(second, 'gasCloud').toNumber()).toBe(effect.factor);
  });

  it('gives the same production whatever the size of the step', () => {
    const start = withStats(catchPhenomenon(shown('stellar', [0], stellar), 1), {
      nextPhenomenonAt: null,
    });
    const gained = (steps: number[]) => {
      const end = steps.reduce((s, dt) => tick(s, dt).state, start);
      return end.resources.gas.sub(start.resources.gas).toNumber();
    };
    const total = effect.seconds + 10;
    const rate = gained([1]) / effect.factor;
    expect(gained([total])).toBeCloseTo(rate * (effect.seconds * effect.factor + 10), 6);
    expect(gained([total])).toBeCloseTo(gained(Array.from({ length: total * 4 }, () => 0.25)), 6);
    expect(surgeSecondsLeft(tick(start, total).state, 'stellar')).toBe(0);
  });

  it('ends when leaving: it does not run offline', () => {
    const on = catchPhenomenon(shown('stellar', [0], stellar), 1);
    const off = withStats(on, {
      surgeEndsAt: { ...on.stats.surgeEndsAt, stellar: 0 },
    });
    const a = simulateOffline(on, 600);
    expect(a.state.resources.gas).toEqual(simulateOffline(off, 600).state.resources.gas);
    expect(surgeSecondsLeft(a.state, 'stellar')).toBe(0);
  });
});

it('the Big Crunch clears echoes, traces and surges', () => {
  const initial = createInitialState().stats;
  const s = withStats(
    makeState({ era: 'stellar', starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }),
    {
      playTimeSeconds: 10,
      echoes: [{ era: 'quantum', at: 11, slot: 0 }],
      phenomenonTraces: { ...initial.phenomenonTraces, nucleosynthesis: 9 },
      surgeEndsAt: { ...initial.surgeEndsAt, stellar: 25 },
    },
  );
  const next = bigCrunch(s);
  expect(next).not.toBe(s);
  expect(next.stats.echoes).toEqual([]);
  expect(Object.values(next.stats.phenomenonTraces).every((n) => n === 0)).toBe(true);
  expect(Object.values(next.stats.surgeEndsAt).every((n) => n === 0)).toBe(true);
});
