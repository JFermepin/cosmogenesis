import { D } from './decimal';
import { buyGenerator, buyUpgrade, canBuyGenerator, canBuyUpgrade, tap } from './actions';
import { createInitialState } from './state';
import { makeState } from './testing';

describe('tap', () => {
  it('adds tapValue energy', () => {
    expect(tap(createInitialState()).resources.energy.toNumber()).toBe(1);
    expect(tap(makeState({ upgrades: ['vacuumResonance'] })).resources.energy.toNumber()).toBe(3);
  });

  it('can unlock things', () => {
    const s = tap(makeState({ resources: { energy: 49 } }));
    expect(s.unlocked.generators).toContain('quarkField');
  });
});

describe('buyGenerator', () => {
  it('spends the cost and adds one generator', () => {
    const s = buyGenerator(makeState({ resources: { energy: 10 } }), 'fluctuation');
    expect(s.generators.fluctuation.toNumber()).toBe(1);
    expect(s.resources.energy.toNumber()).toBeCloseTo(0);
  });

  it('returns the same state when unaffordable', () => {
    const s = makeState({ resources: { energy: 9 } });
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
    const s = buyGenerator(makeState({ resources: { energy: 100 } }), 'fluctuation');
    expect(s.resources.energy.toNumber()).toBeCloseTo(90);
    const s2 = buyGenerator(s, 'fluctuation');
    expect(s2.resources.energy.toNumber()).toBeCloseTo(78.5);
  });

  it('applies unlocks after buying', () => {
    const s = buyGenerator(
      makeState({ resources: { energy: 1000 }, generators: { fluctuation: 4 } }),
      'fluctuation',
    );
    expect(s.unlocked.upgrades).toContain('strongerFluctuations');
  });
});

describe('buyUpgrade', () => {
  const ready = makeState({ resources: { energy: 100 }, generators: { fluctuation: 5 } });

  it('spends the cost and records the upgrade', () => {
    expect(canBuyUpgrade(ready, 'strongerFluctuations')).toBe(true);
    const s = buyUpgrade(ready, 'strongerFluctuations');
    expect(s.upgrades).toEqual(['strongerFluctuations']);
    expect(s.resources.energy.toNumber()).toBeCloseTo(0);
  });

  it('cannot be bought twice', () => {
    const once = buyUpgrade(
      makeState({ resources: { energy: 500 }, generators: { fluctuation: 5 } }),
      'strongerFluctuations',
    );
    expect(canBuyUpgrade(once, 'strongerFluctuations')).toBe(false);
    expect(buyUpgrade(once, 'strongerFluctuations')).toBe(once);
  });

  it('returns the same state when locked or unaffordable', () => {
    const locked = makeState({ resources: { energy: 1000 } });
    expect(buyUpgrade(locked, 'strongerFluctuations')).toBe(locked);
    const poor = makeState({ resources: { energy: 99 }, generators: { fluctuation: 5 } });
    expect(buyUpgrade(poor, 'strongerFluctuations')).toBe(poor);
  });
});
