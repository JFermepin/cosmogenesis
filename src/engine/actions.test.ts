import { D, type Decimal } from './decimal';
import { PROJECTS } from './content';
import {
  buyGenerator,
  buyProject,
  buyUpgrade,
  canBuyGenerator,
  canBuyProject,
  canBuyUpgrade,
  tap,
} from './actions';
import { createInitialState } from './state';
import { eraResources, makeState } from './testing';
import { isStateValid } from './validate';

describe('tap', () => {
  it('adds tapValue energy', () => {
    expect(tap(createInitialState()).resources.energy.toNumber()).toBe(1);
    expect(tap(makeState({ upgrades: ['vacuumResonance'] })).resources.energy.toNumber()).toBe(3);
  });

  it('can unlock things', () => {
    const s = tap(makeState({ resources: { energy: 199 } }));
    expect(s.unlocked.generators).toContain('quarkField');
  });
});

describe('buyGenerator', () => {
  it('spends the cost and adds one generator', () => {
    const s = buyGenerator(makeState({ resources: { energy: 40 } }), 'fluctuation');
    expect(s.generators.fluctuation.toNumber()).toBe(1);
    expect(s.resources.energy.eq(0)).toBe(true);
  });

  it('returns the same state when unaffordable', () => {
    const s = makeState({ resources: { energy: 39 } });
    expect(buyGenerator(s, 'fluctuation')).toBe(s);
    expect(canBuyGenerator(s, 'fluctuation')).toBe(false);
  });

  it('returns the same state when the generator is locked', () => {
    const base = createInitialState();
    const rich = { ...base, resources: { ...base.resources, energy: D(1000) } };
    expect(rich.unlocked.generators).not.toContain('quarkField');
    expect(buyGenerator(rich, 'quarkField')).toBe(rich);
    expect(canBuyGenerator(rich, 'quarkField')).toBe(false);
  });

  it('raises the next cost', () => {
    const s = buyGenerator(makeState({ resources: { energy: 400 } }), 'fluctuation');
    expect(s.resources.energy.toNumber()).toBeCloseTo(360);
    const s2 = buyGenerator(s, 'fluctuation');
    expect(s2.resources.energy.toNumber()).toBeCloseTo(314);
  });

  it('applies unlocks after buying', () => {
    const s = buyGenerator(
      makeState({ resources: { energy: 1000 }, generators: { fluctuation: 4 } }),
      'fluctuation',
    );
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('buyGenerator (extra)', () => {
  it("pays with the generator's own cost resource", () => {
    const s = buyGenerator(makeState({ resources: { quark: 100, energy: 7 } }), 'confinement');
    expect(s.resources.quark.eq(0)).toBe(true);
    expect(s.resources.energy.eq(7)).toBe(true);
    expect(s.generators.confinement.eq(1)).toBe(true);
  });

  it('buys at the exact grown cost and leaves exactly zero', () => {
    const s = makeState({ resources: { energy: 52.9 }, generators: { fluctuation: 2 } });
    expect(canBuyGenerator(s, 'fluctuation')).toBe(true);
    const r = buyGenerator(s, 'fluctuation');
    expect(r.resources.energy.eq(0)).toBe(true);
    expect(isStateValid(r)).toBe(true);
  });

  it('does not mutate the input', () => {
    const before = makeState({ resources: { energy: 100 }, generators: { fluctuation: 5 } });
    buyGenerator(before, 'fluctuation');
    buyUpgrade(before, 'strongerFluctuations');
    expect(before.resources.energy.eq(100)).toBe(true);
    expect(before.generators.fluctuation.eq(5)).toBe(true);
    expect(before.upgrades).toEqual([]);
  });
});

describe('buyUpgrade', () => {
  const ready = makeState({ resources: { energy: 400 }, generators: { fluctuation: 5 } });

  it('spends the cost and records the upgrade', () => {
    expect(canBuyUpgrade(ready, 'strongerFluctuations')).toBe(true);
    const s = buyUpgrade(ready, 'strongerFluctuations');
    expect(s.upgrades).toEqual(['strongerFluctuations']);
    expect(s.resources.energy.eq(0)).toBe(true);
  });

  it('cannot be bought twice', () => {
    const once = buyUpgrade(
      makeState({ resources: { energy: 2000 }, generators: { fluctuation: 5 } }),
      'strongerFluctuations',
    );
    expect(canBuyUpgrade(once, 'strongerFluctuations')).toBe(false);
    expect(buyUpgrade(once, 'strongerFluctuations')).toBe(once);
  });

  it('returns the same state when locked or unaffordable', () => {
    const locked = makeState({ resources: { energy: 1000 } });
    expect(buyUpgrade(locked, 'strongerFluctuations')).toBe(locked);
    const poor = makeState({ resources: { energy: 399 }, generators: { fluctuation: 5 } });
    expect(buyUpgrade(poor, 'strongerFluctuations')).toBe(poor);
  });
});

describe('buying with floating-point noise', () => {
  it('buys a generator when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({ resources: { energy: 40 - 1e-12 } });
    expect(canBuyGenerator(s, 'fluctuation')).toBe(true);
    const r = buyGenerator(s, 'fluctuation');
    expect(r.generators.fluctuation.eq(1)).toBe(true);
    expect(r.resources.energy.eq(0)).toBe(true);
    expect(isStateValid(r)).toBe(true);
  });

  it('buys an upgrade when the balance is the cost minus 1e-12 and leaves zero', () => {
    const s = makeState({ resources: { energy: 400 - 1e-12 }, generators: { fluctuation: 5 } });
    expect(canBuyUpgrade(s, 'strongerFluctuations')).toBe(true);
    const r = buyUpgrade(s, 'strongerFluctuations');
    expect(r.upgrades).toEqual(['strongerFluctuations']);
    expect(r.resources.energy.eq(0)).toBe(true);
  });
});

describe('buyProject', () => {
  const cost = D(PROJECTS.rockyPlanet.cost.amount);
  const withHeavy = (amount: Decimal) =>
    makeState({
      resources: { ...eraResources('planet'), heavyElement: amount },
      prestige: { permanentUpgrades: ['protoplanetaryDisk'] },
    });

  it('spends the cost and records the project', () => {
    const s = withHeavy(cost);
    expect(canBuyProject(s, 'rockyPlanet')).toBe(true);
    const r = buyProject(s, 'rockyPlanet');
    expect(r.projects).toEqual(['rockyPlanet']);
    expect(r.resources.heavyElement.eq(0)).toBe(true);
  });

  it('can only be bought once', () => {
    const once = buyProject(withHeavy(cost.mul(3)), 'rockyPlanet');
    expect(canBuyProject(once, 'rockyPlanet')).toBe(false);
    expect(buyProject(once, 'rockyPlanet')).toBe(once);
  });

  it('returns the same state when unaffordable', () => {
    const s = withHeavy(cost.div(2));
    expect(canBuyProject(s, 'rockyPlanet')).toBe(false);
    expect(buyProject(s, 'rockyPlanet')).toBe(s);
  });

  it('returns the same state when the project is not unlocked yet', () => {
    const base = createInitialState();
    const rich = { ...base, resources: { ...base.resources, heavyElement: cost.mul(10) } };
    expect(rich.unlocked.projects).toEqual([]);
    expect(buyProject(rich, 'rockyPlanet')).toBe(rich);
  });

  it('tolerates floating-point noise', () => {
    const s = withHeavy(cost.mul(1 - 1e-12));
    expect(buyProject(s, 'rockyPlanet').projects).toEqual(['rockyPlanet']);
  });
});
