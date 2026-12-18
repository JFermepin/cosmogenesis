import { GENERATORS_BY_ERA, PHENOMENON_SLOTS } from '@/engine';
import { SCENE_LAYERS } from '../scene-layers';
import {
  METER_ERAS,
  METER_REPORT_MS,
  METER_WARMUP_MS,
  createMeter,
  meterScene,
  stepMeter,
} from './scene-meter';

describe('scene meter', () => {
  it('measures the full stellar era and the four new eras', () => {
    expect(METER_ERAS).toEqual(['stellar', 'galactic', 'solar', 'planet', 'livingEarth']);
  });

  it.each(METER_ERAS)('%s is shown with everything active', (era) => {
    const scene = meterScene(era);
    expect(scene.era).toBe(era);
    expect(scene.prologue).toBe(false);
    const layers = Object.entries(SCENE_LAYERS)
      .filter(([, def]) => def?.era === era)
      .map(([id]) => id);
    expect([...scene.layers].sort()).toEqual(layers.sort());
    expect(scene.features).toEqual(GENERATORS_BY_ERA[era].map(() => 100));
    expect(scene.phenomena).toHaveLength(PHENOMENON_SLOTS);
    expect(new Set(scene.phenomena.map((p) => p.slot)).size).toBe(PHENOMENON_SLOTS);
    // Nada se caza ni se termina mientras se mide.
    expect(scene.phenomena.every((p) => p.preview === true && p.seconds > 3600)).toBe(true);
    expect(scene.surge?.left).toBeGreaterThan(3600);
    expect(scene.traces).toBeGreaterThan(0);
    expect(scene.mechanics.merges).toBeGreaterThan(0);
    expect(scene.mechanics.orbitOuter).toBe(true);
    expect(scene.mechanics.pressure).toBeGreaterThan(0);
    expect(scene.mechanics.copy).toBeGreaterThan(0);
  });

  describe('stepMeter', () => {
    const run = (m: ReturnType<typeof createMeter>, key: number, from: number, ms: number) => {
      let last = null;
      for (let t = from; t <= from + ms; t += 20) {
        const r = stepMeter(m, key, t, 20, true);
        if (r !== null) last = r;
      }
      return last;
    };

    it('skips the warm-up after a change and then reports once a second', () => {
      const m = createMeter();
      const reports: number[] = [];
      for (let t = 0; t <= METER_WARMUP_MS + 2 * METER_REPORT_MS + 10; t += 20) {
        if (stepMeter(m, 1, t, 20, false) !== null) reports.push(t);
      }
      expect(reports.length).toBe(2);
      expect(reports[0]).toBeGreaterThanOrEqual(METER_WARMUP_MS + METER_REPORT_MS);
    });

    it('reports the p95, the slow share, the frames and the program', () => {
      const m = createMeter();
      const r = run(m, 1, 0, METER_WARMUP_MS + 3 * METER_REPORT_MS)!;
      expect(r.p95).toBeCloseTo(20, 0);
      expect(r.slowPercent).toBe(100);
      expect(r.frames).toBeGreaterThan(100);
      expect(r.deep).toBe(true);
    });

    it('a new key (other scene or quality) starts over', () => {
      const m = createMeter();
      run(m, 1, 0, METER_WARMUP_MS + 3 * METER_REPORT_MS);
      expect(stepMeter(m, 2, 10_000, 20, true)).toBeNull();
      expect(m.stats.frames).toBe(0);
      const r = run(m, 2, 10_000, METER_WARMUP_MS + METER_REPORT_MS + 40)!;
      expect(r.frames).toBeLessThan(60);
    });
  });
});
