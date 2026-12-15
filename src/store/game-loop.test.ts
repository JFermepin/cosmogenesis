import { MAX_DEV_STEP_SECONDS, MAX_TICK_SECONDS, computeDt, devSteps } from './game-loop';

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

describe('devSteps', () => {
  it('keeps short times as a single step', () => {
    expect(devSteps(0.1)).toEqual([0.1]);
    expect(devSteps(0)).toEqual([0]);
  });

  it('splits long times into equal steps that add up and stay within the maximum', () => {
    const steps = devSteps(10);
    expect(steps.length).toBe(2);
    expect(steps.reduce((a, b) => a + b, 0)).toBeCloseTo(10);
    for (const dt of steps) expect(dt).toBeLessThanOrEqual(MAX_DEV_STEP_SECONDS);
  });
});
