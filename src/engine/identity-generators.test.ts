/** Mejoras con identidad (frente 2) sobre los generadores: sinergias, puentes y crecimiento del costo. */
import { buyGeneratorMany } from './actions';
import { GENERATORS, type UpgradeId } from './content';
import { D } from './decimal';
import {
  bulkCost,
  generatorCost,
  generatorGrowth,
  generatorMultiplier,
  maxAffordable,
  synergyMultiplier,
} from './formulas';
import { effectOf, makeState } from './testing';

describe('generatorSynergy', () => {
  it.each(['materialization', 'reactionNetwork', 'shockWaves', 'baryonAsymmetry', 'reionization'])(
    '%s multiplies its target by 1 + perUnit × units of its source',
    (name) => {
      const id = name as UpgradeId;
      const effect = effectOf(id, 'generatorSynergy');
      for (const units of [0, 1, 300]) {
        const generators = { [effect.source]: units };
        const without = makeState({ generators });
        const bought = makeState({ generators, upgrades: [id] });
        const expected = 1 + effect.perUnit * units;
        expect(synergyMultiplier(bought, effect).toNumber()).toBeCloseTo(expected, 9);
        expect(
          generatorMultiplier(bought, effect.target)
            .div(generatorMultiplier(without, effect.target))
            .toNumber(),
        ).toBeCloseTo(expected, 9);
        // La fuente no gana nada.
        expect(generatorMultiplier(bought, effect.source)).toEqual(
          generatorMultiplier(without, effect.source),
        );
      }
    },
  );

  it('the bridges cross eras', () => {
    for (const id of ['baryonAsymmetry', 'reionization'] as const) {
      const effect = effectOf(id, 'generatorSynergy');
      expect(GENERATORS[effect.source].era).not.toBe(GENERATORS[effect.target].era);
    }
  });
});

describe('generatorCostGrowth', () => {
  const effect = effectOf('cosmicInflation', 'generatorCostGrowth');
  const owned = { generators: { fluctuation: 30 }, resources: { energy: 1e6 } };
  const before = makeState(owned);
  const after = makeState({ ...owned, upgrades: ['cosmicInflation'] });

  it('replaces the growth of that generator only, and lowers its current cost', () => {
    expect(generatorGrowth(before, 'fluctuation').eq(GENERATORS.fluctuation.cost.growth)).toBe(
      true,
    );
    expect(generatorGrowth(after, 'fluctuation').eq(effect.growth)).toBe(true);
    expect(generatorCost(after, 'fluctuation').lt(generatorCost(before, 'fluctuation'))).toBe(true);
    expect(generatorCost(after, 'quarkField')).toEqual(generatorCost(before, 'quarkField'));
  });

  it('unit cost, bulk cost and max affordable agree', () => {
    let sum = D(0);
    for (let i = 0; i < 10; i++) {
      sum = sum.add(
        generatorCost(
          makeState({ generators: { fluctuation: 30 + i }, upgrades: ['cosmicInflation'] }),
          'fluctuation',
        ),
      );
    }
    expect(bulkCost(after, 'fluctuation', 10).div(sum).toNumber()).toBeCloseTo(1, 6);
    const max = maxAffordable(after, 'fluctuation');
    expect(max).toBeGreaterThan(maxAffordable(before, 'fluctuation'));
    expect(bulkCost(after, 'fluctuation', max).lte(after.resources.energy)).toBe(true);
    expect(bulkCost(after, 'fluctuation', max + 1).gt(after.resources.energy)).toBe(true);
    const bought = buyGeneratorMany(after, 'fluctuation', max);
    expect(bought.generators.fluctuation.toNumber()).toBe(30 + max);
  });
});
