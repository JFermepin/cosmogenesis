import { D, type DecimalSource } from '../decimal';
import {
  CONSTANTS,
  GENERATOR_IDS,
  PERMANENT_UPGRADES,
  PERMANENT_UPGRADE_IDS,
  PROJECTS,
  PROJECT_IDS,
  UPGRADE_IDS,
  type ResourceId,
} from '../content';
import { canBuyGenerator, canBuyProject, canBuyUpgrade } from '../actions';
import { tapGains } from '../formulas';
import { constantLevels } from '../state';
import { eraResources, makeState } from '../testing';
import {
  TAPS_PER_SECOND,
  buyEverything,
  catchesEveryPhenomenon,
  catchesPhenomenon,
  describeStuck,
  playStep,
  prestigeLeftToBuy,
  spendPrestige,
  tapIsWorthIt,
} from './policy';

describe('buyEverything', () => {
  it('buys until nothing else is affordable', () => {
    const s = buyEverything(makeState({ resources: { energy: 4000 } }));
    expect(s.generators.fluctuation.gt(0)).toBe(true);
    expect(GENERATOR_IDS.some((id) => canBuyGenerator(s, id))).toBe(false);
  });

  it('returns the same state when nothing is affordable', () => {
    const s = makeState();
    expect(buyEverything(s)).toBe(s);
  });

  it('cannot buy the rocky planet without the protoplanetary disk, however rich', () => {
    const resources: Partial<Record<ResourceId, DecimalSource>> = { ...eraResources('planet') };
    const { resource, amount } = PROJECTS.rockyPlanet.cost;
    resources[resource] = D(amount).mul(1e6);
    const s = buyEverything(makeState({ resources }));
    expect(s.unlocked.eras).toContain('planet');
    expect(s.unlocked.projects).not.toContain('rockyPlanet');
    expect(s.projects).toEqual([]);
  });

  it('buys available upgrades and projects', () => {
    const resources: Partial<Record<ResourceId, DecimalSource>> = { ...eraResources('planet') };
    const { resource, amount } = PROJECTS.rockyPlanet.cost;
    // El doble: las mejoras se compran antes que el proyecto y también gastan ese recurso.
    resources[resource] = D(resources[resource] ?? 0).max(D(amount).mul(2));
    resources.energy = D(resources.energy ?? 0).max(1e4);
    const s = buyEverything(
      makeState({
        resources,
        generators: { fluctuation: 5 },
        prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
      }),
    );
    expect(s.upgrades).toContain('strongerFluctuations');
    expect(s.projects).toEqual(['rockyPlanet']);
    expect(UPGRADE_IDS.some((id) => canBuyUpgrade(s, id))).toBe(false);
    expect(PROJECT_IDS.some((id) => canBuyProject(s, id))).toBe(false);
  });
});

