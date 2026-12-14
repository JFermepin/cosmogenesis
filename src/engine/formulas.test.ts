import {
  constantEffects,
  constantFactor,
  eraTapMultiplier,
  generatorCost,
  generatorMultiplier,
  heatCap,
  heatTapMultiplier,
  levelFactor,
  nextThreshold,
  offlineEfficiency,
  permanentFactor,
  permanentGeneratorMultiplier,
  productionPerSecond,
  resourceRatePerSecond,
  tapValue,
  thresholdMultiplier,
} from './formulas';
import {
  CONSTANTS,
  CONSTANT_IDS,
  GENERATORS,
  GENERATOR_IDS,
  GENERATOR_THRESHOLDS,
  OFFLINE_EFFICIENCY_BASE,
  PERMANENT_UPGRADES,
  TIERED_UPGRADES,
  UPGRADES,
  type ConstantId,
  type GeneratorId,
  type PermanentUpgradeId,
  type UpgradeId,
} from './content';
import { D, isValidDecimal } from './decimal';
import { constantLevels } from './state';
import { makeState } from './testing';

describe('generatorCost', () => {
  it('is base * growth^owned', () => {
    expect(generatorCost(makeState(), 'fluctuation').toNumber()).toBeCloseTo(40);
    expect(
      generatorCost(makeState({ generators: { fluctuation: 2 } }), 'fluctuation').toNumber(),
    ).toBeCloseTo(52.9);
    expect(generatorCost(makeState(), 'quarkField').toNumber()).toBeCloseTo(400);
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
      generatorCost(makeState({ generators: { fluctuation: 2 } }), 'fluctuation').eq(D(52.9)),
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
  it('is the global tap factor: 1 without permanents or archetype; the ladder does not count', () => {
    expect(tapValue(makeState()).toNumber()).toBe(1);
    expect(tapValue(makeState({ upgrades: ['vacuumResonance'] })).toNumber()).toBe(1);
  });
});

/** El `factor` de una mejora de la escalera (falla si no tiene). */
const ladderFactor = (id: UpgradeId) => {
  const effect = UPGRADES[id].effect;
  if (!('factor' in effect)) throw new Error(`${id} has no factor`);
  return D(effect.factor);
};

describe('ladder tap formulas', () => {
  it('eraTapMultiplier multiplies only the era of the upgrade', () => {
    const s = makeState({ era: 'nucleosynthesis', upgrades: ['vacuumResonance'] });
    expect(eraTapMultiplier(s, 'quantum').eq(ladderFactor('vacuumResonance'))).toBe(true);
    expect(eraTapMultiplier(s, 'nucleosynthesis').eq(1)).toBe(true);
  });

  it('heatCap is the step-2 factor of the era times the forge value', () => {
    expect(heatCap(makeState(), 'quantum').eq(1)).toBe(true);
    const glowing = makeState({ upgrades: ['vacuumResonance', 'glowingVacuum'] });
    expect(heatCap(glowing, 'quantum').eq(ladderFactor('glowingVacuum'))).toBe(true);
    expect(heatCap(glowing, 'nucleosynthesis').eq(1)).toBe(true);
    const forged = makeState({
      upgrades: ['vacuumResonance', 'glowingVacuum'],
      prestige: { tieredLevels: { stellarForge: 1 } },
    });
    const forge = D(TIERED_UPGRADES.stellarForge.tiers[0].value);
    expect(heatCap(forged, 'quantum').eq(ladderFactor('glowingVacuum').mul(forge))).toBe(true);
    expect(heatCap(forged, 'stellar').eq(forge)).toBe(true);
  });

  it('heatTapMultiplier goes from 1 to the cap of its era', () => {
    const glowing = makeState({ upgrades: ['vacuumResonance', 'glowingVacuum'] });
    expect(heatTapMultiplier(glowing, 0, 'quantum').eq(1)).toBe(true);
    expect(heatTapMultiplier(glowing, 1, 'quantum').eq(heatCap(glowing, 'quantum'))).toBe(true);
    expect(heatTapMultiplier(glowing, 1, 'stellar').eq(1)).toBe(true);
  });
});

const withActive = (levels: Partial<Record<ConstantId, number>>) =>
  makeState({
    prestige: { constants: { active: constantLevels(levels), pending: constantLevels() } },
  });

/** perLevel del efecto `generatorRate` de una constante sobre un generador, leído del contenido. */
const ratePerLevel = (id: ConstantId, generator: GeneratorId): number => {
  const effect = CONSTANTS[id].effects.find(
    (e) => e.type === 'generatorRate' && e.generators.includes(generator),
  );
  if (!effect) throw new Error(`${id} has no rate effect on ${generator}`);
  return effect.perLevel;
};

describe('levelFactor', () => {
  it('is perLevel^level, exactly 1 at level 0 and without pow noise', () => {
    expect(levelFactor(1.25, 0).eq(1)).toBe(true);
    expect(levelFactor(1.25, 3).toNumber()).toBe(1.953125);
    expect(levelFactor(2, -3).toNumber()).toBe(0.125);
  });
});

describe('constants', () => {
  const cases = CONSTANT_IDS.flatMap((id) => [-3, 0, 3].map((level) => [id, level] as const));

  it.each(cases)('%s at level %i applies perLevel^level to each effect', (id, level) => {
    const s = withActive({ [id]: level });
    const base = makeState();
    for (const e of CONSTANTS[id].effects) {
      const expected = e.perLevel ** level;
      if (e.type === 'offlineEfficiency') {
        expect(offlineEfficiency(s).toNumber()).toBeCloseTo(
          Number(OFFLINE_EFFICIENCY_BASE) * expected,
          10,
        );
        continue;
      }
      for (const g of e.generators) {
        const value =
          e.type === 'generatorRate'
            ? generatorMultiplier(s, g)
            : generatorCost(s, g).div(generatorCost(base, g));
        expect(value.toNumber()).toBeCloseTo(expected, 10);
      }
    }
  });

  it('only touches the generators its effects name', () => {
    const s = withActive({ gravity: 3 });
    const touched = new Set(
      CONSTANTS.gravity.effects.flatMap((e) =>
        e.type === 'offlineEfficiency' ? [] : e.generators,
      ),
    );
    for (const g of GENERATOR_IDS.filter((id) => !touched.has(id))) {
      expect(constantFactor(s, g, 'generatorRate').eq(1)).toBe(true);
    }
  });

  it('gravity +3 speeds up star formation and slows down fusion', () => {
    const s = withActive({ gravity: 3 });
    expect(generatorMultiplier(s, 'stellarCollapse').gt(1)).toBe(true);
    expect(generatorMultiplier(s, 'tripleAlpha').lt(1)).toBe(true);
  });

  it('fine structure +3 makes recombination more expensive', () => {
    const s = withActive({ fineStructure: 3 });
    expect(generatorCost(s, 'recombination').gt(generatorCost(makeState(), 'recombination'))).toBe(
      true,
    );
  });

  it('pending levels do not affect the current universe', () => {
    const s = makeState({
      prestige: {
        constants: { active: constantLevels(), pending: constantLevels({ gravity: 3 }) },
      },
    });
    expect(generatorMultiplier(s, 'stellarCollapse').eq(1)).toBe(true);

    const pendingCost = makeState({
      prestige: {
        constants: { active: constantLevels(), pending: constantLevels({ fineStructure: 3 }) },
      },
    });
    expect(
      generatorCost(pendingCost, 'recombination').eq(generatorCost(makeState(), 'recombination')),
    ).toBe(true);

    const pendingOffline = makeState({
      prestige: {
        constants: { active: constantLevels(), pending: constantLevels({ darkEnergy: 3 }) },
      },
    });
    expect(offlineEfficiency(pendingOffline).toNumber()).toBe(0.5);
  });

  it('two constants on the same generator multiply their factors', () => {
    const s = withActive({ gravity: 3, fineStructure: 3 });
    const expected =
      ratePerLevel('gravity', 'tripleAlpha') ** 3 *
      ratePerLevel('fineStructure', 'tripleAlpha') ** 3;
    expect(generatorMultiplier(s, 'tripleAlpha').toNumber()).toBeCloseTo(expected, 10);
  });

  it('offline efficiency is the base without dark energy', () => {
    expect(offlineEfficiency(makeState()).toNumber()).toBe(0.5);
  });
});

describe('offline efficiency values', () => {
  const withDarkEnergy = (level: number) =>
    makeState({
      prestige: {
        unlockedConstants: ['gravity', 'fineStructure', 'darkEnergy'],
        constants: {
          active: constantLevels({ darkEnergy: level }),
          pending: constantLevels({ darkEnergy: level }),
        },
      },
    });

  it('is 0.5 without dark energy', () => {
    expect(offlineEfficiency(withDarkEnergy(0)).toNumber()).toBe(0.5);
  });

  it('never exceeds active play: Λ+3 ≈ 0.98, Λ−3 ≈ 0.26', () => {
    expect(offlineEfficiency(withDarkEnergy(3)).toNumber()).toBeCloseTo(0.9765625, 10);
    expect(offlineEfficiency(withDarkEnergy(-3)).toNumber()).toBeCloseTo(0.256, 10);
  });
});

describe('constantEffects', () => {
  it('lists every effect with its factor and whether it helps', () => {
    const effects = constantEffects('fineStructure', 2);
    expect(effects).toHaveLength(CONSTANTS.fineStructure.effects.length);
    const rate = effects.find((e) => e.type === 'generatorRate')!;
    const cost = effects.find((e) => e.type === 'generatorCost')!;
    expect(rate.beneficial).toBe(true);
    expect(cost.beneficial).toBe(false);
    expect(rate.neutral).toBe(false);
  });

  it('flips at negative levels and is neutral at 0', () => {
    expect(
      constantEffects('fineStructure', -2).find((e) => e.type === 'generatorCost')!.beneficial,
    ).toBe(true);
    expect(constantEffects('gravity', 0).every((e) => e.neutral && !e.beneficial)).toBe(true);
  });
});

describe('permanent upgrades', () => {
  const factorOf = (id: PermanentUpgradeId): number => {
    const effect = PERMANENT_UPGRADES[id].effect;
    if (!('factor' in effect)) throw new Error(`${id} has no factor`);
    return D(effect.factor).toNumber();
  };
  const owning = (...ids: PermanentUpgradeId[]) =>
    makeState({ prestige: { permanentUpgrades: ids } });

  it('an era multiplier affects only the generators of that era', () => {
    const s = owning('quantumFoam');
    for (const id of GENERATOR_IDS) {
      const expected = GENERATORS[id].era === 'quantum' ? factorOf('quantumFoam') : 1;
      expect(generatorMultiplier(s, id).toNumber()).toBeCloseTo(expected);
    }
  });

  it('the global multiplier affects every generator', () => {
    const s = owning('eternalInflation');
    for (const id of GENERATOR_IDS) {
      expect(generatorMultiplier(s, id).toNumber()).toBeCloseTo(factorOf('eternalInflation'));
    }
  });

  it('stacks with upgrades and constants', () => {
    const s = makeState({
      upgrades: ['metallicity'],
      prestige: {
        permanentUpgrades: ['stellarNurseries', 'eternalInflation'],
        constants: { active: constantLevels({ darkEnergy: 1 }), pending: constantLevels() },
      },
    });
    expect(generatorMultiplier(s, 'gasCloud').toNumber()).toBeCloseTo(
      2 *
        factorOf('stellarNurseries') *
        factorOf('eternalInflation') *
        ratePerLevel('darkEnergy', 'gasCloud'),
      10,
    );
  });

  it('an upgrade that only unlocks content multiplies nothing', () => {
    const s = owning('protoplanetaryDisk');
    for (const id of GENERATOR_IDS) {
      expect(permanentGeneratorMultiplier(s, id).eq(1)).toBe(true);
    }
    expect(permanentFactor(s, 'tapMultiplier').eq(1)).toBe(true);
    expect(permanentFactor(s, 'singularityMultiplier').eq(1)).toBe(true);
  });

  it('multiplies the tap', () => {
    expect(tapValue(owning('primordialEchoes')).toNumber()).toBeCloseTo(
      factorOf('primordialEchoes'),
    );
  });
});

describe('generator thresholds', () => {
  it('doubles production at each threshold reached', () => {
    const at = (n: number) =>
      thresholdMultiplier(makeState({ generators: { fluctuation: n } }), 'fluctuation');
    expect(at(9).eq(1)).toBe(true);
    expect(at(10).eq(2)).toBe(true);
    expect(at(25).eq(4)).toBe(true);
    expect(at(99).eq(8)).toBe(true);
    expect(at(100).eq(16)).toBe(true);
    expect(at(5000).eq(16)).toBe(true);
  });

  it('is part of the production rate', () => {
    const s = makeState({ generators: { fluctuation: 10 } });
    // 10 unidades × 1/s × ×2 del primer umbral (sin mejoras ni permanentes).
    expect(productionPerSecond(s, 'fluctuation').eq(20)).toBe(true);
  });

  it('reports the next threshold, or null after the last one', () => {
    const next = (n: number) =>
      nextThreshold(makeState({ generators: { fluctuation: n } }), 'fluctuation');
    expect(next(0)).toBe(10);
    expect(next(10)).toBe(25);
    expect(next(99)).toBe(100);
    expect(next(100)).toBeNull();
  });

  it('exposes the thresholds as content', () => {
    expect(GENERATOR_THRESHOLDS).toEqual([10, 25, 50, 100]);
  });
});
