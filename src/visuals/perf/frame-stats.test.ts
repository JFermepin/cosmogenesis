import { addFrame, createStats, nextDue, percentile, slowPercent } from './frame-stats';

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

describe('nextDue', () => {
  const rendered = (hz: number, fps: number) => {
    let next = 0;
    let renders = 0;
    for (let i = 0; i < hz; i++) {
      const due = nextDue(next, (i * 1000) / hz, 1000 / fps);
      if (due !== null) {
        next = due;
        renders++;
      }
    }
    return renders;
  };

  it.each([
    [60, 60],
    [60, 30],
    [90, 60],
    [120, 60],
    [120, 30],
  ])('on a %i Hz screen renders %i times per second', (hz, fps) => {
    expect(Math.abs(rendered(hz, fps) - fps)).toBeLessThanOrEqual(1);
  });

  it('does not try to catch up after a pause', () => {
    expect(nextDue(100, 5000, 20)).toBe(5020);
  });
});
