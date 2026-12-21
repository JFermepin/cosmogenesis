import { D } from './decimal';
import {
  isConditionMet,
  isMilestoneConditionMet,
  updateUnlocks,
  visibleResources,
} from './conditions';
import { ERAS, type Condition } from './content';
import { buyEra } from './actions';
import { createInitialState } from './state';
import { eraResources, gateUpgrades, makeState } from './testing';

describe('makeState', () => {
  it('copies the prestige overrides instead of sharing them', () => {
    const permanentUpgrades: ('quantumFoam' | 'baryonSea')[] = ['quantumFoam'];
    const unlockedConstants: 'gravity'[] = ['gravity'];
    const active = { gravity: 1, fineStructure: 0, darkEnergy: 0 };
    const pending = { gravity: 2, fineStructure: 0, darkEnergy: 0 };
    const s = makeState({
      prestige: { permanentUpgrades, unlockedConstants, constants: { active, pending } },
    });
    expect(s.prestige.permanentUpgrades).not.toBe(permanentUpgrades);
    expect(s.prestige.unlockedConstants).not.toBe(unlockedConstants);
    expect(s.prestige.constants.active).not.toBe(active);
    expect(s.prestige.constants.pending).not.toBe(pending);
    expect(s.prestige.permanentUpgrades).toEqual(['quantumFoam']);
    expect(s.prestige.unlockedConstants).toEqual(['gravity']);
    expect(s.prestige.constants.active).toEqual(active);
    expect(s.prestige.constants.pending).toEqual(pending);
  });
});

describe('createInitialState', () => {
  it('starts with zero resources and generators', () => {
    const s = createInitialState();
    expect(s.resources.energy.eq(0)).toBe(true);
    expect(s.resources.hadron.eq(0)).toBe(true);
    expect(s.generators.fluctuation.eq(0)).toBe(true);
    expect(s.upgrades).toEqual([]);
    expect(s.projects).toEqual([]);
    expect(s.stats.playTimeSeconds).toBe(0);
  });

  it('starts with an empty prestige and no stars produced', () => {
    const s = createInitialState();
    expect(s.stats.starsProduced.eq(0)).toBe(true);
    expect(s.prestige.singularities.eq(0)).toBe(true);
    expect(s.prestige.totalSingularities.eq(0)).toBe(true);
    expect(s.prestige.crunches).toBe(0);
    expect(s.prestige.constants.active).toEqual({ gravity: 0, fineStructure: 0, darkEnergy: 0 });
    expect(s.prestige.constants.pending).toEqual({ gravity: 0, fineStructure: 0, darkEnergy: 0 });
    expect(s.prestige.unlockedConstants).toEqual([]);
    expect(s.prestige.permanentUpgrades).toEqual([]);
    expect(s.prestige.activeArchetype).toBeNull();
  });

  it('starts before the Big Bang: no era, no generator and no upgrade unlocked', () => {
    const s = createInitialState();
    expect(s.bigBangDone).toBe(false);
    expect(s.unlocked.eras).toEqual([]);
    expect(s.unlocked.generators).toEqual([]);
    expect(s.unlocked.upgrades).toEqual([]);
  });

  it('the Big Bang unlocks the quantum era and the always-available generator', () => {
    const s = makeState();
    expect(s.unlocked.eras).toEqual(['quantum']);
    expect(s.unlocked.generators).toEqual(['fluctuation']);
    expect(s.unlocked.upgrades).toEqual(['vacuumResonance']);
  });
});

describe('createInitialState sharing', () => {
  it('does not share arrays between calls', () => {
    const a = makeState();
    const b = makeState();
    expect(a.upgrades).not.toBe(b.upgrades);
    expect(a.resources).not.toBe(b.resources);
  });
});

describe('isConditionMet', () => {
  it('projectOwned', () => {
    expect(isConditionMet(makeState(), { type: 'projectOwned', project: 'rockyPlanet' })).toBe(
      false,
    );
    expect(
      isConditionMet(makeState({ projects: ['rockyPlanet'] }), {
        type: 'projectOwned',
        project: 'rockyPlanet',
      }),
    ).toBe(true);
  });

  it('permanentOwned', () => {
    const condition = { type: 'permanentOwned', upgrade: 'protoplanetaryDisk' } as const;
    expect(isConditionMet(makeState(), condition)).toBe(false);
    expect(
      isConditionMet(makeState({ prestige: { permanentUpgrades: ['quantumFoam'] } }), condition),
    ).toBe(false);
    expect(
      isConditionMet(
        makeState({ prestige: { permanentUpgrades: ['protoplanetaryDisk'] } }),
        condition,
      ),
    ).toBe(true);
  });

  const s = makeState({ resources: { energy: 60 }, generators: { fluctuation: 5 } });

  it('always', () => {
    expect(isConditionMet(s, { type: 'always' })).toBe(true);
  });

  it('resourceAtLeast', () => {
    expect(isConditionMet(s, { type: 'resourceAtLeast', resource: 'energy', amount: 60 })).toBe(
      true,
    );
    expect(isConditionMet(s, { type: 'resourceAtLeast', resource: 'energy', amount: 61 })).toBe(
      false,
    );
  });

  it('generatorAtLeast', () => {
    expect(
      isConditionMet(s, { type: 'generatorAtLeast', generator: 'fluctuation', count: 5 }),
    ).toBe(true);
    expect(
      isConditionMet(s, { type: 'generatorAtLeast', generator: 'fluctuation', count: 6 }),
    ).toBe(false);
  });
});

