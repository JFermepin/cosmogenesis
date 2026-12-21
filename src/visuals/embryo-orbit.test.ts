import { LAYER_TIME_PERIOD } from './cosmos/scene-uniforms';
import {
  EARTH_EMBRYO,
  EMBRYOS,
  embryoPosition,
  embryoTurns,
  JUPITER_INNER_ORBIT,
} from './embryo-orbit';

describe('embryo orbits', () => {
  it('keeps the three embryos inside Jupiter inner orbit, the middle one bigger and the future Earth', () => {
    expect(EMBRYOS).toHaveLength(3);
    for (const e of EMBRYOS) {
      expect(e.radius).toBeGreaterThanOrEqual(10);
      expect(e.radius).toBeLessThanOrEqual(14);
      expect(e.radius + e.size).toBeLessThan(JUPITER_INNER_ORBIT - 6);
    }
    expect(EMBRYOS[EARTH_EMBRYO].size).toBeGreaterThan(EMBRYOS[0].size);
    expect(EMBRYOS[EARTH_EMBRYO].size).toBeGreaterThan(EMBRYOS[2].size);
  });

  it('turns a whole number of times per clock period, so the loop does not jump', () => {
    for (let i = 0; i < EMBRYOS.length; i++) {
      expect(Number.isInteger(embryoTurns(i))).toBe(true);
      const a = embryoPosition(i, 0);
      const b = embryoPosition(i, LAYER_TIME_PERIOD);
      expect(b.x).toBeCloseTo(a.x, 6);
      expect(b.z).toBeCloseTo(a.z, 6);
    }
  });

  it('stays on its orbit radius and moves with time', () => {
    for (let i = 0; i < EMBRYOS.length; i++) {
      const p = embryoPosition(i, 37.5);
      expect(Math.hypot(p.x, p.z)).toBeCloseTo(EMBRYOS[i].radius, 6);
      expect(embryoPosition(i, 38.5)).not.toEqual(p);
    }
  });
});
