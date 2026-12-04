import {
  generatorCost,
  generatorMultiplier,
  productionPerSecond,
  resourceRatePerSecond,
  tapValue,
} from './formulas';
import { D, isValidDecimal } from './decimal';
import { makeState } from './testing';

describe('generatorCost', () => {
  it('is base * growth^owned', () => {
    expect(generatorCost(makeState(), 'fluctuation').toNumber()).toBeCloseTo(10);
    expect(
      generatorCost(makeState({ generators: { fluctuation: 2 } }), 'fluctuation').toNumber(),
    ).toBeCloseTo(13.225);
    expect(generatorCost(makeState(), 'quarkField').toNumber()).toBeCloseTo(100);
  });
});

describe('generatorCost robustness', () => {
  it('cost grows strictly and stays finite for large counts', () => {
    const at = (n: number) =>
      generatorCost(makeState({ generators: { fluctuation: n } }), 'fluctuation');
    expect(isValidDecimal(at(1000))).toBe(true);
    expect(at(1000).gt(at(999))).toBe(true);
  });

  it('generatorCost has no pow noise', () => {
    expect(
      generatorCost(makeState({ generators: { fluctuation: 2 } }), 'fluctuation').eq(D(13.225)),
    ).toBe(true);
  });
});

describe('generatorMultiplier', () => {
  it('applies era multipliers to every generator of that era only', () => {
    const s = makeState({ upgrades: ['cosmicCooling'] });
    expect(generatorMultiplier(s, 'protonCapture').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'recombination').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'fluctuation').toNumber()).toBe(1);
  });

  it('stacks generator and era multipliers', () => {
    const s = makeState({ upgrades: ['deuteriumBottleneck', 'cosmicCooling'] });
    expect(generatorMultiplier(s, 'protonCapture').toNumber()).toBe(4);
  });

  it('is 1 without upgrades', () => {
    expect(generatorMultiplier(makeState(), 'fluctuation').toNumber()).toBe(1);
  });

  it('applies only the upgrades that target the generator', () => {
    const s = makeState({ upgrades: ['strongerFluctuations'] });
    expect(generatorMultiplier(s, 'fluctuation').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'quarkField').toNumber()).toBe(1);
  });

  it('metallicity doubles every stellar generator', () => {
    const s = makeState({ upgrades: ['metallicity', 'hoyleResonance'] });
    expect(generatorMultiplier(s, 'gasCloud').toNumber()).toBe(2);
    expect(generatorMultiplier(s, 'tripleAlpha').toNumber()).toBe(6);
    expect(generatorMultiplier(s, 'recombination').toNumber()).toBe(1);
  });
});

describe('productionPerSecond', () => {
  it('is owned * perSecond * multiplier', () => {
    expect(
      productionPerSecond(makeState({ generators: { fluctuation: 3 } }), 'fluctuation').toNumber(),
    ).toBeCloseTo(3);
    expect(
      productionPerSecond(
        makeState({ generators: { fluctuation: 3 }, upgrades: ['strongerFluctuations'] }),
        'fluctuation',
      ).toNumber(),
    ).toBeCloseTo(6);
    expect(
      productionPerSecond(makeState({ generators: { quarkField: 4 } }), 'quarkField').toNumber(),
    ).toBeCloseTo(2);
  });
});

describe('resourceRatePerSecond', () => {
  it('sums every generator producing the resource', () => {
    const s = makeState({ generators: { fluctuation: 2, confinement: 5 } });
    expect(resourceRatePerSecond(s, 'energy').toNumber()).toBeCloseTo(2);
    expect(resourceRatePerSecond(s, 'hadron').toNumber()).toBeCloseTo(1);
    expect(resourceRatePerSecond(s, 'quark').toNumber()).toBe(0);
  });
});

describe('resourceRatePerSecond with upgrades', () => {
  it('resourceRatePerSecond includes upgrade multipliers', () => {
    const s = makeState({ generators: { fluctuation: 3 }, upgrades: ['strongerFluctuations'] });
    expect(resourceRatePerSecond(s, 'energy').toNumber()).toBeCloseTo(6);
  });
});

describe('tapValue', () => {
  it('is TAP_BASE times tap multipliers', () => {
    expect(tapValue(makeState()).toNumber()).toBe(1);
    expect(tapValue(makeState({ upgrades: ['vacuumResonance'] })).toNumber()).toBe(3);
  });
});
