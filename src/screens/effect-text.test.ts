import { PERMANENT_UPGRADES, UPGRADES, D, type Decimal } from '@/engine';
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
