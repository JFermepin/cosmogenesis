import { heatAfter, heatDecay, heatOnTap, updateRedHot } from './heat';

describe('heatOnTap', () => {
  it('adds more for a quick tap than for a slow one', () => {
    expect(heatOnTap(0.2, 499)).toBeCloseTo(0.29);
    expect(heatOnTap(0.2, 500)).toBeCloseTo(0.24);
  });

  it('caps at 1', () => {
    expect(heatOnTap(0.99, 100)).toBe(1);
    expect(heatOnTap(1, 5000)).toBe(1);
  });
});

describe('heatDecay', () => {
  it('cools slowly while tapping and fast after 600 ms', () => {
    expect(heatDecay(0.5, 600, 1)).toBeCloseTo(0.45);
    expect(heatDecay(0.5, 601, 1)).toBeCloseTo(0.15);
  });

  it('scales with the frame time', () => {
    expect(heatDecay(0.5, 1000, 0.1)).toBeCloseTo(0.465);
  });

  it('never goes below 0', () => {
    expect(heatDecay(0.1, 1000, 1)).toBe(0);
  });
});

describe('updateRedHot', () => {
  it('fires once on reaching 1', () => {
    expect(updateRedHot(true, 0.99)).toEqual({ armed: true, fired: false });
    expect(updateRedHot(true, 1)).toEqual({ armed: false, fired: true });
    expect(updateRedHot(false, 1)).toEqual({ armed: false, fired: false });
  });

  it('rearms only below 0.5', () => {
    expect(updateRedHot(false, 0.5)).toEqual({ armed: false, fired: false });
    expect(updateRedHot(false, 0.49)).toEqual({ armed: true, fired: false });
  });
});

describe('heatAfter', () => {
  it('cools slowly for 600 ms and fast after', () => {
    expect(heatAfter(1, 600)).toBeCloseTo(0.97, 6);
    expect(heatAfter(1, 1600)).toBeCloseTo(0.62, 6);
  });

  it('never goes below 0', () => {
    expect(heatAfter(0.1, 10_000)).toBe(0);
  });

  it('matches stepping heatDecay', () => {
    let heat = 1;
    const dt = 1 / 120;
    for (let i = 1; i <= 120; i++) heat = heatDecay(heat, i * dt * 1000, dt);
    expect(heat).toBeCloseTo(heatAfter(1, 1000), 2);
  });
});
