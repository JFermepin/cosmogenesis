import { DEFAULT_ZONE_HEIGHT, easeZoneValue, toCosmosLayout } from './layout';

const frame = { x: 0, y: 24, width: 400, height: 800 };

describe('toCosmosLayout', () => {
  it('moves the zone to canvas coordinates', () => {
    const layout = toCosmosLayout(frame, { x: 0, y: 124, width: 400, height: 196 }, 3);
    expect(layout).toEqual({
      width: 400,
      height: 800,
      density: 3,
      zoneX: 0,
      zoneY: 100,
      zoneWidth: 400,
      zoneHeight: 196,
    });
  });

  it('uses a zone at the top while Universe has not measured it', () => {
    const layout = toCosmosLayout(frame, null, 2);
    expect(layout).toMatchObject({ zoneX: 0, zoneY: 0, zoneWidth: 400 });
    expect(layout.zoneHeight).toBe(DEFAULT_ZONE_HEIGHT);
  });
});

describe('easeZoneValue', () => {
  it('moves toward the target without overshooting and never jumps in one small step', () => {
    let value = 0;
    let previous = 0;
    for (let i = 0; i < 200; i++) {
      value = easeZoneValue(value, 100, 1 / 60);
      expect(value).toBeGreaterThanOrEqual(previous);
      expect(value).toBeLessThanOrEqual(100);
      expect(value - previous).toBeLessThan(15);
      previous = value;
    }
    expect(value).toBe(100);
  });

  it('stays put with dt 0 and snaps when already close', () => {
    expect(easeZoneValue(10, 50, 0)).toBe(10);
    expect(easeZoneValue(49.995, 50, 1 / 60)).toBe(50);
  });
});