describe('playStep', () => {
  it('taps while time advances', () => {
    const s = playStep(makeState(), 5);
    expect(s.stats.playTimeSeconds).toBe(5);
    expect(s.resources.energy.gt(0) || s.generators.fluctuation.gt(0)).toBe(true);
  });

  it('taps exactly TAPS_PER_SECOND times per second', () => {
    const s = makeState();
    const next = playStep(s, 1);
    const [gain] = tapGains(s);
    expect(next.resources.energy.eq(gain.amount.mul(TAPS_PER_SECOND))).toBe(true);
  });

  it('rejects a dt that does not give a whole number of taps', () => {
    expect(() => playStep(makeState(), 0.3)).toThrow();
  });

  it('rejects a dt that is not positive', () => {
    expect(() => playStep(makeState(), 0)).toThrow();
    expect(() => playStep(makeState(), -1)).toThrow();
    expect(() => playStep(makeState(), NaN)).toThrow();
  });

  it('stops tapping once the tap is worth little next to the production', () => {
    const s = makeState({ generators: { fluctuation: 1e6 } });
    expect(tapIsWorthIt(s)).toBe(false);
    expect(tapIsWorthIt(makeState())).toBe(true);
  });

  it('catches every other phenomenon, deterministically', () => {
    const s = makeState();
    const shown = (seen: number) => ({
      ...s,
      stats: {
        ...s.stats,
        phenomenon: { era: 'quantum' as const, appearedAt: 0 },
        phenomenaSeen: seen,
      },
    });
    expect(catchesPhenomenon(shown(1))).toBe(true);
    expect(catchesPhenomenon(shown(2))).toBe(false);
    expect(catchesPhenomenon(s)).toBe(false);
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

  it('buys the protoplanetary disk once it can afford it', () => {
    const s = makeState({ prestige: { singularities: D(1e12) } });
    expect(spendPrestige(s, {}).prestige.permanentUpgrades).toContain('protoplanetaryDisk');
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

  it('leaves pending at 0 when it cannot afford the constant the profile needs', () => {
    const s = makeState();
    const next = spendPrestige(s, { gravity: 2 });
    expect(next.prestige.unlockedConstants).toEqual([]);
    expect(next.prestige.constants.pending).toEqual(constantLevels());
  });
});

describe('prestigeLeftToBuy', () => {
  it('is true while some permanent upgrade is missing', () => {
    expect(prestigeLeftToBuy(makeState(), {})).toBe(true);
  });

  it('is false for the base profile once every permanent upgrade is owned', () => {
    const s = makeState({ prestige: { permanentUpgrades: [...PERMANENT_UPGRADE_IDS] } });
    expect(prestigeLeftToBuy(s, {})).toBe(false);
  });

  it('is true while a constant the profile needs is still locked', () => {
    const s = makeState({
      prestige: { permanentUpgrades: [...PERMANENT_UPGRADE_IDS], unlockedConstants: ['gravity'] },
    });
    expect(prestigeLeftToBuy(s, { gravity: 1 })).toBe(false);
    expect(prestigeLeftToBuy(s, { fineStructure: 1 })).toBe(true);
  });
});

describe('describeStuck', () => {
  it('reports generators, purchases, time and prestige', () => {
    const s = {
      ...makeState({
        generators: { fluctuation: 3 },
        upgrades: ['strongerFluctuations'],
        prestige: { crunches: 2, singularities: D(7) },
      }),
    };
    const text = describeStuck({ ...s, stats: { ...s.stats, playTimeSeconds: 42 } }, 9);
    expect(text).toContain('stuck after 9 steps');
    expect(text).toContain('fluctuation=3');
    expect(text).toContain('strongerFluctuations');
    expect(text).toContain('playTime=42s');
    expect(text).toContain('crunches=2');
    expect(text).toContain('singularities=7');
  });
});

describe('playStep and phenomena', () => {
  it('catches the first phenomenon and lets the second one expire', () => {
    let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    let firstCaught = false;
    let secondSeen = false;
    for (let i = 0; i < 600 && !(secondSeen && s.stats.phenomenon === null); i++) {
      s = playStep(s, 1);
      if (s.stats.phenomenaSeen === 1 && !firstCaught) {
        // Cazado en el mismo paso en que apareció.
        firstCaught = true;
        expect(s.stats.phenomenon).toBeNull();
        expect(s.prestige.phenomenaCaught.quantum).toBe(1);
      }
      if (s.stats.phenomenaSeen === 2) secondSeen = true;
    }
    expect(firstCaught).toBe(true);
    expect(secondSeen).toBe(true);
    // El segundo se fue sin cazarse.
    expect(s.stats.phenomenon).toBeNull();
    expect(s.prestige.phenomenaCaught.quantum).toBe(1);
  });

  it('catches every phenomenon with the catch-all policy', () => {
    let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    for (let i = 0; i < 400; i++) s = playStep(s, 1, catchesEveryPhenomenon);
    expect(s.prestige.phenomenaCaught.quantum).toBe(s.stats.phenomenaSeen);
    expect(s.stats.phenomenaSeen).toBeGreaterThan(2);
  });
});
