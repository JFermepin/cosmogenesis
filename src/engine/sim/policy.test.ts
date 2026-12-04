import { D } from '../decimal';
import { CONSTANTS, GENERATOR_IDS, PERMANENT_UPGRADES, PERMANENT_UPGRADE_IDS } from '../content';
import { canBuyGenerator } from '../actions';
import { constantLevels } from '../state';
import { makeState } from '../testing';
import { buyEverything, playStep, spendPrestige } from './policy';

describe('buyEverything', () => {
  it('buys until nothing else is affordable', () => {
    const s = buyEverything(makeState({ resources: { energy: 1000 } }));
    expect(s.generators.fluctuation.gt(0)).toBe(true);
    expect(GENERATOR_IDS.some((id) => canBuyGenerator(s, id))).toBe(false);
  });

  it('returns the same state when nothing is affordable', () => {
    const s = makeState();
    expect(buyEverything(s)).toBe(s);
  });
});

describe('playStep', () => {
  it('taps while automatic energy is low, then advances time', () => {
    const s = playStep(makeState(), 5);
    expect(s.stats.playTimeSeconds).toBe(5);
    expect(s.resources.energy.gt(0) || s.generators.fluctuation.gt(0)).toBe(true);
  });
});

describe('spendPrestige', () => {
  const cheapest = PERMANENT_UPGRADE_IDS.reduce((a, b) =>
    D(PERMANENT_UPGRADES[b].cost).lt(PERMANENT_UPGRADES[a].cost) ? b : a,
  );

  it('buys the cheapest permanent upgrade first', () => {
    const s = makeState({
      prestige: { singularities: D(PERMANENT_UPGRADES[cheapest].cost) },
    });
    expect(spendPrestige(s, {}).prestige.permanentUpgrades).toEqual([cheapest]);
  });

  it('buys everything it can with plenty of singularities', () => {
    const s = makeState({ prestige: { singularities: D(1e12) } });
    expect([...spendPrestige(s, {}).prestige.permanentUpgrades].sort()).toEqual(
      [...PERMANENT_UPGRADE_IDS].sort(),
    );
  });

  it('unlocks only the constants the profile needs, in order, and sets them as pending', () => {
    const s = makeState({ prestige: { singularities: D(1e12) } });
    const next = spendPrestige(s, { fineStructure: 2 });
    expect(next.prestige.unlockedConstants).toEqual(['gravity', 'fineStructure']);
    expect(next.prestige.constants.pending).toEqual(constantLevels({ fineStructure: 2 }));
    expect(next.prestige.constants.active).toEqual(constantLevels());
  });

  it('does not unlock constants for the base profile', () => {
    const s = makeState({
      prestige: { singularities: D(CONSTANTS.darkEnergy.unlockCost).mul(100) },
    });
    expect(spendPrestige(s, {}).prestige.unlockedConstants).toEqual([]);
  });
});
