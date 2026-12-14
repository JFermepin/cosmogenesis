import { D } from '@/engine';
import { crossedThreshold, THRESHOLDS } from './celebrations';

describe('crossedThreshold', () => {
  it.each(THRESHOLDS)('fires exactly when crossing %i upward', (t) => {
    expect(crossedThreshold(D(t - 2), D(t - 1))).toBeNull();
    expect(crossedThreshold(D(t - 1), D(t))).toBe(t);
    expect(crossedThreshold(D(t), D(t + 1))).toBeNull();
  });

  it('returns the highest threshold crossed in one purchase', () => {
    const [, t2, t3, t4] = THRESHOLDS;
    expect(crossedThreshold(D(0), D(t3 + 10))).toBe(t3);
    expect(crossedThreshold(D(t2 - 1), D(1e6))).toBe(t4);
  });

  it.each([0, ...THRESHOLDS, 1000])('does not fire without a change (%i)', (n) => {
    expect(crossedThreshold(D(n), D(n))).toBeNull();
  });

  it('does not fire downward', () => {
    expect(crossedThreshold(D(THRESHOLDS[3]), D(0))).toBeNull();
  });
});
