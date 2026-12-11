import { GENERATOR_THRESHOLDS } from '../content';
import {
  PULSE_MAX_PURCHASES,
  checkPulse,
  pulseMetrics,
  purchaseTimes,
  type PurchaseRecord,
} from './pulse';
import { simulate } from './simulate';

/** n compras de `fluctuation`, una cada `every` segundos desde `start`. */
const steady = (n: number, every: number, start = 0) =>
  Array.from({ length: n }, (_, i) => start + i * every);

describe('purchaseTimes', () => {
  it('expands the records of one universe into one timestamp per unit', () => {
    const records: PurchaseRecord[] = [
      { t: 5, universe: 0, generator: 'fluctuation', count: 2 },
      { t: 6, universe: 0, generator: 'quarkField', count: 1 },
      { t: 7, universe: 1, generator: 'fluctuation', count: 1 },
      { t: 9, universe: 0, generator: 'fluctuation', count: 1 },
    ];
    expect(purchaseTimes(records, 0)).toEqual({
      fluctuation: [5, 5, 9],
      quarkField: [6],
    });
  });
});

describe('pulseMetrics', () => {
  const at = GENERATOR_THRESHOLDS[0];

  it('only reports thresholds that were crossed', () => {
    expect(pulseMetrics({ fluctuation: steady(at - 1, 10) })).toEqual([]);
  });

  it('records the crossing instant and the purchase rates in the 120 s around it', () => {
    // Una compra cada 10 s: 12 por ventana de 120 s, 6 compras/min antes y después.
    const [m] = pulseMetrics({ fluctuation: steady(at + 30, 10) });
    expect(m.generator).toBe('fluctuation');
    expect(m.threshold).toBe(at);
    expect(m.crossedAt).toBe((at - 1) * 10);
    expect(m.perMinuteBefore).toBeCloseTo(6);
    expect(m.perMinuteAfter).toBeCloseTo(6);
  });

  it('recovers at once when the pace does not change', () => {
    const [m] = pulseMetrics({ fluctuation: steady(at + 30, 10) });
    expect(m.baselineInterval).toBeCloseTo(10);
    expect(m.recoveryPurchases).toBe(1);
  });

  it('counts the purchases needed to get back to the baseline pace after a burst', () => {
    const before = steady(at, 10);
    const crossing = before[before.length - 1];
    // Tres compras rápidas (2 s) y después vuelve a 10 s.
    const burst = [crossing + 2, crossing + 4, crossing + 6];
    const rest = steady(30, 10, crossing + 6 + 10);
    const [m] = pulseMetrics({ fluctuation: [...before, ...burst, ...rest] });
    expect(m.recoveryPurchases).not.toBeNull();
    expect(m.recoveryPurchases!).toBeGreaterThan(1);
    expect(m.recoveryPurchases!).toBeLessThanOrEqual(PULSE_MAX_PURCHASES + 3);
  });

  it('does not penalize a slower pace: only the burst counts', () => {
    const before = steady(at, 10);
    const crossing = before[before.length - 1];
    const slow = steady(30, 40, crossing + 40);
    const [m] = pulseMetrics({ fluctuation: [...before, ...slow] });
    expect(m.recoveryPurchases).toBe(1);
  });

  it('uses null when the burst never ends', () => {
    const before = steady(at, 10);
    const crossing = before[before.length - 1];
    const fast = steady(30, 2, crossing + 2);
    const [m] = pulseMetrics({ fluctuation: [...before, ...fast] });
    expect(m.recoveryPurchases).toBeNull();
    expect(m.purchasesAfter).toBe(30);
  });

  it('has no baseline when the earlier purchases were simultaneous', () => {
    const [m] = pulseMetrics({ fluctuation: [...Array(at).fill(0), 5, 6, 7] });
    expect(m.baselineInterval).toBeNull();
    expect(m.recoveryPurchases).toBeNull();
  });
});

describe('checkPulse', () => {
  const base = {
    generator: 'fluctuation',
    threshold: 10,
    crossedAt: 100,
    perMinuteBefore: 6,
    perMinuteAfter: 6,
    baselineInterval: 10,
    purchasesAfter: 20,
  } as const;

  it('accepts a recovery within the limit', () => {
    expect(checkPulse([{ ...base, recoveryPurchases: PULSE_MAX_PURCHASES }])).toEqual([]);
  });

  it('flags a slow recovery and a pace that never comes back', () => {
    const slow = checkPulse([{ ...base, recoveryPurchases: PULSE_MAX_PURCHASES + 1 }]);
    expect(slow).toHaveLength(1);
    expect(slow[0]).toContain('fluctuation');
    expect(checkPulse([{ ...base, recoveryPurchases: null }])).toHaveLength(1);
  });

  it('does not judge a threshold crossed at the very end of the universe', () => {
    expect(checkPulse([{ ...base, recoveryPurchases: null, purchasesAfter: 2 }])).toEqual([]);
  });
});

describe('simulate with trackPurchases', () => {
  const OPTIONS = { dt: 5, maxHours: 0.3 } as const;

  it('does not change the report when it is off or on', () => {
    const off = simulate(OPTIONS);
    const { purchases, ...on } = simulate({ ...OPTIONS, trackPurchases: true });
    expect(off.purchases).toBeUndefined();
    expect(on).toEqual(off);
    expect(purchases!.length).toBeGreaterThan(0);
  });
});
