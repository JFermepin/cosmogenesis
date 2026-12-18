import { PERF_BUDGET } from './perf-budget';
import {
  AUTO_SLOW_P95_MS,
  QUALITY_SETTINGS,
  autoVerdict,
  effectiveLevel,
  lowerLevel,
  sceneConfigFor,
} from './quality';

describe('graphics quality levels', () => {
  it('high is 3 dp at 60 fps, medium 3 dp at 30 fps and low 4 dp at 30 fps', () => {
    expect(sceneConfigFor('high')).toMatchObject({ deepPixelDp: 3, bgFps: 60 });
    expect(sceneConfigFor('medium')).toMatchObject({ deepPixelDp: 3, bgFps: 30 });
    expect(sceneConfigFor('low')).toMatchObject({ deepPixelDp: 4, bgFps: 30 });
  });

  it('starts from PERF_BUDGET: the old eras stay at 4 dp and particles never change', () => {
    for (const level of ['high', 'medium', 'low'] as const) {
      const config = sceneConfigFor(level);
      expect(config.pixelDp).toBe(4);
      expect(config.particles).toBe(PERF_BUDGET.particles);
      expect(config.surface).toBe(PERF_BUDGET.surface);
    }
  });

  it('offers automatic first, then the three levels', () => {
    expect(QUALITY_SETTINGS).toEqual(['auto', 'high', 'medium', 'low']);
  });

  it('goes down one level at a time and stops at low', () => {
    expect(lowerLevel('high')).toBe('medium');
    expect(lowerLevel('medium')).toBe('low');
    expect(lowerLevel('low')).toBe('low');
  });

  it('uses the chosen level, or the measured one on automatic', () => {
    expect(effectiveLevel('auto', 'medium')).toBe('medium');
    expect(effectiveLevel('low', 'high')).toBe('low');
  });
});

describe('the automatic verdict', () => {
  it('lowers one level when the p95 goes over 18.2 ms, and not at 18.2', () => {
    expect(AUTO_SLOW_P95_MS).toBeCloseTo(18.2);
    expect(autoVerdict('high', 18.3)).toBe('medium');
    expect(autoVerdict('high', 18.2)).toBe('high');
  });

  it('never raises the level by itself', () => {
    expect(autoVerdict('low', 4)).toBe('low');
    expect(autoVerdict('medium', 4)).toBe('medium');
  });

  it('ignores a broken measurement', () => {
    expect(autoVerdict('high', Number.NaN)).toBe('high');
    expect(autoVerdict('high', Infinity)).toBe('high');
  });
});
