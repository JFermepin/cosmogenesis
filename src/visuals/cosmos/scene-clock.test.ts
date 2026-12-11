import {
  CRUNCH_SECONDS,
  HITSTOP_SECONDS,
  createClock,
  crunchDone,
  crunchK,
  startDissolve,
  stepClock,
  type ClockInput,
  type SceneClock,
} from './scene-clock';

const STEP = 1 / 60;
const input = (patch: Partial<ClockInput> = {}): ClockInput => ({
  era: 'quantum',
  dimmed: false,
  reduceMotion: false,
  fogTarget: 1,
  ...patch,
});
const run = (clock: SceneClock, seconds: number, clockInput = input()) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) stepClock(clock, STEP, clockInput);
};

describe('stepClock', () => {
  it('advances the phase at the era speed', () => {
    const clock = createClock('quantum', 1);
    run(clock, 1);
    expect(clock.phase).toBeCloseTo(1.25, 5);
    const planet = createClock('planet', 0);
    run(planet, 1, input({ era: 'planet' }));
    expect(planet.phase).toBeCloseTo(0.22, 5);
  });

  it('runs at 15 % with reduce motion and at half speed in other tabs', () => {
    const slow = createClock('quantum', 1);
    run(slow, 1, input({ reduceMotion: true }));
    expect(slow.phase).toBeCloseTo(1.25 * 0.15, 5);
    const dimmed = createClock('quantum', 1);
    run(dimmed, 1, input({ dimmed: true }));
    expect(dimmed.phase).toBeCloseTo(1.25 * 0.5, 5);
  });

  it('speeds up with heat', () => {
    const clock = createClock('quantum', 1);
    clock.heat = 1;
    clock.msSinceTap = 0;
    stepClock(clock, 0.01, input());
    expect(clock.phase).toBeCloseTo(0.01 * 1.25 * 2.5, 3);
  });

  it('freezes visual time during the hitstop but keeps cooling', () => {
    const clock = createClock('quantum', 1);
    clock.heat = 1;
    clock.msSinceTap = 0;
    clock.hitstop = HITSTOP_SECONDS;
    stepClock(clock, 0.02, input());
    stepClock(clock, 0.02, input());
    expect(clock.time).toBe(0);
    expect(clock.phase).toBe(0);
    expect(clock.heat).toBeLessThan(1);
    stepClock(clock, 0.02, input());
    expect(clock.time).toBeGreaterThan(0);
  });

  it('dissolves in 0.9 s, or 0.25 s with reduce motion', () => {
    const clock = createClock('nucleosynthesis', 1);
    startDissolve(clock, 'quantum', 1);
    run(clock, 0.45);
    expect(clock.dissolve).toBeCloseTo(0.5, 1);
    run(clock, 0.5);
    expect(clock.dissolve).toBe(1);
    const reduced = createClock('nucleosynthesis', 1);
    startDissolve(reduced, 'quantum', 1);
    run(reduced, 0.2, input({ reduceMotion: true }));
    expect(reduced.dissolve).toBeLessThan(1);
    run(reduced, 0.05, input({ reduceMotion: true }));
    expect(reduced.dissolve).toBeCloseTo(1, 9);
  });

  it('stretches a dissolve to its own duration and the next one goes back to 0.9 s', () => {
    const clock = createClock('nucleosynthesis', 1);
    startDissolve(clock, 'quantum', 1);
    clock.dissolveSeconds = 2;
    run(clock, 1);
    expect(clock.dissolve).toBeCloseTo(0.5, 1);
    startDissolve(clock, 'quantum', 1);
    expect(clock.dissolveSeconds).toBe(0.9);
  });

  it('slows the background phase with phaseScale', () => {
    const normal = createClock('quantum', 1);
    const slow = createClock('quantum', 1);
    stepClock(normal, 0.1, input());
    stepClock(slow, 0.1, { ...input(), phaseScale: 0.2 });
    expect(slow.phase).toBeCloseTo(normal.phase * 0.2, 9);
  });

  it('snaps the fog without a window and clears it in about 3 s inside one', () => {
    const snap = createClock('nucleosynthesis', 1);
    stepClock(snap, STEP, input({ fogTarget: 0 }));
    expect(snap.fog).toBe(0);
    const slow = createClock('nucleosynthesis', 1);
    slow.fogWindow = 5;
    run(slow, 1, input({ fogTarget: 0 }));
    expect(slow.fog).toBeGreaterThan(0.3);
    expect(slow.fog).toBeLessThan(0.45);
    run(slow, 2, input({ fogTarget: 0 }));
    expect(slow.fog).toBeLessThan(0.06);
  });

  it('falls into the crunch quadratically', () => {
    const clock = createClock('stellar', 0);
    clock.crunch = 0;
    run(clock, CRUNCH_SECONDS / 2);
    expect(crunchK(clock, false)).toBeCloseTo(0.25, 1);
    expect(crunchDone(clock, false)).toBe(false);
    run(clock, CRUNCH_SECONDS / 2 + STEP);
    expect(crunchK(clock, false)).toBe(1);
    expect(crunchDone(clock, false)).toBe(true);
  });

  it('does not move anything into the crunch with reduce motion', () => {
    const clock = createClock('stellar', 0);
    clock.crunch = 0;
    run(clock, 0.2, input({ reduceMotion: true }));
    expect(crunchK(clock, true)).toBe(0);
    expect(crunchDone(clock, true)).toBe(true);
  });

  it('spins actors faster with heat', () => {
    const cold = createClock('quantum', 1);
    const hot = createClock('quantum', 1);
    hot.heat = 1;
    hot.msSinceTap = 0;
    stepClock(cold, 0.1, input());
    stepClock(hot, 0.1, input());
    expect(hot.spin).toBeGreaterThan(cold.spin * 2);
  });

  it('treats negative and non-finite time steps as 0', () => {
    for (const bad of [-1, NaN, Infinity, -Infinity]) {
      const clock = createClock('quantum', 1);
      run(clock, 0.5);
      const before = { ...clock };
      stepClock(clock, bad, input());
      expect(clock).toEqual(before);
    }
  });
});
