import { PERMANENT_UPGRADES, UPGRADES, D, type Decimal } from '@/engine';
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
});
