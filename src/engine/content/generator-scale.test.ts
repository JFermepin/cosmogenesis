import { GENERATOR_SCALE, GENERATOR_THRESHOLDS } from './balance';
import { GENERATORS } from './generators';
import { GENERATOR_IDS } from './ids';
import { UPGRADES } from './upgrades';

/** Diseño base de los umbrales, a escala 1. */
const BASE_THRESHOLDS = [10, 25, 50, 100];

describe('generator scale', () => {
  it('scales the thresholds with the generators', () => {
    expect([...GENERATOR_THRESHOLDS]).toEqual(BASE_THRESHOLDS.map((n) => n * GENERATOR_SCALE));
  });

  it('every generator costs and produces less than at scale 1, and its cost grows slower', () => {
    for (const id of GENERATOR_IDS) {
      const { cost, produces } = GENERATORS[id];
      expect(Number(produces.perSecond)).toBeLessThanOrEqual(1 / GENERATOR_SCALE);
      expect(Number(cost.growth)).toBeGreaterThan(1);
      expect(Number(cost.growth)).toBeLessThan(1.1);
    }
  });

  it('upgrades that unlock by generator count use the scaled count', () => {
    expect(UPGRADES.strongerFluctuations.unlock).toEqual({
      type: 'generatorAtLeast',
      generator: 'fluctuation',
      count: 5 * GENERATOR_SCALE,
    });
  });
});
