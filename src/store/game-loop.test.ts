import { MAX_TICK_SECONDS, computeDt } from './game-loop';

describe('computeDt', () => {
  it('converts elapsed ms to seconds', () => {
    expect(computeDt(1000, 1100)).toBeCloseTo(0.1);
  });

  it('caps long gaps', () => {
    expect(computeDt(0, 60_000)).toBe(MAX_TICK_SECONDS);
  });

  it('returns 0 when the clock goes backwards', () => {
    expect(computeDt(5000, 4000)).toBe(0);
  });
});
