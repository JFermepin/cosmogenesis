import {
  addFrame,
  createStats,
  displayPeriod,
  isDue,
  passes,
  percentile,
  slowPercent,
} from './frame-stats';

const feed = (values: number[]) => {
  const stats = createStats();
  for (const v of values) addFrame(stats, v);
  return stats;
};

describe('frame stats', () => {
  it('is zero without frames', () => {
    const stats = createStats();
    expect(percentile(stats, 95)).toBe(0);
    expect(slowPercent(stats)).toBe(0);
  });

  it('a steady 60 Hz run has p95 16.7 and no slow frames', () => {
    const stats = feed(Array(100).fill(1000 / 60));
    expect(percentile(stats, 50)).toBeCloseTo(16.7);
    expect(percentile(stats, 95)).toBeCloseTo(16.7);
    expect(slowPercent(stats)).toBe(0);
  });

  it('percentiles and slow frames follow the distribution', () => {
    const stats = feed([...Array(90).fill(16.65), ...Array(10).fill(33.35)]);
    expect(percentile(stats, 50)).toBeCloseTo(16.7);
    expect(percentile(stats, 95)).toBeCloseTo(33.4);
    expect(slowPercent(stats)).toBeCloseTo(10);
  });

  it('tolerates vsync jitter', () => {
    expect(slowPercent(feed([18, 18.1]))).toBe(0);
    expect(slowPercent(feed([18.3]))).toBe(100);
  });

  it('counts a long gap as a pause, not as a frame', () => {
    const stats = feed([16.65, 5000]);
    expect(stats.frames).toBe(1);
    expect(stats.pauses).toBe(1);
    expect(stats.totalMs).toBeCloseTo(16.65);
  });

  it('keeps very slow frames in the last bucket', () => {
    expect(percentile(feed([400]), 99)).toBeCloseTo(200);
  });
});

describe('passes', () => {
  it('a perfect 60 fps run passes although the bin edge reads above 16.7', () => {
    const stats = feed(Array(100).fill(16.71));
    expect(percentile(stats, 95)).toBeGreaterThan(16.7);
    expect(passes(stats)).toBe(true);
  });

  it('fails with 5 % of slow frames or more', () => {
    expect(passes(feed([...Array(96).fill(16.6), ...Array(4).fill(33)]))).toBe(true);
    expect(passes(feed([...Array(95).fill(16.6), ...Array(5).fill(33)]))).toBe(false);
  });

  it('does not pass without frames', () => {
    expect(passes(createStats())).toBe(false);
  });
});

describe('displayPeriod', () => {
  it('ignores dropped frames', () => {
    expect(displayPeriod([8.33, 8.34, 8.33, 16.7, 25, 8.32, 16.6, 8.33, 8.35, 33])).toBeCloseTo(
      8.33,
      1,
    );
  });

  it('assumes 60 Hz without samples', () => {
    expect(displayPeriod([])).toBeCloseTo(16.67, 1);
  });
});

describe('isDue', () => {
  /** Intervalos (en vsyncs) entre dibujos durante 600 vsyncs con jitter. */
  const gaps = (hz: number, fps: number, estimatedHz = hz) => {
    const tick = 1000 / hz;
    let last = 0;
    let lastIndex = -1;
    const result = new Set<number>();
    for (let i = 1; i <= 600; i++) {
      const now = 1000 + i * tick + (i % 2 === 0 ? 0.3 : -0.3);
      if (!isDue(last, now, fps, 1000 / estimatedHz)) continue;
      if (lastIndex >= 0) result.add(i - lastIndex);
      last = now;
      lastIndex = i;
    }
    return [...result];
  };

  it.each([
    [60, 60, 1],
    [60.6, 60, 1],
    [59.4, 60, 1],
    [90, 60, 1],
    [120, 60, 2],
    [120.5, 60, 2],
    [60, 30, 2],
    [90, 30, 3],
    [120, 30, 4],
  ])('on a %f Hz screen, a %i fps cap draws every %i vsyncs, never skipping', (hz, fps, every) => {
    expect(gaps(hz, fps)).toEqual([every]);
  });

  it('does not drift when the estimated rate is slightly off', () => {
    expect(gaps(121, 60, 120)).toEqual([2]);
    expect(gaps(60.8, 60, 60)).toEqual([1]);
  });

  it('is due right away the first time', () => {
    expect(isDue(0, 5000, 30, 8.33)).toBe(true);
  });
});
