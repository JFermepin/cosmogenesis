import { createHeatMeter } from './heat-meter';

describe('heat meter', () => {
  it('starts with a slow tap', () => {
    expect(createHeatMeter().tap(1000).heat).toBeCloseTo(0.04, 6);
  });

  it('fires red hot once when fast taps reach 1', () => {
    const meter = createHeatMeter();
    let fired = 0;
    let heat = 0;
    for (let i = 0; i < 30; i++) {
      const result = meter.tap(1000 + i * 100);
      heat = result.heat;
      if (result.redHot) fired++;
    }
    expect(heat).toBe(1);
    expect(fired).toBe(1);
  });

  it('rearms after cooling below 0.5', () => {
    const meter = createHeatMeter();
    let fired = 0;
    for (let i = 0; i < 30; i++) if (meter.tap(1000 + i * 100).redHot) fired++;
    for (let i = 0; i < 30; i++) if (meter.tap(20_000 + i * 100).redHot) fired++;
    expect(fired).toBe(2);
  });
});