describe('isMilestoneConditionMet', () => {
  it('eraUnlocked reads the unlocked eras', () => {
    const condition = { type: 'eraUnlocked', era: 'nucleosynthesis' } as const;
    expect(isMilestoneConditionMet(makeState(), condition)).toBe(false);
    expect(isMilestoneConditionMet(makeState({ era: 'nucleosynthesis' }), condition)).toBe(true);
  });

  it('delegates the common conditions to isConditionMet', () => {
    const s = makeState({ resources: { energy: 60 } });
    const condition = { type: 'resourceAtLeast', resource: 'energy', amount: 60 } as const;
    expect(isMilestoneConditionMet(s, condition)).toBe(isConditionMet(s, condition));
  });

  it('eraUnlocked is not a Condition: only milestones may use it', () => {
    // @ts-expect-error eraUnlocked solo existe en MilestoneCondition
    const invalid: Condition = { type: 'eraUnlocked', era: 'stellar' };
    expect(invalid.type).toBe('eraUnlocked');
  });
});

describe('updateUnlocks', () => {
  it('unlocks several things in one call', () => {
    const base = makeState();
    const s = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(600) } });
    expect(s.unlocked.generators).toContain('quarkField');
    expect(s.unlocked.upgrades).toContain('vacuumResonance');
  });

  it('keeps references of unchanged categories and does not mutate the input', () => {
    const base = makeState();
    const next = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(200) } });
    expect(next.unlocked.eras).toBe(base.unlocked.eras);
    expect(next.unlocked.upgrades).toBe(base.unlocked.upgrades);
    expect(base.unlocked.generators).toEqual(['fluctuation']);
  });

  it('unlocks quarkField at 200 energy', () => {
    const base = makeState();
    const s = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(200) } });
    expect(s.unlocked.generators).toContain('quarkField');
  });

  it('keeps unlocks after the condition stops holding', () => {
    const base = makeState();
    const unlocked = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(200) } });
    const poorer = { ...unlocked, resources: { ...unlocked.resources, energy: D(0) } };
    expect(updateUnlocks(poorer).unlocked.generators).toContain('quarkField');
  });

  it('returns the same reference when nothing changes', () => {
    const s = makeState();
    expect(updateUnlocks(s)).toBe(s);
  });

  it('unlocks upgrades by generator count', () => {
    const s = makeState({ generators: { fluctuation: 5 } });
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('visibleResources', () => {
  it('shows only energy at the start', () => {
    expect(visibleResources(makeState())).toEqual(['energy']);
  });

  it('shows quarks once quarkField is unlocked', () => {
    expect(visibleResources(makeState({ resources: { energy: 200 } }))).toEqual([
      'energy',
      'quark',
    ]);
  });

  it('shows a resource with a positive amount even if no generator produces it yet', () => {
    const base = makeState();
    const s = { ...base, resources: { ...base.resources, hadron: D(1) } };
    expect(visibleResources(s)).toEqual(['energy', 'hadron']);
  });
});

describe('era gating', () => {
  it('does not unlock an era whose previous era is locked, even if its condition holds', () => {
    const s = makeState({ resources: { atom: 1e6, heavyElement: 1e6 } });
    expect(s.unlocked.eras).toEqual(['quantum']);
  });

  it('opens the eras one by one as they are bought, never all at once', () => {
    let s = makeState({
      resources: eraResources('galactic'),
      upgrades: gateUpgrades('stellar'),
    });
    expect(s.unlocked.eras).toEqual(['quantum']);
    s = buyEra(s, 'nucleosynthesis');
    expect(s.unlocked.eras).toEqual(['quantum', 'nucleosynthesis']);
    s = buyEra(buyEra(s, 'stellar'), 'galactic');
    expect(s.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar', 'galactic']);
  });

  it('shows the Earth with the first rock and the first cell with the first protocell', () => {
    const planet = eraResources('planet');
    expect(makeState({ era: 'planet', resources: planet }).unlocked.projects).toEqual([]);
    const withRock = makeState({ era: 'planet', resources: { ...planet, rock: 1 } });
    expect(withRock.unlocked.projects).toEqual(['rockyPlanet']);
    // Su era todavía no se abrió: tener el recurso no alcanza.
    const early = makeState({ era: 'planet', resources: { ...planet, protocell: 1 } });
    expect(early.unlocked.projects).toEqual([]);
    const living = makeState({ era: 'livingEarth', resources: { protocell: 1 } });
    expect(living.unlocked.projects).toEqual(['firstCell']);
  });

  it('does not open the nucleosynthesis era by reaching its cost: it is bought', () => {
    expect(makeState({ resources: { hadron: 400 } }).unlocked.eras).toEqual(['quantum']);
    expect(makeState({ era: 'nucleosynthesis' }).unlocked.eras).toEqual([
      'quantum',
      'nucleosynthesis',
    ]);
  });

  it('does not unlock a generator of a locked era even if its condition holds', () => {
    const s = makeState({ resources: { hydrogen: 1000 } });
    expect(s.unlocked.eras).not.toContain('nucleosynthesis');
    expect(s.unlocked.generators).not.toContain('protonCapture');
    expect(s.unlocked.generators).not.toContain('heliumSynthesis');
  });

  it('unlocks the era and its generators in the same pass', () => {
    const s = makeState({ era: 'nucleosynthesis', resources: { hadron: 400, hydrogen: 1000 } });
    expect(s.unlocked.generators).toEqual(
      expect.arrayContaining(['protonCapture', 'heliumSynthesis']),
    );
  });

  it('gates upgrades too', () => {
    expect(makeState({ generators: { protonCapture: 5 } }).unlocked.upgrades).not.toContain(
      'deuteriumBottleneck',
    );
    expect(
      makeState({
        era: 'nucleosynthesis',
        resources: { hadron: 400 },
        generators: { protonCapture: 5 },
      }).unlocked.upgrades,
    ).toContain('deuteriumBottleneck');
  });

  it('buying the stellar era makes its gas clouds available', () => {
    const rich = makeState({
      era: 'nucleosynthesis',
      resources: { atom: ERAS.stellar.cost!.amount },
      upgrades: gateUpgrades('nucleosynthesis'),
    });
    expect(rich.unlocked.eras).not.toContain('stellar');
    expect(rich.unlocked.generators).not.toContain('gasCloud');
    const s = buyEra(rich, 'stellar');
    expect(s.unlocked.eras).toEqual(['quantum', 'nucleosynthesis', 'stellar']);
    expect(s.unlocked.generators).toContain('gasCloud');
    expect(s.unlocked.generators).not.toContain('supernova');
  });

  it('unlocks supernovae at 60 oxygen inside the stellar era', () => {
    const stellar = eraResources('stellar');
    const s = makeState({
      era: 'stellar',
      resources: { ...stellar, gas: 300, star: 12, oxygen: 60 },
    });
    expect(s.unlocked.generators).toEqual(
      expect.arrayContaining(['stellarCollapse', 'tripleAlpha', 'supernova']),
    );
    expect(
      makeState({ era: 'stellar', resources: { ...stellar, oxygen: 59 } }).unlocked.generators,
    ).not.toContain('supernova');
  });

  it('gates stellar upgrades by era and generator count', () => {
    expect(makeState({ generators: { gasCloud: 5 } }).unlocked.upgrades).not.toContain(
      'jeansInstability',
    );
    expect(
      makeState({ era: 'stellar', resources: eraResources('stellar'), generators: { gasCloud: 5 } })
        .unlocked.upgrades,
    ).toContain('jeansInstability');
  });
});

describe('upgradeOwned', () => {
  it('opens each ladder step once the previous one is bought', () => {
    expect(makeState().unlocked.upgrades).not.toContain('glowingVacuum');
    const first = makeState({ upgrades: ['vacuumResonance'] });
    expect(first.unlocked.upgrades).toContain('glowingVacuum');
    expect(first.unlocked.upgrades).not.toContain('redHot');
    expect(isConditionMet(first, { type: 'upgradeOwned', upgrade: 'vacuumResonance' })).toBe(true);
    expect(isConditionMet(first, { type: 'upgradeOwned', upgrade: 'glowingVacuum' })).toBe(false);
  });
});

describe('furthestEraAtLeast', () => {
  const livingEarth: Condition = { type: 'furthestEraAtLeast', era: 'livingEarth' };
  it('needs the furthest era reached in a past universe', () => {
    const before = ERAS.livingEarth.order - 1;
    expect(isConditionMet(makeState({ prestige: { furthestEra: before } }), livingEarth)).toBe(
      false,
    );
    const at = ERAS.livingEarth.order;
    expect(isConditionMet(makeState({ prestige: { furthestEra: at } }), livingEarth)).toBe(true);
  });
  it('is met by an earlier era when a later one was reached', () => {
    const s = makeState({ prestige: { furthestEra: ERAS.livingEarth.order - 1 } });
    expect(isConditionMet(s, { type: 'furthestEraAtLeast', era: 'planet' })).toBe(true);
  });
});
