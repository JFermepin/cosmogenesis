import { DEEP_SKSL, EMB_SKSL } from './cosmos/deep-shader';
import { LAYER_TIME_PERIOD } from './cosmos/scene-uniforms';
import {
  EARTH_EMBRYO,
  EMBRYOS,
  embryoAngle,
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

describe('embryo orbits in the deep shader', () => {
  // Evalúa una expansión de SkSL (`fi < 0.5 ? a : (fi < 1.5 ? b : c)`) con `fi` = 0, 1, 2.
  const at = (expr: string, i: number): number =>
    new Function('fi', `return ${expr};`)(i) as number;

  it('wraps every per-embryo expansion in parentheses (ternary binds looser than +)', () => {
    for (const expr of Object.values(EMB_SKSL)) {
      expect(expr.startsWith('(')).toBe(true);
      expect(expr.endsWith(')')).toBe(true);
    }
  });

  it('computes the same angle as embryoAngle for each embryo, as the shader line does', () => {
    const line = `float ea = ${EMB_SKSL.phase} + tw(${EMB_SKSL.turns});`;
    expect(DEEP_SKSL).toContain(line);
    const tw = (m: number, time: number) => (time * 2 * Math.PI * m) / LAYER_TIME_PERIOD;
    for (let i = 0; i < EMBRYOS.length; i++) {
      expect(at(EMB_SKSL.radius, i)).toBeCloseTo(EMBRYOS[i].radius, 3);
      expect(at(EMB_SKSL.size, i)).toBeCloseTo(EMBRYOS[i].size, 3);
      for (const time of [0, 13.7, 700]) {
        // `ea = phase + tw(turns)` con la precedencia de SkSL (idéntica a la de JS).
        const ea = at(`${EMB_SKSL.phase} + ${tw(0, 0)}`, i) + tw(at(EMB_SKSL.turns, i), time);
        expect(ea).toBeCloseTo(embryoAngle(i, time), 3);
      }
    }
  });
});
