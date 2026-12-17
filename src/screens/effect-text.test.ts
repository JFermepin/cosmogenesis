import {
  GENERATORS,
  PERMANENT_UPGRADES,
  PHENOMENON_ECHO,
  UPGRADES,
  D,
  type Decimal,
} from '@/engine';
import { formatNumber } from '@/utils/format-number';
import { effectText } from './effect-text';

const plain = (value: Decimal) => String(value.toNumber());

describe('effectText', () => {
  it('uses the factor of an upgrade', () => {
    const effect = UPGRADES.strongerFluctuations.effect;
    if (!('factor' in effect)) throw new Error('expected a factor effect');
    expect(effectText(effect, plain).value).toBe(plain(D(effect.factor)));
  });

  it('uses the starting amount of cosmic inheritance', () => {
    const effect = PERMANENT_UPGRADES.cosmicInheritance.effect;
    if (effect.type !== 'startingGenerators') throw new Error('expected starting generators');
    expect(effectText(effect, plain).value).toBe(plain(D(effect.count)));
  });

  it('shows the singularity bonus as a percentage', () => {
    const effect = PERMANENT_UPGRADES.singularityResonance.effect;
    if (effect.type !== 'singularityMultiplier') throw new Error('expected singularity effect');
    expect(Number(effectText(effect, plain).value)).toBeCloseTo(
      D(effect.factor).sub(1).mul(100).toNumber(),
      6,
    );
  });

  it('has no number for an effect that only unlocks something', () => {
    expect(effectText(PERMANENT_UPGRADES.protoplanetaryDisk.effect, plain).value).toBe('');
  });

  it('shows no floating point noise with the real formatter', () => {
    // 1,15 − 1 da 0,1499999… en coma flotante: tiene que verse "15".
    const effect = { type: 'singularityMultiplier', factor: 1.15 } as const;
    expect(effectText(effect, (v) => formatNumber(v, ',')).value).toBe('15');
    // Y el ahorro de un arquetipo (1 − 0,7) · 100 = 30,000000000000004 se ve "30".
    expect(formatNumber(D(1).sub(0.7).mul(100), ',')).toBe('30');
  });
});

describe('effectText for the upgrades with identity', () => {
  it('shows synergies and traces as a percentage, with the cap of the traces', () => {
    const synergy = UPGRADES.shockWaves.effect;
    if (synergy.type !== 'generatorSynergy') throw new Error('content changed');
    expect(effectText(synergy, plain)).toEqual({ value: plain(D(synergy.perUnit).mul(100)) });
    const trace = UPGRADES.primordialLithium.effect;
    if (trace.type !== 'phenomenonTrace') throw new Error('content changed');
    expect(effectText(trace, plain)).toEqual({
      value: plain(D(trace.perCatch).mul(100)),
      limit: plain(D(trace.perCatch).mul(trace.maxCatches).mul(100)),
    });
  });

  it('shows the new cost growth next to the one it replaces', () => {
    const effect = UPGRADES.cosmicInflation.effect;
    if (effect.type !== 'generatorCostGrowth') throw new Error('content changed');
    expect(effectText(effect, plain)).toEqual({
      value: plain(D(effect.growth)),
      base: plain(D(GENERATORS[effect.generator].cost.growth)),
    });
  });

  it('shows what an echo pays, and the factor and length of a surge', () => {
    expect(effectText(UPGRADES.foamCascade.effect, plain)).toEqual({
      value: String(PHENOMENON_ECHO.rewardSeconds),
    });
    const surge = UPGRADES.starburst.effect;
    if (surge.type !== 'phenomenonSurge') throw new Error('content changed');
    expect(effectText(surge, plain)).toEqual({
      value: String(surge.factor),
      seconds: String(surge.seconds),
    });
  });
});

describe('effectText for the mechanics of the new eras', () => {
  it('shows the bonus of a merge as a percentage', () => {
    expect(effectText(UPGRADES.galacticCannibalism.effect, plain)).toEqual({ value: '50' });
  });

  it('shows both sides of the orbit', () => {
    expect(effectText(UPGRADES.jupiterMigration.effect, plain)).toEqual({
      value: '2',
      base: '0.75',
    });
  });

  it('shows what a full release pays, and the ceiling and boost of the self-copy', () => {
    expect(effectText(UPGRADES.plateTectonics.effect, plain)).toEqual({ value: '60' });
    expect(effectText(UPGRADES.selfCopy.effect, plain)).toEqual({ value: '3', seconds: '60' });
  });

  it('has no number for the upgrade that opens an era', () => {
    expect(effectText(PERMANENT_UPGRADES.protoplanetaryDisk.effect, plain)).toEqual({ value: '' });
  });
});

describe('effectText for the ladder', () => {
  it('shows the factor of the tap and heat steps', () => {
    expect(effectText(UPGRADES.vacuumResonance.effect, plain)).toEqual({ value: '3' });
    expect(effectText(UPGRADES.glowingVacuum.effect, plain)).toEqual({ value: '3' });
  });

  it('has no number for phenomena, autobuy and the red-hot burst', () => {
    for (const id of ['quantumFoamBursts', 'selfSustainingVacuum', 'redHot'] as const) {
      expect(effectText(UPGRADES[id].effect, plain)).toEqual({ value: '' });
    }
  });
});
