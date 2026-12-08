import { DEFAULT_ZONE_HEIGHT, toCosmosLayout } from './layout';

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
