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
import { constantLevels, type GameState } from '../state';
import { eraResources, gateUpgrades, makeState } from '../testing';
import {
  SIM_TAP_HEAT,
  TAPS_PER_SECOND,
  buyEverything,
  catchesEveryPhenomenon,
  catchesPhenomenon,
  describeStuck,
  playStep,
  prestigeLeftToBuy,
  spendPrestige,
  tapIsWorthIt,
  tapShareNow,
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

  it('buys available upgrades, eras and projects', () => {
    const resources: Partial<Record<ResourceId, DecimalSource>> = {
      ...eraResources('planet'),
      energy: 1e4,
      rock: D(PROJECTS.rockyPlanet.cost.amount).mul(2),
    };
    const s = buyEverything(
      makeState({
        resources,
        generators: { fluctuation: 5 },
        upgrades: gateUpgrades('planet'),
        prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
      }),
    );
    expect(s.upgrades).toContain('glowingVacuum');
    expect(s.unlocked.eras).toContain('planet');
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

  it('taps with full heat', () => {
    const s = makeState({ upgrades: ['glowingVacuum'] });
    expect(SIM_TAP_HEAT).toBe(1);
    const full = tapGains(s, SIM_TAP_HEAT)[0].amount;
    expect(full.gt(tapGains(s, 0)[0].amount)).toBe(true);
    const next = playStep(s, 1);
    expect(next.resources.energy.eq(full.mul(TAPS_PER_SECOND))).toBe(true);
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

  it('catches the odd-numbered phenomena, one by one, deterministically', () => {
    const shown = (n: number) => ({
      era: 'quantum' as const,
      appearedAt: 0,
      n,
      slot: 0,
      echo: false,
    });
    expect(catchesPhenomenon(shown(1))).toBe(true);
    expect(catchesPhenomenon(shown(2))).toBe(false);
    expect(catchesPhenomenon(shown(3))).toBe(true);
    expect(catchesEveryPhenomenon(shown(2))).toBe(true);
  });

  it('catches half of the echoes whatever the parity of their number', () => {
    const caught = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) =>
      catchesPhenomenon({ era: 'quantum', appearedAt: 0, n, slot: 0, echo: true }),
    );
    expect(caught).toEqual([2, 3, 6, 7]);
  });
});

describe('playStep and era mechanics', () => {
  it('merges as soon as there are enough dwarf galaxies', () => {
    const s = playStep(
      makeState({
        era: 'galactic',
        upgrades: ['galacticCannibalism'],
        generators: { dwarfGalaxy: 500, galaxyMerger: 1 },
      }),
      1,
    );
    expect(s.stats.merges).toBeGreaterThan(0);
  });

  it('moves the orbit outside once the ice line has 25 units, and back inside below that', () => {
    const at = (iceLine: number, orbit: 'inner' | 'outer') => {
      const s = makeState({
        era: 'solar',
        upgrades: ['jupiterMigration'],
        generators: { iceLine },
      });
      return playStep({ ...s, stats: { ...s.stats, orbit } }, 1).stats.orbit;
    };
    expect(at(25, 'inner')).toBe('outer');
    expect(at(24, 'outer')).toBe('inner');
  });

  it('releases the pressure only when it is full', () => {
    const at = (pressureSeconds: number) => {
      const s = makeState({ era: 'planet', upgrades: ['plateTectonics'] });
      return playStep({ ...s, stats: { ...s.stats, pressureSeconds } }, 1).stats.pressureSeconds;
    };
    expect(at(100)).toBeGreaterThan(100);
    expect(at(240)).toBeLessThan(10);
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

  it('buys the disk before anything cheaper', () => {
    const cost = D(PERMANENT_UPGRADES.protoplanetaryDisk.cost);
    const s = spendPrestige(makeState({ prestige: { singularities: cost } }), {});
    expect(s.prestige.permanentUpgrades).toEqual(['protoplanetaryDisk']);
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

/** Fenómenos cazados en todas las eras (el simulador compra eras mientras juega). */
const totalCaught = (s: GameState) =>
  Object.values(s.prestige.phenomenaCaught).reduce((n, c) => n + (c ?? 0), 0);

describe('playStep and phenomena', () => {
  it('catches the odd ones and lets the even ones expire', () => {
    let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    let evenSeen = false;
    for (
      let i = 0;
      i < 6000 && !(s.stats.phenomenaSeen >= 4 && s.stats.phenomena.length === 0);
      i++
    ) {
      s = playStep(s, 1);
      // Los impares se cazan en el mismo paso en que aparecen; solo los pares pueden quedar a la vista.
      for (const p of s.stats.phenomena) {
        expect(p.n % 2).toBe(0);
        evenSeen = true;
      }
    }
    expect(evenSeen).toBe(true);
    expect(s.stats.phenomenaSeen).toBeGreaterThanOrEqual(4);
    // Cazó solo los impares (los que alcanzaron lugar: aparecidos menos los pares).
    expect(totalCaught(s)).toBe(Math.ceil(s.stats.phenomenaSeen / 2));
  });

  it('catches every phenomenon with the catch-all policy', () => {
    let s = makeState({ upgrades: ['quantumFoamBursts'], generators: { fluctuation: 10 } });
    for (let i = 0; i < 1500; i++) s = playStep(s, 1, catchesEveryPhenomenon);
    expect(totalCaught(s)).toBe(s.stats.phenomenaSeen);
    expect(s.stats.phenomenaSeen).toBeGreaterThan(2);
  });
});

describe('tapShareNow', () => {
  it('is 1 with no production and falls as generators grow', () => {
    const none = tapShareNow(makeState());
    expect(none).toEqual({ era: 'quantum', share: 1 });
    const some = tapShareNow(makeState({ generators: { fluctuation: 20 } }));
    const lots = tapShareNow(makeState({ generators: { fluctuation: 1e6 } }));
    expect(some!.share).toBeLessThan(1);
    expect(lots!.share).toBeLessThan(some!.share);
  });
});
