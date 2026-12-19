import { createAutoMeasure, stepAutoMeasure, syncAutoMeasure } from './auto-quality';
import { AUTO_MEASURE_SECONDS } from './quality';

/** Pasa `seconds` de cuadros de `ms` y devuelve los p95 que salieron. */
function run(
  m: ReturnType<typeof createAutoMeasure>,
  seconds: number,
  ms: number,
  counting = true,
  deep = false,
): number[] {
  const out: number[] = [];
  for (let t = 0; t < seconds * 1000; t += ms) {
    const p95 = stepAutoMeasure(m, ms, counting, deep);
    if (p95 !== null) out.push(p95);
  }
  return out;
}

describe('the automatic measurement', () => {
  it('reports once, after the first seconds of scene, with their p95', () => {
    const m = createAutoMeasure();
    expect(run(m, AUTO_MEASURE_SECONDS - 0.5, 16.6)).toEqual([]);
    const out = run(m, 1, 25);
    expect(out).toHaveLength(1);
    expect(out[0]).toBeGreaterThan(16);
    expect(run(m, 60, 25)).toEqual([]);
  });

  it('a session that starts in a new era closes one measurement, not two', () => {
    const m = createAutoMeasure();
    const out = run(m, AUTO_MEASURE_SECONDS + 1, 30, true, true);
    expect(out).toHaveLength(1);
  });

  it('starts a new measurement only when the restart key changes', () => {
    const m = createAutoMeasure();
    expect(run(m, AUTO_MEASURE_SECONDS + 1, 30)).toHaveLength(1);
    expect(syncAutoMeasure(m, 0)).toBe(m);
    const again = syncAutoMeasure(m, 1);
    expect(again).not.toBe(m);
    expect(run(again, AUTO_MEASURE_SECONDS + 1, 30)).toHaveLength(1);
    expect(syncAutoMeasure(again, 1)).toBe(again);
  });

  it('does not count frames without a real scene (prologue, sequences, other tabs)', () => {
    const m = createAutoMeasure();
    expect(run(m, 60, 16.6, false)).toEqual([]);
    expect(run(m, AUTO_MEASURE_SECONDS + 1, 16.6)).toHaveLength(1);
  });

  it('measures again the first seconds drawn by the program of the new eras', () => {
    const m = createAutoMeasure();
    expect(run(m, AUTO_MEASURE_SECONDS + 1, 16.6)).toHaveLength(1);
    expect(run(m, 30, 16.6)).toEqual([]);
    const deep = run(m, AUTO_MEASURE_SECONDS + 1, 30, true, true);
    expect(deep).toHaveLength(1);
    expect(deep[0]).toBeGreaterThan(29);
    expect(run(m, 30, 30, true, true)).toEqual([]);
  });

  it('skips a pause (app in the background) instead of counting it as a slow frame', () => {
    const m = createAutoMeasure();
    stepAutoMeasure(m, 5000, true, false);
    const out = run(m, AUTO_MEASURE_SECONDS + 1, 16.6);
    expect(out).toHaveLength(1);
    expect(out[0]).toBeLessThan(17);
  });
});
