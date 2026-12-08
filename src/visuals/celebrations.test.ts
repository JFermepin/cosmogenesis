import { D } from '@/engine';
import { crossedThreshold, THRESHOLDS } from './celebrations';

describe('crossedThreshold', () => {
  it.each([10, 25, 50, 100] as const)('fires exactly when crossing %i upward', (t) => {
    expect(crossedThreshold(D(t - 2), D(t - 1))).toBeNull();
    expect(crossedThreshold(D(t - 1), D(t))).toBe(t);
    expect(crossedThreshold(D(t), D(t + 1))).toBeNull();
  });

  it('returns the highest threshold crossed in one purchase', () => {
    expect(crossedThreshold(D(0), D(60))).toBe(50);
    expect(crossedThreshold(D(9), D(1e6))).toBe(100);
  });

  it.each([0, ...THRESHOLDS, 1000])('does not fire without a change (%i)', (n) => {
    expect(crossedThreshold(D(n), D(n))).toBeNull();
  });

  it('does not fire downward', () => {
    expect(crossedThreshold(D(100), D(0))).toBeNull();
  });
});
