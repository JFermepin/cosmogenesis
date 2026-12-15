import { D, createInitialState } from '@/engine';
import { actorsFor, specialsFor } from './actors';
import { MAX_HIDDEN_UNITS, planPurchase } from './purchase-plan';

describe('planPurchase', () => {
  it('is null when nothing was bought', () => {
    expect(planPurchase('fluctuation', D(3), D(3), 'quantum')).toBeNull();
  });

  it('hides the new unit of the scene era and aims at it', () => {
    const plan = planPurchase('fluctuation', D(3), D(4), 'quantum')!;
    expect(plan.hide).toEqual(['fluctuation:3']);
    const owned = { ...createInitialState().generators, fluctuation: D(4) };
    const actor = actorsFor('quantum', owned, []).find((a) => a.id === 'fluctuation:3')!;
    expect(plan.target).toEqual({ x: actor.x, y: actor.y });
    expect(plan.threshold).toBeNull();
  });

  it('celebrates the tenth unit once and hides its special', () => {
    const plan = planPurchase('fluctuation', D(9), D(10), 'quantum')!;
    expect(plan.threshold).toBe(10);
    expect(plan.hide).toEqual(['fluctuation:9', 'fluctuation:t10']);
    const owned = { ...createInitialState().generators, fluctuation: D(10) };
    const ids = actorsFor('quantum', owned, specialsFor('quantum', owned)).map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(plan.hide));
    expect(planPurchase('fluctuation', D(10), D(11), 'quantum')!.threshold).toBeNull();
  });

  it('celebrates the highest threshold crossed', () => {
    expect(planPurchase('fluctuation', D(99), D(100), 'quantum')!.threshold).toBe(100);
  });

  it('adds no actor for a purchase in an older era', () => {
    const plan = planPurchase('fluctuation', D(3), D(4), 'nucleosynthesis')!;
    expect(plan.hide).toEqual([]);
    expect(plan.target.x).toBeGreaterThanOrEqual(0);
    expect(plan.target.x).toBeLessThanOrEqual(1);
  });
});

describe('planPurchase in bulk', () => {
  it('hides every new unit, up to the cap, and celebrates the crossed threshold', () => {
    const plan = planPurchase('fluctuation', D(5), D(15), 'quantum')!;
    expect(plan.threshold).toBe(10);
    expect(plan.hide.filter((id) => id.startsWith('fluctuation:'))).toHaveLength(
      Math.min(10, MAX_HIDDEN_UNITS) + 1,
    );
    const big = planPurchase('fluctuation', D(0), D(500), 'quantum')!;
    expect(big.hide.length).toBeLessThanOrEqual(MAX_HIDDEN_UNITS + 1);
  });
});
