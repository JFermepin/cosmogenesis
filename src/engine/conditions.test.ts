import { D } from './decimal';
import { isConditionMet, updateUnlocks, visibleResources } from './conditions';
import { createInitialState } from './state';
import { makeState } from './testing';

describe('createInitialState', () => {
  it('starts with zero resources and generators', () => {
    const s = createInitialState();
    expect(s.resources.energy.eq(0)).toBe(true);
    expect(s.resources.hadron.eq(0)).toBe(true);
    expect(s.generators.fluctuation.eq(0)).toBe(true);
    expect(s.upgrades).toEqual([]);
    expect(s.stats.playTimeSeconds).toBe(0);
  });

  it('unlocks the quantum era and the always-available generator', () => {
    const s = createInitialState();
    expect(s.unlocked.eras).toEqual(['quantum']);
    expect(s.unlocked.generators).toEqual(['fluctuation']);
    expect(s.unlocked.upgrades).toEqual([]);
  });
});

describe('createInitialState sharing', () => {
  it('does not share arrays between calls', () => {
    const a = createInitialState();
    const b = createInitialState();
    expect(a.upgrades).not.toBe(b.upgrades);
    expect(a.resources).not.toBe(b.resources);
  });
});

describe('isConditionMet', () => {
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

describe('updateUnlocks', () => {
  it('unlocks several things in one call', () => {
    const base = createInitialState();
    const s = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(150) } });
    expect(s.unlocked.generators).toContain('quarkField');
    expect(s.unlocked.upgrades).toContain('vacuumResonance');
  });

  it('keeps references of unchanged categories and does not mutate the input', () => {
    const base = createInitialState();
    const next = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(50) } });
    expect(next.unlocked.eras).toBe(base.unlocked.eras);
    expect(next.unlocked.upgrades).toBe(base.unlocked.upgrades);
    expect(base.unlocked.generators).toEqual(['fluctuation']);
  });

  it('unlocks quarkField at 50 energy', () => {
    const base = createInitialState();
    const s = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(50) } });
    expect(s.unlocked.generators).toContain('quarkField');
  });

  it('keeps unlocks after the condition stops holding', () => {
    const base = createInitialState();
    const unlocked = updateUnlocks({ ...base, resources: { ...base.resources, energy: D(50) } });
    const poorer = { ...unlocked, resources: { ...unlocked.resources, energy: D(0) } };
    expect(updateUnlocks(poorer).unlocked.generators).toContain('quarkField');
  });

  it('returns the same reference when nothing changes', () => {
    const s = createInitialState();
    expect(updateUnlocks(s)).toBe(s);
  });

  it('unlocks upgrades by generator count', () => {
    const s = makeState({ generators: { fluctuation: 5 } });
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('visibleResources', () => {
  it('shows only energy at the start', () => {
    expect(visibleResources(createInitialState())).toEqual(['energy']);
  });

  it('shows quarks once quarkField is unlocked', () => {
    expect(visibleResources(makeState({ resources: { energy: 50 } }))).toEqual(['energy', 'quark']);
  });

  it('shows a resource with a positive amount even if no generator produces it yet', () => {
    const base = createInitialState();
    const s = { ...base, resources: { ...base.resources, hadron: D(1) } };
    expect(visibleResources(s)).toEqual(['energy', 'hadron']);
  });
});
