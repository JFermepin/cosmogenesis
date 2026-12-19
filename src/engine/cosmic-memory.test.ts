import {
  COSMIC_MEMORY_FACTOR,
  ERAS,
  ERA_IDS,
  GENERATORS_BY_ERA,
  type EraId,
  type GeneratorId,
} from './content';
import { igniteBigBang } from './actions';
import { D } from './decimal';
import { cosmicMemory, generatorMultiplier, productionPerSecond } from './formulas';
import { bigCrunch } from './prestige';
import { makeState } from './testing';

const firstOf = (era: EraId): GeneratorId => GENERATORS_BY_ERA[era][0];
const withFurthest = (era: EraId, furthestEra: number) =>
  makeState({ era, generators: { [firstOf(era)]: 1 }, prestige: { furthestEra } });

describe('cosmic memory', () => {
  it('does nothing in the first universe', () => {
    for (const era of ERA_IDS) {
      const s = withFurthest(era, 0);
      expect(cosmicMemory(s, era)).toBe(1);
      expect(generatorMultiplier(s, firstOf(era)).eq(1)).toBe(true);
    }
  });

  it('multiplies the eras before the furthest one, and leaves that one and the next alone', () => {
    const furthest = ERAS.galactic.order;
    for (const era of ERA_IDS) {
      const passed = ERAS[era].order < furthest;
      const expected = passed ? COSMIC_MEMORY_FACTOR : 1;
      expect(cosmicMemory(withFurthest('livingEarth', furthest), era)).toBe(expected);
    }
  });

  it('applies to what the generators produce', () => {
    const id = firstOf('quantum');
    const rate = (furthestEra: number) =>
      productionPerSecond(withFurthest('quantum', furthestEra), id);
    expect(rate(ERAS.stellar.order).eq(rate(0).mul(COSMIC_MEMORY_FACTOR))).toBe(true);
  });

  it('a Big Crunch records the furthest era open, and a shorter universe does not lower it', () => {
    const far = bigCrunch(
      makeState({ era: 'solar', starsProduced: 1e6, generators: { dwarfGalaxy: 1 } }),
    );
    expect(far.prestige.furthestEra).toBe(ERAS.solar.order);
    const again = {
      ...igniteBigBang(far),
      generators: { ...far.generators, dwarfGalaxy: D(1) },
      stats: { ...far.stats, starsProduced: D(1e6) },
    };
    const short = bigCrunch(again);
    expect(short).not.toBe(again);
    expect(short.prestige.furthestEra).toBe(ERAS.solar.order);
  });

  it('does not change in the middle of a universe, however far it gets', () => {
    expect(makeState({ era: 'livingEarth' }).prestige.furthestEra).toBe(0);
  });
});
